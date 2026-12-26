using System.ComponentModel.DataAnnotations;

namespace PulsePitch.DTO;

public class PracticePlanSummaryDTO
{
    public int Id { get; set; }
    public int TeamId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Focus { get; set; } = string.Empty;
    public int PlannedMinutes { get; set; }
    public int TotalMinutes { get; set; }
    public int ItemCount { get; set; }
    public bool IsTemplate { get; set; }
    public int? TeamEventId { get; set; }
    public DateTime? EventStart { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class PracticePlanDTO
{
    public int Id { get; set; }
    public int TeamId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Focus { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public int PlannedMinutes { get; set; }
    public bool IsTemplate { get; set; }
    public int? TeamEventId { get; set; }
    public DateTime? EventStart { get; set; }
    public DateTime? EventEnd { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<PracticePlanItemDTO> Items { get; set; } = new();
}

public class PracticePlanItemDTO
{
    public int Id { get; set; }
    public int Order { get; set; }
    public int Minutes { get; set; }
    public string Notes { get; set; } = string.Empty;
    public int? DrillId { get; set; }
    public DrillDTO? Drill { get; set; }
    public string? CustomTitle { get; set; }
    public int? FormationId { get; set; }
    public string? FormationName { get; set; }
    public List<PracticePlanGroupDTO> Groups { get; set; } = new();
}

public class PracticePlanGroupDTO
{
    [Required, MaxLength(40)]
    public string Name { get; set; } = string.Empty;
    [Required]
    public List<int> PlayerIds { get; set; } = new();
}

public class SavePracticePlanItemDTO
{
    [Range(1, 180)]
    public int Minutes { get; set; }
    public string? Notes { get; set; }
    public int? DrillId { get; set; }
    [MaxLength(120)]
    public string? CustomTitle { get; set; }
    public int? FormationId { get; set; }
    [Required, MaxLength(10)]
    public List<PracticePlanGroupDTO> Groups { get; set; } = new();
}

public class SavePracticePlanDTO
{
    [Required, MaxLength(120)]
    public string Title { get; set; } = string.Empty;
    [MaxLength(120)]
    public string? Focus { get; set; }
    public string? Notes { get; set; }
    [Range(1, 600)]
    public int PlannedMinutes { get; set; }
    [Required, MaxLength(50)]
    public List<SavePracticePlanItemDTO> Items { get; set; } = new();
    public DateTime? ExpectedUpdatedAt { get; set; }
}

public class CreatePracticePlanDTO : SavePracticePlanDTO
{
    public int TeamId { get; set; }
    public bool IsTemplate { get; set; }
}

public class AttachPracticePlanDTO
{
    public int? SourcePlanId { get; set; }
}

public class CopyPracticePlanDTO
{
    public bool AsTemplate { get; set; }
    [MaxLength(120)]
    public string? Title { get; set; }
}

public class SchedulePracticePlanDTO
{
    [Required]
    public DateTime? Start { get; set; }
    public DateTime? End { get; set; }
    [MaxLength(120)]
    public string? Title { get; set; }
    public string? Description { get; set; }
}
