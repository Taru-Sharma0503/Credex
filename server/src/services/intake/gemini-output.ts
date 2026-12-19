import {
  DAYS_PER_MONTH,
  IntakeResultSchema,
  LIMITS,
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  getModelById,
  type IntakeField,
  type IntakeLine,
  type IntakeResult,
} from "@meterline/shared";
import { z } from "zod";
import { RAW_FIELD_NAMES } from "./prompt";

/**
 * Gemini's structured output guarantees JSON of roughly the right shape, but
 * not sensible values. Everything here is deterministic: Zod checks the raw
 * shape, then `normalizeGeminiOutput` converts units, fixes provider/model
 * mismatches and drops (rather than clamps) any out-of-range number, so a bad
 * guess becomes an empty field the user must fill, never a silent wrong value.
 */

const RawLineSchema = z.object({
  label: z.string().catch(""),
  provider: z.enum(PROVIDER_IDS).nullable().catch(null),
  model: z.string().nullable().catch(null),
  requestCount: z.number().nullable().catch(null),
  requestPeriod: z.enum(["day", "week", "month"]).nullable().catch(null),
  avgInputTokens: z.number().nullable().catch(null),
  avgOutputTokens: z.number().nullable().catch(null),
  taskType: z.enum(TASK_TYPES).nullable().catch(null),
  quality: z.enum(QUALITY_REQUIREMENTS).nullable().catch(null),
  repeatedPrefixPercent: z.number().nullable().catch(null),
  canWaitPercent: z.number().nullable().catch(null),
  // Unknown names are dropped rather than failing the whole response.
  inferredFields: z.array(z.string()).catch([]),
});

export const RawOutputSchema = z.object({
  lines: z.array(RawLineSchema).max(50),
  notes: z.array(z.string()).catch([]),
});
export type RawOutput = z.infer<typeof RawOutputSchema>;
type RawLine = z.infer<typeof RawLineSchema>;

const RAW_TO_INTAKE_FIELD: Record<(typeof RAW_FIELD_NAMES)[number], IntakeField> = {
  provider: "provider",
  model: "modelId",
  requestCount: "requestsPerMonth",
  avgInputTokens: "avgInputTokens",
  avgOutputTokens: "avgOutputTokens",
  taskType: "taskType",
  quality: "quality",
  repeatedPrefixPercent: "cacheablePrefixShare",
  canWaitPercent: "batchableShare",
};

const PERIOD_TO_MONTH = { day: DAYS_PER_MONTH, week: DAYS_PER_MONTH / 7, month: 1 } as const;

const inRange = (v: number | null, min: number, max: number) =>
  v !== null && Number.isFinite(v) && v >= min && v <= max ? v : undefined;

function normalizeLine(raw: RawLine): IntakeLine {
  const inferred = new Set<IntakeField>();
  for (const name of raw.inferredFields) {
    const field = RAW_TO_INTAKE_FIELD[name as keyof typeof RAW_TO_INTAKE_FIELD];
    if (field) inferred.add(field);
  }

  // Model must exist in our catalog; its provider wins over a conflicting provider guess.
  const model = raw.model ? getModelById(raw.model) : undefined;
  let provider = raw.provider ?? undefined;
  if (model && model.provider !== provider) {
    if (provider) inferred.add("provider");
    provider = model.provider;
  }

  // Volumes: the model reports the user's unit; we convert. No period given → assume per month, flagged.
  let requestsPerMonth: number | undefined;
  if (raw.requestCount !== null && raw.requestCount > 0) {
    if (raw.requestPeriod === null) inferred.add("requestsPerMonth");
    const perMonth = Math.round(raw.requestCount * PERIOD_TO_MONTH[raw.requestPeriod ?? "month"]);
    requestsPerMonth = inRange(perMonth, 1, LIMITS.maxRequestsPerMonth);
  }

  const avgInputTokens = inRange(raw.avgInputTokens, 1, LIMITS.maxInputTokens);
  const avgOutputTokens = inRange(raw.avgOutputTokens, 1, LIMITS.maxOutputTokens);
  const prefix = inRange(raw.repeatedPrefixPercent, 0, 100);
  const canWait = inRange(raw.canWaitPercent, 0, 100);
  const label = raw.label.trim().slice(0, 80);

  const line: IntakeLine = {
    ...(label ? { label } : {}),
    ...(provider ? { provider } : {}),
    ...(model ? { modelId: model.id } : {}),
    ...(requestsPerMonth !== undefined ? { requestsPerMonth } : {}),
    ...(avgInputTokens !== undefined ? { avgInputTokens: Math.round(avgInputTokens) } : {}),
    ...(avgOutputTokens !== undefined ? { avgOutputTokens: Math.round(avgOutputTokens) } : {}),
    ...(raw.taskType ? { taskType: raw.taskType } : {}),
    ...(raw.quality ? { quality: raw.quality } : {}),
    ...(prefix !== undefined ? { cacheablePrefixShare: prefix / 100 } : {}),
    ...(canWait !== undefined ? { batchableShare: canWait / 100 } : {}),
    inferred: [],
  };
  // Only flag fields that actually have a value.
  line.inferred = [...inferred].filter((f) => line[f] !== undefined);
  return line;
}

export type NormalizeResult = { ok: true; result: IntakeResult } | { ok: false; reason: "invalid" | "empty" };

/** Parses Gemini's text output into a validated IntakeResult. */
export function normalizeGeminiOutput(text: string): NormalizeResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: "invalid" };
  }
  const raw = RawOutputSchema.safeParse(json);
  if (!raw.success) return { ok: false, reason: "invalid" };

  const lines = raw.data.lines.slice(0, LIMITS.maxLines).map(normalizeLine);
  if (lines.length === 0) return { ok: false, reason: "empty" };

  const notes = raw.data.notes
    .map((n) => n.trim().slice(0, 300))
    .filter(Boolean)
    .slice(0, 3);

  // Final guard: the result must satisfy the shared contract the client relies on.
  const checked = IntakeResultSchema.safeParse({ lines, notes });
  return checked.success ? { ok: true, result: checked.data } : { ok: false, reason: "invalid" };
}
