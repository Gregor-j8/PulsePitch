using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PulsePitch.DTO;
using PulsePitch.Extensions;
using PulsePitch.Interfaces;
using PulsePitch.Models;

namespace PulsePitch.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class PracticePlansController : ControllerBase
{
    private const int PracticeEventTypeId = 1;

    private readonly IPracticePlanRepository _planRepo;
    private readonly ITeamEventRepository _teamEventRepo;
    private readonly ITeamAuthorizationService _authService;
    private readonly IMapper _mapper;
    private readonly ILogger<PracticePlansController> _logger;

    public PracticePlansController(IPracticePlanRepository planRepo, ITeamEventRepository teamEventRepo, ITeamAuthorizationService authService, IMapper mapper, ILogger<PracticePlansController> logger)
    {
        _planRepo = planRepo;
        _teamEventRepo = teamEventRepo;
        _authService = authService;
        _mapper = mapper;
        _logger = logger;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<PracticePlanSummaryDTO>>> GetPlans([FromQuery] int teamId)
    {
        try
        {
            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();

            if (!await _authService.IsTeamMember(teamId, userId))
                return Forbid();

            var isStaff = await _authService.CanManageDrills(teamId, userId);
            return Ok(await _planRepo.GetPlanSummaries(teamId, scheduledOnly: !isStaff));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving practice plans for team {TeamId}", teamId);
            return StatusCode(500, new { message = "An error occurred while retrieving practice plans" });
        }
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<PracticePlanDTO>> GetPlan(int id)
    {
        try
        {
            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();

            var plan = await _planRepo.GetPlan(id);
            if (plan == null)
                return NotFound($"Practice plan {id} not found");

            if (!await CanRead(plan, userId))
                return Forbid();

            return Ok(_mapper.Map<PracticePlanDTO>(plan));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving practice plan {PlanId}", id);
            return StatusCode(500, new { message = "An error occurred while retrieving the practice plan" });
        }
    }

    [HttpGet("event/{teamEventId}")]
    public async Task<ActionResult<PracticePlanDTO>> GetPlanForEvent(int teamEventId)
    {
        try
        {
            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();

            var teamEvent = await _teamEventRepo.GetByIdEvent(teamEventId);
            if (teamEvent == null)
                return NotFound($"Team event {teamEventId} not found");

            if (!await _authService.IsTeamMember(teamEvent.TeamId, userId))
                return Forbid();

            var plan = await _planRepo.GetPlanForEvent(teamEventId);
            if (plan == null)
                return NoContent();

            return Ok(_mapper.Map<PracticePlanDTO>(plan));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving practice plan for event {TeamEventId}", teamEventId);
            return StatusCode(500, new { message = "An error occurred while retrieving the practice plan" });
        }
    }

    [HttpPost("event/{teamEventId}")]
    public async Task<ActionResult<PracticePlanDTO>> AttachPlanToEvent(int teamEventId, [FromBody] AttachPracticePlanDTO attachDTO)
    {
        try
        {
            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();

            var teamEvent = await _teamEventRepo.GetByIdEvent(teamEventId);
            if (teamEvent == null)
                return NotFound($"Team event {teamEventId} not found");

            if (!await _authService.CanManageDrills(teamEvent.TeamId, userId)
                || !await _authService.CanManageSchedule(teamEvent.TeamId, userId))
                return Forbid();

            PracticePlan? source = null;
            if (attachDTO.SourcePlanId != null)
            {
                source = await _planRepo.GetPlan(attachDTO.SourcePlanId.Value);
                if (source == null || source.TeamId != teamEvent.TeamId)
                {
                    ModelState.AddModelError(nameof(attachDTO.SourcePlanId), "That plan doesn't belong to this event's team.");
                    return ValidationProblem(ModelState);
                }
            }

            var attached = await _planRepo.GetPlanForEvent(teamEventId) == null
                ? await _planRepo.AttachPlanToEvent(teamEvent, source)
                : null;
            if (attached == null)
                return Problem(
                    statusCode: StatusCodes.Status409Conflict,
                    title: "This event already has a plan",
                    detail: "This event already has a practice plan. Open it from the calendar instead.");

            return CreatedAtAction(nameof(GetPlan), new { id = attached.Id }, _mapper.Map<PracticePlanDTO>(attached));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error attaching a practice plan to event {TeamEventId}", teamEventId);
            return StatusCode(500, new { message = "An error occurred while adding the practice plan" });
        }
    }

    [HttpPost]
    public async Task<ActionResult<PracticePlanDTO>> CreatePlan([FromBody] CreatePracticePlanDTO planDTO)
    {
        try
        {
            if (!PassesPlanRules(planDTO))
                return ValidationProblem(ModelState);

            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();

            if (!await _authService.CanManageDrills(planDTO.TeamId, userId))
                return Forbid();

            var referenceProblem = await DescribeReferencesOutsideTeam(planDTO.TeamId, planDTO);
            if (referenceProblem != null)
                return referenceProblem;

            var created = await _planRepo.CreatePlan(planDTO.TeamId, planDTO.IsTemplate, planDTO);
            return CreatedAtAction(nameof(GetPlan), new { id = created.Id }, _mapper.Map<PracticePlanDTO>(created));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating practice plan for team {TeamId}", planDTO.TeamId);
            return StatusCode(500, new { message = "An error occurred while creating the practice plan" });
        }
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<PracticePlanDTO>> UpdatePlan(int id, [FromBody] SavePracticePlanDTO planDTO)
    {
        try
        {
            if (!PassesPlanRules(planDTO))
                return ValidationProblem(ModelState);

            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();

            var existing = await _planRepo.GetPlan(id);
            if (existing == null)
                return NotFound($"Practice plan {id} not found");

            if (!await _authService.CanManageDrills(existing.TeamId, userId))
                return Forbid();

            var referenceProblem = await DescribeReferencesOutsideTeam(existing.TeamId, planDTO);
            if (referenceProblem != null)
                return referenceProblem;

            var result = await _planRepo.ReplacePlan(id, planDTO);
            return result.Outcome switch
            {
                ReplacePlanOutcome.NotFound => NotFound($"Practice plan {id} not found"),
                ReplacePlanOutcome.Stale => Problem(
                    statusCode: StatusCodes.Status409Conflict,
                    title: "Someone else changed this plan",
                    detail: "Someone else saved this plan after you opened it. Reload it to see their changes."),
                _ => Ok(_mapper.Map<PracticePlanDTO>(result.Plan)),
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating practice plan {PlanId}", id);
            return StatusCode(500, new { message = "An error occurred while updating the practice plan" });
        }
    }

    [HttpDelete("{id}")]
    public async Task<ActionResult> DeletePlan(int id)
    {
        try
        {
            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();

            var existing = await _planRepo.GetPlan(id);
            if (existing == null)
                return NotFound($"Practice plan {id} not found");

            if (!await _authService.CanManageDrills(existing.TeamId, userId))
                return Forbid();

            await _planRepo.DeletePlan(id);
            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting practice plan {PlanId}", id);
            return StatusCode(500, new { message = "An error occurred while deleting the practice plan" });
        }
    }

    [HttpPost("{id}/copy")]
    public async Task<ActionResult<PracticePlanDTO>> CopyPlan(int id, [FromBody] CopyPracticePlanDTO copyDTO)
    {
        try
        {
            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();

            var source = await _planRepo.GetPlan(id);
            if (source == null)
                return NotFound($"Practice plan {id} not found");

            if (!await _authService.CanManageDrills(source.TeamId, userId))
                return Forbid();

            var copy = await _planRepo.CopyPlan(source, copyDTO.AsTemplate, copyDTO.Title);
            return CreatedAtAction(nameof(GetPlan), new { id = copy.Id }, _mapper.Map<PracticePlanDTO>(copy));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error copying practice plan {PlanId}", id);
            return StatusCode(500, new { message = "An error occurred while copying the practice plan" });
        }
    }

    [HttpPost("{id}/schedule")]
    public async Task<ActionResult<PracticePlanDTO>> SchedulePlan(int id, [FromBody] SchedulePracticePlanDTO scheduleDTO)
    {
        try
        {
            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();

            var source = await _planRepo.GetPlan(id);
            if (source == null)
                return NotFound($"Practice plan {id} not found");

            if (!await _authService.CanManageDrills(source.TeamId, userId)
                || !await _authService.CanManageSchedule(source.TeamId, userId))
                return Forbid();

            var start = scheduleDTO.Start!.Value;
            var end = scheduleDTO.End ?? start.AddMinutes(source.PlannedMinutes);
            if (end <= start)
            {
                ModelState.AddModelError(nameof(scheduleDTO.End), "End must be after Start");
                return ValidationProblem(ModelState);
            }

            var newEvent = new TeamEvent
            {
                Title = string.IsNullOrWhiteSpace(scheduleDTO.Title) ? source.Title : scheduleDTO.Title.Trim(),
                Description = scheduleDTO.Description ?? source.Focus,
                Start = start,
                End = end,
                TeamId = source.TeamId,
                EventId = PracticeEventTypeId,
            };

            var scheduled = await _planRepo.SchedulePlan(source, newEvent);
            return CreatedAtAction(nameof(GetPlan), new { id = scheduled.Id }, _mapper.Map<PracticePlanDTO>(scheduled));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error scheduling practice plan {PlanId}", id);
            return StatusCode(500, new { message = "An error occurred while scheduling the practice plan" });
        }
    }

    private async Task<bool> CanRead(PracticePlan plan, string userId)
    {
        if (await _authService.CanManageDrills(plan.TeamId, userId))
            return true;
        return plan.TeamEventId != null && await _authService.IsTeamMember(plan.TeamId, userId);
    }

    private bool PassesPlanRules(SavePracticePlanDTO planDTO)
    {
        for (var index = 0; index < planDTO.Items.Count; index++)
        {
            var item = planDTO.Items[index];
            var hasDrill = item.DrillId != null;
            var hasCustomTitle = !string.IsNullOrWhiteSpace(item.CustomTitle);
            if (hasDrill == hasCustomTitle)
                ModelState.AddModelError($"Items[{index}]", "A block needs either a DrillId or a CustomTitle, not both");

            if (item.Groups.Any(g => string.IsNullOrWhiteSpace(g.Name)))
                ModelState.AddModelError($"Items[{index}].Groups", "Every group needs a name");

            var playersInSeveralGroups = item.Groups
                .SelectMany(g => g.PlayerIds.Distinct())
                .GroupBy(playerId => playerId)
                .Where(g => g.Count() > 1)
                .Select(g => g.Key)
                .ToList();
            if (playersInSeveralGroups.Count > 0)
                ModelState.AddModelError($"Items[{index}].Groups", $"These players are in more than one group: {string.Join(", ", playersInSeveralGroups)}");
        }

        return ModelState.IsValid;
    }

    private async Task<ActionResult?> DescribeReferencesOutsideTeam(int teamId, SavePracticePlanDTO planDTO)
    {
        var problems = await _planRepo.FindReferencesOutsideTeam(teamId, planDTO);
        if (!problems.Any)
            return null;

        var details = new List<string>();
        if (problems.DrillIds.Count > 0)
            details.Add($"drills {string.Join(", ", problems.DrillIds)}");
        if (problems.FormationIds.Count > 0)
            details.Add($"formations {string.Join(", ", problems.FormationIds)}");
        if (problems.PlayerIds.Count > 0)
            details.Add($"players {string.Join(", ", problems.PlayerIds)}");

        return Problem(
            detail: $"These don't exist or don't belong to this team: {string.Join("; ", details)}",
            statusCode: StatusCodes.Status400BadRequest);
    }
}
