using System.Linq.Expressions;
using PulsePitch.Models;

namespace PulsePitch.Extensions;

public static class PlayerTeamMembershipExtensions
{
    public const string AcceptedStatus = "accepted";

    private static readonly Expression<Func<PlayerTeam, bool>> IsActiveMembership =
        pt => pt.Status == null || pt.Status == AcceptedStatus;

    private static readonly Func<PlayerTeam, bool> IsActiveMembershipCompiled = IsActiveMembership.Compile();

    public static IQueryable<PlayerTeam> WhereActive(this IQueryable<PlayerTeam> memberships) =>
        memberships.Where(IsActiveMembership);

    public static bool IsActive(this PlayerTeam membership) => IsActiveMembershipCompiled(membership);
}
