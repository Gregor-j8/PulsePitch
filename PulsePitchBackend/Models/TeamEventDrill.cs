namespace PulsePitch.Models;

public class TeamEventDrill
{
    public int Id { get; set; }
    public int TeamEventId { get; set; }
    public TeamEvent? TeamEvent { get; set; }
    public int DrillId { get; set; }
    public Drill? Drill { get; set; }
    public int Order { get; set; }
    public int Minutes { get; set; }
}
