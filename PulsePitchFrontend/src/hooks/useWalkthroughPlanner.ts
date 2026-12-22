import { useQuery, useMutation, useQueryClient, UseQueryResult, UseMutationResult } from '@tanstack/react-query';
import * as api from '../managers/WalkthroughPlannerManager';
import { WalkthroughPlannerDTO } from '../types';

export const walkthroughKeys = {
  all: ['walkthroughPlanners'] as const,
  byFormation: (formationId: number) => ['walkthroughPlanners', 'formation', formationId] as const,
  detail: (id?: number) => ['walkthroughPlanners', 'detail', id] as const,
};

export const useGetWalkthroughsByFormationId = (formationId: number): UseQueryResult<WalkthroughPlannerDTO[], Error> => {
  return useQuery({
    queryKey: walkthroughKeys.byFormation(formationId),
    queryFn: () => api.fetchWalkthroughsByFormationId(formationId),
    enabled: !!formationId,
  });
};

export const useGetWalkthroughById = (id?: number): UseQueryResult<WalkthroughPlannerDTO, Error> => {
  return useQuery({
    queryKey: walkthroughKeys.detail(id),
    queryFn: () => api.fetchWalkthroughById(id!),
    enabled: !!id,
  });
};

export const useCreateWalkthrough = (): UseMutationResult<WalkthroughPlannerDTO, Error, Partial<WalkthroughPlannerDTO>> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: api.createWalkthrough,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: walkthroughKeys.all });
    },
  });
};

interface UpdateWalkthroughVariables {
  id: number;
  data: Partial<WalkthroughPlannerDTO>;
}

export const useUpdateWalkthrough = (): UseMutationResult<WalkthroughPlannerDTO, Error, UpdateWalkthroughVariables> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: UpdateWalkthroughVariables) => api.updateWalkthrough(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: walkthroughKeys.all });
    },
  });
};

export const useDeleteWalkthrough = (): UseMutationResult<void, Error, number> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: api.deleteWalkthrough,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: walkthroughKeys.all });
    },
  });
};
