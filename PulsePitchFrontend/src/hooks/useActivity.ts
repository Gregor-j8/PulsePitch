import { useQuery, UseQueryResult } from '@tanstack/react-query';
import { fetchMyActivity } from '../managers/ActivityManager';
import { ActivityItemDTO } from '../types';

const ACTIVITY_REFRESH_MS = 30_000;

export const useMyActivity = (): UseQueryResult<ActivityItemDTO[], Error> => {
  return useQuery({
    queryKey: ['activity', 'me'],
    queryFn: fetchMyActivity,
    refetchInterval: ACTIVITY_REFRESH_MS,
  });
};
