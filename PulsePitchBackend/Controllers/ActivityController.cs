using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PulsePitch.Data;
using PulsePitch.DTO;
using PulsePitch.Interfaces;

namespace PulsePitch.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class ActivityController : ControllerBase
{
    private const int FeedSize = 20;

    private readonly PulsePitchDbContext _context;
    private readonly IActivityRepository _activityRepo;
    private readonly ILogger<ActivityController> _logger;

    public ActivityController(PulsePitchDbContext context, IActivityRepository activityRepo, ILogger<ActivityController> logger)
    {
        _context = context;
        _activityRepo = activityRepo;
        _logger = logger;
    }

    [HttpGet]
    public async Task<ActionResult<List<ActivityItemDTO>>> GetMyActivity()
    {
        try
        {
            var identityUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var profile = await _context.UserProfiles.SingleOrDefaultAsync(p => p.IdentityUserId == identityUserId);
            if (profile == null)
            {
                return NotFound(new { message = "User profile not found" });
            }

            var activity = await _activityRepo.GetActivityForUser(profile.Id, FeedSize);
            return Ok(activity);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving activity feed");
            return StatusCode(500, new { message = "An error occurred while retrieving activity" });
        }
    }
}
