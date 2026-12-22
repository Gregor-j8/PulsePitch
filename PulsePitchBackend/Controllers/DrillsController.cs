using System.Security.Claims;
using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PulsePitch.DTO;
using PulsePitch.Interfaces;
using PulsePitch.Models;

namespace PulsePitch.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class DrillsController : ControllerBase
{
    private readonly IDrillRepository _drillRepo;
    private readonly ITeamEventRepository _teamEventRepo;
    private readonly ITeamAuthorizationService _authService;
    private readonly IMapper _mapper;
    private readonly ILogger<DrillsController> _logger;

    public DrillsController(IDrillRepository drillRepo, ITeamEventRepository teamEventRepo, ITeamAuthorizationService authService, IMapper mapper, ILogger<DrillsController> logger)
    {
        _drillRepo = drillRepo;
        _teamEventRepo = teamEventRepo;
        _authService = authService;
        _mapper = mapper;
        _logger = logger;
    }

    [HttpGet("categories")]
    public ActionResult<IEnumerable<string>> GetCategories()
    {
        return Ok(DrillCategories.All);
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<DrillDTO>>> GetDrills([FromQuery] int? teamId, [FromQuery] string? category, [FromQuery] string? search)
    {
        try
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userId == null)
                return Unauthorized();

            if (teamId != null && !await _authService.IsTeamMember(teamId.Value, userId))
                return Forbid();

            var drills = await _drillRepo.GetDrills(teamId, category, search);
            return Ok(_mapper.Map<List<DrillDTO>>(drills));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving drills for team {TeamId}", teamId);
            return StatusCode(500, new { message = "An error occurred while retrieving drills" });
        }
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<DrillDTO>> GetDrillById(int id)
    {
        try
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userId == null)
                return Unauthorized();

            var drill = await _drillRepo.GetDrillById(id);
            if (drill == null)
                return NotFound($"Drill {id} not found");

            if (drill.TeamId != null && !await _authService.IsTeamMember(drill.TeamId.Value, userId))
                return Forbid();

