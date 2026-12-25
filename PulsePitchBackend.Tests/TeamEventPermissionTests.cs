using System.Net;
using System.Net.Http.Json;
using PulsePitch.DTO;
using PulsePitchBackend.Tests.Infrastructure;

namespace PulsePitchBackend.Tests;

[Collection(ApiCollection.Name)]
public class TeamEventPermissionTests
{
    private readonly ApiFactory _api;

    public TeamEventPermissionTests(ApiFactory api)
    {
        _api = api;
    }

    [Fact]
    public async Task Member_can_read_their_teams_event()
    {
        var teamId = await _api.CreateTeamAsync();
        var player = await _api.CreateUserAsync("Player");
        await _api.AddMembershipAsync(teamId, player, "Player");
        var eventId = await _api.CreateTeamEventAsync(teamId);

        var response = await _api.ClientFor(player).GetAsync($"/api/event/{eventId}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Event_without_a_plan_answers_no_content()
    {
        var teamId = await _api.CreateTeamAsync();
        var player = await _api.CreateUserAsync("Player");
        await _api.AddMembershipAsync(teamId, player, "Player");
        var eventId = await _api.CreateTeamEventAsync(teamId);

        var response = await _api.ClientFor(player).GetAsync($"/api/practiceplans/event/{eventId}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task Outsider_cannot_read_a_teams_event()
    {
        var teamId = await _api.CreateTeamAsync();
        var outsider = await _api.CreateUserAsync("Outsider");
        var eventId = await _api.CreateTeamEventAsync(teamId);

        var response = await _api.ClientFor(outsider).GetAsync($"/api/event/{eventId}");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task User_cannot_list_another_users_events()
    {
        var teamId = await _api.CreateTeamAsync();
        var player = await _api.CreateUserAsync("Player");
        var snooper = await _api.CreateUserAsync("Snooper");
        await _api.AddMembershipAsync(teamId, player, "Player");
        await _api.CreateTeamEventAsync(teamId);

        var response = await _api.ClientFor(snooper).GetAsync($"/api/event/user/{player.ProfileId}");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Pending_join_request_does_not_show_the_teams_events()
    {
        var joinedTeamId = await _api.CreateTeamAsync();
        var requestedTeamId = await _api.CreateTeamAsync();
        var player = await _api.CreateUserAsync("Player");
        await _api.AddMembershipAsync(joinedTeamId, player, "Player");
        await _api.AddMembershipAsync(requestedTeamId, player, "Player", status: "pending");
        var joinedEventId = await _api.CreateTeamEventAsync(joinedTeamId);
        await _api.CreateTeamEventAsync(requestedTeamId);

        var events = await _api.ClientFor(player).GetFromJsonAsync<List<TeamEventDTO>>($"/api/event/user/{player.ProfileId}");

        Assert.Equal(new[] { joinedEventId }, events!.Select(e => e.Id));
    }
}
