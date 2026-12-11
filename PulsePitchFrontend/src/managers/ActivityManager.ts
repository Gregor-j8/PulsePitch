import axiosClient from './AxiosClient';
import { ActivityItemDTO } from '../types';

export const fetchMyActivity = async (): Promise<ActivityItemDTO[]> => {
  const { data } = await axiosClient.get<ActivityItemDTO[]>('/activity');
  return data;
};