            return Ok(_mapper.Map<DrillDTO>(drill));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving drill {DrillId}", id);
            return StatusCode(500, new { message = "An error occurred while retrieving the drill" });
        }
    }

    [HttpPost]
    public async Task<ActionResult<DrillDTO>> CreateDrill([FromBody] UpsertDrillDTO drillDTO)
    {
        try
        {
            if (!PassesDrillRules(drillDTO))
                return ValidationProblem(ModelState);

            FillMissingText(drillDTO);

            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userId == null)
                return Unauthorized();

            if (!await _authService.CanManageDrills(drillDTO.TeamId, userId))
                return Forbid();

            var drill = _mapper.Map<Drill>(drillDTO);
            var created = await _drillRepo.CreateDrill(drill);
            return CreatedAtAction(nameof(GetDrillById), new { id = created.Id }, _mapper.Map<DrillDTO>(created));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating drill for team {TeamId}", drillDTO.TeamId);
            return StatusCode(500, new { message = "An error occurred while creating the drill" });
        }
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<DrillDTO>> UpdateDrill(int id, [FromBody] UpsertDrillDTO drillDTO)
    {
        try
        {
            if (!PassesDrillRules(drillDTO))
                return ValidationProblem(ModelState);

            FillMissingText(drillDTO);

            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userId == null)
                return Unauthorized();

            var drill = await _drillRepo.GetDrillById(id);
            if (drill == null)
                return NotFound($"Drill {id} not found");

            if (drill.TeamId == null)
                return Problem(detail: "Starter drills can't be edited", statusCode: StatusCodes.Status400BadRequest);

            if (!await _authService.CanManageDrills(drill.TeamId.Value, userId))
                return Forbid();

            var updated = await _drillRepo.UpdateDrill(id, drillDTO);
            return Ok(_mapper.Map<DrillDTO>(updated));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating drill {DrillId}", id);
            return StatusCode(500, new { message = "An error occurred while updating the drill" });
        }
    }

    [HttpDelete("{id}")]
    public async Task<ActionResult> DeleteDrill(int id)
    {
        try
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userId == null)
                return Unauthorized();

            var drill = await _drillRepo.GetDrillById(id);
            if (drill == null)
                return NotFound($"Drill {id} not found");

            if (drill.TeamId == null)
                return Problem(detail: "Starter drills can't be deleted", statusCode: StatusCodes.Status400BadRequest);

            if (!await _authService.CanManageDrills(drill.TeamId.Value, userId))
                return Forbid();

            await _drillRepo.DeleteDrill(id);
            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting drill {DrillId}", id);
            return StatusCode(500, new { message = "An error occurred while deleting the drill" });
        }
    }

    [HttpGet("session/{teamEventId}")]
    public async Task<ActionResult<IEnumerable<SessionPlanItemDTO>>> GetSessionPlan(int teamEventId)
    {
        try
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userId == null)
                return Unauthorized();

            var teamEvent = await _teamEventRepo.GetByIdEvent(teamEventId);
            if (teamEvent == null)
                return NotFound($"Team event {teamEventId} not found");

            if (!await _authService.IsTeamMember(teamEvent.TeamId, userId))
                return Forbid();

            var plan = await _drillRepo.GetSessionPlan(teamEventId);
            return Ok(_mapper.Map<List<SessionPlanItemDTO>>(plan));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving session plan for event {TeamEventId}", teamEventId);
            return StatusCode(500, new { message = "An error occurred while retrieving the session plan" });
        }
    }

    [HttpPut("session/{teamEventId}")]
    public async Task<ActionResult<IEnumerable<SessionPlanItemDTO>>> SaveSessionPlan(int teamEventId, [FromBody] SaveSessionPlanDTO planDTO)
    {
        try
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userId == null)
                return Unauthorized();

            var teamEvent = await _teamEventRepo.GetByIdEvent(teamEventId);
            if (teamEvent == null)
                return NotFound($"Team event {teamEventId} not found");

            if (!await _authService.CanManageDrills(teamEvent.TeamId, userId))
                return Forbid();

            var requestedIds = planDTO.Items.Select(item => item.DrillId).ToList();
            var foundDrills = await _drillRepo.GetDrillsByIds(requestedIds);
            var usableIds = foundDrills
                .Where(d => d.TeamId == null || d.TeamId == teamEvent.TeamId)
                .Select(d => d.Id)
                .ToHashSet();

            var unusableIds = requestedIds.Where(id => !usableIds.Contains(id)).Distinct().ToList();
            if (unusableIds.Count > 0)
                return Problem(detail: $"These drills don't exist or belong to another team: {string.Join(", ", unusableIds)}", statusCode: StatusCodes.Status400BadRequest);

            var plan = await _drillRepo.ReplaceSessionPlan(teamEventId, planDTO.Items);
            return Ok(_mapper.Map<List<SessionPlanItemDTO>>(plan));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error saving session plan for event {TeamEventId}", teamEventId);
            return StatusCode(500, new { message = "An error occurred while saving the session plan" });
        }
    }

    private bool PassesDrillRules(UpsertDrillDTO drillDTO)
    {
        if (!DrillCategories.All.Contains(drillDTO.Category))
            ModelState.AddModelError(nameof(drillDTO.Category), $"Category must be one of: {string.Join(", ", DrillCategories.All)}");

        if (drillDTO.MaxPlayers != null && drillDTO.MaxPlayers < drillDTO.MinPlayers)
            ModelState.AddModelError(nameof(drillDTO.MaxPlayers), "MaxPlayers can't be less than MinPlayers");

        if (drillDTO.VideoUrl != null
            && !drillDTO.VideoUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
            && !drillDTO.VideoUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
            ModelState.AddModelError(nameof(drillDTO.VideoUrl), "VideoUrl must start with http:// or https://");

        return ModelState.IsValid;
    }

    private static void FillMissingText(UpsertDrillDTO drillDTO)
    {
        drillDTO.Setup ??= string.Empty;
        drillDTO.CoachingPoints ??= string.Empty;
        drillDTO.Equipment ??= string.Empty;
    }
}
