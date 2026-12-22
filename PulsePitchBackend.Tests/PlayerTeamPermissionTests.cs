using System.Net;
using System.Net.Http.Json;
using PulsePitchBackend.Tests.Infrastructure;

namespace PulsePitchBackend.Tests;

[Collection(ApiCollection.Name)]
public class PlayerTeamPermissionTests
{
    private readonly ApiFactory _api;

    public PlayerTeamPermissionTests(ApiFactory api)
    {
        _api = api;
    }

    [Fact]
    public async Task Creating_or_editing_memberships_directly_is_not_allowed()
    {
        var teamId = await _api.CreateTeamAsync();
        var user = await _api.CreateUserAsync("User");
        var membershipId = await _api.AddMembershipAsync(teamId, user, "Player");
        var client = _api.ClientFor(user);
        var selfPromotion = new { playerId = user.ProfileId, teamId, role = "Manager" };

        var createResponse = await client.PostAsJsonAsync("/api/PlayerTeam", selfPromotion);
        var editResponse = await client.PatchAsJsonAsync($"/api/PlayerTeam/{membershipId}", selfPromotion);

        Assert.Equal(HttpStatusCode.MethodNotAllowed, createResponse.StatusCode);
        Assert.Equal(HttpStatusCode.MethodNotAllowed, editResponse.StatusCode);
    }

    [Fact]
    public async Task Player_cannot_remove_a_teammate()
    {
        var teamId = await _api.CreateTeamAsync();
        var player = await _api.CreateUserAsync("Player");
        var teammate = await _api.CreateUserAsync("Teammate");
        await _api.AddMembershipAsync(teamId, player, "Player");
        var teammateMembershipId = await _api.AddMembershipAsync(teamId, teammate, "Player");

        var response = await _api.ClientFor(player).DeleteAsync($"/api/PlayerTeam/{teammateMembershipId}");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Coach_cannot_remove_members_because_only_managers_manage_the_roster()
    {
        var teamId = await _api.CreateTeamAsync();
        var coach = await _api.CreateUserAsync("Coach");
        var player = await _api.CreateUserAsync("Player");
        await _api.AddMembershipAsync(teamId, coach, "Coach");
        var playerMembershipId = await _api.AddMembershipAsync(teamId, player, "Player");

        var response = await _api.ClientFor(coach).DeleteAsync($"/api/PlayerTeam/{playerMembershipId}");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Manager_can_remove_a_member()
    {
        var teamId = await _api.CreateTeamAsync();
        var manager = await _api.CreateUserAsync("Manager");
        var player = await _api.CreateUserAsync("Player");
        await _api.AddMembershipAsync(teamId, manager, "Manager");
        var playerMembershipId = await _api.AddMembershipAsync(teamId, player, "Player");

        var response = await _api.ClientFor(manager).DeleteAsync($"/api/PlayerTeam/{playerMembershipId}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task Member_can_leave_a_team()
    {
        var teamId = await _api.CreateTeamAsync();
        var player = await _api.CreateUserAsync("Player");
        var membershipId = await _api.AddMembershipAsync(teamId, player, "Player");

        var response = await _api.ClientFor(player).DeleteAsync($"/api/PlayerTeam/{membershipId}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task Manager_of_another_team_cannot_remove_a_member()
    {
        var teamId = await _api.CreateTeamAsync();
        var otherTeamId = await _api.CreateTeamAsync();
        var otherManager = await _api.CreateUserAsync("OtherManager");
        var player = await _api.CreateUserAsync("Player");
        await _api.AddMembershipAsync(otherTeamId, otherManager, "Manager");
        var playerMembershipId = await _api.AddMembershipAsync(teamId, player, "Player");

        var response = await _api.ClientFor(otherManager).DeleteAsync($"/api/PlayerTeam/{playerMembershipId}");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }
}
