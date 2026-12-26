import { DrillDTO } from './drills';

export interface PracticePlanGroupDTO {
  name: string;
  playerIds: number[];
}

export interface PracticePlanItemDTO {
  id: number;
  order: number;
  minutes: number;
  notes: string;
  drillId: number | null;
  drill: DrillDTO | null;
  customTitle: string | null;
  formationId: number | null;
  formationName: string | null;
  groups: PracticePlanGroupDTO[];
}

export interface PracticePlanDTO {
  id: number;
  teamId: number;
  title: string;
  focus: string;
  notes: string;
  plannedMinutes: number;
  isTemplate: boolean;
  teamEventId: number | null;
  eventStart: string | null;
  eventEnd: string | null;
  createdAt: string;
  updatedAt: string;
  items: PracticePlanItemDTO[];
}

export interface PracticePlanSummaryDTO {
  id: number;
  teamId: number;
  title: string;
  focus: string;
  plannedMinutes: number;
  totalMinutes: number;
  itemCount: number;
  isTemplate: boolean;
  teamEventId: number | null;
  eventStart: string | null;
  updatedAt: string;
}

export interface SavePracticePlanItemDTO {
  minutes: number;
  notes: string;
  drillId: number | null;
  customTitle: string | null;
  formationId: number | null;
  groups: PracticePlanGroupDTO[];
}

export interface SavePracticePlanDTO {
  title: string;
  focus: string;
  notes: string;
  plannedMinutes: number;
  items: SavePracticePlanItemDTO[];
  expectedUpdatedAt?: string | null;
}

export interface CreatePracticePlanDTO extends SavePracticePlanDTO {
  teamId: number;
  isTemplate: boolean;
}

export interface AttachPracticePlanDTO {
  sourcePlanId: number | null;
}

export interface CopyPracticePlanDTO {
  asTemplate: boolean;
  title?: string;
}

export interface SchedulePracticePlanDTO {
  start: string;
  end?: string;
  title?: string;
  description?: string;
}
