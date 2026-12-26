using Microsoft.EntityFrameworkCore;
using Npgsql;
using PulsePitch.Data;
using PulsePitch.DTO;
using PulsePitch.Interfaces;
using PulsePitch.Models;

namespace PulsePitch.Repository
{
    public class PracticePlanRepository : IPracticePlanRepository
    {
        private const string AcceptedStatus = "accepted";
        private const string OnePlanPerEventIndex = "IX_PracticePlans_TeamEventId";
        private const int MaxPlannedMinutes = 600;
        private const int MaxTitleLength = 120;
        private readonly PulsePitchDbContext _context;

        public PracticePlanRepository(PulsePitchDbContext context)
        {
            _context = context;
        }

        public async Task<List<PracticePlanSummaryDTO>> GetPlanSummaries(int teamId, bool scheduledOnly)
        {
            var query = _context.PracticePlans.AsNoTracking().Where(p => p.TeamId == teamId);
            if (scheduledOnly)
                query = query.Where(p => p.TeamEventId != null);

            return await query
                .OrderByDescending(p => p.UpdatedAt)
                .Select(p => new PracticePlanSummaryDTO
                {
                    Id = p.Id,
                    TeamId = p.TeamId,
                    Title = p.Title,
                    Focus = p.Focus,
                    PlannedMinutes = p.PlannedMinutes,
                    TotalMinutes = p.Items.Sum(i => i.Minutes),
                    ItemCount = p.Items.Count,
                    IsTemplate = p.IsTemplate,
                    TeamEventId = p.TeamEventId,
                    EventStart = p.TeamEvent != null ? p.TeamEvent.Start : null,
                    UpdatedAt = p.UpdatedAt,
                })
                .ToListAsync();
        }

        public Task<PracticePlan?> GetPlan(int id) => PlanWithDetails().FirstOrDefaultAsync(p => p.Id == id);

        public Task<PracticePlan?> GetPlanForEvent(int teamEventId) =>
            PlanWithDetails().FirstOrDefaultAsync(p => p.TeamEventId == teamEventId);

        public async Task<PracticePlan> CreatePlan(int teamId, bool isTemplate, SavePracticePlanDTO planDTO)
        {
            var now = TimestampNow();
            var plan = new PracticePlan
            {
                TeamId = teamId,
                IsTemplate = isTemplate,
                CreatedAt = now,
                UpdatedAt = now,
                Items = BuildItems(planDTO),
            };
            CopyPlanFields(planDTO, plan);

            await _context.PracticePlans.AddAsync(plan);
            await _context.SaveChangesAsync();
            return (await GetPlan(plan.Id))!;
        }

        public async Task<ReplacePlanResult> ReplacePlan(int id, SavePracticePlanDTO planDTO)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync();

            // Row lock makes concurrent saves of the same plan run one after another instead of colliding on the unique (plan, order) index.
            await _context.Database.ExecuteSqlInterpolatedAsync($@"SELECT 1 FROM ""PracticePlans"" WHERE ""Id"" = {id} FOR UPDATE");

            var plan = await _context.PracticePlans.FirstOrDefaultAsync(p => p.Id == id);
            if (plan == null)
                return new ReplacePlanResult(ReplacePlanOutcome.NotFound, null);

            if (planDTO.ExpectedUpdatedAt != null && planDTO.ExpectedUpdatedAt.Value != plan.UpdatedAt)
                return new ReplacePlanResult(ReplacePlanOutcome.Stale, null);

            await _context.PracticePlanItems.Where(i => i.PracticePlanId == id).ExecuteDeleteAsync();

            CopyPlanFields(planDTO, plan);
            plan.UpdatedAt = TimestampNow();
            var newItems = BuildItems(planDTO);
            newItems.ForEach(item => item.PracticePlanId = id);
            await _context.PracticePlanItems.AddRangeAsync(newItems);

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            _context.ChangeTracker.Clear();
            return new ReplacePlanResult(ReplacePlanOutcome.Saved, await GetPlan(id));
        }

