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
    public async Task Coach_attaches_a_blank_plan_sized_to_the_event()
    {
        var (teamId, coach, _) = await CreateTeamWithCoachAndPlayerAsync();
        var eventId = await _api.CreateTeamEventAsync(teamId);

        var response = await _api.ClientFor(coach).PostAsJsonAsync($"/api/practiceplans/event/{eventId}", new AttachPracticePlanDTO());
        var plan = (await response.Content.ReadFromJsonAsync<PracticePlanDTO>())!;

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal(eventId, plan.TeamEventId);
        Assert.Equal("Practice", plan.Title);
        Assert.Equal(120, plan.PlannedMinutes);
        Assert.Empty(plan.Items);
    }

    [Fact]
    public async Task Coach_attaches_a_copy_of_a_template_and_the_template_stays_unscheduled()
    {
        var (teamId, coach, _) = await CreateTeamWithCoachAndPlayerAsync();
        var eventId = await _api.CreateTeamEventAsync(teamId);
        var client = _api.ClientFor(coach);
        var template = await CreateTemplateAsync(client, teamId);

        var response = await client.PostAsJsonAsync($"/api/practiceplans/event/{eventId}", new AttachPracticePlanDTO { SourcePlanId = template.Id });
        var attached = (await response.Content.ReadFromJsonAsync<PracticePlanDTO>())!;
        var templateAfter = await client.GetFromJsonAsync<PracticePlanDTO>($"/api/practiceplans/{template.Id}");

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.NotEqual(template.Id, attached.Id);
        Assert.False(attached.IsTemplate);
        Assert.Equal("Water break", Assert.Single(attached.Items).CustomTitle);
        Assert.True(templateAfter!.IsTemplate);
        Assert.Null(templateAfter.TeamEventId);
    }

    [Fact]
    public async Task Event_that_already_has_a_plan_rejects_a_second_one()
    {
        var (teamId, coach, _) = await CreateTeamWithCoachAndPlayerAsync();
        var eventId = await _api.CreateTeamEventAsync(teamId);
        var client = _api.ClientFor(coach);

        var first = await client.PostAsJsonAsync($"/api/practiceplans/event/{eventId}", new AttachPracticePlanDTO());
        var second = await client.PostAsJsonAsync($"/api/practiceplans/event/{eventId}", new AttachPracticePlanDTO());

        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [Fact]
    public async Task Player_cannot_attach_a_plan()
    {
        var (teamId, _, player) = await CreateTeamWithCoachAndPlayerAsync();
        var eventId = await _api.CreateTeamEventAsync(teamId);

        var response = await _api.ClientFor(player).PostAsJsonAsync($"/api/practiceplans/event/{eventId}", new AttachPracticePlanDTO());

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Plan_from_another_team_cannot_be_attached()
    {
        var (teamId, coach, _) = await CreateTeamWithCoachAndPlayerAsync();
        var (otherTeamId, otherCoach, _) = await CreateTeamWithCoachAndPlayerAsync();
        await _api.AddMembershipAsync(otherTeamId, coach, "Coach");
        var otherTemplate = await CreateTemplateAsync(_api.ClientFor(otherCoach), otherTeamId);
        var eventId = await _api.CreateTeamEventAsync(teamId);

        var response = await _api.ClientFor(coach).PostAsJsonAsync($"/api/practiceplans/event/{eventId}", new AttachPracticePlanDTO { SourcePlanId = otherTemplate.Id });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    private async Task<(int TeamId, TestUser Coach, TestUser Player)> CreateTeamWithCoachAndPlayerAsync()
    {
        var teamId = await _api.CreateTeamAsync();
        var coach = await _api.CreateUserAsync("Coach");
        var player = await _api.CreateUserAsync("Player");
        await _api.AddMembershipAsync(teamId, coach, "Coach");
        await _api.AddMembershipAsync(teamId, player, "Player");
        return (teamId, coach, player);
    }

    private static async Task<PracticePlanDTO> CreateTemplateAsync(HttpClient coachClient, int teamId)
    {
        var response = await coachClient.PostAsJsonAsync("/api/practiceplans", new CreatePracticePlanDTO
        {
            TeamId = teamId,
            IsTemplate = true,
            Title = "Template",
            PlannedMinutes = 60,
            Items = { new SavePracticePlanItemDTO { CustomTitle = "Water break", Minutes = 5 } },
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<PracticePlanDTO>())!;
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
