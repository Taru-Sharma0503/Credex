import { z } from "zod";
import { PROVIDER_IDS } from "../catalog/providers";
import { LIMITS, QUALITY_REQUIREMENTS, TASK_TYPES } from "./workload";

/**
 * Contract for plain-English intake. The server asks Gemini to turn a
 * description into these fields; every field is optional because the model is
 * told to leave out anything it can't find or reasonably estimate. The user
 * reviews the result in the normal form before anything is calculated.
 */
export const INTAKE_LIMITS = {
  minChars: 20,
  maxChars: 4000,
} as const;

export const IntakeRequestSchema = z.object({
  description: z
    .string({ error: "Describe your workloads in a sentence or two." })
    .trim()
    .min(INTAKE_LIMITS.minChars, `Please write at least ${INTAKE_LIMITS.minChars} characters.`)
    .max(INTAKE_LIMITS.maxChars, `Please keep it under ${INTAKE_LIMITS.maxChars.toLocaleString("en-US")} characters.`),
});
export type IntakeRequest = z.infer<typeof IntakeRequestSchema>;

/** Workload fields the AI can fill; the ones it guessed are listed in `inferred`. */
export const INTAKE_FIELDS = [
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "quality",
  "cacheablePrefixShare",
  "batchableShare",
] as const;
export type IntakeField = (typeof INTAKE_FIELDS)[number];

export const IntakeLineSchema = z.object({
  label: z.string().max(80).optional(),
  provider: z.enum(PROVIDER_IDS).optional(),
  modelId: z.string().max(100).optional(),
  requestsPerMonth: z.number().positive().max(LIMITS.maxRequestsPerMonth).optional(),
  avgInputTokens: z.number().positive().max(LIMITS.maxInputTokens).optional(),
  avgOutputTokens: z.number().positive().max(LIMITS.maxOutputTokens).optional(),
  taskType: z.enum(TASK_TYPES).optional(),
  quality: z.enum(QUALITY_REQUIREMENTS).optional(),
  cacheablePrefixShare: z.number().min(0).max(1).optional(),
  batchableShare: z.number().min(0).max(1).optional(),
  /** Fields the model estimated rather than read from the description. */
  inferred: z.array(z.enum(INTAKE_FIELDS)),
});
export type IntakeLine = z.infer<typeof IntakeLineSchema>;

export const IntakeResultSchema = z.object({
  lines: z.array(IntakeLineSchema).min(1).max(LIMITS.maxLines),
  /** Short remarks from the model about ambiguity, shown to the user as-is (plain text). */
  notes: z.array(z.string().max(300)).max(5),
});
export type IntakeResult = z.infer<typeof IntakeResultSchema>;

export const IntakeStatusSchema = z.object({
  enabled: z.boolean(),
  reason: z.enum(["not_configured", "daily_cap_reached"]).optional(),
});
export type IntakeStatus = z.infer<typeof IntakeStatusSchema>;
