import { Locator, Page, expect, test } from "@playwright/test";
import {
  cleanUpTestPlans,
  createPlanViaApi,
  deletePlanViaApi,
  logIn,
  plansPath,
  schedulePlanViaApi,
  teamId,
  toLocalIso,
  tomorrowAt,
  uniqueTitle,
} from "./helpers";

const timelineBlocks = (page: Page) => page.getByRole("region", { name: "Practice timeline" }).locator("ol > li");
const paletteDrills = (page: Page) => page.getByRole("region", { name: "Drill library" }).locator("ul > li");
const addDrillButtons = (page: Page) => page.getByRole("button", { name: /^Add .+ to the plan$/ });

const drillNameOf = async (addButton: Locator) =>
  (await addButton.getAttribute("aria-label"))!.replace(/^Add /, "").replace(/ to the plan$/, "");

const dragTo = async (page: Page, source: Locator, target: Locator) => {
  const from = (await source.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + from.height / 2, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 20 });
  await page.mouse.up();
};

const openAgendaOn = async (page: Page, day: Date) => {
  await page.goto("/calendar");
  await page.getByRole("radio", { name: "Agenda" }).click();
  if (day.getMonth() !== new Date().getMonth()) await page.getByRole("button", { name: "Next" }).click();
};

test.afterEach(async ({ request }) => {
  await cleanUpTestPlans(request);
});

test("coach builds a plan with a drill, a custom block and two groups, and it saves", async ({ page }) => {
  const title = uniqueTitle("Build");
  await page.goto(`${plansPath()}/new`);
  await page.getByLabel("Title", { exact: true }).fill(title);

  const firstAdd = addDrillButtons(page).first();
  const drillName = await drillNameOf(firstAdd);
  await firstAdd.click();
  await page.getByRole("button", { name: /Add custom block/ }).click();
  await page.getByLabel("Title of block 2").fill("Water break");
  await page.getByLabel("Minutes for Water break").fill("5");
  await page.getByRole("button", { name: "Move Water break up" }).click();
  await expect(timelineBlocks(page).first().getByLabel("Title of block 1")).toHaveValue("Water break");

  const drillBlock = timelineBlocks(page).filter({ hasText: drillName });
  await drillBlock.getByRole("button", { name: "Details" }).click();
  await drillBlock.getByRole("button", { name: "Split into groups" }).click();
  await expect(drillBlock.getByRole("textbox", { name: /^Name of group/ })).toHaveCount(2);

  const playerSelects = drillBlock.locator('select[aria-label^="Group for "]');
  if ((await playerSelects.count()) > 0) {
    await expect(playerSelects.first().locator("option")).toHaveText(["No group", "Bibs", "Non-bibs"]);
    await playerSelects.first().selectOption({ label: "Non-bibs" });
    await drillBlock.getByRole("button", { name: "Split players randomly" }).click();
  }

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Plan saved")).toBeVisible();
  await expect(page).toHaveURL(/\/practices\/\d+$/);
  await expect(page.getByRole("button", { name: "Saved" })).toBeDisabled();

  await page.reload();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(title);
  await expect(timelineBlocks(page)).toHaveCount(2);
  await expect(timelineBlocks(page).filter({ hasText: drillName })).toContainText("2 groups");
});

test("dragging a drill from the library drops it into the timeline, and blocks can be dragged to reorder", async ({ page }) => {
  await page.goto(`${plansPath()}/new`);
  await page.getByLabel("Title", { exact: true }).fill(uniqueTitle("Drag"));

  await dragTo(page, paletteDrills(page).first(), page.getByText("Drag drills here to build the practice."));
  await expect(timelineBlocks(page)).toHaveCount(1);

  await page.getByRole("button", { name: /Add custom block/ }).click();
  await page.getByLabel("Title of block 2").fill("Cool-down");
  await dragTo(page, page.getByRole("button", { name: /^Reorder Cool-down/ }), timelineBlocks(page).first());
  await expect(timelineBlocks(page).first().getByLabel("Title of block 1")).toHaveValue("Cool-down");
});

test("the eye button opens a drill's details", async ({ page }) => {
  await page.goto(`${plansPath()}/new`);
  const drillName = await drillNameOf(addDrillButtons(page).first());
  await page.getByRole("button", { name: `View ${drillName}` }).click();
  await expect(page.getByRole("dialog")).toContainText(drillName);
});

test("save as template creates a template the plans list shows", async ({ page, request }) => {
  const plan = await createPlanViaApi(request, uniqueTitle("Template source"));
  await page.goto(`${plansPath()}/${plan.id}`);

  await page.getByRole("button", { name: "Save as template" }).click();
  await expect(page.getByText("Saved as a template")).toBeVisible();
  await expect(page).not.toHaveURL(new RegExp(`/practices/${plan.id}$`));

  await page.goto(plansPath());
  await page.getByRole("tab", { name: /Templates/ }).click();
  await expect(page.getByText(plan.title).first()).toBeVisible();
});

