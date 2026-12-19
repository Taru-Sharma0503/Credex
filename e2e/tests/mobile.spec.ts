import { expect, test, type Page } from "@playwright/test";
import { calculate, createShareLink } from "./helpers";

/** True when the page is wider than the screen, i.e. the user would have to scroll sideways. */
const overflowsHorizontally = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

test.describe("mobile layout @mobile", () => {
  test("results and the email form fit a phone screen", async ({ page }) => {
    await calculate(page);
    await expect(page.getByLabel("Work email")).toBeVisible();
    expect(await overflowsHorizontally(page)).toBe(false);
  });

  test("the shared report fits a phone screen", async ({ page }) => {
    await calculate(page);
    await page.goto(await createShareLink(page));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await overflowsHorizontally(page)).toBe(false);
  });
});
