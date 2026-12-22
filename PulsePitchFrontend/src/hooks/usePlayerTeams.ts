import { useQuery, useMutation, useQueryClient, UseQueryResult, UseMutationResult } from '@tanstack/react-query';
import {fetchPlayerTeams, fetchPlayerTeamById, deletePlayerTeam, getCurrentPlayerTeams} from '../managers/PlayerTeamManagers';
import { PlayerTeamDTO, GetTeamsByPlayerIdDTO } from '../types';
import { AxiosResponse } from 'axios';

export const usePlayerTeams = (): UseQueryResult<PlayerTeamDTO[], Error> => {
  return useQuery({
    queryKey: ['playerTeams'],
    queryFn: fetchPlayerTeams,
  });
};

export const useGetPlayersFromTeam = (id?: number): UseQueryResult<PlayerTeamDTO[], Error> => {
  return useQuery({
    queryKey: ['playerTeam', 'team', id],
    queryFn: () => fetchPlayerTeamById(id!),
    enabled: !!id,
  });
};

export const useCurrentPlayerTeam = (id?: number): UseQueryResult<AxiosResponse<GetTeamsByPlayerIdDTO[]>, Error> => {
  return useQuery({
    queryKey: ['playerTeam', 'player', id],
    queryFn: () => getCurrentPlayerTeams(id!),
    enabled: !!id,
  });
};

export const useDeletePlayerTeam = (): UseMutationResult<void, Error, number> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deletePlayerTeam,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playerTeam'] });
    },
  });
};
