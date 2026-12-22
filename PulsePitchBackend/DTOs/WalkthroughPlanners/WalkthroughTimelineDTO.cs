namespace PulsePitchBackend.DTOs.WalkthroughPlanners;

public class WalkthroughTimelineDTO
{
    public int SchemaVersion { get; set; } = 1;
    public int Duration { get; set; }
    public List<StepConfigDTO> Steps { get; set; } = new();
    public Dictionary<int, PlayerWalkthroughDTO> Players { get; set; } = new();
    public BallWalkthroughDTO Ball { get; set; } = new();
    public List<WalkthroughEventDTO> Events { get; set; } = new();
}
