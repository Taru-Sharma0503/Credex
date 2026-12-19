/**
 * Every modelling assumption the engine makes, in one place, so the results
 * page and ARCHITECTURE.md can show them and tests can reference them.
 */

/** Average month (365.25 / 12 days). */
export const DAYS_PER_MONTH = 365.25 / 12;
export const HOURS_PER_MONTH = DAYS_PER_MONTH * 24;
export const MINUTES_PER_MONTH = HOURS_PER_MONTH * 60;

/**
 * Prefixes shorter than this are not treated as cacheable. Providers publish
 * minimums between 128 and 2,048 tokens; 1,024 is a common floor.
 */
export const MIN_CACHEABLE_PREFIX_TOKENS = 1024;

/**
 * Routing: share of a line's requests assumed "easy" enough for a small model.
 * A deliberately conservative guess (most support and Q&A traffic has a larger
 * easy tail), stated on the results page, and only used when the line keeps
 * its current model.
 */
export const ROUTING_EASY_SHARE = 0.25;

/** Meterline committed-capacity discount: assignment assumption, not a published offer. */
export const COMMITMENT_DISCOUNT = 0.2;

export const ASSUMPTIONS = [
  "Today's bill assumes no prompt caching or batch pricing is in use yet.",
  `Prompt caching only applies to repeated prefixes of at least ${MIN_CACHEABLE_PREFIX_TOKENS.toLocaleString("en-US")} tokens, and we pay for a cache write at most once per cache lifetime (or on every request when traffic is too sparse to keep the cache warm).`,
  `Routing sends ${ROUTING_EASY_SHARE * 100}% of requests to the cheapest suitable small model, and is only used when the line keeps its current model.`,
  "DeepSeek's current cost blends peak and off-peak rates assuming traffic is spread evenly across the week; requests that can wait are moved to off-peak hours.",
  `Meterline committed capacity is modelled as a flat ${COMMITMENT_DISCOUNT * 100}% off the optimised list-price spend. This is an assignment assumption, not a published offer.`,
] as const;
