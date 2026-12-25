using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PulsePitch.Models;

namespace PulsePitch.Data.Configurations;

public class PracticePlanConfiguration : IEntityTypeConfiguration<PracticePlan>
{
    public void Configure(EntityTypeBuilder<PracticePlan> builder)
    {
        builder.ToTable(t => t.HasCheckConstraint(
            "CK_PracticePlans_TemplateNotScheduled",
            @"NOT (""IsTemplate"" AND ""TeamEventId"" IS NOT NULL)"));

        builder.HasOne(p => p.Team)
            .WithMany()
            .HasForeignKey(p => p.TeamId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(p => p.TeamEvent)
            .WithMany()
            .HasForeignKey(p => p.TeamEventId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(p => p.TeamId);
        builder.HasIndex(p => p.TeamEventId).IsUnique();
    }
}

public class PracticePlanItemConfiguration : IEntityTypeConfiguration<PracticePlanItem>
{
    public void Configure(EntityTypeBuilder<PracticePlanItem> builder)
    {
        builder.ToTable(t => t.HasCheckConstraint(
            "CK_PracticePlanItems_DrillOrCustomTitle",
            @"(""DrillId"" IS NULL) <> (""CustomTitle"" IS NULL)"));

        builder.HasOne(i => i.PracticePlan)
            .WithMany(p => p.Items)
            .HasForeignKey(i => i.PracticePlanId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(i => i.Drill)
            .WithMany()
            .HasForeignKey(i => i.DrillId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(i => i.Formation)
            .WithMany()
            .HasForeignKey(i => i.FormationId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(i => new { i.PracticePlanId, i.Order }).IsUnique();
    }
}

public class PracticePlanItemGroupConfiguration : IEntityTypeConfiguration<PracticePlanItemGroup>
{
    public void Configure(EntityTypeBuilder<PracticePlanItemGroup> builder)
    {
        builder.HasOne(g => g.PracticePlanItem)
            .WithMany(i => i.Groups)
            .HasForeignKey(g => g.PracticePlanItemId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class PracticePlanItemGroupPlayerConfiguration : IEntityTypeConfiguration<PracticePlanItemGroupPlayer>
{
    public void Configure(EntityTypeBuilder<PracticePlanItemGroupPlayer> builder)
    {
        builder.HasKey(gp => new { gp.PracticePlanItemGroupId, gp.PlayerId });

        builder.HasOne(gp => gp.Group)
            .WithMany(g => g.Players)
            .HasForeignKey(gp => gp.PracticePlanItemGroupId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(gp => gp.Player)
            .WithMany()
            .HasForeignKey(gp => gp.PlayerId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
