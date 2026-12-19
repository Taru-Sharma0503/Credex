import type { Workload } from "@meterline/shared";
import type { RequestHandler } from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { loadEnv } from "../src/config/env";
import { createLeadRateLimit } from "../src/middleware/rate-limit";
import { MemoryMailer } from "../src/services/email/mailer";
import { escapeHtml } from "../src/services/email/report-email";
import { InMemoryLeadStore } from "../src/services/leads/lead-store";
import { MAX_EMAILS_PER_ADDRESS_PER_DAY, createLeadService } from "../src/services/leads/lead.service";
import { InMemoryReportStore } from "../src/services/reports/report-store";
import { createReportService } from "../src/services/reports/report.service";

const env = loadEnv({ NODE_ENV: "test" });
const noLimit: RequestHandler = (_req, _res, next) => next();
const NOW = new Date("2026-12-19T12:00:00Z");

const line = {
  id: "l1",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 300_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 400,
  taskType: "chat",
  quality: "good_enough",
  cacheablePrefixShare: 0.6,
  batchableShare: 0.2,
} as const;
/** About $8,800/month of savings: the Meterline call-offer branch. */
const bigWorkload: Workload = { lines: [{ ...line }] };
/** A tiny bill: the "already lean" branch. */
const tinyWorkload: Workload = { lines: [{ ...line, requestsPerMonth: 100 }] };

function setup({ mailer = new MemoryMailer() as MemoryMailer | null, rateLimit = noLimit } = {}) {
  const reportStore = new InMemoryReportStore(() => NOW);
  const reports = createReportService({ store: reportStore });
  const store = new InMemoryLeadStore(async (id) => (await reportStore.findPublic(id)) !== null);
  const leads = createLeadService({ store, reports, mailer, siteUrl: "https://cost.example", productName: "Test Product", now: () => NOW });
  const app = createApp(env, { reports, leads, reportRateLimit: noLimit, leadRateLimit: rateLimit });
  const saveReport = async (workload: Workload = bigWorkload) =>
    (await request(app).post("/api/reports").send(workload)).body.data.publicId as string;
  return { app, store, mailer, saveReport };
}

