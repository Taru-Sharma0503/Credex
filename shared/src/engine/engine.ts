import { MODELS, findModel, type ModelEntry } from "../catalog/models";
import { PROVIDER_LABELS } from "../catalog/providers";
import { TIER_LABELS, meetsRequirement, tierForTask, type QualityTier } from "../catalog/tiers";
import { QUALITY_LABELS, TASK_TYPE_LABELS, type Workload, type WorkloadLine } from "../schemas/workload";
import { COMMITMENT_DISCOUNT, ROUTING_EASY_SHARE } from "./assumptions";
import { bestCost, listCost, scaleTraffic, type Traffic } from "./pricing";

/**
 * Deterministic cost engine. No I/O, no randomness, no LLM: the same workload
 * always produces the same numbers.
 *
 * Levers are applied in a fixed order, and each lever's saving is measured
 * against the scenario right before it, so the parts always add up to the total
 * and nothing is counted twice:
 *
 *   S0 today ── downgrade ──▶ S1 ── routing ──▶ S2 ── caching ──▶ S3 ── batch ──▶ S4 ── commitment ──▶ S5
 *
 * 1. Downgrade first: the model choice changes every later price, so caching or
 *    batch savings are always computed on the model the user would actually run.
 * 2. Routing only when the line keeps its current model; otherwise it would
 *    re-claim savings the downgrade already took.
 * 3. Caching next, on whichever model(s) now serve the traffic, and only if it
 *    actually costs less (cache writes can cost more than they save).
 * 4. Batch/off-peak on the share that can wait, only where it beats the cached
 *    standard price (some providers don't stack batch with cache discounts).
 * 5. Meterline's 20% commitment discount last, on what is left.
 */

export class EngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineError";
  }
}

export interface LeverSavings {
  downgrade: number;
  routing: number;
  caching: number;
  batch: number;
  commitment: number;
}

export interface ModelOption {
  modelId: string;
  modelName: string;
  provider: string;
  /** Monthly cost on this model with caching and batch applied where they help (no commitment discount). */
  monthlyCost: number;
  tier: QualityTier;
  tierLabel: string;
  isCurrent: boolean;
  tradeOff: string;
}

export interface LineAnalysis {
  lineId: string;
  label: string | undefined;
  currentModelId: string;
  currentModelName: string;
  currentMonthlyCost: number;
  currentTier: QualityTier | null;
  currentMeetsRequirement: boolean;
  recommendedModelId: string;
  recommendedModelName: string;
  switchesModel: boolean;
  routing: { smallModelId: string; smallModelName: string; share: number } | null;
  usesCaching: boolean;
  usesDeferred: "batch-api" | "off-peak" | null;
  /** After downgrade, routing, caching and batch (what the user can do themselves). */
  optimizedMonthlyCost: number;
  /** After the hypothetical Meterline commitment discount as well. */
  optimizedWithCommitmentMonthlyCost: number;
  savings: LeverSavings;
  options: ModelOption[];
  reason: string;
  notes: string[];
}

export interface WorkloadAnalysis {
  lines: LineAnalysis[];
  totals: {
    currentMonthly: number;
    optimizedMonthly: number;
    optimizedWithCommitmentMonthly: number;
    monthlySavings: number;
    annualSavings: number;
    monthlySavingsWithCommitment: number;
    annualSavingsWithCommitment: number;
    levers: LeverSavings;
  };
}

/** Floating-point noise guard when deciding whether a lever "did something". */
const EPSILON = 1e-9;

interface Segment {
  model: ModelEntry;
  share: number;
}

interface PlanResult {
  chosen: ModelEntry;
  small: ModelEntry | null;
  stages: [number, number, number, number, number, number];
  usesCaching: boolean;
  usesDeferred: boolean;
}

function toTraffic(line: WorkloadLine): Traffic {
  return {
    requests: line.requestsPerMonth,
    inputTokens: line.avgInputTokens,
    outputTokens: line.avgOutputTokens,
    prefixTokens: Math.floor(line.avgInputTokens * line.cacheablePrefixShare),
  };
}