test("save as template on a brand-new plan makes only the template", async ({ page, request }) => {
  const title = uniqueTitle("New template");
  await page.goto(`${plansPath()}/new`);
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByRole("button", { name: /Add custom block/ }).click();

  await page.getByRole("button", { name: "Save as template" }).click();
  await expect(page.getByText("Saved as a template")).toBeVisible();
  await expect(page).toHaveURL(/\/practices\/\d+$/);

  const response = await request.get(`/api/practiceplans?teamId=${teamId()}`);
  const matching = (await response.json()).filter((plan: { title: string }) => plan.title === title);
  expect(matching).toHaveLength(1);
  expect(matching[0].isTemplate).toBe(true);
});

test("leaving with unsaved changes asks first",async ({ page, request }) => {
  const plan = await createPlanViaApi(request, uniqueTitle("Unsaved"));
  await page.goto(`${plansPath()}/${plan.id}`);
  await page.getByLabel("Title", { exact: true }).fill(`${plan.title} edited`);

  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("link", { name: "All plans" }).click();
  await expect(page).toHaveURL(new RegExp(`/practices/${plan.id}$`));

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("link", { name: "All plans" }).click();
  await expect(page).toHaveURL(new RegExp(`${plansPath()}$`));
});

test("saving over someone else's newer save shows the conflict banner", async ({ page, context, request }) => {
  const plan = await createPlanViaApi(request, uniqueTitle("Conflict"));
  const otherTab = await context.newPage();
  await page.goto(`${plansPath()}/${plan.id}`);
  await otherTab.goto(`${plansPath()}/${plan.id}`);

  await otherTab.getByLabel("Title", { exact: true }).fill(`${plan.title} theirs`);
  await otherTab.getByRole("button", { name: "Save", exact: true }).click();
  await expect(otherTab.getByText("Plan saved")).toBeVisible();

  await page.getByLabel("Title", { exact: true }).fill(`${plan.title} mine`);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Someone else saved this plan" })).toBeVisible();

  await page.getByRole("button", { name: "Load their version" }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(`${plan.title} theirs`);
});

test("scheduling adds a practice to the calendar that links to its plan", async ({ page, request }) => {
  const plan = await createPlanViaApi(request, uniqueTitle("Schedule"));
  const start = tomorrowAt(10);
  await page.goto(`${plansPath()}/${plan.id}`);

  await page.getByRole("button", { name: "Schedule" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Start").fill(toLocalIso(start));
  await dialog.getByRole("button", { name: "Schedule" }).click();
  await expect(page.getByText("Practice added to the team calendar")).toBeVisible();
  await expect(page.getByText("This is the plan for a scheduled practice.")).toBeVisible();
  const scheduledUrl = page.url();

  await openAgendaOn(page, start);
  await page.getByRole("button", { name: new RegExp(plan.title) }).click();
  await page.getByRole("link", { name: /View practice plan/ }).click();
  await expect(page).toHaveURL(scheduledUrl);
});

test("coach adds a blank plan to a calendar event that has none", async ({ page, request }) => {
  const source = await createPlanViaApi(request, uniqueTitle("Attach"));
  const start = tomorrowAt(14);
  const scheduled = await schedulePlanViaApi(request, source.id, start);
  await deletePlanViaApi(request, scheduled.id);

  await openAgendaOn(page, start);
  await page.getByRole("button", { name: new RegExp(source.title) }).click();
  await page.getByRole("button", { name: /Add a practice plan/ }).click();
  await page.getByRole("button", { name: "Create plan" }).click();

  await expect(page.getByText("Practice plan added")).toBeVisible();
  await expect(page).toHaveURL(/\/practices\/\d+$/);
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(source.title);
  await expect(page.getByText("This is the plan for a scheduled practice.")).toBeVisible();
});

test("a player sees a scheduled plan read-only and can't open drafts", async ({ browser, request }) => {
  const playerEmail = process.env.E2E_PLAYER_EMAIL;
  const playerPassword = process.env.E2E_PLAYER_PASSWORD;
  test.skip(!playerEmail || !playerPassword, "Set E2E_PLAYER_EMAIL and E2E_PLAYER_PASSWORD to run the player check.");

  const draft = await createPlanViaApi(request, uniqueTitle("Player draft"));
  const scheduled = await schedulePlanViaApi(request, draft.id, tomorrowAt(18));

  const playerContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await playerContext.newPage();
  await logIn(page, playerEmail!, playerPassword!);

  await page.goto(`${plansPath()}/${scheduled.id}`);
  await expect(page.getByRole("heading", { name: draft.title })).toBeVisible();
  await expect(page.getByText("Warm-up jog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save", exact: true })).toHaveCount(0);

  await page.goto(`${plansPath()}/${draft.id}`);
  await expect(page.getByText("This practice plan doesn't exist or you can't see it.")).toBeVisible();
  await playerContext.close();
});
