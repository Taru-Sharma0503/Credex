import type { ProviderId } from "./providers";

/**
 * Model catalog: every price here is copied from the provider's official
 * pricing page on PRICES_CHECKED_AT and listed again in PRICING_SOURCES.md.
 * All prices are USD per 1M tokens. If a value isn't published, it is left
 * out (undefined) rather than guessed, and the engine treats the feature as
 * unavailable.
 */
export const PRICES_CHECKED_AT = "2026-12-19";

/** Where a model sits inside its own provider's lineup. */
export type ModelSize = "flagship" | "mid" | "small";

/** One set of per-1M-token prices. Cache fields are absent when the feature isn't offered at these rates. */
export interface PriceSet {
  inputPerMTok: number;
  outputPerMTok: number;
  /** Price of a cached-prefix token read from cache (a cache hit). */
  cacheReadPerMTok?: number;
  /** Price of writing the prefix into cache. Absent = no write surcharge (a miss costs the normal input price). */
  cacheWritePerMTok?: number;
}

export interface ModelEntry {
  /** Our stable catalog key. For OpenAI, Google, DeepSeek and Groq this is also the API model id. */
  id: string;
  provider: ProviderId;
  displayName: string;
  size: ModelSize;
  /** Normal synchronous prices. */
  standard: PriceSet;
  /** Deferred-traffic prices: a Batch API, or DeepSeek's off-peak window. Absent = no discount for traffic that can wait. */
  deferred?: {
    kind: "batch-api" | "off-peak";
    rates: PriceSet;
  };
  /** Different prices for long prompts (whole request repriced above the threshold). */
  longContext?: {
    aboveInputTokens: number;
    standard: PriceSet;
    deferred?: PriceSet;
  };
  /** Present when the provider offers prompt caching for this model. */
  caching?: {
    /** How long a cached prefix lives without traffic. Drives how often we pay for a write. */
    ttlMinutes: number;
    /** Explicit-cache storage fee, USD per 1M cached tokens per hour (Gemini Flash-Lite only). */
    storagePerMTokHour?: number;
  };
  /**
   * Public benchmark used for tier placement (see MODEL_TIERS.md).
   * `null` = no published score, so we never recommend this model.
   */
  benchmark: {
    /** Artificial Analysis Intelligence Index, 0–100. */
    aaIntelligenceIndex: number | null;
  };
  sourceUrl: string;
  checkedAt: string;
}

const URLS = {
  openai: "https://developers.openai.com/api/docs/pricing",
  anthropic: "https://platform.claude.com/docs/en/about-claude/pricing",
  google: "https://aistudio.google.com/docs/pricing",
  mistral: "https://docs.mistral.ai/inference/pricing",
  deepseek: "https://api-docs.deepseek.com/quick_start/pricing",
  groq: "https://console.groq.com/docs/models",
} as const;

const checkedAt = PRICES_CHECKED_AT;

/** Multiplies every price in a set (used where a provider publishes a flat % discount instead of a table). */
function scale(rates: PriceSet, factor: number, keepCacheDiscount: boolean): PriceSet {
  return {
    inputPerMTok: rates.inputPerMTok * factor,
    outputPerMTok: rates.outputPerMTok * factor,
    ...(keepCacheDiscount && rates.cacheReadPerMTok !== undefined
      ? { cacheReadPerMTok: rates.cacheReadPerMTok * factor }
      : {}),
    ...(keepCacheDiscount && rates.cacheWritePerMTok !== undefined
      ? { cacheWritePerMTok: rates.cacheWritePerMTok * factor }
      : {}),
  };
}

/**
 * DeepSeek charges a peak rate 01:00–04:00 and 06:00–10:00 UTC on weekdays
 * (35 of 168 weekly hours) and half that otherwise. For the *current* bill we
 * assume traffic is spread evenly across the week and blend the two rates.
 */
export const DEEPSEEK_PEAK_SHARE = 35 / 168;
function blend(peak: PriceSet, offPeak: PriceSet): PriceSet {
  const mix = (p: number, o: number) => p * DEEPSEEK_PEAK_SHARE + o * (1 - DEEPSEEK_PEAK_SHARE);
  return {
    inputPerMTok: mix(peak.inputPerMTok, offPeak.inputPerMTok),
    outputPerMTok: mix(peak.outputPerMTok, offPeak.outputPerMTok),
    cacheReadPerMTok: mix(peak.cacheReadPerMTok ?? 0, offPeak.cacheReadPerMTok ?? 0),
  };
}

// ---------- OpenAI: published Batch table includes cached input and cache writes ----------
// Cache write = the "30m write" column (cheapest write option). Long rates apply above 272k input tokens.
function openai(
  id: string,
  displayName: string,
  size: ModelSize,
  aa: number | null,
  std: [number, number, number, number],
  long: [number, number, number, number],
  batch: [number, number, number, number],
  longBatch: [number, number, number, number],
): ModelEntry {
  const set = ([i, o, r, w]: [number, number, number, number]): PriceSet => ({
    inputPerMTok: i,
    outputPerMTok: o,
    cacheReadPerMTok: r,
    cacheWritePerMTok: w,
  });
  return {
    id,
    provider: "openai",
    displayName,
    size,
    standard: set(std),
    deferred: { kind: "batch-api", rates: set(batch) },
    longContext: { aboveInputTokens: 272_000, standard: set(long), deferred: set(longBatch) },
    caching: { ttlMinutes: 30 },
    benchmark: { aaIntelligenceIndex: aa },
    sourceUrl: URLS.openai,
    checkedAt,
  };
}

