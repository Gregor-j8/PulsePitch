namespace PulsePitch.DTO;

public class DrillDTO
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Setup { get; set; } = string.Empty;
    public string CoachingPoints { get; set; } = string.Empty;
    public int MinPlayers { get; set; }
    public int? MaxPlayers { get; set; }
    public int DurationMinutes { get; set; }
    public string Equipment { get; set; } = string.Empty;
    public string? VideoUrl { get; set; }
    public int? TeamId { get; set; }
    public bool IsStarter { get; set; }
}
