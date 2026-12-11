namespace PulsePitch.DTO;

public static class ActivityTypes
{
    public const string GameResult = "game_result";
    public const string JoinRequest = "join_request";
    public const string MemberJoined = "member_joined";
    public const string Message = "message";
}

public class ActivityItemDTO
{
    public string Type { get; set; }
    public string Title { get; set; }
    public string? Detail { get; set; }
    public DateTime OccurredAt { get; set; }
    public int? TeamId { get; set; }
}
