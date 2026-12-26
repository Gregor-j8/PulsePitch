import axiosClient from './AxiosClient';
import {
  AttachPracticePlanDTO,
  CopyPracticePlanDTO,
  CreatePracticePlanDTO,
  PracticePlanDTO,
  PracticePlanSummaryDTO,
  SavePracticePlanDTO,
  SchedulePracticePlanDTO,
} from '../types/practicePlans';

export const fetchPracticePlans = async (teamId: number): Promise<PracticePlanSummaryDTO[]> => {
  const { data } = await axiosClient.get<PracticePlanSummaryDTO[]>('/practiceplans', { params: { teamId } });
  return data;
};

export const fetchPracticePlan = async (id: number): Promise<PracticePlanDTO> => {
  const { data } = await axiosClient.get<PracticePlanDTO>(`/practiceplans/${id}`);
  return data;
};

export const fetchPracticePlanForEvent = async (teamEventId: number): Promise<PracticePlanDTO | null> => {
  const { data } = await axiosClient.get<PracticePlanDTO | ''>(`/practiceplans/event/${teamEventId}`);
  return data || null;
};

export const attachPracticePlanToEvent = async (teamEventId: number, attach: AttachPracticePlanDTO): Promise<PracticePlanDTO> => {
  const { data } = await axiosClient.post<PracticePlanDTO>(`/practiceplans/event/${teamEventId}`, attach);
  return data;
};

export const createPracticePlan = async (plan: CreatePracticePlanDTO): Promise<PracticePlanDTO> => {
  const { data } = await axiosClient.post<PracticePlanDTO>('/practiceplans', plan);
  return data;
};

export const updatePracticePlan = async (id: number, plan: SavePracticePlanDTO): Promise<PracticePlanDTO> => {
  const { data } = await axiosClient.put<PracticePlanDTO>(`/practiceplans/${id}`, plan);
  return data;
};

export const deletePracticePlan = async (id: number): Promise<void> => {
  await axiosClient.delete(`/practiceplans/${id}`);
};

export const copyPracticePlan = async (id: number, copy: CopyPracticePlanDTO): Promise<PracticePlanDTO> => {
  const { data } = await axiosClient.post<PracticePlanDTO>(`/practiceplans/${id}/copy`, copy);
  return data;
};

export const schedulePracticePlan = async (id: number, schedule: SchedulePracticePlanDTO): Promise<PracticePlanDTO> => {
  const { data } = await axiosClient.post<PracticePlanDTO>(`/practiceplans/${id}/schedule`, schedule);
  return data;
};
