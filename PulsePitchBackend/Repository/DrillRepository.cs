using Microsoft.EntityFrameworkCore;
using PulsePitch.Data;
using PulsePitch.DTO;
using PulsePitch.Interfaces;
using PulsePitch.Models;

namespace PulsePitch.Repository
{
    public class DrillRepository : IDrillRepository
    {
        private readonly PulsePitchDbContext _context;

        public DrillRepository(PulsePitchDbContext context)
        {
            _context = context;
        }

        public async Task<List<Drill>> GetDrills(int? teamId, string? category, string? search)
        {
            var query = _context.Drills.AsNoTracking()
                .Where(d => d.TeamId == null || (teamId != null && d.TeamId == teamId));

            if (!string.IsNullOrWhiteSpace(category))
                query = query.Where(d => d.Category == category);

            if (!string.IsNullOrWhiteSpace(search))
            {
                var pattern = $"%{search.Trim()}%";
                query = query.Where(d => EF.Functions.ILike(d.Title, pattern) || EF.Functions.ILike(d.Description, pattern));
            }

            return await query.OrderBy(d => d.Category).ThenBy(d => d.Title).ToListAsync();
        }

        public async Task<Drill?> GetDrillById(int id)
        {
            return await _context.Drills.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id);
        }

        public async Task<List<Drill>> GetDrillsByIds(IEnumerable<int> ids)
        {
            var idList = ids.Distinct().ToList();
            return await _context.Drills.AsNoTracking().Where(d => idList.Contains(d.Id)).ToListAsync();
        }

        public async Task<Drill> CreateDrill(Drill drill)
        {
            await _context.Drills.AddAsync(drill);
            await _context.SaveChangesAsync();
            return drill;
        }

        public async Task<Drill?> UpdateDrill(int id, UpsertDrillDTO drillDTO)
        {
            var existing = await _context.Drills.FindAsync(id);
            if (existing == null)
                return null;

            existing.Title = drillDTO.Title;
            existing.Category = drillDTO.Category;
            existing.Description = drillDTO.Description;
            existing.Setup = drillDTO.Setup;
            existing.CoachingPoints = drillDTO.CoachingPoints;
            existing.MinPlayers = drillDTO.MinPlayers;
            existing.MaxPlayers = drillDTO.MaxPlayers;
            existing.DurationMinutes = drillDTO.DurationMinutes;
            existing.Equipment = drillDTO.Equipment;
            existing.VideoUrl = drillDTO.VideoUrl;
            await _context.SaveChangesAsync();

            return existing;
        }

        public async Task<bool> DeleteDrill(int id)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync();

            var title = await _context.Drills.Where(d => d.Id == id).Select(d => d.Title).FirstOrDefaultAsync();
            if (title == null)
                return false;

            await _context.PracticePlanItems
                .Where(i => i.DrillId == id)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(i => i.CustomTitle, title)
                    .SetProperty(i => i.DrillId, (int?)null));

            var deletedRows = await _context.Drills.Where(d => d.Id == id).ExecuteDeleteAsync();
            await transaction.CommitAsync();
            return deletedRows > 0;
        }
    }
}
