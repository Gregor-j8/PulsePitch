import { useMutation, UseMutationResult } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import * as api from '../managers/PlayGeneratorManager';

export const useGeneratePlay = (): UseMutationResult<
  api.GeneratePlayResponse,
  AxiosError<{ detail: api.PlayGeneratorErrorDetail }>,
  api.GeneratePlayRequest
> => {
  return useMutation({ mutationFn: api.generatePlay });
};
