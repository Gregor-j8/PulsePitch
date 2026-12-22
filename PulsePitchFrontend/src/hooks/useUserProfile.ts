import { useMutation, useQuery, useQueryClient, UseQueryResult, UseMutationResult } from "@tanstack/react-query";
import { deleteUserProfile, editUserProfile, fetchUserProfileById, searchUserProfiles } from "../managers/UserProfile";
import { UserProfileDTO } from "../types";
import type { UserProfileSummaryDTO } from "../types/dtos";

export const MIN_USER_SEARCH_LENGTH = 2;

export const useUserSearch = (query: string): UseQueryResult<UserProfileSummaryDTO[], Error> => {
  const term = query.trim();
  return useQuery({
    queryKey: ['userprofiles', 'search', term],
    queryFn: () => searchUserProfiles(term),
    enabled: term.length >= MIN_USER_SEARCH_LENGTH,
    staleTime: 30 * 1000,
  });
};

export const useUserProfile = (id?: number): UseQueryResult<UserProfileDTO, Error> => {
  return useQuery({
    queryKey: ['userprofiles', id],
    queryFn: () => fetchUserProfileById(id!),
    enabled: !!id,
  });
};

interface EditUserProfileVariables {
  id: number;
  data: Partial<UserProfileDTO>;
}

export const useEditUserProfile = (): UseMutationResult<UserProfileDTO, Error, EditUserProfileVariables> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: EditUserProfileVariables) => editUserProfile(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['userprofiles'] });
      queryClient.invalidateQueries({ queryKey: ['userprofile', variables.id] });
    },
  });
};

export const useDeleteUserProfile = (): UseMutationResult<void, Error, number> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => deleteUserProfile(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userprofiles'] });
    },
  });
};
