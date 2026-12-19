import type { QualityRequirement, TaskType } from "../schemas/workload";
import type { ModelEntry } from "./models";

/**
 * Quality tiers, derived deterministically from a public benchmark so that
 * every placement can be traced (see MODEL_TIERS.md for sources and the
 * judgment calls).
 *
 * Base tier comes from the Artificial Analysis Intelligence Index (AA II):
 *   frontier ≥ 55, strong 45–54, efficient 30–44, basic < 30.
 */
export type QualityTier = "frontier" | "strong" | "efficient" | "basic";

export const TIER_THRESHOLDS = { frontier: 55, strong: 45, efficient: 30 } as const;

export const TIER_LABELS: Record<QualityTier, string> = {
  frontier: "Frontier",
  strong: "Strong",
  efficient: "Efficient",
  basic: "Basic",
};

const RANK: Record<QualityTier, number> = { basic: 0, efficient: 1, strong: 2, frontier: 3 };

export function baseTier(model: ModelEntry): QualityTier | null {
  const score = model.benchmark.aaIntelligenceIndex;
  if (score === null) return null;
  if (score >= TIER_THRESHOLDS.frontier) return "frontier";
  if (score >= TIER_THRESHOLDS.strong) return "strong";
  if (score >= TIER_THRESHOLDS.efficient) return "efficient";
  return "basic";
}

/**
 * Tier of a model *for a given task*. Judgment calls (documented in MODEL_TIERS.md):
 * - Classification/extraction and summarisation are narrow tasks where smaller models
 *   close most of the gap, so "basic" and "efficient" move up one tier. Nothing is
 *   promoted into "frontier": that stays benchmark-earned.
 * - Code generation and agentic work punish weak reasoning hardest, so "basic"
 *   models are not considered suitable at all.
 * Returns null when there is no benchmark or the model is unsuitable for the task.
 */
export function tierForTask(model: ModelEntry, task: TaskType): QualityTier | null {
  const tier = baseTier(model);
  if (tier === null) return null;

  if (task === "classification" || task === "summarisation") {
    if (tier === "basic") return "efficient";
    if (tier === "efficient") return "strong";
    return tier;
  }
  if ((task === "code_generation" || task === "agentic") && tier === "basic") return null;
  return tier;
}

/** Lowest tier each quality requirement accepts. */
const MINIMUM_TIER: Record<QualityRequirement, QualityTier> = {
  frontier: "frontier",
  good_enough: "strong",
  cheapest: "efficient",
};

export function meetsRequirement(tier: QualityTier | null, requirement: QualityRequirement): boolean {
  return tier !== null && RANK[tier] >= RANK[MINIMUM_TIER[requirement]];
}
