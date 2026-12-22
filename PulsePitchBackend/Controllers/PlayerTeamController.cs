using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PulsePitch.Data;
using PulsePitch.Models;
using PulsePitch.DTO;
using PulsePitch.Interfaces;
using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;

namespace PulsePitch.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class PlayerTeamController : ControllerBase
{
    private readonly PulsePitchDbContext _context;
    private readonly IPlayerTeamRepository _playerTeamRepo;
    private readonly IMapper _mapper;
    private readonly ILogger<PlayerTeamController> _logger;
    private readonly ITeamAuthorizationService _authService;

    public PlayerTeamController(PulsePitchDbContext context, IPlayerTeamRepository playerTeamRepo, IMapper mapper, ILogger<PlayerTeamController> logger, ITeamAuthorizationService authService)
    {
        _context = context;
        _playerTeamRepo = playerTeamRepo;
        _mapper = mapper;
        _logger = logger;
        _authService = authService;
    }

    [HttpGet]
    [ResponseCache(Duration = 300)]
    public async Task<ActionResult<IEnumerable<PlayerTeamDTO>>> GetAllTeams()
    {
        try
        {
            var playerTeams = await _playerTeamRepo.GetAllPlayerTeams();
            var playerTeamsDtos = _mapper.Map<List<PlayerTeamDTO>>(playerTeams);
            return Ok(playerTeamsDtos);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving all player teams");
            return StatusCode(500, new { message = "An error occurred while retrieving player teams" });
        }
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<IEnumerable<PlayerTeamDTO>>> GetTeamsById(int id)
    {
        try
        {
            var Playerteam = await _playerTeamRepo.GetByIdPlayerTeams(id);
            if (Playerteam == null)
                return NotFound($"Player team {id} not found");

            var playerTeamsDto = _mapper.Map<List<PlayerTeamDTO>>(Playerteam);
            return Ok(playerTeamsDto);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving player team {Id}", id);
            return StatusCode(500, new { message = "An error occurred while retrieving player team" });
        }
    }

    [HttpDelete("{id}")]
    public async Task<ActionResult<PlayerTeamDTO>> DeleteTeams(int id)
    {
        try
        {
            var identityUserId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (identityUserId == null)
                return Unauthorized();

            var membership = await _context.PlayerTeams.AsNoTracking().FirstOrDefaultAsync(pt => pt.Id == id);
            if (membership == null)
                return NotFound($"Player team {id} not found");

            var callerProfileId = await _context.UserProfiles
                .Where(up => up.IdentityUserId == identityUserId)
                .Select(up => (int?)up.Id)
                .FirstOrDefaultAsync();

            var isRemovingSelf = callerProfileId == membership.PlayerId;
            if (!isRemovingSelf && !await _authService.CanManageRoster(membership.TeamId, identityUserId))
                return Forbid();

            await _playerTeamRepo.DeletePlayerTeams(id);
            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting player team {Id}", id);
            return StatusCode(500, new { message = "An error occurred while deleting player team" });
        }
    }

    [HttpGet("player/{id}")]
    public async Task<ActionResult<List<GetTeamsByPlayerIdDTO>>> GetTeamsByPlayerId(int id)
    {
        try
        {
            List<PlayerTeam> teams = await _playerTeamRepo.GetTeamsByPlayerId(id);
            if (teams.Count == 0)
                return NotFound($"No teams found for player {id}");

            List<GetTeamsByPlayerIdDTO> teamsDto = _mapper.Map<List<GetTeamsByPlayerIdDTO>>(teams);
            return Ok(teamsDto);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving teams for player {PlayerId}", id);
            return StatusCode(500, new { message = "An error occurred while retrieving player's teams" });
        }
    }
}