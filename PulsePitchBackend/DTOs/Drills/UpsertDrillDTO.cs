using System.ComponentModel.DataAnnotations;

namespace PulsePitch.DTO;

public class UpsertDrillDTO
{
    [Required, MaxLength(120)]
    public string Title { get; set; } = string.Empty;
    [Required, MaxLength(40)]
    public string Category { get; set; } = string.Empty;
    [Required]
    public string Description { get; set; } = string.Empty;
    public string Setup { get; set; } = string.Empty;
    public string CoachingPoints { get; set; } = string.Empty;
    [Range(1, 50)]
    public int MinPlayers { get; set; }
    [Range(1, 50)]
    public int? MaxPlayers { get; set; }
    [Range(1, 180)]
    public int DurationMinutes { get; set; }
    public string Equipment { get; set; } = string.Empty;
    [Url, MaxLength(500)]
    public string? VideoUrl { get; set; }
    public int TeamId { get; set; }
}
