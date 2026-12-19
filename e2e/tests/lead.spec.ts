import { expect, test } from "@playwright/test";
import { TINY_WORKLOAD, calculate, readOutbox, uniqueEmail } from "./helpers";

test.describe("email lead capture", () => {
  test("saves the lead with optional details and emails the report link", async ({ page }) => {
    const email = uniqueEmail("cta");
    await calculate(page);

    await page.getByLabel("Work email").fill(email);
    await page.getByText("Add company, role and spend (optional)").click();
    await page.getByLabel("Company").fill("Hidden Co");
    await page.getByLabel("Role").fill("CTO");
    await page.getByLabel("Monthly LLM spend").selectOption("1k_10k");
    await page.getByRole("button", { name: "Talk to Meterline" }).click();

    await expect(page.getByRole("status").filter({ hasText: `Done. Check ${email}` })).toBeVisible();
    // Emailing saved the report, so the share link now shows the same report.
    const reportUrl = await page.getByLabel("Public link to this report").inputValue();
    const publicId = reportUrl.split("/r/")[1];

    const outbox = await readOutbox();
    const lead = outbox.leads.find((l) => l.email === email);
    expect(lead).toMatchObject({ publicId, company: "Hidden Co", role: "CTO", spendBand: "1k_10k", followUp: "meterline-cta", emailStatus: "sent" });
    const sent = outbox.emails.filter((e) => e.to === email);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.text).toContain(reportUrl);

    // The public page never shows what was typed into the form.
    await page.goto(reportUrl);
    await expect(page.locator("body")).not.toContainText(email);
    await expect(page.locator("body")).not.toContainText("Hidden Co");
  });

  test("offers a price-drop alert when the setup is already lean", async ({ page }) => {
    const email = uniqueEmail("lean");
    await calculate(page, TINY_WORKLOAD);
    await page.getByLabel("Work email").fill(email);
    await page.getByRole("button", { name: "Tell me when prices drop" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Done. Check" })).toBeVisible();

    const outbox = await readOutbox();
    expect(outbox.emails.find((e) => e.to === email)?.subject).toBe("Your LLM setup is already lean");
  });

  test("does not submit an invalid email", async ({ page }) => {
    await calculate(page);
    const field = page.getByLabel("Work email");
    await field.fill("not-an-email");
    await page.getByRole("button", { name: "Talk to Meterline" }).click();

    // The browser's built-in validation stops the submit (type="email" + required).
    expect(await field.evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
    await expect(page.getByText("Done. Check")).toHaveCount(0);
    expect((await readOutbox()).leads.some((l) => l.email === "not-an-email")).toBe(false);
  });
});
