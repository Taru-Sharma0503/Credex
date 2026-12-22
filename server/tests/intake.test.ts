import type { RequestHandler } from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { loadEnv } from "../src/config/env";
import { createIntakeService } from "../src/services/intake/intake.service";
import { GeminiLlmClient, LlmOverloadedError, LlmTimeoutError, type LlmClient } from "../src/services/intake/llm-client";
import { InMemorySpendLedger, utcDay } from "../src/services/spend/ledger";

const env = loadEnv({ NODE_ENV: "test" });
const DESCRIPTION = "We run a support chatbot on GPT-6.3 Astra with about 1,000 conversations a day.";
const NOW = new Date("2026-12-19T12:00:00Z");
const DAY = utcDay(NOW);
const noLimit: RequestHandler = (_req, _res, next) => next();

const goodOutput = JSON.stringify({
  lines: [
    {
      label: "Support chatbot",
      provider: "openai",
      model: "gpt-6.3-astra",
      requestCount: 1000,
      requestPeriod: "day",
      avgInputTokens: 1500,
      avgOutputTokens: 300,
      taskType: "chat",
      quality: "good_enough",
      repeatedPrefixPercent: null,
      canWaitPercent: null,
      inferredFields: ["avgInputTokens", "avgOutputTokens", "quality"],
    },
  ],
  notes: ["Token counts are estimates."],
});

function setup({
  llm = { extract: vi.fn(async () => ({ text: goodOutput, usage: { inputTokens: 1200, outputTokens: 250 } })) } as LlmClient,
  capUsd = 5,
  rateLimit = noLimit,
  timeoutMs = 5000,
}: { llm?: LlmClient; capUsd?: number; rateLimit?: RequestHandler; timeoutMs?: number } = {}) {
  const ledger = new InMemorySpendLedger();
  const intake = createIntakeService({ llm, ledger, modelId: "gemini-3.5-flash-lite", capUsd, timeoutMs, retryDelayMs: 0, now: () => NOW });
  const app = createApp(env, { intake, intakeRateLimit: rateLimit });
  return { app, ledger, llm };
}

describe("GET /api/intake/status", () => {
  it("reports AI as not configured when there is no Gemini key or database", async () => {
    const res = await request(createApp(env)).get("/api/intake/status");
    expect(res.body).toEqual({ ok: true, data: { enabled: false, reason: "not_configured" } });
  });

  it("reports the daily cap once it is used up", async () => {
    const { app, ledger } = setup();
    await ledger.reserve(DAY, 4.999, 5);
    const res = await request(app).get("/api/intake/status");
    expect(res.body.data).toEqual({ enabled: false, reason: "daily_cap_reached" });
  });
});

