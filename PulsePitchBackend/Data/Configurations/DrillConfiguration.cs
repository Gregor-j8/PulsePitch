using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PulsePitch.Data.Seed;
using PulsePitch.Models;

namespace PulsePitch.Data.Configurations;

public class DrillConfiguration : IEntityTypeConfiguration<Drill>
{
    public const int FirstUserDrillId = 1000;

    public void Configure(EntityTypeBuilder<Drill> builder)
    {
        // Seeded rows use fixed ids, which Postgres does not count against the identity sequence.
        builder.Property(d => d.Id).HasIdentityOptions(startValue: FirstUserDrillId);

        builder.HasOne(d => d.Team)
            .WithMany()
            .HasForeignKey(d => d.TeamId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(d => d.TeamId);
        builder.HasIndex(d => d.Category);

        builder.HasData(DrillSeedData.StarterDrills);
    }
}
