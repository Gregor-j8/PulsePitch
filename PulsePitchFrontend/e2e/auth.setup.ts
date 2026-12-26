import { test as setup } from "@playwright/test";
import { COACH_STATE_PATH } from "../playwright.config";
import { logIn, requiredEnv } from "./helpers";

setup("log in as a coach", async ({ page }) => {
  await logIn(page, requiredEnv("E2E_COACH_EMAIL"), requiredEnv("E2E_COACH_PASSWORD"));
  await page.context().storageState({ path: COACH_STATE_PATH });
});
