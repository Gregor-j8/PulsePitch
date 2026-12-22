import { endAfterStart } from "../../utils/calendar";

export interface EventFormValues {
  title: string;
  description: string;
  start: string;
  end: string;
  eventTypeId: string;
  teamId: string;
}

export interface GameFormValues {
  start: string;
  end: string;
  homeTeamId: string;
  awayTeamId: string;
  message: string;
  result: string;
}

export type FormErrors<T> = Partial<Record<keyof T, string>>;

const validateTimes = (start: string, end: string) => {
  const errors: { start?: string; end?: string } = {};
  if (!start) errors.start = "Pick a start time";
  if (!end) errors.end = "Pick an end time";
  else if (start && !endAfterStart(start, end)) errors.end = "End must be after the start";
  return errors;
};

export const validateEvent = (values: EventFormValues): FormErrors<EventFormValues> => {
  const errors: FormErrors<EventFormValues> = validateTimes(values.start, values.end);
  if (!values.title.trim()) errors.title = "Give the event a title";
  if (!values.eventTypeId) errors.eventTypeId = "Choose a type";
  if (!values.teamId) errors.teamId = "Choose a team";
  return errors;
};

export const validateGame = (values: GameFormValues, requireOpponent: boolean): FormErrors<GameFormValues> => {
  const errors: FormErrors<GameFormValues> = validateTimes(values.start, values.end);
  if (!values.homeTeamId) errors.homeTeamId = "Choose your team";
  if (requireOpponent && !values.awayTeamId) errors.awayTeamId = "Choose an opponent";
  return errors;
};

export const hasErrors = (errors: object) => Object.keys(errors).length > 0;
