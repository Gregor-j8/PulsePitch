using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PulsePitch.DTO;
using PulsePitchBackend.Tests.Infrastructure;

namespace PulsePitchBackend.Tests;

[Collection(ApiCollection.Name)]
public class DrillPermissionTests
{
    private const int StarterDrillId = 1;
    private readonly ApiFactory _api;

    public DrillPermissionTests(ApiFactory api)
    {
        _api = api;
    }

    private static UpsertDrillDTO NewDrill(int teamId) => new()
    {
        Title = "Rondo variant",
        Category = "Possession",
        Description = "Keep the ball away from two defenders.",
        MinPlayers = 6,
        MaxPlayers = 8,
        DurationMinutes = 12,
        TeamId = teamId,
    };

    private async Task<(int TeamId, TestUser Coach)> CreateTeamWithCoachAsync()
    {
        var teamId = await _api.CreateTeamAsync();
        var coach = await _api.CreateUserAsync("Coach");
        await _api.AddMembershipAsync(teamId, coach, "Coach");
        return (teamId, coach);
    }

    [Fact]
    public async Task Requests_without_a_logged_in_user_are_rejected()
    {
        var response = await _api.ClientFor(null).GetAsync("/api/drills");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Non_member_cannot_list_a_teams_drills()
    {
        var teamId = await _api.CreateTeamAsync();
        var outsider = await _api.CreateUserAsync("Outsider");

        var response = await _api.ClientFor(outsider).GetAsync($"/api/drills?teamId={teamId}");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("pending")]
    [InlineData("rejected")]
    public async Task Unaccepted_join_request_cannot_list_a_teams_drills(string status)
    {
        var teamId = await _api.CreateTeamAsync();
        var applicant = await _api.CreateUserAsync("Applicant");
        await _api.AddMembershipAsync(teamId, applicant, "Player", status);

        var response = await _api.ClientFor(applicant).GetAsync($"/api/drills?teamId={teamId}");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("accepted")]
    public async Task Active_player_sees_starter_and_team_drills(string? status)
    {
        var teamId = await _api.CreateTeamAsync();
        var player = await _api.CreateUserAsync("Player");
        await _api.AddMembershipAsync(teamId, player, "Player", status);
        var teamDrillId = await _api.CreateTeamDrillAsync(teamId);

        var drills = await _api.ClientFor(player).GetFromJsonAsync<List<DrillDTO>>($"/api/drills?teamId={teamId}");

        Assert.NotNull(drills);
        Assert.Contains(drills, d => d.Id == StarterDrillId && d.IsStarter);
        Assert.Contains(drills, d => d.Id == teamDrillId && !d.IsStarter);
    }

    [Fact]
    public async Task Player_cannot_create_a_team_drill()
    {
        var teamId = await _api.CreateTeamAsync();
        var player = await _api.CreateUserAsync("Player");
        await _api.AddMembershipAsync(teamId, player, "Player");

        var response = await _api.ClientFor(player).PostAsJsonAsync("/api/drills", NewDrill(teamId));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Coach_creates_a_drill_and_missing_text_is_stored_as_empty()
    {
        var (teamId, coach) = await CreateTeamWithCoachAsync();
        var drill = NewDrill(teamId);
        drill.CoachingPoints = null!;
        drill.Setup = null!;
        drill.Equipment = null!;

        var response = await _api.ClientFor(coach).PostAsJsonAsync("/api/drills", drill);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.Content.ReadFromJsonAsync<DrillDTO>();
        Assert.NotNull(created);
        Assert.Equal(string.Empty, created.CoachingPoints);
        Assert.Equal(string.Empty, created.Setup);
        Assert.Equal(string.Empty, created.Equipment);
        Assert.Equal(teamId, created.TeamId);
    }

    [Fact]
    public async Task Unknown_category_returns_a_validation_problem_for_that_field()
    {
        var (teamId, coach) = await CreateTeamWithCoachAsync();
        var drill = NewDrill(teamId);
        drill.Category = "Juggling";

        var response = await _api.ClientFor(coach).PostAsJsonAsync("/api/drills", drill);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(problem.RootElement.GetProperty("errors").TryGetProperty("Category", out _));
    }

    [Fact]
    public async Task Starter_drills_cannot_be_edited_or_deleted()
    {
        var (teamId, coach) = await CreateTeamWithCoachAsync();
        var client = _api.ClientFor(coach);

        var editResponse = await client.PutAsJsonAsync($"/api/drills/{StarterDrillId}", NewDrill(teamId));
        var deleteResponse = await client.DeleteAsync($"/api/drills/{StarterDrillId}");

        Assert.Equal(HttpStatusCode.BadRequest, editResponse.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, deleteResponse.StatusCode);
    }

    [Fact]
    public async Task Team_drill_is_hidden_from_other_teams()
    {
        var (teamId, _) = await CreateTeamWithCoachAsync();
        var otherTeamId = await _api.CreateTeamAsync();
        var otherPlayer = await _api.CreateUserAsync("OtherPlayer");
        await _api.AddMembershipAsync(otherTeamId, otherPlayer, "Player");
        var teamDrillId = await _api.CreateTeamDrillAsync(teamId);
        var client = _api.ClientFor(otherPlayer);

        var directResponse = await client.GetAsync($"/api/drills/{teamDrillId}");
        var otherTeamList = await client.GetFromJsonAsync<List<DrillDTO>>($"/api/drills?teamId={otherTeamId}");

        Assert.Equal(HttpStatusCode.Forbidden, directResponse.StatusCode);
        Assert.NotNull(otherTeamList);
        Assert.DoesNotContain(otherTeamList, d => d.Id == teamDrillId);
    }

    [Fact]
    public async Task Coach_cannot_edit_another_teams_drill()
    {
        var (_, coach) = await CreateTeamWithCoachAsync();
        var otherTeamId = await _api.CreateTeamAsync();
        var otherTeamDrillId = await _api.CreateTeamDrillAsync(otherTeamId);

        var response = await _api.ClientFor(coach).PutAsJsonAsync($"/api/drills/{otherTeamDrillId}", NewDrill(otherTeamId));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Session_plan_rejects_another_teams_drill()
    {
        var (teamId, coach) = await CreateTeamWithCoachAsync();
        var eventId = await _api.CreateTeamEventAsync(teamId);
        var otherTeamDrillId = await _api.CreateTeamDrillAsync(await _api.CreateTeamAsync());
        var plan = new SaveSessionPlanDTO { Items = { new SessionPlanEntryDTO { DrillId = otherTeamDrillId, Minutes = 10 } } };

        var response = await _api.ClientFor(coach).PutAsJsonAsync($"/api/drills/session/{eventId}", plan);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Session_plan_keeps_the_requested_order()
    {
        var (teamId, coach) = await CreateTeamWithCoachAsync();
        var eventId = await _api.CreateTeamEventAsync(teamId);
        var teamDrillId = await _api.CreateTeamDrillAsync(teamId);
        var plan = new SaveSessionPlanDTO
        {
            Items =
            {
                new SessionPlanEntryDTO { DrillId = teamDrillId, Minutes = 15 },
                new SessionPlanEntryDTO { DrillId = StarterDrillId, Minutes = 10 },
            },
        };

        var response = await _api.ClientFor(coach).PutAsJsonAsync($"/api/drills/session/{eventId}", plan);
        var saved = await response.Content.ReadFromJsonAsync<List<SessionPlanItemDTO>>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(saved);
        Assert.Equal(new[] { teamDrillId, StarterDrillId }, saved.Select(item => item.DrillId));
        Assert.Equal(new[] { 0, 1 }, saved.Select(item => item.Order));
    }

    [Fact]
    public async Task Concurrent_session_plan_saves_all_succeed()
    {
        var (teamId, coach) = await CreateTeamWithCoachAsync();
        var eventId = await _api.CreateTeamEventAsync(teamId);
        var client = _api.ClientFor(coach);
        var plan = new SaveSessionPlanDTO
        {
            Items =
            {
                new SessionPlanEntryDTO { DrillId = StarterDrillId, Minutes = 10 },
                new SessionPlanEntryDTO { DrillId = StarterDrillId + 1, Minutes = 10 },
                new SessionPlanEntryDTO { DrillId = StarterDrillId + 2, Minutes = 10 },
            },
        };

        var responses = await Task.WhenAll(Enumerable.Range(0, 10)
            .Select(_ => client.PutAsJsonAsync($"/api/drills/session/{eventId}", plan)));

        Assert.All(responses, response => Assert.Equal(HttpStatusCode.OK, response.StatusCode));
        var finalPlan = await client.GetFromJsonAsync<List<SessionPlanItemDTO>>($"/api/drills/session/{eventId}");
        Assert.NotNull(finalPlan);
        Assert.Equal(3, finalPlan.Count);
    }
}