// ---------- Anthropic: Batch is 50% off and "cache multipliers stack with the Batch API discount" ----------
function anthropic(
  id: string,
  displayName: string,
  size: ModelSize,
  aa: number | null,
  std: PriceSet,
  long?: { aboveInputTokens: number; standard: PriceSet },
): ModelEntry {
  return {
    id,
    provider: "anthropic",
    displayName,
    size,
    standard: std,
    deferred: { kind: "batch-api", rates: scale(std, 0.5, true) },
    ...(long
      ? {
          longContext: {
            aboveInputTokens: long.aboveInputTokens,
            standard: long.standard,
            deferred: scale(long.standard, 0.5, true),
          },
        }
      : {}),
    caching: { ttlMinutes: 5 }, // 5-minute cache write (1.25x) is the cheaper write option
    benchmark: { aaIntelligenceIndex: aa },
    sourceUrl: URLS.anthropic,
    checkedAt,
  };
}

// ---------- Google: implicit caching (no write fee today), Batch API 50% ----------
// Whether the cache discount also applies to batch requests is not stated on the page, so we
// conservatively assume it does not stack (cached tokens in a batch pay the batch input price).
function google(
  id: string,
  displayName: string,
  size: ModelSize,
  aa: number | null,
  std: PriceSet,
  storagePerMTokHour?: number,
): ModelEntry {
  return {
    id,
    provider: "google",
    displayName,
    size,
    standard: std,
    deferred: { kind: "batch-api", rates: scale(std, 0.5, false) },
    caching: { ttlMinutes: 5, ...(storagePerMTokHour ? { storagePerMTokHour } : {}) },
    benchmark: { aaIntelligenceIndex: aa },
    sourceUrl: URLS.google,
    checkedAt,
  };
}

// ---------- Mistral: per-model cached-input price; batch "reduces the price by 50%" (mistral.ai/pricing FAQ) ----------
// Cache TTL is not published; we assume 5 minutes. Stacking of batch + cache is not stated, so not assumed.
function mistral(
  id: string,
  displayName: string,
  size: ModelSize,
  aa: number | null,
  std: PriceSet,
): ModelEntry {
  return {
    id,
    provider: "mistral",
    displayName,
    size,
    standard: std,
    deferred: { kind: "batch-api", rates: scale(std, 0.5, false) },
    ...(std.cacheReadPerMTok !== undefined ? { caching: { ttlMinutes: 5 } } : {}),
    benchmark: { aaIntelligenceIndex: aa },
    sourceUrl: URLS.mistral,
    checkedAt,
  };
}

// ---------- DeepSeek: no Batch API, but off-peak hours are half price (cache hits included) ----------
function deepseek(
  id: string,
  displayName: string,
  size: ModelSize,
  aa: number | null,
  peak: PriceSet,
  offPeak: PriceSet,
): ModelEntry {
  return {
    id,
    provider: "deepseek",
    displayName,
    size,
    standard: blend(peak, offPeak),
    deferred: { kind: "off-peak", rates: offPeak },
    caching: { ttlMinutes: 5 }, // automatic disk cache; TTL not published, 5 minutes assumed
    benchmark: { aaIntelligenceIndex: aa },
    sourceUrl: URLS.deepseek,
    checkedAt,
  };
}

// ---------- Groq: cached input 50% off; Batch 50% off but does NOT stack with caching ----------
function groq(
  id: string,
  displayName: string,
  size: ModelSize,
  aa: number | null,
  input: number,
  output: number,
): ModelEntry {
  return {
    id,
    provider: "groq",
    displayName,
    size,
    standard: { inputPerMTok: input, outputPerMTok: output, cacheReadPerMTok: input * 0.5 },
    deferred: { kind: "batch-api", rates: { inputPerMTok: input * 0.5, outputPerMTok: output * 0.5 } },
    caching: { ttlMinutes: 120 }, // "All cached data automatically expires after 2 hours without use"
    benchmark: { aaIntelligenceIndex: aa },
    sourceUrl: URLS.groq,
    checkedAt,
  };
}

