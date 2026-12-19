import { expect, test } from "@playwright/test";
import { calculate, createShareLink } from "./helpers";

test.describe("shareable report", () => {
  test("opens as a read-only public page without the workload name", async ({ page }) => {
    await calculate(page);
    const url = await createShareLink(page);

    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^\$[\d,]+ a month in LLM savings$/);
    await expect(page.getByText("Shared savings report")).toBeVisible();
    await expect(page.getByText("300,000 requests/month · 2,000 tokens in · 400 out")).toBeVisible();
    // Labels are dropped before saving: someone's "Acme Corp" must never be public.
    await expect(page.locator("body")).not.toContainText("Acme");
    // Visitors get an invitation to run their own numbers, not the owner's email form.
    await expect(page.getByRole("link", { name: "Check my LLM bill" })).toHaveAttribute("href", "/#workload");
    await expect(page.getByLabel("Work email")).toHaveCount(0);
  });

  test("has link-preview tags and a generated preview image", async ({ page, request }) => {
    await calculate(page);
    const url = await createShareLink(page);
    await page.goto(url);

    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /a month in LLM savings/);
    const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
    const twitterImage = await page.locator('meta[name="twitter:image"]').getAttribute("content");

    for (const src of [ogImage, twitterImage]) {
      expect(src).toBeTruthy();
      const res = await request.get(src!);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toBe("image/png");
    }
  });

  test("explains a missing report", async ({ page }) => {
    await page.goto("/r/AAAAAAAAAAAA");
    await expect(page.getByRole("heading", { name: "This report doesn't exist" })).toBeVisible();
    // Next adds its own noindex tag on not-found pages next to ours; every one must say noindex.
    const robots = await page.locator('meta[name="robots"]').evaluateAll((tags) => tags.map((t) => t.getAttribute("content")));
    expect(robots.length).toBeGreaterThan(0);
    for (const content of robots) expect(content).toMatch(/noindex/);
  });
});
