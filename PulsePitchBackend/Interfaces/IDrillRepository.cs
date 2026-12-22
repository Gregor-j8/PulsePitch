using PulsePitch.DTO;
using PulsePitch.Models;

namespace PulsePitch.Interfaces
{
    public interface IDrillRepository
    {
        Task<List<Drill>> GetDrills(int? teamId, string? category, string? search);
        Task<Drill?> GetDrillById(int id);
        Task<List<Drill>> GetDrillsByIds(IEnumerable<int> ids);
        Task<Drill> CreateDrill(Drill drill);
        Task<Drill?> UpdateDrill(int id, UpsertDrillDTO drillDTO);
        Task<bool> DeleteDrill(int id);
        Task<List<TeamEventDrill>> GetSessionPlan(int teamEventId);
        Task<List<TeamEventDrill>> ReplaceSessionPlan(int teamEventId, List<SessionPlanEntryDTO> entries);
    }
}
