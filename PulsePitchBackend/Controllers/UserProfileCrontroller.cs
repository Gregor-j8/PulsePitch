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
public class UserProfileController : ControllerBase
{
    private readonly PulsePitchDbContext _context;
    private readonly IUserProfileRepository _UserProfileRepo;
    private readonly IMapper _mapper;
    private readonly ILogger<UserProfileController> _logger;
    private readonly ITeamAuthorizationService _authService;

    private const int MinSearchLength = 2;
    private const int MaxSearchResults = 10;
    private const string LikeEscape = @"\";

    public UserProfileController(PulsePitchDbContext context, IUserProfileRepository UserProfileRepo, IMapper mapper, ILogger<UserProfileController> logger, ITeamAuthorizationService authService)
    {
        _context = context;
        _UserProfileRepo = UserProfileRepo;
        _mapper = mapper;
        _logger = logger;
        _authService = authService;
    }


    private async Task<bool> IsSelfOrAdmin(int profileId)
    {
        var userId = User.GetIdentityUserId();
        if (userId == null) return false;
        return await _authService.GetUserProfileId(userId) == profileId || await _authService.IsAdmin(userId);
    }

    [HttpGet("search")]
    public async Task<ActionResult<List<UserProfileSummaryDTO>>> SearchUserProfiles([FromQuery] string q)
    {
        try
        {
            var term = q?.Trim() ?? "";
            if (term.Length < MinSearchLength)
                return Ok(new List<UserProfileSummaryDTO>());

            var escapedTerm = term.Replace(LikeEscape, LikeEscape + LikeEscape).Replace("%", LikeEscape + "%").Replace("_", LikeEscape + "_");
            var pattern = $"%{escapedTerm}%";
            var matches = await _context.UserProfiles
                .AsNoTracking()
                .Where(up => EF.Functions.ILike(up.FirstName + " " + up.LastName, pattern, LikeEscape))
                .OrderBy(up => up.FirstName).ThenBy(up => up.LastName)
                .Take(MaxSearchResults)
                .Select(up => new UserProfileSummaryDTO { Id = up.Id, FirstName = up.FirstName, LastName = up.LastName })
                .ToListAsync();

            return Ok(matches);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error searching user profiles");
            return StatusCode(500, new { message = "An error occurred while searching user profiles" });
        }
    }

    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<UserProfileDTO>> GetUserProfiles()
    {
        try
        {
            var userProfile = await _UserProfileRepo.GetUserProfile();
            var userProfileDTO = _mapper.Map<List<UserProfileDTO>>(userProfile);
            return Ok(userProfileDTO);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving all user profiles");
            return StatusCode(500, new { message = "An error occurred while retrieving user profiles" });
        }
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<UserProfileDTO>> GetByIdUserProfile(int id)
    {
        try
        {
            var userProfile = await _UserProfileRepo.GetByIdUserProfile(id);
            if (userProfile == null)
                return NotFound($"User profile {id} not found");

            var userProfileDTO = _mapper.Map<UserProfileDTO>(userProfile);
            return Ok(userProfileDTO);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving user profile {Id}", id);
            return StatusCode(500, new { message = "An error occurred while retrieving user profile" });
        }
    }

    [HttpPatch("{id}")]
    public async Task<ActionResult<UserProfileDTO>> UpdateUserProfile([FromBody] UserProfile UserProfile, int id)
    {
        try
        {
            if (UserProfile == null)
                return BadRequest("User profile data is required");
            if (!await IsSelfOrAdmin(id))
                return Forbid();

            var userProfile = await _UserProfileRepo.UpdateUserProfile(id, UserProfile);
            var userProfileDTO = _mapper.Map<UserProfileDTO>(userProfile);
            return Ok(userProfileDTO);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating user profile {Id}", id);
            return StatusCode(500, new { message = "An error occurred while updating user profile" });
        }
    }

    [HttpDelete("{id}")]
    public async Task<ActionResult<UserProfile>> DeleteUserProfile(int id)
    {
        try
        {
            if (!await IsSelfOrAdmin(id))
                return Forbid();

            await _UserProfileRepo.DeleteUserProfile(id);
            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting user profile {Id}", id);
            return StatusCode(500, new { message = "An error occurred while deleting user profile" });
        }
    }
}