/** Cost of one segment once the batchable share is moved to deferred rates where that is cheaper. */
function withDeferred(model: ModelEntry, t: Traffic, batchShare: number, cachedTotal: number): number {
  if (batchShare <= 0 || !model.deferred) return cachedTotal;
  const now = scaleTraffic(t, 1 - batchShare);
  const later = scaleTraffic(t, batchShare);
  const nowCost = bestCost(model, now, "standard", true) ?? 0;
  const laterStandard = bestCost(model, later, "standard", true) ?? Infinity;
  const laterDeferred = bestCost(model, later, "deferred", true) ?? Infinity;
  return Math.min(cachedTotal, nowCost + Math.min(laterStandard, laterDeferred));
}

function evaluatePlan(current: ModelEntry, chosen: ModelEntry, small: ModelEntry | null, line: WorkloadLine): PlanResult {
  const t = toTraffic(line);
  const segments: Segment[] = small
    ? [
        { model: chosen, share: 1 - ROUTING_EASY_SHARE },
        { model: small, share: ROUTING_EASY_SHARE },
      ]
    : [{ model: chosen, share: 1 }];

  const s0 = listCost(current, t);
  const s1 = listCost(chosen, t);
  let s2 = 0;
  let s3 = 0;
  let s4 = 0;
  for (const { model, share } of segments) {
    const seg = scaleTraffic(t, share);
    const list = listCost(model, seg);
    const cached = bestCost(model, seg, "standard", true) ?? list;
    s2 += list;
    s3 += cached;
    s4 += withDeferred(model, seg, line.batchableShare, cached);
  }
  const s5 = s4 * (1 - COMMITMENT_DISCOUNT);

  return {
    chosen,
    small,
    stages: [s0, s1, s2, s3, s4, s5],
    usesCaching: s3 < s2 - EPSILON,
    usesDeferred: s4 < s3 - EPSILON,
  };
}

/** Cheapest model (at list price) that is good enough for the easy share of this task. */
function pickRoutingModel(current: ModelEntry, line: WorkloadLine): ModelEntry | null {
  const t = toTraffic(line);
  const currentList = listCost(current, t);
  let best: { model: ModelEntry; cost: number } | null = null;
  for (const model of MODELS) {
    if (model.id === current.id) continue;
    if (!meetsRequirement(tierForTask(model, line.taskType), "cheapest")) continue;
    const cost = listCost(model, t);
    if (cost >= currentList) continue;
    if (!best || cost < best.cost) best = { model, cost };
  }
  return best?.model ?? null;
}

function tradeOffFor(option: ModelEntry, current: ModelEntry): string {
  if (option.id === current.id) return "No migration: keep your model and turn on the pricing levers.";
  const parts: string[] = [];
  parts.push(
    option.provider === current.provider
      ? "Same provider and API; re-test your prompts on the new model."
      : `Moves to ${PROVIDER_LABELS[option.provider]}: new API key and prompt re-testing.`,
  );
  if (!option.caching) parts.push("No prompt caching.");
  if (!option.deferred) parts.push("No batch discount.");
  return parts.join(" ");
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((1 - part / whole) * 100) : 0);

function buildReason(line: WorkloadLine, current: ModelEntry, plan: PlanResult): string {
  const task = TASK_TYPE_LABELS[line.taskType].toLowerCase();
  const quality = QUALITY_LABELS[line.quality].toLowerCase();
  const [s0, s1] = plan.stages;
  const extras = [plan.usesCaching ? "prompt caching" : null, plan.usesDeferred ? "batch pricing" : null].filter(
    (x): x is string => x !== null,
  );
  const extrasText = extras.length ? `, plus ${extras.join(" and ")}` : "";

  if (plan.chosen.id !== current.id) {
    const tier = tierForTask(plan.chosen, line.taskType);
    return `${plan.chosen.displayName} is ${tier ? TIER_LABELS[tier].toLowerCase() : "rated"} tier for ${task} (meets "${quality}") and costs ${pct(s1, s0)}% less per request than ${current.displayName}${extrasText}.`;
  }
  if (plan.small) {
    return `Keep ${current.displayName} for most traffic and route an estimated ${ROUTING_EASY_SHARE * 100}% of easy requests to ${plan.small.displayName}${extrasText}.`;
  }
  if (extras.length) {
    return `${current.displayName} is already the cheapest model that meets "${quality}" here; the savings come from ${extras.join(" and ")}.`;
  }
  return `${current.displayName} is already the cheapest option that meets "${quality}", and no pricing lever lowers this workload's cost.`;
}