        public async Task<bool> DeletePlan(int id)
        {
            var deletedRows = await _context.PracticePlans.Where(p => p.Id == id).ExecuteDeleteAsync();
            return deletedRows > 0;
        }

        public async Task<PracticePlan> CopyPlan(PracticePlan source, bool asTemplate, string? title)
        {
            var copy = await BuildCopy(source, asTemplate, title);
            await _context.PracticePlans.AddAsync(copy);
            await _context.SaveChangesAsync();
            return (await GetPlan(copy.Id))!;
        }

        public async Task<PracticePlan> SchedulePlan(PracticePlan source, TeamEvent newEvent)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync();

            await _context.TeamEvents.AddAsync(newEvent);
            await _context.SaveChangesAsync();

            var copy = await BuildCopy(source, asTemplate: false, title: null);
            copy.TeamEventId = newEvent.Id;
            await _context.PracticePlans.AddAsync(copy);
            await _context.SaveChangesAsync();

            await transaction.CommitAsync();
            return (await GetPlan(copy.Id))!;
        }

        public async Task<PracticePlan?> AttachPlanToEvent(TeamEvent teamEvent, PracticePlan? source)
        {
            var plan = source == null ? BlankPlanFor(teamEvent) : await BuildCopy(source, asTemplate: false, title: null);
            plan.TeamEventId = teamEvent.Id;
            await _context.PracticePlans.AddAsync(plan);

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } pg
                && pg.ConstraintName == OnePlanPerEventIndex)
            {
                _context.ChangeTracker.Clear();
                return null;
            }

            return await GetPlan(plan.Id);
        }

        public async Task<PlanReferenceProblems> FindReferencesOutsideTeam(int teamId, SavePracticePlanDTO planDTO)
        {
            var drillIds = planDTO.Items.Where(i => i.DrillId != null).Select(i => i.DrillId!.Value).Distinct().ToList();
            var formationIds = planDTO.Items.Where(i => i.FormationId != null).Select(i => i.FormationId!.Value).Distinct().ToList();
            var playerIds = planDTO.Items.SelectMany(i => i.Groups).SelectMany(g => g.PlayerIds).Distinct().ToList();

            var usableDrillIds = await _context.Drills.AsNoTracking()
                .Where(d => drillIds.Contains(d.Id) && (d.TeamId == null || d.TeamId == teamId))
                .Select(d => d.Id)
                .ToListAsync();

            var usableFormationIds = await _context.Formations.AsNoTracking()
                .Where(f => formationIds.Contains(f.Id) && f.TeamId == teamId)
                .Select(f => f.Id)
                .ToListAsync();

            var activeMemberIds = await ActiveMemberIds(teamId, playerIds);

            return new PlanReferenceProblems(
                drillIds.Except(usableDrillIds).ToList(),
                formationIds.Except(usableFormationIds).ToList(),
                playerIds.Except(activeMemberIds).ToList());
        }

        private IQueryable<PracticePlan> PlanWithDetails() =>
            _context.PracticePlans.AsNoTracking()
                .AsSplitQuery()
                .Include(p => p.TeamEvent)
                .Include(p => p.Items.OrderBy(i => i.Order)).ThenInclude(i => i.Drill)
                .Include(p => p.Items).ThenInclude(i => i.Formation)
                .Include(p => p.Items).ThenInclude(i => i.Groups.OrderBy(g => g.Order)).ThenInclude(g => g.Players);

        private async Task<List<int>> ActiveMemberIds(int teamId, List<int> candidateIds) =>
            await _context.PlayerTeams.AsNoTracking()
                .Where(pt => pt.TeamId == teamId
                    && candidateIds.Contains(pt.PlayerId)
                    && (pt.Status == null || pt.Status == AcceptedStatus))
                .Select(pt => pt.PlayerId)
                .Distinct()
                .ToListAsync();

        private async Task<PracticePlan> BuildCopy(PracticePlan source, bool asTemplate, string? title)
        {
            var sourcePlayerIds = source.Items.SelectMany(i => i.Groups).SelectMany(g => g.Players).Select(p => p.PlayerId).Distinct().ToList();
            var stillOnTeam = (await ActiveMemberIds(source.TeamId, sourcePlayerIds)).ToHashSet();

            var now = TimestampNow();
            return new PracticePlan
            {
                TeamId = source.TeamId,
                Title = string.IsNullOrWhiteSpace(title) ? source.Title : title.Trim(),
                Focus = source.Focus,
                Notes = source.Notes,
                PlannedMinutes = source.PlannedMinutes,
                IsTemplate = asTemplate,
                CreatedAt = now,
                UpdatedAt = now,
                Items = source.Items.OrderBy(i => i.Order).Select(item => new PracticePlanItem
                {
                    Order = item.Order,
                    Minutes = item.Minutes,
                    Notes = item.Notes,
                    DrillId = item.DrillId,
                    CustomTitle = item.CustomTitle,
                    FormationId = item.FormationId,
                    Groups = item.Groups.OrderBy(g => g.Order).Select(group => new PracticePlanItemGroup
                    {
                        Name = group.Name,
                        Order = group.Order,
                        Players = group.Players
                            .Where(p => stillOnTeam.Contains(p.PlayerId))
                            .Select(p => new PracticePlanItemGroupPlayer { PlayerId = p.PlayerId })
                            .ToList(),
                    }).ToList(),
                }).ToList(),
            };
        }

        // Postgres keeps microseconds but DateTime has 100ns ticks; trimming here means the UpdatedAt a client
        // reads back is exactly the stored value, so the stale-save check can compare for equality.
        private static DateTime TimestampNow()
        {
            var now = DateTime.Now;
            return new DateTime(now.Ticks - now.Ticks % 10, now.Kind);
        }

        private static PracticePlan BlankPlanFor(TeamEvent teamEvent)
        {
            var now = TimestampNow();
            var title = string.IsNullOrWhiteSpace(teamEvent.Title) ? "Practice" : teamEvent.Title.Trim();
            var eventMinutes = (int)Math.Round((teamEvent.End - teamEvent.Start).TotalMinutes);
            return new PracticePlan
            {
                TeamId = teamEvent.TeamId,
                Title = title.Length > MaxTitleLength ? title[..MaxTitleLength] : title,
                PlannedMinutes = Math.Clamp(eventMinutes, 1, MaxPlannedMinutes),
                CreatedAt = now,
                UpdatedAt = now,
            };
        }

        private static void CopyPlanFields(SavePracticePlanDTO planDTO, PracticePlan plan)
        {
            plan.Title = planDTO.Title.Trim();
            plan.Focus = planDTO.Focus?.Trim() ?? string.Empty;
            plan.Notes = planDTO.Notes ?? string.Empty;
            plan.PlannedMinutes = planDTO.PlannedMinutes;
        }

        private static List<PracticePlanItem> BuildItems(SavePracticePlanDTO planDTO) =>
            planDTO.Items.Select((item, index) => new PracticePlanItem
            {
                Order = index,
                Minutes = item.Minutes,
                Notes = item.Notes ?? string.Empty,
                DrillId = item.DrillId,
                CustomTitle = item.DrillId == null ? item.CustomTitle?.Trim() : null,
                FormationId = item.FormationId,
                Groups = item.Groups.Select((group, groupIndex) => new PracticePlanItemGroup
                {
                    Name = group.Name.Trim(),
                    Order = groupIndex,
                    Players = group.PlayerIds.Distinct()
                        .Select(playerId => new PracticePlanItemGroupPlayer { PlayerId = playerId })
                        .ToList(),
                }).ToList(),
            }).ToList();
    }
}
