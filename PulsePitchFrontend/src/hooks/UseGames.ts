import { useQuery, useMutation, useQueryClient, UseQueryResult, UseMutationResult } from '@tanstack/react-query';
import { createTeamGame, deleteTeamGame, editTeamGame, fetchTeamGameByTeamId, fetchTeamGamesById } from '../managers/GamesManager';
import { TeamGameDTO } from '../types';

export const teamGameKeys = {
  all: ['teamGames'] as const,
  forTeams: (teamIds: number[]) => ['teamGames', 'teams', teamIds] as const,
  detail: (gameId?: number) => ['teamGames', 'detail', gameId] as const,
};

export const useTeamGames = (home: boolean, teamIds: number[]): UseQueryResult<TeamGameDTO[], Error> => {
  return useQuery({
    queryKey: teamGameKeys.forTeams(teamIds),
    queryFn: () => fetchTeamGameByTeamId(home, teamIds),
    enabled: teamIds.length > 0,
  });
};

export const useTeamGame = (id?: number): UseQueryResult<TeamGameDTO, Error> => {
  return useQuery({
    queryKey: teamGameKeys.detail(id),
    queryFn: () => fetchTeamGamesById(id!),
    enabled: !!id
  });
};

export const useCreateTeamGame = (): UseMutationResult<TeamGameDTO, Error, Partial<TeamGameDTO>> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createTeamGame,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamGameKeys.all });
    },
  });
};

interface EditTeamGameVariables {
  id: number;
  data: Partial<TeamGameDTO>;
}

export const useEditTeamGame = (): UseMutationResult<TeamGameDTO, Error, EditTeamGameVariables> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: EditTeamGameVariables) => editTeamGame(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamGameKeys.all });
    },
  });
};

export const useDeleteTeamGame = (): UseMutationResult<void, Error, number> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteTeamGame,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamGameKeys.all });
    }
  });
};
