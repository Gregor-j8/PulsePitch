using System.ComponentModel.DataAnnotations;
namespace PulsePitch.Models;

public class PracticePlan
{
    public int Id { get; set; }
    public int TeamId { get; set; }
    public Team? Team { get; set; }
    [Required, MaxLength(120)]
    public string Title { get; set; } = string.Empty;
    [MaxLength(120)]
    public string Focus { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public int PlannedMinutes { get; set; }
    public bool IsTemplate { get; set; }
    public int? TeamEventId { get; set; }
    public TeamEvent? TeamEvent { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<PracticePlanItem> Items { get; set; } = new();
}

public class PracticePlanItem
{
    public int Id { get; set; }
    public int PracticePlanId { get; set; }
    public PracticePlan? PracticePlan { get; set; }
    public int Order { get; set; }
    public int Minutes { get; set; }
    public string Notes { get; set; } = string.Empty;
    public int? DrillId { get; set; }
    public Drill? Drill { get; set; }
    [MaxLength(120)]
    public string? CustomTitle { get; set; }
    public int? FormationId { get; set; }
    public Formations? Formation { get; set; }
    public List<PracticePlanItemGroup> Groups { get; set; } = new();
}

public class PracticePlanItemGroup
{
    public int Id { get; set; }
    public int PracticePlanItemId { get; set; }
    public PracticePlanItem? PracticePlanItem { get; set; }
    [Required, MaxLength(40)]
    public string Name { get; set; } = string.Empty;
    public int Order { get; set; }
    public List<PracticePlanItemGroupPlayer> Players { get; set; } = new();
}

public class PracticePlanItemGroupPlayer
{
    public int PracticePlanItemGroupId { get; set; }
    public PracticePlanItemGroup? Group { get; set; }
    public int PlayerId { get; set; }
    public UserProfile? Player { get; set; }
}
