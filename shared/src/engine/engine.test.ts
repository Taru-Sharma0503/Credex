import { describe, expect, it } from "vitest";
import { MODELS, getModelById, type ModelEntry } from "../catalog/models";
import { PROVIDER_IDS } from "../catalog/providers";
import { tierForTask } from "../catalog/tiers";
import type { WorkloadLine } from "../schemas/workload";
import { COMMITMENT_DISCOUNT, MINUTES_PER_MONTH } from "./assumptions";
import { EngineError, analyzeLine, analyzeWorkload } from "./engine";
import { bestCost, cachedCost, listCost, ratesFor } from "./pricing";

const model = (id: string): ModelEntry => {
  const m = getModelById(id);
  if (!m) throw new Error(`test fixture: missing model ${id}`);
  return m;
};

const line = (overrides: Partial<WorkloadLine> = {}): WorkloadLine => ({
  id: "l1",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 40_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 300,
  taskType: "chat",
  quality: "good_enough",
  cacheablePrefixShare: 0,
  batchableShare: 0,
  ...overrides,
});

const sumLevers = (s: { downgrade: number; routing: number; caching: number; batch: number; commitment: number }) =>
  s.downgrade + s.routing + s.caching + s.batch + s.commitment;

describe("current monthly cost", () => {
  it("is requests × (input × input price + output × output price) / 1M", () => {
    // 40,000 × (2,000 × $8 + 300 × $40) / 1M = $1,120
    expect(analyzeLine(line()).currentMonthlyCost).toBeCloseTo(1120, 9);
  });

  it("switches to long-context rates above the provider's threshold", () => {
    // GPT-6.1 Terra above 272k input tokens: $2 in / $7.50 out.
    // 1,000 × (300,000 × 2 + 1,000 × 7.5) / 1M = $607.50
    const t = { requests: 1_000, inputTokens: 300_000, outputTokens: 1_000, prefixTokens: 0 };
    expect(listCost(model("gpt-6.1-terra"), t)).toBeCloseTo(607.5, 9);
  });

  it("blends DeepSeek peak and off-peak rates for an evenly spread workload", () => {
    // 35 peak hours of 168: 0.30 × 35/168 + 0.15 × 133/168 = $0.18125 per 1M input tokens
    expect(model("deepseek-flash").standard.inputPerMTok).toBeCloseTo(0.18125, 12);
  });
});

describe("prompt caching", () => {
  it("uses the provider's own cache write and read prices", () => {
    // Claude Sonnet 5.5: write $2.50 (5-min TTL), read $0.10, input $2, output $10.
    const t = { requests: 100_000, inputTokens: 5_000, outputTokens: 500, prefixTokens: 4_000 };
    const writes = MINUTES_PER_MONTH / 5; // 8,766 cache lifetimes in a month
    const reads = 100_000 - writes;
    const expected = (100_000 * (1_000 * 2 + 500 * 10) + 4_000 * (writes * 2.5 + reads * 0.1)) / 1e6;
    const sonnet = model("claude-sonnet-5-5");
    expect(cachedCost(sonnet, sonnet.standard, t)).toBeCloseTo(expected, 9);
    expect(expected).toBeCloseTo(824.1536, 4);
  });

  it("is not applied when cache writes would cost more than they save", () => {
    // 100 requests a month can't keep a 5-minute cache warm: every request pays the 1.25x write.
    const result = analyzeLine(
      line({
        provider: "anthropic",
        modelId: "claude-sonnet-5-5",
        requestsPerMonth: 100,
        cacheablePrefixShare: 1,
        quality: "frontier",
      }),
    );
    expect(result.usesCaching).toBe(false);
    expect(result.savings.caching).toBe(0);
  });

  it("does not stack with batch on Groq, as Groq documents", () => {
    const oss = model("openai/gpt-oss-120b");
    expect(ratesFor(oss, 2_000, "deferred")?.cacheReadPerMTok).toBeUndefined();
    // Batched traffic pays 50% of the full input price even for the cached prefix.
    const t = { requests: 10_000, inputTokens: 2_000, outputTokens: 0, prefixTokens: 2_000 };
    expect(bestCost(oss, t, "deferred", true)).toBeCloseTo((10_000 * 2_000 * 0.165) / 1e6, 9);
  });
});

describe("batch pricing", () => {
  it("applies only to the share of requests that can wait", () => {
    // Gemini 4 Neon is the cheapest frontier model for chat, so the line keeps it
    // and routes 25% to Mistral 5 Nano. Half of each segment is batched at 50% off.
    const base = line({
      provider: "google",
      modelId: "gemini-4-neon",
      requestsPerMonth: 10_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      quality: "frontier",
    });
    expect(analyzeLine(base).savings.batch).toBe(0);

    const result = analyzeLine({ ...base, batchableShare: 0.5 });
    expect(result.switchesModel).toBe(false);
    expect(result.routing?.smallModelId).toBe("mistral-5-nano");
    // Before batch: 7,500 × $0.006 + 2,500 × $0.000165 = $45.4125
    // After:        7,500 × $0.0045 + 2,500 × $0.00012375 = $34.059375
    expect(result.savings.batch).toBeCloseTo(45.4125 - 34.059375, 9);
    expect(result.usesDeferred).toBe("batch-api");
  });
});