export const MODELS: readonly ModelEntry[] = [
  // OpenAI — std/long/batch/long-batch as [input, output, cached input, 30m cache write]
  openai("gpt-6.3-astra", "GPT-6.3 Astra", "flagship", 61, [8, 40, 0.4, 10], [16, 60, 0.8, 20], [4, 20, 0.2, 5], [8, 30, 0.4, 10]),
  openai("gpt-6.2-sol", "GPT-6.2 Sol", "mid", 54, [2, 10, 0.1, 2.5], [4, 15, 0.2, 5], [1, 5, 0.05, 1.25], [2, 7.5, 0.1, 2.5]),
  openai("gpt-6.1-terra", "GPT-6.1 Terra", "mid", 47, [1, 5, 0.05, 1.25], [2, 7.5, 0.1, 2.5], [0.5, 2.5, 0.025, 0.625], [1, 3.75, 0.05, 1.25]),
  openai("gpt-6-luna", "GPT-6 Luna", "small", 24, [0.1, 0.5, 0.01, 0.125], [0.2, 0.75, 0.02, 0.25], [0.05, 0.25, 0.005, 0.0625], [0.1, 0.375, 0.01, 0.125]),

  // Anthropic
  anthropic("claude-fable-5-2", "Claude Fable 5.2", "flagship", 62, { inputPerMTok: 8, outputPerMTok: 40, cacheReadPerMTok: 0.2, cacheWritePerMTok: 10 }),
  anthropic("claude-opus-5-5", "Claude Opus 5.5", "mid", 55, { inputPerMTok: 4, outputPerMTok: 20, cacheReadPerMTok: 0.2, cacheWritePerMTok: 5 }),
  anthropic("claude-sonnet-5-5", "Claude Sonnet 5.5", "mid", 52, { inputPerMTok: 2, outputPerMTok: 10, cacheReadPerMTok: 0.1, cacheWritePerMTok: 2.5 }),
  anthropic(
    "claude-haiku-5-5",
    "Claude Haiku 5.5",
    "small",
    34,
    { inputPerMTok: 0.1, outputPerMTok: 0.5, cacheReadPerMTok: 0.01, cacheWritePerMTok: 0.125 },
    {
      aboveInputTokens: 100_000,
      standard: { inputPerMTok: 0.5, outputPerMTok: 2.5, cacheReadPerMTok: 0.05, cacheWritePerMTok: 0.625 },
    },
  ),

  // Google Gemini (implicit cache reads at 0.05x input; no write fee until 2027-01-12)
  google("gemini-4-carbon", "Gemini 4 Carbon", "flagship", 55, { inputPerMTok: 4, outputPerMTok: 20, cacheReadPerMTok: 0.2 }),
  google("gemini-4-neon", "Gemini 4 Neon", "mid", 59, { inputPerMTok: 3, outputPerMTok: 15, cacheReadPerMTok: 0.15 }),
  google("gemini-4-hydrogen", "Gemini 4 Hydrogen", "mid", 50, { inputPerMTok: 1.5, outputPerMTok: 7.5, cacheReadPerMTok: 0.075 }),
  google("gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite", "small", null, { inputPerMTok: 0.3, outputPerMTok: 2.5, cacheReadPerMTok: 0.03 }, 1),

  // Mistral
  mistral("mistral-large-4", "Mistral Large 4", "flagship", 24, { inputPerMTok: 0.7, outputPerMTok: 2.1, cacheReadPerMTok: 0.07 }),
  mistral("mistral-5-flash", "Mistral 5 Flash", "mid", 37, { inputPerMTok: 0.21, outputPerMTok: 0.6, cacheReadPerMTok: 0.025 }),
  mistral("mistral-small-4", "Mistral Small 4", "mid", null, { inputPerMTok: 0.15, outputPerMTok: 0.6 }),
  mistral("mistral-5-nano", "Mistral 5 Nano", "small", 33, { inputPerMTok: 0.105, outputPerMTok: 0.3, cacheReadPerMTok: 0.0125 }),

  // DeepSeek (publishes only two API models; Flash is both its mid-tier and smallest model)
  deepseek(
    "deepseek-v4-pro",
    "DeepSeek V4 Pro",
    "flagship",
    null,
    { inputPerMTok: 1.32, outputPerMTok: 3.96, cacheReadPerMTok: 0.044 },
    { inputPerMTok: 0.66, outputPerMTok: 1.98, cacheReadPerMTok: 0.022 },
  ),
  deepseek(
    "deepseek-flash",
    "DeepSeek Flash (V4.1)",
    "small",
    38,
    { inputPerMTok: 0.3, outputPerMTok: 1.2, cacheReadPerMTok: 0.006 },
    { inputPerMTok: 0.15, outputPerMTok: 0.6, cacheReadPerMTok: 0.003 },
  ),

  // Groq (hosted open-weight; only two production models have public per-token prices)
  groq("openai/gpt-oss-120b", "GPT-OSS 120B on Groq", "flagship", null, 0.33, 0.71),
  groq("openai/gpt-oss-20b", "GPT-OSS 20B on Groq", "small", null, 0.17, 0.36),
];

export function modelsForProvider(provider: ProviderId): ModelEntry[] {
  return MODELS.filter((m) => m.provider === provider);
}

export function findModel(provider: ProviderId, id: string): ModelEntry | undefined {
  return MODELS.find((m) => m.provider === provider && m.id === id);
}

export function getModelById(id: string): ModelEntry | undefined {
  return MODELS.find((m) => m.id === id);
}
