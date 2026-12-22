using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PulsePitch.Data;
using PulsePitch.Models;
using PulsePitch.DTO;
using PulsePitch.Interfaces;
using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using PulsePitch.Extensions;

namespace PulsePitch.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class MatchRequestController : ControllerBase
{
    private readonly PulsePitchDbContext _context;
    private readonly IMatchRequestRepository _MatchRequestRepo;
    private readonly IMapper _mapper;
    private readonly ILogger<MatchRequestController> _logger;
    private readonly ITeamAuthorizationService _authService;

    public MatchRequestController(PulsePitchDbContext context, IMatchRequestRepository MatchRequestsRepo, IMapper mapper, ILogger<MatchRequestController> logger, ITeamAuthorizationService authService)
    {
        _authService = authService;
        _context = context;
        _MatchRequestRepo = MatchRequestsRepo;
        _mapper = mapper;
        _logger = logger;
    }


    private Task<int?> FindTeamManagerProfileId(int teamId) =>
        _context.PlayerTeams
            .AsNoTracking()
            .Where(pt => pt.TeamId == teamId && pt.Role == "Manager" && (pt.Status == null || pt.Status == "accepted"))
            .OrderBy(pt => pt.Id)
            .Select(pt => (int?)pt.PlayerId)
            .FirstOrDefaultAsync();

    [HttpGet("user/{userid}")]
    public async Task<ActionResult<IEnumerable<MatchRequestDTO>>> GetMatchRequestsByUserId(int userid)
    {
        try
        {
            var matchRequests = await _MatchRequestRepo.GetAllMatchRequestByUserId(userid);
            var matchRequestsDtos = _mapper.Map<List<MatchRequestDTO>>(matchRequests);
            return Ok(matchRequestsDtos);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving match requests for user {UserId}", userid);
            return StatusCode(500, new { message = "An error occurred while retrieving match requests" });
        }
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<IEnumerable<MatchRequestDTO>>> GetAllMatchRequestsById(int id)
    {
        try
        {
            var matchRequests = await _MatchRequestRepo.GetAllMatchRequestById(id);
            var matchRequestsDtos = _mapper.Map<List<MatchRequestDTO>>(matchRequests);
            return Ok(matchRequestsDtos);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving match request {MatchRequestId}", id);
            return StatusCode(500, new { message = "An error occurred while retrieving match request" });
        }
    }

    [HttpPost]
    public async Task<ActionResult<MatchRequestDTO>> CreateMatchRequest([FromBody] CreateMatchRequestDTO matchRequest)
    {
        try
        {
            if (matchRequest == null)
            {
                return BadRequest("Match request data is required");
            }

            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();
            if (!await _authService.CanManageSchedule(matchRequest.HomeTeamId, userId))
                return Forbid();
            var senderProfileId = await _authService.GetUserProfileId(userId);
            if (senderProfileId == null)
                return Unauthorized();

            int? receiverProfileId;
            if (string.IsNullOrEmpty(matchRequest.RecieverId))
            {
                receiverProfileId = await FindTeamManagerProfileId(matchRequest.AwayTeamId);
                if (receiverProfileId == null)
                    return BadRequest(new { message = "The other team has no manager to receive the request" });
            }
            else
            {
                UserProfile receiverProfile = await _context.UserProfiles.FirstOrDefaultAsync(p => p.IdentityUserId == matchRequest.RecieverId);
                if (receiverProfile == null)
                {
                    return NotFound("Receiver profile not found");
                }
                receiverProfileId = receiverProfile.Id;
            }

            MatchRequest matchRequestEntity = new MatchRequest
            {
                ProposedDate = matchRequest.ProposedDate,
                Message = matchRequest.Message,
                HomeTeamId = matchRequest.HomeTeamId,
                SenderId = senderProfileId.Value,
                AwayTeamId = matchRequest.AwayTeamId,
                RecieverId = receiverProfileId.Value,
                Status = matchRequest.Status
            };

            var createdMatchRequest = await _MatchRequestRepo.CreateMatchRequest(matchRequestEntity);
            if (createdMatchRequest == null)
            {
                return BadRequest("Invalid data provided");
            }

            var matchRequestDto = _mapper.Map<MatchRequestDTO>(createdMatchRequest);
            return Ok(matchRequestDto);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating match request");
            return StatusCode(500, new { message = "An error occurred while creating match request" });
        }
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<MatchRequestDTO>> EditMatchRequest(int id, [FromBody] MatchRequestDTO matchRequest)
    {
        try
        {
            if (matchRequest == null)
            {
                return BadRequest("Match request data is required");
            }

            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();
            var existing = await _context.MatchRequest.AsNoTracking().FirstOrDefaultAsync(m => m.Id == id);
            if (existing == null)
                return NotFound();
            if (!await _authService.CanManageSchedule(existing.HomeTeamId, userId))
                return Forbid();

            var matchRequests = await _MatchRequestRepo.EditMatchRequest(id, matchRequest);
            var matchRequestsDtos = _mapper.Map<MatchRequestDTO>(matchRequests);
            return Ok(matchRequestsDtos);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error editing match request {MatchRequestId}", id);
            return StatusCode(500, new { message = "An error occurred while editing match request" });
        }
    }

    [HttpPut("match/{matchid}")]
    public async Task<ActionResult<MatchRequestDTO>> ResponseMatchRequest(int matchid, MatchResponseDTO response)
    {
        try
        {
            if (response == null)
            {
                return BadRequest("Response data is required");
            }
            if (response.Status != "accepted" && response.Status != "rejected")
                return BadRequest(new { message = "Status must be \"accepted\" or \"rejected\"." });

            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();
            var existing = await _context.MatchRequest.AsNoTracking().FirstOrDefaultAsync(m => m.Id == matchid);
            if (existing == null)
                return NotFound();
            if (!await _authService.CanManageSchedule(existing.AwayTeamId, userId))
                return Forbid();
            var isStillPending = string.IsNullOrEmpty(existing.Status) || existing.Status == "pending";
            if (!isStillPending)
                return Conflict(new { message = $"This request was already {existing.Status}." });

            var matchRequests = await _MatchRequestRepo.ResponseMatchRequest(matchid, response);
            if (matchRequests == null)
                return Conflict(new { message = "The match for this request no longer exists, so it can't be accepted." });
            var matchRequestsDtos = _mapper.Map<MatchRequestDTO>(matchRequests);
            return Ok(matchRequestsDtos);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error responding to match request {MatchRequestId}", matchid);
            return StatusCode(500, new { message = "An error occurred while responding to match request" });
        }
    }

    [HttpDelete("{id}")]
    public async Task<ActionResult<MatchRequestDTO>> DeleteMatchRequestById(int id)
    {
        try
        {
            var userId = User.GetIdentityUserId();
            if (userId == null)
                return Unauthorized();
            var existing = await _context.MatchRequest.AsNoTracking().FirstOrDefaultAsync(m => m.Id == id);
            if (existing == null)
                return NotFound();
            var profileId = await _authService.GetUserProfileId(userId);
            var isParty = existing.SenderId == profileId || existing.RecieverId == profileId;
            if (!isParty && !await _authService.IsAdmin(userId))
                return Forbid();

            await _MatchRequestRepo.DeleteMatchRequestById(id);
            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting match request {MatchRequestId}", id);
            return StatusCode(500, new { message = "An error occurred while deleting match request" });
        }
    }
}