describe("POST /api/intake", () => {
  it("returns 503 with a manual-fallback message when AI is off", async () => {
    const res = await request(createApp(env)).post("/api/intake").send({ description: DESCRIPTION });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("AI_DISABLED");
  });

  it("validates input length before spending anything", async () => {
    const { app, llm, ledger } = setup();
    const short = await request(app).post("/api/intake").send({ description: "too short" });
    const long = await request(app).post("/api/intake").send({ description: "x".repeat(4001) });
    expect(short.status).toBe(400);
    expect(long.status).toBe(400);
    expect(llm.extract).not.toHaveBeenCalled();
    expect(await ledger.total(DAY)).toBe(0);
  });

  it("returns validated lines with inferred fields marked, and records the real cost", async () => {
    const { app, ledger } = setup();
    const res = await request(app).post("/api/intake").send({ description: DESCRIPTION });
    expect(res.status).toBe(200);
    const line = res.body.data.lines[0];
    expect(line).toMatchObject({ provider: "openai", modelId: "gpt-6.3-astra", requestsPerMonth: 30438, taskType: "chat" });
    expect(line.inferred).toEqual(["avgInputTokens", "avgOutputTokens", "quality"]);
    // Gemini 3.5 Flash-Lite: 1,200 × $0.30 + 250 × $2.50 per 1M tokens.
    expect(await ledger.total(DAY)).toBeCloseTo((1200 * 0.3 + 250 * 2.5) / 1e6, 12);
  });

  it("refuses without calling Gemini once the daily cap is reached", async () => {
    const { app, llm, ledger } = setup();
    await ledger.reserve(DAY, 4.999, 5);
    const res = await request(app).post("/api/intake").send({ description: DESCRIPTION });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("DAILY_CAP_REACHED");
    expect(llm.extract).not.toHaveBeenCalled();
  });

  it("never lets concurrent requests exceed the cap", async () => {
    // A cap just big enough for 3 worst-case calls; the fake never reports usage, so reservations stick.
    const llm: LlmClient = { extract: vi.fn(async () => ({ text: goodOutput, usage: null })) };
    const probe = setup({ llm });
    await request(probe.app).post("/api/intake").send({ description: DESCRIPTION });
    const perCall = await probe.ledger.total(DAY);

    const { app, ledger } = setup({ llm: { extract: vi.fn(async () => ({ text: goodOutput, usage: null })) }, capUsd: perCall * 3.5 });
    const results = await Promise.all(
      Array.from({ length: 12 }, () => request(app).post("/api/intake").send({ description: DESCRIPTION })),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(3);
    expect(results.filter((r) => r.status === 503)).toHaveLength(9);
    expect(await ledger.total(DAY)).toBeLessThanOrEqual(perCall * 3.5);
  });

  it("returns 504 on timeout and keeps the reservation", async () => {
    const llm: LlmClient = { extract: vi.fn(async () => Promise.reject(new LlmTimeoutError())) };
    const { app, ledger } = setup({ llm });
    const res = await request(app).post("/api/intake").send({ description: DESCRIPTION });
    expect(res.status).toBe(504);
    expect(res.body.error.code).toBe("AI_TIMEOUT");
    expect(await ledger.total(DAY)).toBeGreaterThan(0);
  });

  it("returns 502 for unusable model output and 422 when no workload was found", async () => {
    const bad = setup({ llm: { extract: async () => ({ text: "{oops", usage: null }) } });
    const empty = setup({ llm: { extract: async () => ({ text: JSON.stringify({ lines: [], notes: [] }), usage: null }) } });
    const r1 = await request(bad.app).post("/api/intake").send({ description: DESCRIPTION });
    const r2 = await request(empty.app).post("/api/intake").send({ description: DESCRIPTION });
    expect(r1.status).toBe(502);
    expect(r1.body.error.code).toBe("AI_BAD_OUTPUT");
    expect(r2.status).toBe(422);
    expect(r2.body.error.code).toBe("NO_WORKLOADS");
  });

  it("does not leak provider error details", async () => {
    const llm: LlmClient = { extract: async () => Promise.reject(new Error("API key AIza-secret invalid")) };
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await request(setup({ llm }).app).post("/api/intake").send({ description: DESCRIPTION });
    spy.mockRestore();
    expect(res.status).toBe(502);
    expect(JSON.stringify(res.body)).not.toMatch(/AIza|secret/);
  });

  describe("when Gemini is overloaded", () => {
    const overloaded = () => Promise.reject(new LlmOverloadedError());
    const success = () => Promise.resolve({ text: goodOutput, usage: { inputTokens: 1200, outputTokens: 250 } });
    const post = (app: ReturnType<typeof setup>["app"]) => request(app).post("/api/intake").send({ description: DESCRIPTION });

    beforeEach(() => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => vi.restoreAllMocks());

    it("retries once and succeeds, within the original time budget", async () => {
      const extract = vi.fn<LlmClient["extract"]>().mockImplementationOnce(overloaded).mockImplementationOnce(success);
      const res = await post(setup({ llm: { extract } }).app);
      expect(res.status).toBe(200);
      expect(extract).toHaveBeenCalledTimes(2);
      expect(extract.mock.calls[1]![1]).toBeLessThanOrEqual(5000);
    });

    it("gives up after one retry and keeps both reservations", async () => {
      const single = setup({ llm: { extract: async () => ({ text: goodOutput, usage: null }) } });
      await post(single.app);
      const perCall = await single.ledger.total(DAY);

      const extract = vi.fn<LlmClient["extract"]>(overloaded);
      const { app, ledger } = setup({ llm: { extract } });
      const res = await post(app);
      expect(res.status).toBe(502);
      expect(res.body.error.code).toBe("AI_FAILED");
      expect(extract).toHaveBeenCalledTimes(2);
      expect(await ledger.total(DAY)).toBeCloseTo(perCall * 2, 12);
    });

    it("does not retry when the daily cap can't cover a second call", async () => {
      const extract = vi.fn<LlmClient["extract"]>(overloaded);
      const { app } = setup({ llm: { extract }, capUsd: 0.015 });
      const res = await post(app);
      expect(res.body.error.code).toBe("DAILY_CAP_REACHED");
      expect(extract).toHaveBeenCalledTimes(1);
    });

    it("does not retry when too little time is left", async () => {
      const extract = vi.fn<LlmClient["extract"]>(overloaded);
      const res = await post(setup({ llm: { extract }, timeoutMs: 2000 }).app);
      expect(res.status).toBe(502);
      expect(extract).toHaveBeenCalledTimes(1);
    });

    it("does not retry other failures", async () => {
      const extract = vi.fn<LlmClient["extract"]>(() => Promise.reject(new Error("bad request")));
      expect((await post(setup({ llm: { extract } }).app)).status).toBe(502);
      expect(extract).toHaveBeenCalledTimes(1);
    });

    it("recognises a real SDK 503 and leaves retrying to the service", async () => {
      const body = JSON.stringify({ error: { code: 503, message: "high demand", status: "UNAVAILABLE" } });
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockImplementation(async () => new Response(body, { status: 503, headers: { "content-type": "application/json" } }));
      const client = new GeminiLlmClient("test-key", "gemini-3.5-flash-lite");
      await expect(client.extract(DESCRIPTION, 5000)).rejects.toBeInstanceOf(LlmOverloadedError);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  it("rate-limits per IP", async () => {
    const { createIntakeRateLimit } = await import("../src/middleware/rate-limit");
    const { app } = setup({ rateLimit: createIntakeRateLimit({ limit: 2, windowMs: 60_000 }) });
    const statuses = [];
    for (let i = 0; i < 3; i++) statuses.push((await request(app).post("/api/intake").send({ description: DESCRIPTION })).status);
    expect(statuses).toEqual([200, 200, 429]);
  });
});
