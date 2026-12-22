using Npgsql;

namespace PulsePitchBackend.Tests.Infrastructure;

public static class TestDatabase
{
    public const string NamePrefix = "pulsepitch_test_";

    public static string NewName() => $"{NamePrefix}{Guid.NewGuid():N}";

    public static string PointAt(string baseConnectionString, string databaseName)
    {
        if (!IsTestDatabase(databaseName))
            throw new ArgumentException($"Test database names must start with '{NamePrefix}'.", nameof(databaseName));

        var builder = new NpgsqlConnectionStringBuilder(baseConnectionString) { Database = databaseName };
        return builder.ConnectionString;
    }

    public static bool IsTestDatabase(string? databaseName) =>
        databaseName != null && databaseName.StartsWith(NamePrefix, StringComparison.Ordinal);
}
