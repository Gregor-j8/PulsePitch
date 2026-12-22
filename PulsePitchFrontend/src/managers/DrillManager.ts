import axiosClient from './AxiosClient';
import { DrillDTO, DrillFilters, UpsertDrillDTO } from '../types/drills';

export const fetchDrills = async (filters: DrillFilters): Promise<DrillDTO[]> => {
  const { data } = await axiosClient.get<DrillDTO[]>('/drills', {
    params: {
      teamId: filters.teamId || undefined,
      category: filters.category || undefined,
      search: filters.search || undefined,
    },
  });
  return data;
};

export const fetchDrillCategories = async (): Promise<string[]> => {
  const { data } = await axiosClient.get<string[]>('/drills/categories');
  return data;
};

export const createDrill = async (drill: UpsertDrillDTO): Promise<DrillDTO> => {
  const { data } = await axiosClient.post<DrillDTO>('/drills', drill);
  return data;
};

export const deleteDrill = async (id: number): Promise<void> => {
  await axiosClient.delete(`/drills/${id}`);
};
