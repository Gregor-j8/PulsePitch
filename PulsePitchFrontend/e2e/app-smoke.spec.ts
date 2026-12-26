import { Page, TestInfo, expect, test } from "@playwright/test";
import { logIn, teamId } from "./helpers";

const teamPages = (id: number) => [
  `/teams/${id}`,
  `/teams/${id}/roster`,
  `/teams/${id}/tactics`,
  `/teams/${id}/drills`,
  `/teams/${id}/practices`,
  `/teams/${id}/practices/new`,
  `/teams/${id}/settings`,
];

const appPages = () => ["/", "/calendar", "/inbox", "/teams", "/video", ...teamPages(teamId())];

interface PageProblems {
  crashes: string[];
  serverErrors: string[];
  consoleErrors: string[];
}

const watchForProblems = (page: Page): PageProblems => {
  const problems: PageProblems = { crashes: [], serverErrors: [], consoleErrors: [] };
  page.on("pageerror", (error) => problems.crashes.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.consoleErrors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.url().includes("/api/") && response.status() >= 500)
      problems.serverErrors.push(`${response.status()} ${response.request().method()} ${new URL(response.url()).pathname}`);
  });
  return problems;
};

const visitEveryPage = async (page: Page, testInfo: TestInfo, paths: string[]) => {
  const problems = watchForProblems(page);
  for (const path of paths) {
    await test.step(path, async () => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(/page not found/i)).toHaveCount(0);
      await expect(page.locator("main")).not.toBeEmpty();
    });
  }
  for (const message of new Set(problems.consoleErrors)) testInfo.annotations.push({ type: "console error", description: message });
  expect(problems.crashes, "JavaScript errors").toEqual([]);
  expect(problems.serverErrors, "API calls that failed with a server error").toEqual([]);
};

test("every page loads for a coach without crashes or server errors", async ({ page, request }, testInfo) => {
  const me = await (await request.get("/api/auth/me")).json();
  await visitEveryPage(page, testInfo, [...appPages(), `/profile/${me.id}`]);
});

test("every page loads for a player without crashes or server errors", async ({ browser }, testInfo) => {
  const email = process.env.E2E_PLAYER_EMAIL;
  const password = process.env.E2E_PLAYER_PASSWORD;
  test.skip(!email || !password, "Set E2E_PLAYER_EMAIL and E2E_PLAYER_PASSWORD to run the player check.");

  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await logIn(page, email!, password!);
  const me = await (await page.request.get("/api/auth/me")).json();
  await visitEveryPage(page, testInfo, [...appPages().filter((path) => path !== "/video"), `/profile/${me.id}`]);
  await context.close();
});
