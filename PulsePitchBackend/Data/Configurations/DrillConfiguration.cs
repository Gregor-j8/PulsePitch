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

public class TeamEventDrillConfiguration : IEntityTypeConfiguration<TeamEventDrill>
{
    public void Configure(EntityTypeBuilder<TeamEventDrill> builder)
    {
        builder.HasOne(ted => ted.TeamEvent)
            .WithMany()
            .HasForeignKey(ted => ted.TeamEventId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(ted => ted.Drill)
            .WithMany()
            .HasForeignKey(ted => ted.DrillId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(ted => new { ted.TeamEventId, ted.Order }).IsUnique();
    }
}
