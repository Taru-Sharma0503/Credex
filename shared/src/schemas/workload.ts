import { z } from "zod";
import { ProviderIdSchema } from "../catalog/providers";

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic",
] as const;

export const TASK_TYPE_LABELS: Record<(typeof TASK_TYPES)[number], string> = {
  chat: "Chat",
  classification: "Classification / extraction",
  summarisation: "Summarisation",
  code_generation: "Code generation",
  rag_qa: "RAG / Q&A",
  agentic: "Agentic / multi-step",
};

export const QUALITY_REQUIREMENTS = ["frontier", "good_enough", "cheapest"] as const;

export const QUALITY_LABELS: Record<(typeof QUALITY_REQUIREMENTS)[number], string> = {
  frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest: "Cheapest that works",
};

export const TaskTypeSchema = z.enum(TASK_TYPES, { error: "Choose a task type." });
export const QualityRequirementSchema = z.enum(QUALITY_REQUIREMENTS, {
  error: "Choose a quality requirement.",
});

/** Hard bounds. They stop absurd input from reaching the engine; they are not business rules. */
export const LIMITS = {
  maxLines: 20,
  maxRequestsPerMonth: 10_000_000_000,
  maxInputTokens: 2_000_000,
  maxOutputTokens: 200_000,
} as const;

/** "Is required" when the value is missing, "must be a number" when it is something else. */
const numberError = (field: string) => (issue: { input: unknown }) =>
  issue.input === undefined ? `${field} is required.` : `${field} must be a number.`;

const share = (field: string) =>
  z
    .number({ error: numberError(field) })
    .min(0, { error: `${field} can't be below 0%.` })
    .max(1, { error: `${field} can't be above 100%.` });

const positiveInt = (field: string, max: number) =>
  z
    .number({ error: numberError(field) })
    .int({ error: `${field} must be a whole number.` })
    .min(1, { error: `${field} must be at least 1.` })
    .max(max, { error: `${field} must be at most ${max.toLocaleString("en-US")}.` });

/**
 * One workload line. Shares are stored as fractions (0–1); the UI shows them as percentages.
 */
export const WorkloadLineSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().max(80).optional(),
  provider: ProviderIdSchema,
  modelId: z.string().min(1, { error: "Choose a model." }).max(100),
  requestsPerMonth: positiveInt("Requests per month", LIMITS.maxRequestsPerMonth),
  avgInputTokens: positiveInt("Input tokens", LIMITS.maxInputTokens),
  avgOutputTokens: positiveInt("Output tokens", LIMITS.maxOutputTokens),
  taskType: TaskTypeSchema,
  quality: QualityRequirementSchema,
  cacheablePrefixShare: share("Repeated-prefix share"),
  batchableShare: share("Share that can wait 24h"),
});

export const WorkloadSchema = z.object({
  lines: z
    .array(WorkloadLineSchema)
    .min(1, { error: "Add at least one workload line." })
    .max(LIMITS.maxLines, { error: `You can add up to ${LIMITS.maxLines} lines.` }),
});

export type TaskType = z.infer<typeof TaskTypeSchema>;
export type QualityRequirement = z.infer<typeof QualityRequirementSchema>;
export type WorkloadLine = z.infer<typeof WorkloadLineSchema>;
export type Workload = z.infer<typeof WorkloadSchema>;
