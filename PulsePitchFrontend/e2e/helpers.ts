import { APIRequestContext, Page, expect } from "@playwright/test";

export const requiredEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} before running the e2e tests.`);
  return value;
};

export const teamId = () => Number(requiredEnv("E2E_TEAM_ID"));
export const plansPath = () => `/teams/${teamId()}/practices`;
export const uniqueTitle = (label: string) => `E2E ${label} ${Date.now()}`;

export const logIn = async (page: Page, email: string, password: string) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
};

interface PlanSummary {
  id: number;
  title: string;
  teamEventId: number | null;
}

export interface CreatedPlan extends PlanSummary {
  updatedAt: string;
}

export const createPlanViaApi = async (
  request: APIRequestContext,
  title: string,
  options: { isTemplate?: boolean } = {},
): Promise<CreatedPlan> => {
  const response = await request.post("/api/practiceplans", {
    data: {
      teamId: teamId(),
      isTemplate: options.isTemplate ?? false,
      title,
      focus: "",
      notes: "",
      plannedMinutes: 60,
      items: [{ customTitle: "Warm-up jog", minutes: 10, notes: "", drillId: null, formationId: null, groups: [] }],
    },
  });
  expect(response.status(), await response.text()).toBe(201);
  return response.json();
};

export const schedulePlanViaApi = async (request: APIRequestContext, planId: number, start: Date): Promise<CreatedPlan> => {
  const response = await request.post(`/api/practiceplans/${planId}/schedule`, { data: { start: toLocalIso(start) } });
  expect(response.status(), await response.text()).toBe(201);
  return response.json();
};

export const deletePlanViaApi = (request: APIRequestContext, planId: number) => request.delete(`/api/practiceplans/${planId}`);

export const deleteEventViaApi = (request: APIRequestContext, eventId: number) => request.delete(`/api/event/${eventId}`);

const isTestData = (item: { title: string }) => item.title.startsWith("E2E ");

// Removes every plan and calendar event the tests created; their titles all start with "E2E ".
export const cleanUpTestPlans = async (request: APIRequestContext) => {
  const plans: PlanSummary[] = await (await request.get(`/api/practiceplans?teamId=${teamId()}`)).json();
  for (const plan of plans.filter(isTestData)) await deletePlanViaApi(request, plan.id);

  const me: { id: number } = await (await request.get("/api/auth/me")).json();
  const events: { id: number; title: string; teamId: number }[] = await (await request.get(`/api/event/user/${me.id}`)).json();
  for (const event of events.filter((e) => e.teamId === teamId() && isTestData(e))) await deleteEventViaApi(request, event.id);
};

export const toLocalIso = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const tomorrowAt = (hour: number) => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(hour, 0, 0, 0);
  return date;
};
