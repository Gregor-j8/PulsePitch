import { addDays, addMinutes, setHours, startOfDay } from "date-fns";
import { formatDateTimeLocal } from "./dateFormat";

const TEAM_COLORS = ["#0284c7", "#7c3aed", "#db2777", "#0d9488", "#ea580c", "#4f46e5", "#65a30d", "#be123c"];

export const DEFAULT_DURATION_MINUTES = 60;
export const DEFAULT_START_HOUR = 18;

const FALLBACK_TEAM_COLOR = "#475569";

export const getTeamColor = (teamId: number): string => TEAM_COLORS[Math.abs(teamId) % TEAM_COLORS.length] ?? FALLBACK_TEAM_COLOR;

export const toDateTimeInput = (date: string | Date): string => formatDateTimeLocal(date);

export interface TimeRange {
  start: string;
  end: string;
}

export const defaultRangeFor = (day: Date, allDay: boolean): TimeRange => {
  const start = allDay ? setHours(startOfDay(day), DEFAULT_START_HOUR) : day;
  return { start: toDateTimeInput(start), end: toDateTimeInput(addMinutes(start, DEFAULT_DURATION_MINUTES)) };
};

export const nextFreeRange = (): TimeRange => {
  const now = new Date();
  const day = now.getHours() < DEFAULT_START_HOUR ? now : addDays(now, 1);
  return defaultRangeFor(day, true);
};

export const endAfterStart = (start: string, end: string): boolean => !!start && !!end && new Date(end) > new Date(start);
