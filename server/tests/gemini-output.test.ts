import { DAYS_PER_MONTH } from "@meterline/shared";
import { describe, expect, it } from "vitest";
import { normalizeGeminiOutput } from "../src/services/intake/gemini-output";

const rawLine = (overrides: Record<string, unknown> = {}) => ({
  label: "Support bot",
  provider: "openai",
  model: "gpt-6.3-astra",
  requestCount: 40000,
  requestPeriod: "month",
  avgInputTokens: 2000,
  avgOutputTokens: 300,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixPercent: 60,
  canWaitPercent: 0,
  inferredFields: [],
  ...overrides,
});

const parse = (lines: unknown[], notes: string[] = []) => normalizeGeminiOutput(JSON.stringify({ lines, notes }));

describe("normalizeGeminiOutput", () => {
  it("maps a complete line and converts percentages to shares", () => {
    const out = parse([rawLine()]);
    expect(out).toEqual({
      ok: true,
      result: {
        lines: [
          {
            label: "Support bot",
            provider: "openai",
            modelId: "gpt-6.3-astra",
            requestsPerMonth: 40000,
            avgInputTokens: 2000,
            avgOutputTokens: 300,
            taskType: "chat",
            quality: "good_enough",
            cacheablePrefixShare: 0.6,
            batchableShare: 0,
            inferred: [],
          },
        ],
        notes: [],
      },
    });
  });

  it("converts per-day volumes to per-month in code, not in the model", () => {
    const out = parse([rawLine({ requestCount: 1000, requestPeriod: "day" })]);
    expect(out.ok && out.result.lines[0]?.requestsPerMonth).toBe(Math.round(1000 * DAYS_PER_MONTH));
  });

  it("assumes per month when no period is given, and flags it", () => {
    const out = parse([rawLine({ requestPeriod: null })]);
    expect(out.ok && out.result.lines[0]?.inferred).toContain("requestsPerMonth");
  });

  it("trusts the catalog over a conflicting provider guess", () => {
    const out = parse([rawLine({ provider: "google", model: "claude-sonnet-5-5" })]);
    const line = out.ok ? out.result.lines[0] : undefined;
    expect(line?.provider).toBe("anthropic");
    expect(line?.inferred).toContain("provider");
  });

  it("drops out-of-range or unknown values instead of clamping them", () => {
    const out = parse([rawLine({ model: "gpt-imaginary", repeatedPrefixPercent: 150, avgInputTokens: -5, requestCount: 0 })]);
    const line = out.ok ? out.result.lines[0] : undefined;
    expect(line?.modelId).toBeUndefined();
    expect(line?.cacheablePrefixShare).toBeUndefined();
    expect(line?.avgInputTokens).toBeUndefined();
    expect(line?.requestsPerMonth).toBeUndefined();
  });

  it("keeps only known inferred names, and only for fields that have a value", () => {
    const out = parse([rawLine({ inferredFields: ["avgInputTokens", "quality", "nonsense"], quality: null })]);
    expect(out.ok && out.result.lines[0]?.inferred).toEqual(["avgInputTokens"]);
  });

  it("rejects text that is not JSON, and reports when nothing was found", () => {
    expect(normalizeGeminiOutput("not json")).toEqual({ ok: false, reason: "invalid" });
    expect(parse([])).toEqual({ ok: false, reason: "empty" });
  });

  it("caps lines at the form limit and notes at three", () => {
    const out = parse(Array.from({ length: 30 }, () => rawLine()), ["a", "b", "c", "d"]);
    expect(out.ok && out.result.lines).toHaveLength(20);
    expect(out.ok && out.result.notes).toHaveLength(3);
  });
});
