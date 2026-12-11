using PulsePitch.DTO;

namespace PulsePitch.Interfaces
{
    public interface IActivityRepository
    {
        Task<List<ActivityItemDTO>> GetActivityForUser(int userProfileId, int limit);
    }
}
