using PulsePitch.DTO;
using PulsePitch.Models;

namespace PulsePitch.Interfaces
{
    public record PlanReferenceProblems(List<int> DrillIds, List<int> FormationIds, List<int> PlayerIds)
    {
        public bool Any => DrillIds.Count > 0 || FormationIds.Count > 0 || PlayerIds.Count > 0;
    }

    public enum ReplacePlanOutcome { Saved, NotFound, Stale }

    public record ReplacePlanResult(ReplacePlanOutcome Outcome, PracticePlan? Plan);

    public interface IPracticePlanRepository
    {
        Task<List<PracticePlanSummaryDTO>> GetPlanSummaries(int teamId, bool scheduledOnly);
        Task<PracticePlan?> GetPlan(int id);
        Task<PracticePlan?> GetPlanForEvent(int teamEventId);
        Task<PracticePlan> CreatePlan(int teamId, bool isTemplate, SavePracticePlanDTO planDTO);
        Task<ReplacePlanResult> ReplacePlan(int id, SavePracticePlanDTO planDTO);
        Task<bool> DeletePlan(int id);
        Task<PracticePlan> CopyPlan(PracticePlan source, bool asTemplate, string? title);
        Task<PracticePlan> SchedulePlan(PracticePlan source, TeamEvent newEvent);
        Task<PracticePlan?> AttachPlanToEvent(TeamEvent teamEvent, PracticePlan? source);
        Task<PlanReferenceProblems> FindReferencesOutsideTeam(int teamId, SavePracticePlanDTO planDTO);
    }
}