describe("POST /api/leads", () => {
  it("saves the lead with optional details and emails a link to the report", async () => {
    const { app, store, mailer, saveReport } = setup();
    const publicId = await saveReport();
    const res = await request(app)
      .post("/api/leads")
      .send({ publicId, email: " Dev@Example.com ", company: "Acme", role: "CTO", spendBand: "1k_10k" });

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ emailSent: true });
    expect(store.rows[0]).toMatchObject({
      publicId,
      email: "dev@example.com",
      company: "Acme",
      role: "CTO",
      spendBand: "1k_10k",
      followUp: "meterline-cta",
      emailStatus: "sent",
    });
    const sent = mailer!.sent[0]!;
    expect(sent.to).toBe("dev@example.com");
    expect(sent.subject).toMatch(/^Your LLM savings report: \$[\d,]+ a month$/);
    expect(sent.text).toContain(`https://cost.example/r/${publicId}`);
    expect(sent.html).toContain(`https://cost.example/r/${publicId}`);
    expect(sent.idempotencyKey).toBe(`lead-${store.rows[0]!.id}`);
  });

  it("decides the follow-up from the stored numbers, not from the client", async () => {
    const { app, store, mailer, saveReport } = setup();
    const publicId = await saveReport(tinyWorkload);
    await request(app).post("/api/leads").send({ publicId, email: "a@example.com", followUp: "meterline-cta" });
    expect(store.rows[0]!.followUp).toBe("already-lean");
    expect(mailer!.sent[0]!.subject).toBe("Your LLM setup is already lean");
  });

  it("never shows lead details on the public report", async () => {
    const { app, saveReport } = setup();
    const publicId = await saveReport();
    await request(app).post("/api/leads").send({ publicId, email: "secret@example.com", company: "Hidden Co" });
    const res = await request(app).get(`/api/reports/${publicId}`);
    expect(JSON.stringify(res.body)).not.toMatch(/secret@example\.com|Hidden Co/);
  });

  it("does not duplicate or resend when the same address submits twice", async () => {
    const { app, store, mailer, saveReport } = setup();
    const publicId = await saveReport();
    const first = await request(app).post("/api/leads").send({ publicId, email: "a@example.com" });
    const second = await request(app).post("/api/leads").send({ publicId, email: "A@example.com" });
    expect(first.body.data.emailSent).toBe(true);
    expect(second.body.data.emailSent).toBe(true);
    expect(store.rows).toHaveLength(1);
    expect(mailer!.sent).toHaveLength(1);
  });

  it(`sends at most ${MAX_EMAILS_PER_ADDRESS_PER_DAY} emails per address per day, but keeps the leads`, async () => {
    const { app, store, mailer, saveReport } = setup();
    const results = [];
    for (let i = 0; i < MAX_EMAILS_PER_ADDRESS_PER_DAY + 1; i++) {
      const publicId = await saveReport();
      results.push((await request(app).post("/api/leads").send({ publicId, email: "victim@example.com" })).body.data.emailSent);
    }
    expect(results).toEqual([true, true, true, false]);
    expect(mailer!.sent).toHaveLength(MAX_EMAILS_PER_ADDRESS_PER_DAY);
    expect(store.rows.at(-1)!.emailStatus).toBe("limited");
  });

  it("silently drops bot submissions that fill the honeypot", async () => {
    const { app, store, mailer, saveReport } = setup();
    const publicId = await saveReport();
    const res = await request(app).post("/api/leads").send({ publicId, email: "bot@example.com", website: "http://spam" });
    expect(res.status).toBe(201);
    expect(store.rows).toHaveLength(0);
    expect(mailer!.sent).toHaveLength(0);
  });

  it("keeps the lead when email is not configured or the provider fails", async () => {
    const off = setup({ mailer: null });
    const offId = await off.saveReport();
    const r1 = await request(off.app).post("/api/leads").send({ publicId: offId, email: "a@example.com" });
    expect(r1.body.data.emailSent).toBe(false);
    expect(off.store.rows[0]!.emailStatus).toBe("not_configured");

    const broken = setup({ mailer: new MemoryMailer(true) });
    const brokenId = await broken.saveReport();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r2 = await request(broken.app).post("/api/leads").send({ publicId: brokenId, email: "a@example.com" });
    spy.mockRestore();
    expect(r2.status).toBe(201);
    expect(r2.body.data.emailSent).toBe(false);
    expect(broken.store.rows[0]!.emailStatus).toBe("failed");
  });

  it("validates input and rejects unknown reports", async () => {
    const { app, saveReport } = setup();
    const publicId = await saveReport();
    const badEmail = await request(app).post("/api/leads").send({ publicId, email: "nope" });
    const longCompany = await request(app).post("/api/leads").send({ publicId, email: "a@example.com", company: "x".repeat(101) });
    const missing = await request(app).post("/api/leads").send({ publicId: "AAAAAAAAAAAA", email: "a@example.com" });
    expect(badEmail.status).toBe(400);
    expect(longCompany.status).toBe(400);
    expect(missing.status).toBe(404);
  });

  it("rate-limits per IP", async () => {
    const { app, saveReport } = setup({ rateLimit: createLeadRateLimit({ limit: 2, windowMs: 60_000 }) });
    const publicId = await saveReport();
    const statuses = [];
    for (let i = 0; i < 3; i++) {
      statuses.push((await request(app).post("/api/leads").send({ publicId, email: `u${i}@example.com` })).status);
    }
    expect(statuses).toEqual([201, 201, 429]);
  });

  it("answers 503 when there is no database", async () => {
    const res = await request(createApp(env)).post("/api/leads").send({ publicId: "AAAAAAAAAAAA", email: "a@example.com" });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("LEADS_DISABLED");
  });
});

describe("escapeHtml", () => {
  it("neutralises markup", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});
