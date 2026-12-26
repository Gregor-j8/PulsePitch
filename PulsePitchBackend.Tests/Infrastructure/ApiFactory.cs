using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using PulsePitch.Controllers;
using PulsePitch.Data;
using PulsePitch.Models;

namespace PulsePitchBackend.Tests.Infrastructure;

public record TestUser(string IdentityUserId, int ProfileId);

[CollectionDefinition(Name)]
public class ApiCollection : ICollectionFixture<ApiFactory>
{
    public const string Name = "API against a throwaway Postgres database";
}

public class ApiFactory : WebApplicationFactory<DrillsController>, IAsyncLifetime
{
    private const string ConnectionStringKey = "PulsePitchDbConnectionString";
    private readonly string _databaseName = TestDatabase.NewName();

    public ApiFactory()
    {
        var baseConnectionString = Environment.GetEnvironmentVariable(ConnectionStringKey)
            ?? new ConfigurationBuilder().AddUserSecrets<DrillsController>().Build()[ConnectionStringKey]
            ?? throw new InvalidOperationException($"Set {ConnectionStringKey} as an environment variable or backend user secret.");

        // The app reads this key while Program.cs runs, so it must be in the environment before the host is built.
        Environment.SetEnvironmentVariable(ConnectionStringKey, TestDatabase.PointAt(baseConnectionString, _databaseName));
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureTestServices(services =>
        {
            services.AddAuthentication(TestAuthHandler.SchemeName)
                .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(TestAuthHandler.SchemeName, _ => { });
        });
    }

    public async Task InitializeAsync()
    {
        await using var scope = Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PulsePitchDbContext>();
        await db.Database.EnsureCreatedAsync();
    }

    async Task IAsyncLifetime.DisposeAsync()
    {
        await using (var scope = Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<PulsePitchDbContext>();
            var connectedDatabase = db.Database.GetDbConnection().Database;
            if (!TestDatabase.IsTestDatabase(connectedDatabase))
                throw new InvalidOperationException($"Refusing to drop '{connectedDatabase}': it is not a test database.");
            await db.Database.EnsureDeletedAsync();
        }
        await base.DisposeAsync();
    }

    public HttpClient ClientFor(TestUser? user)
    {
        var client = CreateClient();
        if (user != null)
            client.DefaultRequestHeaders.Add(TestAuthHandler.UserHeader, user.IdentityUserId);
        return client;
    }

    public Task<TestUser> CreateUserAsync(string firstName) => WithDb(async db =>
    {
        var uniqueName = $"{firstName}-{Guid.NewGuid():N}";
        var identityUser = new IdentityUser
        {
            UserName = uniqueName,
            NormalizedUserName = uniqueName.ToUpperInvariant(),
            Email = $"{uniqueName}@test.local",
            NormalizedEmail = $"{uniqueName}@TEST.LOCAL",
        };
        db.Users.Add(identityUser);

        var profile = new UserProfile
        {
            FirstName = firstName,
            LastName = "Test",
            UserName = uniqueName,
            Email = identityUser.Email,
            CreateDateTime = DateTime.Now,
            ImageLocation = string.Empty,
            Roles = new List<string>(),
            IdentityUserId = identityUser.Id,
        };
        db.UserProfiles.Add(profile);
        await db.SaveChangesAsync();
        return new TestUser(identityUser.Id, profile.Id);
    });

    public Task<int> CreateTeamAsync() => WithDb(async db =>
    {
        var team = new Team { Name = $"Team {Guid.NewGuid():N}", JoinCode = Guid.NewGuid().ToString("N")[..8] };
        db.Teams.Add(team);
        await db.SaveChangesAsync();
        return team.Id;
    });

    public Task<int> AddMembershipAsync(int teamId, TestUser user, string role, string? status = null) => WithDb(async db =>
    {
        var membership = new PlayerTeam { TeamId = teamId, PlayerId = user.ProfileId, Role = role, Status = status };
        db.PlayerTeams.Add(membership);
        await db.SaveChangesAsync();
        return membership.Id;
    });

    public Task<int> CreateTeamEventAsync(int teamId) => WithDb(async db =>
    {
        var teamEvent = new TeamEvent
        {
            Title = "Practice",
            Description = "Test practice",
            Start = DateTime.Now.AddDays(1),
            End = DateTime.Now.AddDays(1).AddHours(2),
            TeamId = teamId,
            EventId = 1,
        };
        db.TeamEvents.Add(teamEvent);
        await db.SaveChangesAsync();
        return teamEvent.Id;
    });

    public Task<int> CreateTeamDrillAsync(int teamId) => WithDb(async db =>
    {
        var drill = new Drill
        {
            Title = "Team drill",
            Category = "Passing",
            Description = "Created by a test",
            MinPlayers = 2,
            DurationMinutes = 10,
            TeamId = teamId,
        };
        db.Drills.Add(drill);
        await db.SaveChangesAsync();
        return drill.Id;
    });

    public Task<int> CreateFormationAsync(int teamId) => WithDb(async db =>
    {
        var formation = new Formations { Name = "4-3-3", Description = "Created by a test", TeamId = teamId };
        db.Formations.Add(formation);
        await db.SaveChangesAsync();
        return formation.Id;
    });

    private async Task<T> WithDb<T>(Func<PulsePitchDbContext, Task<T>> work)
    {
        await using var scope = Services.CreateAsyncScope();
        return await work(scope.ServiceProvider.GetRequiredService<PulsePitchDbContext>());
    }
}
