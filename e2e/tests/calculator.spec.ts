import { expect, test } from "@playwright/test";
import { BIG_WORKLOAD, TINY_WORKLOAD, calculate, fillLine } from "./helpers";

test.describe("cost calculator", () => {
  test("turns a manual workload into a savings report", async ({ page }) => {
    await calculate(page);

    const headline = page.getByRole("region", { name: "Headline numbers" });
    await expect(headline.getByText("You pay today")).toBeVisible();
    await expect(headline.getByText(/^\$[\d,]+$/).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Where the savings come from" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Acme Corp support bot" })).toBeVisible();
    await expect(page.getByText("300,000 requests/month · 2,000 tokens in · 400 out")).toBeVisible();
    // More than $1,000/month saved ⇒ the Meterline call offer.
    await expect(page.getByRole("heading", { name: "This is worth a conversation" })).toBeVisible();
  });

  test("says so honestly when there is little to save", async ({ page }) => {
    await calculate(page, TINY_WORKLOAD);
    await expect(page.getByRole("heading", { name: "Your setup is already lean" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Tell me when prices drop" })).toBeVisible();
  });

  test("falls back to the manual form when AI fill is off", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("AI fill is unavailable right now.")).toBeVisible();
  });

  test("points to the missing fields instead of calculating", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Calculate my savings" }).click();
    await expect(page.getByText(/Please fix the \d+ highlighted fields? above\./)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your savings report" })).toHaveCount(0);
  });

  test("keeps inputs after a reload", async ({ page }) => {
    await page.goto("/");
    await fillLine(page, BIG_WORKLOAD);
    await page.reload();
    await expect(page.getByLabel("Name (optional)")).toHaveValue("Acme Corp support bot");
    await expect(page.getByLabel("Current model")).toHaveValue("gpt-6.3-astra");
  });

  test("marks the report out of date after an edit and blocks sharing it", async ({ page }) => {
    await calculate(page);
    await page.getByLabel("Requests per month").fill("500000");
    await expect(page.getByText("You changed your inputs.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Get a shareable link" })).toBeDisabled();
  });
});
