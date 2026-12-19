import type { ModelEntry, PriceSet } from "../catalog/models";
import { HOURS_PER_MONTH, MINUTES_PER_MONTH, MIN_CACHEABLE_PREFIX_TOKENS } from "./assumptions";

/** A slice of one workload line's traffic, served by one model. */
export interface Traffic {
  requests: number;
  inputTokens: number;
  outputTokens: number;
  /** Tokens per request that are an identical repeated prefix (cache candidates). */
  prefixTokens: number;
}

export type Mode = "standard" | "deferred";

const PER_MILLION = 1_000_000;

/** Picks the right price set: long-context rates apply to the whole request above the threshold. */
export function ratesFor(model: ModelEntry, inputTokens: number, mode: Mode): PriceSet | null {
  const long = model.longContext && inputTokens > model.longContext.aboveInputTokens ? model.longContext : null;
  if (mode === "standard") return long ? long.standard : model.standard;
  if (!model.deferred) return null;
  if (long) return long.deferred ?? null;
  return model.deferred.rates;
}

/** Cost with no caching: requests × (input × price + output × price) / 1M. */
export function plainCost(rates: PriceSet, t: Traffic): number {
  return (t.requests * (t.inputTokens * rates.inputPerMTok + t.outputTokens * rates.outputPerMTok)) / PER_MILLION;
}

/**
 * Cost with prompt caching, or null when caching can't apply (not offered at
 * these rates, or prefix too short).
 *
 * - Cache writes: at most one per cache lifetime (TTL) across the month, or one
 *   per request if traffic is too sparse to keep the cache warm. Providers
 *   without a write fee are charged the normal input price for those misses.
 * - Cache reads: every other request reads the prefix at the cache-hit price.
 * - Storage: only for explicit caches with an hourly storage fee.
 */
export function cachedCost(model: ModelEntry, rates: PriceSet, t: Traffic): number | null {
  if (!model.caching || rates.cacheReadPerMTok === undefined) return null;
  if (t.prefixTokens < MIN_CACHEABLE_PREFIX_TOKENS || t.requests <= 0) return null;

  const writes = Math.min(t.requests, MINUTES_PER_MONTH / model.caching.ttlMinutes);
  const reads = t.requests - writes;
  const writePrice = rates.cacheWritePerMTok ?? rates.inputPerMTok;
  const uncachedInput = t.inputTokens - t.prefixTokens;

  const base = (t.requests * (uncachedInput * rates.inputPerMTok + t.outputTokens * rates.outputPerMTok)) / PER_MILLION;
  const prefix = (t.prefixTokens * (writes * writePrice + reads * rates.cacheReadPerMTok)) / PER_MILLION;
  const storage = model.caching.storagePerMTokHour
    ? (t.prefixTokens * HOURS_PER_MONTH * model.caching.storagePerMTokHour) / PER_MILLION
    : 0;
  return base + prefix + storage;
}

/** Cheapest way to serve this traffic in the given mode, using caching only when it actually saves money. */
export function bestCost(model: ModelEntry, t: Traffic, mode: Mode, allowCache: boolean): number | null {
  const rates = ratesFor(model, t.inputTokens, mode);
  if (!rates) return null;
  const plain = plainCost(rates, t);
  if (!allowCache) return plain;
  const cached = cachedCost(model, rates, t);
  return cached === null ? plain : Math.min(plain, cached);
}

/** Standard-rate cost with no caching or batch: the "list price" bill. */
export function listCost(model: ModelEntry, t: Traffic): number {
  // Standard rates always exist, so this is never null.
  return bestCost(model, t, "standard", false) as number;
}

export function scaleTraffic(t: Traffic, share: number): Traffic {
  return { ...t, requests: t.requests * share };
}
