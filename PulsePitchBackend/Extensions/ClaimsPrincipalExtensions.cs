using System.Security.Claims;

namespace PulsePitch.Extensions;

public static class ClaimsPrincipalExtensions
{
    public static string GetIdentityUserId(this ClaimsPrincipal user) =>
        user.FindFirst(ClaimTypes.NameIdentifier)?.Value;
}
