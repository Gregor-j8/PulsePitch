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
public class DrillsController : ControllerBase
{
    private readonly IDrillRepository _drillRepo;
    private readonly ITeamAuthorizationService _authService;
    private readonly IMapper _mapper;
    private readonly ILogger<DrillsController> _logger;

    public DrillsController(IDrillRepository drillRepo, ITeamAuthorizationService authService, IMapper mapper, ILogger<DrillsController> logger)
    {
        _drillRepo = drillRepo;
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
            var userId = User.GetIdentityUserId();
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
            var userId = User.GetIdentityUserId();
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

            var userId = User.GetIdentityUserId();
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

            var userId = User.GetIdentityUserId();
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
            var userId = User.GetIdentityUserId();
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