describe("no double-counting", () => {
  it("lever savings add up exactly to the total saving on every line", () => {
    const analysis = analyzeWorkload({
      lines: [
        line({ id: "a", cacheablePrefixShare: 0.6, batchableShare: 0.3 }),
        line({ id: "b", provider: "anthropic", modelId: "claude-fable-5-2", taskType: "classification", quality: "cheapest", requestsPerMonth: 200_000, avgInputTokens: 800, avgOutputTokens: 20, cacheablePrefixShare: 0.75, batchableShare: 1 }),
        line({ id: "c", provider: "google", modelId: "gemini-4-neon", quality: "frontier", cacheablePrefixShare: 0.5, batchableShare: 0.2 }),
        line({ id: "d", provider: "deepseek", modelId: "deepseek-v4-pro", taskType: "summarisation", batchableShare: 1 }),
      ],
    });
    for (const l of analysis.lines) {
      expect(sumLevers(l.savings)).toBeCloseTo(l.currentMonthlyCost - l.optimizedWithCommitmentMonthlyCost, 9);
      for (const value of Object.values(l.savings)) expect(value).toBeGreaterThanOrEqual(0);
    }
    const t = analysis.totals;
    expect(sumLevers(t.levers)).toBeCloseTo(t.monthlySavingsWithCommitment, 9);
  });

  it("measures caching on the recommended model, not on the model being replaced", () => {
    // 75% of 2,000 = 1,500-token prefix (above the 1,024-token caching minimum).
    const l = line({ cacheablePrefixShare: 0.75 });
    const result = analyzeLine(l);
    expect(result.switchesModel).toBe(true);

    const t = { requests: 40_000, inputTokens: 2_000, outputTokens: 300, prefixTokens: 1_500 };
    const recommended = model(result.recommendedModelId);
    const cachingOnRecommended = listCost(recommended, t) - (bestCost(recommended, t, "standard", true) ?? 0);
    const cachingOnCurrent = listCost(model("gpt-6.3-astra"), t) - (bestCost(model("gpt-6.3-astra"), t, "standard", true) ?? 0);

    expect(result.savings.caching).toBeCloseTo(cachingOnRecommended, 9);
    // Claiming the current model's (much larger) caching saving on top of the downgrade would double-count.
    expect(result.savings.caching).toBeGreaterThan(0);
    expect(cachingOnCurrent).toBeGreaterThan(result.savings.caching);
  });
});

describe("recommendations", () => {
  it("never recommends below the user's quality requirement", () => {
    const result = analyzeLine(line({ quality: "frontier" }));
    const recommendedTier = tierForTask(model(result.recommendedModelId), "chat");
    expect(recommendedTier).toBe("frontier");
    expect(result.options.length).toBeGreaterThan(0);
    for (const option of result.options) expect(option.tier).toBe("frontier");
  });

  it("never recommends a model without a public benchmark score", () => {
    const unrated = new Set(MODELS.filter((m) => m.benchmark.aaIntelligenceIndex === null).map((m) => m.id));
    const result = analyzeLine(line({ quality: "cheapest", taskType: "classification" }));
    expect(unrated.has(result.recommendedModelId)).toBe(false);
    for (const option of result.options) expect(unrated.has(option.modelId)).toBe(false);
  });

  it("is honest when the setup is already efficient", () => {
    const result = analyzeLine(
      line({ provider: "mistral", modelId: "mistral-5-nano", quality: "cheapest", avgInputTokens: 1_000, avgOutputTokens: 200 }),
    );
    expect(result.switchesModel).toBe(false);
    expect(result.routing).toBeNull();
    expect(result.savings.downgrade + result.savings.routing + result.savings.caching + result.savings.batch).toBe(0);
    expect(result.reason).toMatch(/already the cheapest/);
  });

  it("applies the 20% commitment discount to what is left after the other levers", () => {
    const result = analyzeLine(line({ cacheablePrefixShare: 0.5, batchableShare: 0.5 }));
    expect(result.savings.commitment).toBeCloseTo(result.optimizedMonthlyCost * COMMITMENT_DISCOUNT, 9);
  });

  it("is deterministic", () => {
    const l = line({ cacheablePrefixShare: 0.4, batchableShare: 0.25 });
    expect(analyzeLine(l)).toEqual(analyzeLine(l));
  });

  it("rejects models that aren't in the catalog", () => {
    expect(() => analyzeLine(line({ modelId: "gpt-imaginary" }))).toThrow(EngineError);
  });
});

describe("quality tiers", () => {
  it("promotes small models for narrow tasks and excludes weak ones from agentic work", () => {
    expect(tierForTask(model("claude-haiku-5-5"), "chat")).toBe("efficient");
    expect(tierForTask(model("claude-haiku-5-5"), "classification")).toBe("strong");
    expect(tierForTask(model("gpt-6-luna"), "summarisation")).toBe("efficient");
    expect(tierForTask(model("gpt-6-luna"), "agentic")).toBeNull();
    expect(tierForTask(model("claude-sonnet-5-5"), "classification")).toBe("strong"); // never promoted into frontier
  });
});

describe("catalog integrity", () => {
  it("covers all six providers with sourced, non-negative prices", () => {
    for (const provider of PROVIDER_IDS) {
      expect(MODELS.some((m) => m.provider === provider)).toBe(true);
    }
    expect(new Set(MODELS.map((m) => m.id)).size).toBe(MODELS.length);
    for (const m of MODELS) {
      expect(m.sourceUrl).toMatch(/^https:\/\//);
      expect(m.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const sets = [m.standard, m.deferred?.rates, m.longContext?.standard, m.longContext?.deferred];
      for (const s of sets) {
        if (!s) continue;
        for (const v of Object.values(s)) expect(v).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
