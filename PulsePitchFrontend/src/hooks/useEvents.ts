import { useQuery, useMutation, useQueryClient, UseQueryResult, UseMutationResult } from '@tanstack/react-query';
import {getEvents, fetchTeamEvents, fetchTeamEventById, createTeamEvent, editTeamEvent, deleteTeamEvent} from '../managers/EventsManager';
import { TeamEventDTO, EventsDTO } from '../types';

export const teamEventKeys = {
  all: ['teamEvents'] as const,
  forUser: (userId: number) => ['teamEvents', 'user', userId] as const,
  detail: (eventId?: number) => ['teamEvents', 'detail', eventId] as const,
};

export const useTeamEvents = (id: number): UseQueryResult<TeamEventDTO[], Error> => {
  return useQuery({
    queryKey: teamEventKeys.forUser(id),
    queryFn: () => fetchTeamEvents(id),
  });
};

export const useTeamEvent = (id?: number): UseQueryResult<TeamEventDTO, Error> => {
  return useQuery({
    queryKey: teamEventKeys.detail(id),
    queryFn: () => fetchTeamEventById(id!),
    enabled: !!id
  });
};

export const useCreateTeamEvent = (): UseMutationResult<TeamEventDTO, Error, Partial<TeamEventDTO>> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createTeamEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamEventKeys.all });
    },
  });
};

interface EditTeamEventVariables {
  id: number;
  data: Partial<TeamEventDTO>;
}

export const useEditTeamEvent = (): UseMutationResult<TeamEventDTO, Error, EditTeamEventVariables> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: EditTeamEventVariables) => editTeamEvent(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamEventKeys.all });
      queryClient.invalidateQueries({ queryKey: ['practicePlans'] });
    },
  });
};

export const useDeleteTeamEvent = (): UseMutationResult<void, Error, number> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteTeamEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamEventKeys.all });
      queryClient.invalidateQueries({ queryKey: ['practicePlans'] });
    }
  });
};

export const useGetEventsForDropdown = (): UseQueryResult<EventsDTO[], Error> => {
  return useQuery({
    queryKey: ['eventDropDown'],
    queryFn: getEvents,
  });
};
