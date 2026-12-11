using Microsoft.EntityFrameworkCore;
using PulsePitch.Data;
using PulsePitch.DTO;
using PulsePitch.Interfaces;

namespace PulsePitch.Repository
{
    public class ActivityRepository : IActivityRepository
    {
        private static readonly string[] StaffRoles = { "Manager", "Coach" };
        private const string PendingStatus = "pending";
        private const string AcceptedStatus = "accepted";
        private const string UnplayedResult = "TBD";
        private const int MessagePreviewLength = 80;

        private readonly PulsePitchDbContext _context;

        public ActivityRepository(PulsePitchDbContext context)
        {
            _context = context;
        }

        public async Task<List<ActivityItemDTO>> GetActivityForUser(int userProfileId, int limit)
        {
            var now = DateTime.Now;

            var memberships = await _context.PlayerTeams
                .Where(pt => pt.PlayerId == userProfileId && (pt.Status == null || pt.Status == AcceptedStatus))
                .Select(pt => new { pt.TeamId, pt.Role })
                .ToListAsync();

            var teamIds = memberships.Select(m => m.TeamId).ToList();
            var staffTeamIds = memberships.Where(m => StaffRoles.Contains(m.Role)).Select(m => m.TeamId).ToList();

            var items = new List<ActivityItemDTO>();
            items.AddRange(await GetGameResults(teamIds, now, limit));
            items.AddRange(await GetJoinRequests(staffTeamIds, limit));
            items.AddRange(await GetNewMembers(teamIds, userProfileId, limit));
            items.AddRange(await GetMessagesReceived(userProfileId, now, limit));

            return items
                .Where(item => item.OccurredAt <= now)
                .OrderByDescending(item => item.OccurredAt)
                .Take(limit)
                .ToList();
        }

        private async Task<List<ActivityItemDTO>> GetGameResults(List<int> teamIds, DateTime now, int limit)
        {
            var games = await _context.TeamGames
                .Include(g => g.HomeTeam)
                .Include(g => g.AwayTeam)
                .Where(g => (teamIds.Contains(g.HomeTeamId) || teamIds.Contains(g.AwayTeamId))
                            && g.End <= now
                            && g.Result != null
                            && g.Result != UnplayedResult)
                .OrderByDescending(g => g.End)
                .Take(limit)
                .ToListAsync();

            return games.Select(g =>
            {
                var userTeamIsHome = teamIds.Contains(g.HomeTeamId);
                return new ActivityItemDTO
                {
                    Type = ActivityTypes.GameResult,
                    Title = $"{g.HomeTeam?.Name} {g.Result} {g.AwayTeam?.Name}",
                    Detail = DescribeOutcome(g.Result!, userTeamIsHome),
                    OccurredAt = g.End,
                    TeamId = userTeamIsHome ? g.HomeTeamId : g.AwayTeamId
                };
            }).ToList();
        }

        private async Task<List<ActivityItemDTO>> GetJoinRequests(List<int> staffTeamIds, int limit)
        {
            if (!staffTeamIds.Any())
            {
                return new List<ActivityItemDTO>();
            }

            var requests = await _context.PlayerTeams
                .Include(pt => pt.Player)
                .Include(pt => pt.Team)
                .Where(pt => staffTeamIds.Contains(pt.TeamId) && pt.Status == PendingStatus && pt.RequestedAt != null)
                .OrderByDescending(pt => pt.RequestedAt)
                .Take(limit)
                .ToListAsync();

            return requests.Select(pt => new ActivityItemDTO
            {
                Type = ActivityTypes.JoinRequest,
                Title = $"{pt.Player?.FullName} requested to join {pt.Team?.Name}",
                Detail = "Waiting for approval",
                OccurredAt = pt.RequestedAt!.Value,
                TeamId = pt.TeamId
            }).ToList();
        }

        private async Task<List<ActivityItemDTO>> GetNewMembers(List<int> teamIds, int userProfileId, int limit)
        {
            var newMembers = await _context.PlayerTeams
                .Include(pt => pt.Player)
                .Include(pt => pt.Team)
                .Where(pt => teamIds.Contains(pt.TeamId)
                             && pt.PlayerId != userProfileId
                             && pt.Status == AcceptedStatus
                             && pt.RespondedAt != null)
                .OrderByDescending(pt => pt.RespondedAt)
                .Take(limit)
                .ToListAsync();

            return newMembers.Select(pt => new ActivityItemDTO
            {
                Type = ActivityTypes.MemberJoined,
                Title = $"{pt.Player?.FullName} joined {pt.Team?.Name}",
                Detail = pt.Role,
                OccurredAt = pt.RespondedAt!.Value,
                TeamId = pt.TeamId
            }).ToList();
        }

        private async Task<List<ActivityItemDTO>> GetMessagesReceived(int userProfileId, DateTime now, int limit)
        {
            var messages = await _context.Messages
                .Include(m => m.Sender)
                .Where(m => m.ReceiverId == userProfileId && m.SentAt <= now)
                .OrderByDescending(m => m.SentAt)
                .Take(limit)
                .ToListAsync();

            return messages.Select(m => new ActivityItemDTO
            {
                Type = ActivityTypes.Message,
                Title = $"New message from {m.Sender?.FullName}",
                Detail = ToPreview(m.Content),
                OccurredAt = m.SentAt,
                TeamId = null
            }).ToList();
        }

        private static string? DescribeOutcome(string result, bool userTeamIsHome)
        {
            var goals = result.Split('-');
            if (goals.Length != 2
                || !int.TryParse(goals[0], out var homeGoals)
                || !int.TryParse(goals[1], out var awayGoals))
            {
                return null;
            }

            var ourGoals = userTeamIsHome ? homeGoals : awayGoals;
            var theirGoals = userTeamIsHome ? awayGoals : homeGoals;

            if (ourGoals > theirGoals) return "Win";
            if (ourGoals < theirGoals) return "Loss";
            return "Draw";
        }

        private static string ToPreview(string content)
        {
            return content.Length <= MessagePreviewLength
                ? content
                : content.Substring(0, MessagePreviewLength).TrimEnd() + "…";
        }
    }
}
