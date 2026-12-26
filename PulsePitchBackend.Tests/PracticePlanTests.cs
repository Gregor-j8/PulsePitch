using System.Net;
using System.Net.Http.Json;
using PulsePitch.DTO;
using PulsePitchBackend.Tests.Infrastructure;

namespace PulsePitchBackend.Tests;

[Collection(ApiCollection.Name)]
public class PracticePlanTests
{
    private const int StarterDrillId = 1;
    private readonly ApiFactory _api;

    public PracticePlanTests(ApiFactory api)
    {
        _api = api;
    }

    private record TeamSetup(int TeamId, TestUser Coach, TestUser Player);

    private async Task<TeamSetup> CreateTeamAsync()
    {
        var teamId = await _api.CreateTeamAsync();
        var coach = await _api.CreateUserAsync("Coach");
        var player = await _api.CreateUserAsync("Player");
        await _api.AddMembershipAsync(teamId, coach, "Coach");
        await _api.AddMembershipAsync(teamId, player, "Player");
        return new TeamSetup(teamId, coach, player);
    }

    private static CreatePracticePlanDTO NewPlan(int teamId, params SavePracticePlanItemDTO[] items) => new()
    {
        TeamId = teamId,
        Title = "Tuesday session",
        Focus = "Pressing",
        PlannedMinutes = 90,
        Items = items.ToList(),
    };

    private static SavePracticePlanItemDTO DrillBlock(int drillId, int minutes = 15) => new() { DrillId = drillId, Minutes = minutes };

    private static SavePracticePlanItemDTO CustomBlock(string title, int minutes = 5) => new() { CustomTitle = title, Minutes = minutes };

