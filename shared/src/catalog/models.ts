import type { ProviderId } from "./providers";

/** Where a model sits inside its own provider's lineup (required: flagship, mid-tier, smallest). */
export type ModelSize = "flagship" | "mid" | "small";

export interface ModelEntry {
  /** The provider's own API model identifier, e.g. what you pass as `model`. */
  id: string;
  provider: ProviderId;
  displayName: string;
  size: ModelSize;
}

/**
 * Model catalog.
 *
 * Intentionally empty in Phase 1: every entry is added in Phase 2 together with
 * its prices, official pricing URL and the date it was checked (see
 * PRICING_SOURCES.md). We never add a model whose name or price we have not
 * verified on the provider's own page.
 */
export const MODELS: readonly ModelEntry[] = [];

export function modelsForProvider(provider: ProviderId): ModelEntry[] {
  return MODELS.filter((m) => m.provider === provider);
}

export function findModel(provider: ProviderId, id: string): ModelEntry | undefined {
  return MODELS.find((m) => m.provider === provider && m.id === id);
}
