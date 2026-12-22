import { useQuery, useMutation, useQueryClient, UseQueryResult, UseMutationResult } from '@tanstack/react-query';
import { createPlayersinformation, deletePlayersinformation, editPlayersinformation, fetchPlayerByFormationId, fetchPlayersinformationsById } from '../managers/PlayersInFormationManager';
import { PlayersInFormationDTO } from '../types';

export const playersInFormationKeys = {
  all: ['playersInFormation'] as const,
  detail: (playerId?: number) => ['playersInFormation', 'detail', playerId] as const,
  byFormation: (formationId?: number) => ['playersInFormation', 'formation', formationId] as const,
};

export const usePlayersInFormations = (id?: number): UseQueryResult<PlayersInFormationDTO, Error> => {
  return useQuery({
    queryKey: playersInFormationKeys.detail(id),
    queryFn: () => fetchPlayersinformationsById(id!),
    enabled: !!id
  });
};

export const usePlayersByFormationId = (id?: number): UseQueryResult<PlayersInFormationDTO[], Error> => {
  return useQuery({
    queryKey: playersInFormationKeys.byFormation(id),
    queryFn: () => fetchPlayerByFormationId(id!),
    enabled: !!id
  });
};

export const useCreatePlayersInFormations = (): UseMutationResult<PlayersInFormationDTO, Error, Partial<PlayersInFormationDTO>> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createPlayersinformation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: playersInFormationKeys.all });
    },
  });
};

export const useEditPlayersInFormations = (): UseMutationResult<PlayersInFormationDTO, Error, PlayersInFormationDTO> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: PlayersInFormationDTO) => editPlayersinformation(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: playersInFormationKeys.all });
    },
  });
};

export const useDeletePlayersInFormations = (): UseMutationResult<void, Error, number> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deletePlayersinformation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: playersInFormationKeys.all });
    }
  });
};
