using System.ComponentModel.DataAnnotations;

namespace PulsePitch.DTO;

public class SessionPlanItemDTO
{
    public int Id { get; set; }
    public int TeamEventId { get; set; }
    public int DrillId { get; set; }
    public int Order { get; set; }
    public int Minutes { get; set; }
    public DrillDTO? Drill { get; set; }
}

public class SessionPlanEntryDTO
{
    public int DrillId { get; set; }
    [Range(1, 180)]
    public int Minutes { get; set; }
}

public class SaveSessionPlanDTO
{
    [Required]
    public List<SessionPlanEntryDTO> Items { get; set; } = new();
}
