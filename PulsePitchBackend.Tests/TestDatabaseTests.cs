using Npgsql;
using PulsePitchBackend.Tests.Infrastructure;

namespace PulsePitchBackend.Tests;

public class TestDatabaseTests
{
    [Theory]
    [InlineData("Host=localhost;Username=postgres;Password=secret;Database=PulsePitch")]
    [InlineData("Host=localhost;Username=postgres;Password=secret;DB=PulsePitch")]
    [InlineData("Host=localhost;Username=postgres;Password=secret")]
    public void Points_at_the_test_database_whatever_the_base_string_names(string baseConnectionString)
    {
        var testName = TestDatabase.NewName();

        var result = new NpgsqlConnectionStringBuilder(TestDatabase.PointAt(baseConnectionString, testName));

        Assert.Equal(testName, result.Database);
        Assert.Equal("localhost", result.Host);
    }

    [Theory]
    [InlineData("PulsePitch")]
    [InlineData("postgres")]
    [InlineData("pulsepitch")]
    public void Refuses_a_database_name_without_the_test_prefix(string databaseName)
    {
        Assert.Throws<ArgumentException>(() => TestDatabase.PointAt("Host=localhost", databaseName));
        Assert.False(TestDatabase.IsTestDatabase(databaseName));
    }
}