export function analyzeLine(line: WorkloadLine): LineAnalysis {
  const current = findModel(line.provider, line.modelId);
  if (!current) throw new EngineError(`Unknown model "${line.modelId}" for provider "${line.provider}".`);

  const t = toTraffic(line);
  const currentList = listCost(current, t);
  const currentTier = tierForTask(current, line.taskType);
  const currentMeets = meetsRequirement(currentTier, line.quality);

  const eligible = MODELS.filter((m) => meetsRequirement(tierForTask(m, line.taskType), line.quality));

  // Candidates: stay (possibly with routing) or move to a cheaper eligible model.
  const stay = evaluatePlan(current, current, pickRoutingModel(current, line), line);
  let best = stay;
  for (const model of eligible) {
    if (model.id === current.id || listCost(model, t) >= currentList) continue;
    const plan = evaluatePlan(current, model, null, line);
    if (plan.stages[4] < best.stages[4] - EPSILON) best = plan;
  }

  const [s0, s1, s2, s3, s4, s5] = best.stages;
  const savings: LeverSavings = {
    downgrade: s0 - s1,
    routing: s1 - s2,
    caching: s2 - s3,
    batch: s3 - s4,
    commitment: s4 - s5,
  };

  const options: ModelOption[] = eligible
    .map((model) => {
      const plan = evaluatePlan(current, model, null, line);
      const tier = tierForTask(model, line.taskType) as QualityTier; // eligible ⇒ non-null
      return {
        modelId: model.id,
        modelName: model.displayName,
        provider: PROVIDER_LABELS[model.provider],
        monthlyCost: plan.stages[4],
        tier,
        tierLabel: TIER_LABELS[tier],
        isCurrent: model.id === current.id,
        tradeOff: tradeOffFor(model, current),
      };
    })
    .sort((a, b) => a.monthlyCost - b.monthlyCost || a.modelId.localeCompare(b.modelId))
    .slice(0, 3);

  const notes: string[] = [];
  if (currentTier === null) {
    notes.push(`${current.displayName} has no public benchmark score we use, so we can't confirm it meets your quality bar.`);
  } else if (!currentMeets) {
    notes.push(
      `${current.displayName} is ${TIER_LABELS[currentTier].toLowerCase()} tier for this task, below "${QUALITY_LABELS[line.quality]}". We only suggest cheaper models, never upgrades.`,
    );
  }

  return {
    lineId: line.id,
    label: line.label,
    currentModelId: current.id,
    currentModelName: current.displayName,
    currentMonthlyCost: s0,
    currentTier,
    currentMeetsRequirement: currentMeets,
    recommendedModelId: best.chosen.id,
    recommendedModelName: best.chosen.displayName,
    switchesModel: best.chosen.id !== current.id,
    routing: best.small
      ? { smallModelId: best.small.id, smallModelName: best.small.displayName, share: ROUTING_EASY_SHARE }
      : null,
    usesCaching: best.usesCaching,
    usesDeferred: best.usesDeferred ? (best.chosen.deferred?.kind ?? best.small?.deferred?.kind ?? null) : null,
    optimizedMonthlyCost: s4,
    optimizedWithCommitmentMonthlyCost: s5,
    savings,
    options,
    reason: buildReason(line, current, best),
    notes,
  };
}

export function analyzeWorkload(workload: Workload): WorkloadAnalysis {
  const lines = workload.lines.map(analyzeLine);
  const sum = (pick: (l: LineAnalysis) => number) => lines.reduce((total, l) => total + pick(l), 0);

  const currentMonthly = sum((l) => l.currentMonthlyCost);
  const optimizedMonthly = sum((l) => l.optimizedMonthlyCost);
  const optimizedWithCommitmentMonthly = sum((l) => l.optimizedWithCommitmentMonthlyCost);

  return {
    lines,
    totals: {
      currentMonthly,
      optimizedMonthly,
      optimizedWithCommitmentMonthly,
      monthlySavings: currentMonthly - optimizedMonthly,
      annualSavings: (currentMonthly - optimizedMonthly) * 12,
      monthlySavingsWithCommitment: currentMonthly - optimizedWithCommitmentMonthly,
      annualSavingsWithCommitment: (currentMonthly - optimizedWithCommitmentMonthly) * 12,
      levers: {
        downgrade: sum((l) => l.savings.downgrade),
        routing: sum((l) => l.savings.routing),
        caching: sum((l) => l.savings.caching),
        batch: sum((l) => l.savings.batch),
        commitment: sum((l) => l.savings.commitment),
      },
    },
  };
}
