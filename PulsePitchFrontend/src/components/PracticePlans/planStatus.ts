import { format } from "date-fns";

interface PlanStatusFields {
  isTemplate: boolean;
  eventStart: string | null;
}

export const formatPlanStatus = (plan: PlanStatusFields) => {
  if (plan.isTemplate) return "Template";
  if (plan.eventStart) return `Scheduled · ${format(new Date(plan.eventStart), "EEE d MMM, p")}`;
  return "Draft";
};
