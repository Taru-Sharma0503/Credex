import {
  LIMITS,
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  WorkloadSchema,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
  type Workload,
} from "@meterline/shared";
import { z } from "zod";

/**
 * What the form holds while the user is typing. Every numeric field is a
 * string (an input can be empty or half-typed), and percentages are 0–100.
 * It is only converted to the strict shared `Workload` type on submit.
 */
export interface WorkloadLineDraft {
  id: string;
  label: string;
  provider: ProviderId | "";
  modelId: string;
  requestsPerMonth: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  taskType: TaskType | "";
  quality: QualityRequirement | "";
  cacheablePrefixPercent: string;
  batchablePercent: string;
}

export type DraftField = Exclude<keyof WorkloadLineDraft, "id">;
export type LineErrors = Partial<Record<DraftField, string>>;
export type DraftErrors = Record<string, LineErrors>;

export function createLineId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * A blank line. Important workload facts (model, volume, tokens, task,
 * quality) start empty so we never silently assume them. The two shares
 * start at 0%, the conservative choice: no caching or batch savings are
 * claimed unless the user says some traffic qualifies.
 */
export function createEmptyLine(): WorkloadLineDraft {
  return {
    id: createLineId(),
    label: "",
    provider: "",
    modelId: "",
    requestsPerMonth: "",
    avgInputTokens: "",
    avgOutputTokens: "",
    taskType: "",
    quality: "",
    cacheablePrefixPercent: "0",
    batchablePercent: "0",
  };
}

/** Lenient schema for drafts read back from localStorage (shape only, not business rules). */
export const DraftStateSchema = z.object({
  version: z.literal(1),
  lines: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        label: z.string().max(200),
        provider: z.enum([...PROVIDER_IDS, ""]),
        modelId: z.string().max(200),
        requestsPerMonth: z.string().max(40),
        avgInputTokens: z.string().max(40),
        avgOutputTokens: z.string().max(40),
        taskType: z.enum([...TASK_TYPES, ""]),
        quality: z.enum([...QUALITY_REQUIREMENTS, ""]),
        cacheablePrefixPercent: z.string().max(40),
        batchablePercent: z.string().max(40),
      }),
    )
    .min(1)
    .max(LIMITS.maxLines),
});
export type DraftState = z.infer<typeof DraftStateSchema>;

export function createInitialDraftState(): DraftState {
  return { version: 1, lines: [createEmptyLine()] };
}

/** "40,000" → 40000, "" → undefined (so the schema says "is required"), "abc" → NaN. */
function parseNumber(raw: string): number | undefined {
  const cleaned = raw.replace(/[,\s_]/g, "");
  return cleaned === "" ? undefined : Number(cleaned);
}

function parsePercent(raw: string): number | undefined {
  const value = parseNumber(raw);
  return value === undefined || Number.isNaN(value) ? value : value / 100;
}

/** Maps a schema field back to the draft field the user actually edits. */
const SCHEMA_TO_DRAFT_FIELD: Record<string, DraftField> = {
  label: "label",
  provider: "provider",
  modelId: "modelId",
  requestsPerMonth: "requestsPerMonth",
  avgInputTokens: "avgInputTokens",
  avgOutputTokens: "avgOutputTokens",
  taskType: "taskType",
  quality: "quality",
  cacheablePrefixShare: "cacheablePrefixPercent",
  batchableShare: "batchablePercent",
};

export type ValidationResult =
  | { ok: true; workload: Workload }
  | { ok: false; errors: DraftErrors; formError?: string };

export function validateDraft(lines: WorkloadLineDraft[]): ValidationResult {
  const candidate = {
    lines: lines.map((line) => ({
      id: line.id,
      label: line.label.trim() === "" ? undefined : line.label,
      provider: line.provider === "" ? undefined : line.provider,
      modelId: line.modelId,
      requestsPerMonth: parseNumber(line.requestsPerMonth),
      avgInputTokens: parseNumber(line.avgInputTokens),
      avgOutputTokens: parseNumber(line.avgOutputTokens),
      taskType: line.taskType === "" ? undefined : line.taskType,
      quality: line.quality === "" ? undefined : line.quality,
      cacheablePrefixShare: parsePercent(line.cacheablePrefixPercent),
      batchableShare: parsePercent(line.batchablePercent),
    })),
  };

  const result = WorkloadSchema.safeParse(candidate);
  if (result.success) return { ok: true, workload: result.data };

  const errors: DraftErrors = {};
  let formError: string | undefined;
  for (const issue of result.error.issues) {
    const [root, index, field] = issue.path;
    const line = typeof index === "number" ? lines[index] : undefined;
    const draftField = typeof field === "string" ? SCHEMA_TO_DRAFT_FIELD[field] : undefined;
    if (root === "lines" && line && draftField) {
      const lineErrors = (errors[line.id] ??= {});
      lineErrors[draftField] ??= issue.message; // keep the first message per field
    } else {
      formError ??= issue.message;
    }
  }
  return { ok: false, errors, ...(formError ? { formError } : {}) };
}
