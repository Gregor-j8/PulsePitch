import { useMutation, useQuery, useQueryClient, UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import { createDrill, deleteDrill, fetchDrillCategories, fetchDrills } from '../managers/DrillManager';
import { getCurrentPlayerTeams } from '../managers/PlayerTeamManagers';
import { DrillDTO, DrillFilters, UpsertDrillDTO } from '../types/drills';
import { GetTeamsByPlayerIdDTO } from '../types';

export const useDrills = (filters: DrillFilters): UseQueryResult<DrillDTO[], Error> => {
  return useQuery({
    queryKey: ['drills', filters],
    queryFn: () => fetchDrills(filters),
  });
};

export const useDrillCategories = (): UseQueryResult<string[], Error> => {
  return useQuery({
    queryKey: ['drills', 'categories'],
    queryFn: fetchDrillCategories,
    staleTime: Infinity,
  });
};

export const useMyTeamsForDrills = (userId?: number): UseQueryResult<GetTeamsByPlayerIdDTO[], Error> => {
  return useQuery({
    queryKey: ['drills', 'myTeams', userId],
    queryFn: async () => (await getCurrentPlayerTeams(userId!)).data,
    enabled: !!userId,
  });
};

export const useCreateDrill = (): UseMutationResult<DrillDTO, Error, UpsertDrillDTO> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createDrill,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['drills'] }),
  });
};

export const useDeleteDrill = (): UseMutationResult<void, Error, number> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteDrill,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['drills'] }),
  });
};
