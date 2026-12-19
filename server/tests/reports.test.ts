import { analyzeWorkload, toPublicWorkload, type Workload } from "@meterline/shared";
import type { RequestHandler } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { loadEnv } from "../src/config/env";
import { createReportRateLimit } from "../src/middleware/rate-limit";
import { InMemoryReportStore } from "../src/services/reports/report-store";
import { createReportService, generatePublicId } from "../src/services/reports/report.service";

const env = loadEnv({ NODE_ENV: "test" });
const noLimit: RequestHandler = (_req, _res, next) => next();
const NOW = new Date("2026-12-19T12:00:00Z");

const workload: Workload = {
  lines: [
    {
      id: "my-own-id",
      label: "Acme Corp support bot",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 30_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 300,
      taskType: "chat",
      quality: "good_enough",
      cacheablePrefixShare: 0.6,
      batchableShare: 0.2,
    },
  ],
};

function setup({ rateLimit = noLimit, newId }: { rateLimit?: RequestHandler; newId?: () => string } = {}) {
  const store = new InMemoryReportStore(() => NOW);
  const reports = createReportService({ store, ...(newId ? { newId } : {}) });
  return { app: createApp(env, { reports, reportRateLimit: rateLimit }), store };
}

describe("POST /api/reports", () => {
  it("saves a report and returns a 12-character public id", async () => {
    const { app } = setup();
    const res = await request(app).post("/api/reports").send(workload);
    expect(res.status).toBe(201);
    expect(res.body.data.publicId).toMatch(/^[A-Za-z0-9_-]{12}$/);
  });

  it("rejects invalid workloads before storing anything", async () => {
    const { app } = setup();
    const empty = await request(app).post("/api/reports").send({ lines: [] });
    const badLine = await request(app)
      .post("/api/reports")
      .send({ lines: [{ ...workload.lines[0], requestsPerMonth: -5 }] });
    expect(empty.status).toBe(400);
    expect(badLine.status).toBe(400);
    expect(badLine.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 for a model that is not in the catalog", async () => {
    const { app } = setup();
    const res = await request(app)
      .post("/api/reports")
      .send({ lines: [{ ...workload.lines[0], modelId: "gpt-99" }] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("UNKNOWN_MODEL");
  });

  it("retries when a generated id is already taken", async () => {
    const ids = ["AAAAAAAAAAAA", "AAAAAAAAAAAA", "BBBBBBBBBBBB"];
    const { app } = setup({ newId: () => ids.shift() ?? "CCCCCCCCCCCC" });
    const first = await request(app).post("/api/reports").send(workload);
    const second = await request(app).post("/api/reports").send(workload);
    expect(first.body.data.publicId).toBe("AAAAAAAAAAAA");
    expect(second.body.data.publicId).toBe("BBBBBBBBBBBB");
  });

  it("rate-limits per IP", async () => {
    const { app } = setup({ rateLimit: createReportRateLimit({ limit: 2, windowMs: 60_000 }) });
    const statuses = [];
    for (let i = 0; i < 3; i++) statuses.push((await request(app).post("/api/reports").send(workload)).status);
    expect(statuses).toEqual([201, 201, 429]);
  });

  it("answers 503 when there is no database", async () => {
    const res = await request(createApp(env)).post("/api/reports").send(workload);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("REPORTS_DISABLED");
  });
});

describe("GET /api/reports/:publicId", () => {
  it("returns the server-computed analysis without labels or client ids", async () => {
    const { app } = setup();
    const saved = await request(app).post("/api/reports").send(workload);
    const res = await request(app).get(`/api/reports/${saved.body.data.publicId}`);

    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("public, max-age=300");
    const report = res.body.data;
    expect(report).toMatchObject({ publicId: saved.body.data.publicId, createdAt: NOW.toISOString(), pricesCheckedAt: "2026-12-19" });
    // The numbers are exactly what the engine gives for the (label-free) workload.
    expect(report.analysis).toEqual(JSON.parse(JSON.stringify(analyzeWorkload(toPublicWorkload(workload)))));
    expect(report.workload.lines[0]).toMatchObject({ id: "line-1", modelId: "gpt-6.3-astra", requestsPerMonth: 30_000 });
    expect(JSON.stringify(report)).not.toMatch(/Acme|my-own-id/);
  });

  it("ignores any numbers the client sends with the workload", async () => {
    const { app } = setup();
    const saved = await request(app)
      .post("/api/reports")
      .send({ ...workload, analysis: { totals: { monthlySavings: 999_999 } } });
    const res = await request(app).get(`/api/reports/${saved.body.data.publicId}`);
    expect(res.body.data.analysis.totals.monthlySavings).not.toBe(999_999);
  });

  it("returns 404 for unknown and malformed ids", async () => {
    const { app } = setup();
    const unknown = await request(app).get("/api/reports/AAAAAAAAAAAA");
    const malformed = await request(app).get("/api/reports/not-an-id");
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("REPORT_NOT_FOUND");
    expect(malformed.status).toBe(404);
  });
});

describe("generatePublicId", () => {
  it("produces distinct 12-character URL-safe ids", () => {
    const ids = new Set(Array.from({ length: 1000 }, generatePublicId));
    expect(ids.size).toBe(1000);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{12}$/);
  });
});