    private async Task<PracticePlanDTO> CreatePlanAsync(TestUser coach, CreatePracticePlanDTO plan)
    {
        var response = await _api.ClientFor(coach).PostAsJsonAsync("/api/practiceplans", plan);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<PracticePlanDTO>())!;
    }

    [Fact]
    public async Task Player_cannot_create_a_plan()
    {
        var team = await CreateTeamAsync();

        var response = await _api.ClientFor(team.Player).PostAsJsonAsync("/api/practiceplans", NewPlan(team.TeamId, DrillBlock(StarterDrillId)));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Coach_creates_a_plan_with_drill_custom_block_formation_and_groups()
    {
        var team = await CreateTeamAsync();
        var formationId = await _api.CreateFormationAsync(team.TeamId);
        var drillBlock = DrillBlock(StarterDrillId);
        drillBlock.FormationId = formationId;
        drillBlock.Groups = new() { new PracticePlanGroupDTO { Name = "Bibs", PlayerIds = { team.Player.ProfileId } } };

        var created = await CreatePlanAsync(team.Coach, NewPlan(team.TeamId, CustomBlock("Water break"), drillBlock));

        Assert.Equal(new[] { 0, 1 }, created.Items.Select(i => i.Order));
        Assert.Equal("Water break", created.Items[0].CustomTitle);
        Assert.Null(created.Items[0].DrillId);
        Assert.Equal(StarterDrillId, created.Items[1].DrillId);
        Assert.NotNull(created.Items[1].Drill);
        Assert.Equal("4-3-3", created.Items[1].FormationName);
        var group = Assert.Single(created.Items[1].Groups);
        Assert.Equal("Bibs", group.Name);
        Assert.Equal(new[] { team.Player.ProfileId }, group.PlayerIds);
    }

    [Fact]
    public async Task Block_needs_exactly_one_of_drill_or_custom_title()
    {
        var team = await CreateTeamAsync();
        var both = new SavePracticePlanItemDTO { DrillId = StarterDrillId, CustomTitle = "Both", Minutes = 5 };
        var neither = new SavePracticePlanItemDTO { Minutes = 5 };
        var client = _api.ClientFor(team.Coach);

        var bothResponse = await client.PostAsJsonAsync("/api/practiceplans", NewPlan(team.TeamId, both));
        var neitherResponse = await client.PostAsJsonAsync("/api/practiceplans", NewPlan(team.TeamId, neither));

        Assert.Equal(HttpStatusCode.BadRequest, bothResponse.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, neitherResponse.StatusCode);
    }

    [Fact]
    public async Task Player_in_two_groups_of_one_block_is_rejected()
    {
        var team = await CreateTeamAsync();
        var block = DrillBlock(StarterDrillId);
        block.Groups = new()
        {
            new PracticePlanGroupDTO { Name = "Bibs", PlayerIds = { team.Player.ProfileId } },
            new PracticePlanGroupDTO { Name = "Non-bibs", PlayerIds = { team.Player.ProfileId } },
        };

        var response = await _api.ClientFor(team.Coach).PostAsJsonAsync("/api/practiceplans", NewPlan(team.TeamId, block));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Drill_formation_and_player_from_another_team_are_rejected()
    {
        var team = await CreateTeamAsync();
        var other = await CreateTeamAsync();
        var otherDrillId = await _api.CreateTeamDrillAsync(other.TeamId);
        var otherFormationId = await _api.CreateFormationAsync(other.TeamId);
        var client = _api.ClientFor(team.Coach);

        var formationBlock = DrillBlock(StarterDrillId);
        formationBlock.FormationId = otherFormationId;
        var playerBlock = DrillBlock(StarterDrillId);
        playerBlock.Groups = new() { new PracticePlanGroupDTO { Name = "Bibs", PlayerIds = { other.Player.ProfileId } } };

        var drillResponse = await client.PostAsJsonAsync("/api/practiceplans", NewPlan(team.TeamId, DrillBlock(otherDrillId)));
        var formationResponse = await client.PostAsJsonAsync("/api/practiceplans", NewPlan(team.TeamId, formationBlock));
        var playerResponse = await client.PostAsJsonAsync("/api/practiceplans", NewPlan(team.TeamId, playerBlock));

        Assert.Equal(HttpStatusCode.BadRequest, drillResponse.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, formationResponse.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, playerResponse.StatusCode);
    }

    [Fact]
    public async Task Player_sees_only_scheduled_plans()
    {
        var team = await CreateTeamAsync();
        var draft = await CreatePlanAsync(team.Coach, NewPlan(team.TeamId, DrillBlock(StarterDrillId)));
        var scheduleResponse = await _api.ClientFor(team.Coach).PostAsJsonAsync(
            $"/api/practiceplans/{draft.Id}/schedule", new SchedulePracticePlanDTO { Start = DateTime.Now.AddDays(2) });
        var scheduled = (await scheduleResponse.Content.ReadFromJsonAsync<PracticePlanDTO>())!;
        var playerClient = _api.ClientFor(team.Player);

        var draftResponse = await playerClient.GetAsync($"/api/practiceplans/{draft.Id}");
        var scheduledResponse = await playerClient.GetAsync($"/api/practiceplans/{scheduled.Id}");
        var list = await playerClient.GetFromJsonAsync<List<PracticePlanSummaryDTO>>($"/api/practiceplans?teamId={team.TeamId}");

        Assert.Equal(HttpStatusCode.Forbidden, draftResponse.StatusCode);
        Assert.Equal(HttpStatusCode.OK, scheduledResponse.StatusCode);
        var visible = Assert.Single(list!);
        Assert.Equal(scheduled.Id, visible.Id);
    }

    [Fact]
    public async Task Outsider_cannot_list_or_read_a_teams_plans()
    {
        var team = await CreateTeamAsync();
        var outsider = await _api.CreateUserAsync("Outsider");
        var plan = await CreatePlanAsync(team.Coach, NewPlan(team.TeamId, DrillBlock(StarterDrillId)));
        var client = _api.ClientFor(outsider);

        var listResponse = await client.GetAsync($"/api/practiceplans?teamId={team.TeamId}");
        var readResponse = await client.GetAsync($"/api/practiceplans/{plan.Id}");

        Assert.Equal(HttpStatusCode.Forbidden, listResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, readResponse.StatusCode);
    }

    [Fact]
    public async Task Scheduling_creates_a_practice_event_and_a_separate_copy()
    {
        var team = await CreateTeamAsync();
        var source = await CreatePlanAsync(team.Coach, NewPlan(team.TeamId, DrillBlock(StarterDrillId)));
        var start = DateTime.Today.AddDays(3).AddHours(18);
        var client = _api.ClientFor(team.Coach);

        var response = await client.PostAsJsonAsync($"/api/practiceplans/{source.Id}/schedule", new SchedulePracticePlanDTO { Start = start });
        var scheduled = (await response.Content.ReadFromJsonAsync<PracticePlanDTO>())!;
        var byEvent = await client.GetFromJsonAsync<PracticePlanDTO>($"/api/practiceplans/event/{scheduled.TeamEventId}");
        var sourceAfter = await client.GetFromJsonAsync<PracticePlanDTO>($"/api/practiceplans/{source.Id}");

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.NotEqual(source.Id, scheduled.Id);
        Assert.NotNull(scheduled.TeamEventId);
        Assert.Equal(start, scheduled.EventStart);
        Assert.Equal(start.AddMinutes(90), scheduled.EventEnd);
        Assert.Equal(scheduled.Id, byEvent!.Id);
        Assert.Null(sourceAfter!.TeamEventId);
    }

    [Fact]
    public async Task Plan_made_from_a_template_is_independent_of_it()
    {
        var team = await CreateTeamAsync();
        var draft = await CreatePlanAsync(team.Coach, NewPlan(team.TeamId, DrillBlock(StarterDrillId)));
        var client = _api.ClientFor(team.Coach);

        var templateResponse = await client.PostAsJsonAsync($"/api/practiceplans/{draft.Id}/copy", new CopyPracticePlanDTO { AsTemplate = true, Title = "Pressing template" });
        var template = (await templateResponse.Content.ReadFromJsonAsync<PracticePlanDTO>())!;
        var fromTemplateResponse = await client.PostAsJsonAsync($"/api/practiceplans/{template.Id}/copy", new CopyPracticePlanDTO { AsTemplate = false });
        var fromTemplate = (await fromTemplateResponse.Content.ReadFromJsonAsync<PracticePlanDTO>())!;

        var edit = NewPlan(team.TeamId, CustomBlock("Scrimmage", 30));
        await client.PutAsJsonAsync($"/api/practiceplans/{fromTemplate.Id}", (SavePracticePlanDTO)edit);
        var templateAfter = await client.GetFromJsonAsync<PracticePlanDTO>($"/api/practiceplans/{template.Id}");

        Assert.True(template.IsTemplate);
        Assert.Equal("Pressing template", template.Title);
        Assert.False(fromTemplate.IsTemplate);
        Assert.Equal(StarterDrillId, Assert.Single(templateAfter!.Items).DrillId);
    }

    [Fact]
    public async Task Concurrent_saves_of_one_plan_all_succeed()
    {
        var team = await CreateTeamAsync();
        var plan = await CreatePlanAsync(team.Coach, NewPlan(team.TeamId, DrillBlock(StarterDrillId)));
        var client = _api.ClientFor(team.Coach);
        var edit = NewPlan(team.TeamId, DrillBlock(StarterDrillId), DrillBlock(StarterDrillId + 1), CustomBlock("Water break"));

        var responses = await Task.WhenAll(Enumerable.Range(0, 10)
            .Select(_ => client.PutAsJsonAsync($"/api/practiceplans/{plan.Id}", (SavePracticePlanDTO)edit)));

        Assert.All(responses, response => Assert.Equal(HttpStatusCode.OK, response.StatusCode));
        var finalPlan = await client.GetFromJsonAsync<PracticePlanDTO>($"/api/practiceplans/{plan.Id}");
        Assert.Equal(3, finalPlan!.Items.Count);
    }

    [Fact]
    public async Task Scheduling_without_a_start_time_is_rejected()
    {
        var team = await CreateTeamAsync();
        var plan = await CreatePlanAsync(team.Coach, NewPlan(team.TeamId, DrillBlock(StarterDrillId)));

        var response = await _api.ClientFor(team.Coach).PostAsync(
            $"/api/practiceplans/{plan.Id}/schedule",
            new StringContent("{}", System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Block_with_null_groups_is_a_bad_request_not_a_crash()
    {
        var team = await CreateTeamAsync();
        var body = $$"""
            {"teamId": {{team.TeamId}}, "title": "Null groups", "plannedMinutes": 60,
             "items": [{"minutes": 10, "customTitle": "Warm-up", "groups": null}]}
            """;

        var response = await _api.ClientFor(team.Coach).PostAsync(
            "/api/practiceplans",
            new StringContent(body, System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Saving_with_the_version_you_loaded_works_repeatedly()
    {
        var team = await CreateTeamAsync();
        var plan = await CreatePlanAsync(team.Coach, NewPlan(team.TeamId, DrillBlock(StarterDrillId)));
        var client = _api.ClientFor(team.Coach);

        var firstEdit = NewPlan(team.TeamId, CustomBlock("Warm-up"));
        firstEdit.ExpectedUpdatedAt = plan.UpdatedAt;
        var firstResponse = await client.PutAsJsonAsync($"/api/practiceplans/{plan.Id}", (SavePracticePlanDTO)firstEdit);
        var afterFirst = (await firstResponse.Content.ReadFromJsonAsync<PracticePlanDTO>())!;

        var secondEdit = NewPlan(team.TeamId, CustomBlock("Cool-down"));
        secondEdit.ExpectedUpdatedAt = afterFirst.UpdatedAt;
        var secondResponse = await client.PutAsJsonAsync($"/api/practiceplans/{plan.Id}", (SavePracticePlanDTO)secondEdit);

        Assert.Equal(HttpStatusCode.OK, firstResponse.StatusCode);
        Assert.Equal(HttpStatusCode.OK, secondResponse.StatusCode);
    }

    [Fact]
    public async Task Saving_over_someone_elses_newer_save_is_rejected()
    {
        var team = await CreateTeamAsync();
        var plan = await CreatePlanAsync(team.Coach, NewPlan(team.TeamId, DrillBlock(StarterDrillId)));
        var client = _api.ClientFor(team.Coach);

        var otherCoachEdit = NewPlan(team.TeamId, CustomBlock("Their version"));
        otherCoachEdit.ExpectedUpdatedAt = plan.UpdatedAt;
        var otherResponse = await client.PutAsJsonAsync($"/api/practiceplans/{plan.Id}", (SavePracticePlanDTO)otherCoachEdit);

        var staleEdit = NewPlan(team.TeamId, CustomBlock("My version"));
        staleEdit.ExpectedUpdatedAt = plan.UpdatedAt;
        var staleResponse = await client.PutAsJsonAsync($"/api/practiceplans/{plan.Id}", (SavePracticePlanDTO)staleEdit);
        var planAfter = await client.GetFromJsonAsync<PracticePlanDTO>($"/api/practiceplans/{plan.Id}");

        Assert.Equal(HttpStatusCode.OK, otherResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, staleResponse.StatusCode);
        Assert.Equal("Their version", Assert.Single(planAfter!.Items).CustomTitle);
    }

    [Fact]
    public async Task Deleting_a_team_drill_turns_its_blocks_into_custom_blocks()
    {
        var team = await CreateTeamAsync();
        var teamDrillId = await _api.CreateTeamDrillAsync(team.TeamId);
        var plan = await CreatePlanAsync(team.Coach, NewPlan(team.TeamId, DrillBlock(teamDrillId)));
        var client = _api.ClientFor(team.Coach);

        var deleteResponse = await client.DeleteAsync($"/api/drills/{teamDrillId}");
        var planAfter = await client.GetFromJsonAsync<PracticePlanDTO>($"/api/practiceplans/{plan.Id}");

        Assert.Equal(HttpStatusCode.NoContent, deleteResponse.StatusCode);
        var block = Assert.Single(planAfter!.Items);
        Assert.Null(block.DrillId);
        Assert.Equal("Team drill", block.CustomTitle);
    }

    [Fact]
    public async Task Deleting_the_calendar_event_keeps_the_plan_as_a_draft()
    {
        var team = await CreateTeamAsync();
        var source = await CreatePlanAsync(team.Coach, NewPlan(team.TeamId, DrillBlock(StarterDrillId)));
        var client = _api.ClientFor(team.Coach);
        var scheduleResponse = await client.PostAsJsonAsync($"/api/practiceplans/{source.Id}/schedule", new SchedulePracticePlanDTO { Start = DateTime.Now.AddDays(1) });
        var scheduled = (await scheduleResponse.Content.ReadFromJsonAsync<PracticePlanDTO>())!;

        var deleteResponse = await client.DeleteAsync($"/api/event/{scheduled.TeamEventId}");
        var planAfter = await client.GetFromJsonAsync<PracticePlanDTO>($"/api/practiceplans/{scheduled.Id}");

        Assert.Equal(HttpStatusCode.NoContent, deleteResponse.StatusCode);
        Assert.Null(planAfter!.TeamEventId);
    }
}
