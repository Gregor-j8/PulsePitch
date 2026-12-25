import { useMutation, useQuery, useQueryClient, UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import {
  copyPracticePlan,
  createPracticePlan,
  deletePracticePlan,
  fetchPracticePlan,
  fetchPracticePlans,
  schedulePracticePlan,
  updatePracticePlan,
} from '../managers/PracticePlanManager';
import {
  CopyPracticePlanDTO,
  CreatePracticePlanDTO,
  PracticePlanDTO,
  PracticePlanSummaryDTO,
  SavePracticePlanDTO,
  SchedulePracticePlanDTO,
} from '../types/practicePlans';

const PLANS_KEY = 'practicePlans';

export const usePracticePlans = (teamId: number): UseQueryResult<PracticePlanSummaryDTO[], Error> =>
  useQuery({
    queryKey: [PLANS_KEY, 'team', teamId],
    queryFn: () => fetchPracticePlans(teamId),
  });

export const usePracticePlan = (id: number | undefined): UseQueryResult<PracticePlanDTO, Error> =>
  useQuery({
    queryKey: [PLANS_KEY, 'plan', id],
    queryFn: () => fetchPracticePlan(id!),
    enabled: id !== undefined,
  });

const useInvalidatingMutation = <TVariables>(
  mutationFn: (variables: TVariables) => Promise<PracticePlanDTO>,
): UseMutationResult<PracticePlanDTO, Error, TVariables> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (plan) => {
      queryClient.setQueryData([PLANS_KEY, 'plan', plan.id], plan);
      return queryClient.invalidateQueries({ queryKey: [PLANS_KEY, 'team', plan.teamId] });
    },
  });
};

export const useCreatePracticePlan = () =>
  useInvalidatingMutation((plan: CreatePracticePlanDTO) => createPracticePlan(plan));

export const useUpdatePracticePlan = () =>
  useInvalidatingMutation(({ id, plan }: { id: number; plan: SavePracticePlanDTO }) => updatePracticePlan(id, plan));

export const useCopyPracticePlan = () =>
  useInvalidatingMutation(({ id, copy }: { id: number; copy: CopyPracticePlanDTO }) => copyPracticePlan(id, copy));

export const useSchedulePracticePlan = () =>
  useInvalidatingMutation(({ id, schedule }: { id: number; schedule: SchedulePracticePlanDTO }) =>
    schedulePracticePlan(id, schedule),
  );

export const useDeletePracticePlan = (teamId: number): UseMutationResult<void, Error, number> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deletePracticePlan,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [PLANS_KEY, 'team', teamId] }),
  });
};
