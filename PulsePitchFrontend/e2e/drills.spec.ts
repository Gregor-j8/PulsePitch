import { APIRequestContext, expect, test } from "@playwright/test";
import { cleanUpTestPlans, teamId, uniqueTitle } from "./helpers";

interface Drill {
  id: number;
  title: string;
}

const teamDrills = async (request: APIRequestContext): Promise<Drill[]> =>
  (await request.get(`/api/drills?teamId=${teamId()}`)).json();

test.afterEach(async ({ request }) => {
  await cleanUpTestPlans(request);
  for (const drill of (await teamDrills(request)).filter((d) => d.title.startsWith("E2E "))) {
    await request.delete(`/api/drills/${drill.id}`);
  }
});

test("a deleted team drill stays in practice plans as a block with the same name", async ({ page, request }) => {
  const drillTitle = uniqueTitle("Rondo");
  await page.goto(`/teams/${teamId()}/drills`);
  await page.getByRole("button", { name: "Add team drill" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Title").fill(drillTitle);
  await form.getByLabel("How it runs").fill("Four players keep the ball from two defenders.");
  await form.getByLabel("Min players").fill("6");
  await form.getByLabel("Minutes").fill("15");
  await form.getByRole("button", { name: "Add drill" }).click();
  await expect(page.getByText("Drill added")).toBeVisible();

  const drill = (await teamDrills(request)).find((d) => d.title === drillTitle);
  expect(drill).toBeDefined();

  const planResponse = await request.post("/api/practiceplans", {
    data: {
      teamId: teamId(),
      isTemplate: false,
      title: uniqueTitle("Uses team drill"),
      plannedMinutes: 60,
      items: [{ drillId: drill!.id, minutes: 15, groups: [] }],
    },
  });
  expect(planResponse.status()).toBe(201);
  const plan = await planResponse.json();

  await page.getByText(drillTitle).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText(/Practice plans that use it keep the block under the same name/)).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Drill deleted")).toBeVisible();

  const planAfter = await (await request.get(`/api/practiceplans/${plan.id}`)).json();
  expect(planAfter.items[0].drillId).toBeNull();
  expect(planAfter.items[0].customTitle).toBe(drillTitle);
});

test("saving a plan whose drill was deleted elsewhere turns the drill into a custom block", async ({ page, request }) => {
  const drillTitle = uniqueTitle("Overload");
  const drillResponse = await request.post("/api/drills", {
    data: { title: drillTitle, category: "Passing", description: "3v2 to a target.", minPlayers: 5, durationMinutes: 10, teamId: teamId() },
  });
  expect(drillResponse.status(), await drillResponse.text()).toBe(201);
  const drill: Drill = await drillResponse.json();

  const planResponse = await request.post("/api/practiceplans", {
    data: {
      teamId: teamId(),
      isTemplate: false,
      title: uniqueTitle("Stale drill"),
      plannedMinutes: 60,
      items: [{ drillId: drill.id, minutes: 10, groups: [] }],
    },
  });
  expect(planResponse.status()).toBe(201);
  const plan = await planResponse.json();

  await page.goto(`/teams/${teamId()}/practices/${plan.id}`);
  await expect(page.getByRole("region", { name: "Practice timeline" })).toContainText(drillTitle);

  expect((await request.delete(`/api/drills/${drill.id}`)).ok()).toBe(true);
  await page.getByRole("button", { name: /Add custom block/ }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await expect(page.getByText(/A drill in this plan was deleted, so it's a custom block now/)).toBeVisible();
  await expect(page.getByLabel("Title of block 1")).toHaveValue(drillTitle);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Plan saved")).toBeVisible();
});
