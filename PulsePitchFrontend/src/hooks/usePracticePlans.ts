import { useMutation, useQuery, useQueryClient, UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import {
  attachPracticePlanToEvent,
  copyPracticePlan,
  createPracticePlan,
  deletePracticePlan,
  fetchPracticePlan,
  fetchPracticePlanForEvent,
  fetchPracticePlans,
  schedulePracticePlan,
  updatePracticePlan,
} from '../managers/PracticePlanManager';
import {
  AttachPracticePlanDTO,
  CopyPracticePlanDTO,
  CreatePracticePlanDTO,
  PracticePlanDTO,
  PracticePlanSummaryDTO,
  SavePracticePlanDTO,
  SchedulePracticePlanDTO,
} from '../types/practicePlans';
import { teamEventKeys } from './useEvents';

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

export const usePracticePlanForEvent = (teamEventId: number | undefined): UseQueryResult<PracticePlanDTO | null, Error> =>
  useQuery({
    queryKey: [PLANS_KEY, 'event', teamEventId],
    queryFn: () => fetchPracticePlanForEvent(teamEventId!),
    enabled: teamEventId !== undefined,
  });

const useInvalidatingMutation = <TVariables>(
  mutationFn: (variables: TVariables) => Promise<PracticePlanDTO>,
): UseMutationResult<PracticePlanDTO, Error, TVariables> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (plan) => {
      queryClient.setQueryData([PLANS_KEY, 'plan', plan.id], plan);
      if (plan.teamEventId !== null) void queryClient.invalidateQueries({ queryKey: [PLANS_KEY, 'event', plan.teamEventId] });
      return queryClient.invalidateQueries({ queryKey: [PLANS_KEY, 'team', plan.teamId] });
    },
  });
};

export const useCreatePracticePlan = () =>
  useInvalidatingMutation((plan: CreatePracticePlanDTO) => createPracticePlan(plan));

export const useUpdatePracticePlan = () =>
  useInvalidatingMutation(({ id, plan }: { id: number; plan: SavePracticePlanDTO }) => updatePracticePlan(id, plan));

export const useAttachPracticePlan = () =>
  useInvalidatingMutation(({ teamEventId, attach }: { teamEventId: number; attach: AttachPracticePlanDTO }) =>
    attachPracticePlanToEvent(teamEventId, attach),
  );

export const useCopyPracticePlan = () =>
  useInvalidatingMutation(({ id, copy }: { id: number; copy: CopyPracticePlanDTO }) => copyPracticePlan(id, copy));

export const useSchedulePracticePlan = () => {
  const queryClient = useQueryClient();
  return useInvalidatingMutation(async ({ id, schedule }: { id: number; schedule: SchedulePracticePlanDTO }) => {
    const plan = await schedulePracticePlan(id, schedule);
    void queryClient.invalidateQueries({ queryKey: teamEventKeys.all });
    return plan;
  });
};

export const useDeletePracticePlan = (teamId: number): UseMutationResult<void, Error, number> => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deletePracticePlan,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [PLANS_KEY, 'team', teamId] }),
        queryClient.invalidateQueries({ queryKey: [PLANS_KEY, 'event'] }),
      ]),
  });
};
