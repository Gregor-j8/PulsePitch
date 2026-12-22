using System.ComponentModel.DataAnnotations;
namespace PulsePitch.Models;

public class Drill
{
    public int Id { get; set; }
    [Required, MaxLength(120)]
    public string Title { get; set; } = string.Empty;
    [Required, MaxLength(40)]
    public string Category { get; set; } = string.Empty;
    [Required]
    public string Description { get; set; } = string.Empty;
    public string Setup { get; set; } = string.Empty;
    public string CoachingPoints { get; set; } = string.Empty;
    public int MinPlayers { get; set; }
    public int? MaxPlayers { get; set; }
    public int DurationMinutes { get; set; }
    public string Equipment { get; set; } = string.Empty;
    [MaxLength(500)]
    public string? VideoUrl { get; set; }
    public int? TeamId { get; set; }
    public Team? Team { get; set; }
}

public static class DrillCategories
{
    public static readonly string[] All =
    {
        "Warm-up",
        "Passing",
        "Possession",
        "Dribbling",
        "Finishing",
        "Defending",
        "Transition",
        "Small-sided game",
        "Set pieces",
        "Goalkeeping",
        "Conditioning",
    };
}
