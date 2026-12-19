import { expect, type Page } from "@playwright/test";
import { E2E } from "../support/ports";

export interface LineInput {
  name?: string;
  provider: string;
  model: string;
  requestsPerMonth: string;
  inputTokens: string;
  outputTokens: string;
  taskType: string;
  quality: string;
  prefixPercent: string;
  canWaitPercent: string;
}

/** About $9,600/month on GPT-6.3 Astra: lands in the "talk to Meterline" branch (> $1,000/month saved). */
export const BIG_WORKLOAD: LineInput = {
  name: "Acme Corp support bot",
  provider: "openai",
  model: "gpt-6.3-astra",
  requestsPerMonth: "300000",
  inputTokens: "2000",
  outputTokens: "400",
  taskType: "chat",
  quality: "good_enough",
  prefixPercent: "60",
  canWaitPercent: "20",
};

/** A few dollars a month: lands in the honest "already lean" branch (< $50/month saved). */
export const TINY_WORKLOAD: LineInput = { ...BIG_WORKLOAD, name: undefined, requestsPerMonth: "100" };

/** Fills the first workload line using the same labels a screen-reader user hears. */
export async function fillLine(page: Page, line: LineInput) {
  if (line.name) await page.getByLabel("Name (optional)").fill(line.name);
  await page.getByLabel("Provider").selectOption(line.provider);
  await page.getByLabel("Current model").selectOption(line.model);
  await page.getByLabel("Requests per month").fill(line.requestsPerMonth);
  await page.getByLabel("Avg input tokens / request").fill(line.inputTokens);
  await page.getByLabel("Avg output tokens / request").fill(line.outputTokens);
  await page.getByLabel("Task type").selectOption(line.taskType);
  await page.getByLabel("Quality requirement").selectOption(line.quality);
  await page.getByLabel("Repeated prefix (% of input)").fill(line.prefixPercent);
  await page.getByLabel("Can wait 24h (% of requests)").fill(line.canWaitPercent);
}

/** Opens the app, fills one line and calculates. Returns once the report is on screen. */
export async function calculate(page: Page, line: LineInput = BIG_WORKLOAD) {
  await page.goto("/");
  await fillLine(page, line);
  await page.getByRole("button", { name: "Calculate my savings" }).click();
  await expect(page.getByRole("heading", { name: "Your savings report" })).toBeVisible();
}

/** Creates the public link from the results and returns its URL. */
export async function createShareLink(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Get a shareable link" }).click();
  const field = page.getByLabel("Public link to this report");
  await expect(field).toHaveValue(/\/r\/[A-Za-z0-9_-]{12}$/);
  return field.inputValue();
}

export interface Outbox {
  emails: { to: string; subject: string; text: string; html: string }[];
  leads: { email: string; publicId: string; company?: string; role?: string; spendBand?: string; followUp: string; emailStatus: string }[];
}

/** What the in-memory API recorded (emails are never really sent in e2e). */
export async function readOutbox(): Promise<Outbox> {
  const res = await fetch(E2E.outboxUrl);
  return (await res.json()) as Outbox;
}

/** A unique address per test, so parallel tests can find their own email in the shared outbox. */
export const uniqueEmail = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
