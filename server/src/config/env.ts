import { getModelById } from "@meterline/shared";
import { z } from "zod";

/** The assignment's hard limit. The env var can lower the cap, never raise it. */
export const MAX_DAILY_LLM_CAP_USD = 5;

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

/**
 * Environment is validated once at startup, so a missing or malformed variable
 * fails fast with a clear message instead of surfacing as a runtime bug later.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:3000")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  /** Postgres (Neon). Without it, AI intake stays off: the spend cap can't be enforced safely. */
  DATABASE_URL: optionalString,
  /** Without a key, AI intake is off and the manual form is the only input. */
  GEMINI_API_KEY: optionalString,
  /** Must be a Google model in our price catalog, so its cost can be calculated. */
  GEMINI_MODEL: z
    .string()
    .default("gemini-3.5-flash-lite")
    .refine((id) => getModelById(id)?.provider === "google", "must be a Google model from the price catalog"),
  LLM_DAILY_CAP_USD: z.coerce.number().positive().max(MAX_DAILY_LLM_CAP_USD).default(MAX_DAILY_LLM_CAP_USD),
  INTAKE_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60_000).default(15_000),
  /** Public URL of the web app, for links in emails. */
  PUBLIC_SITE_URL: z
    .url()
    .default("http://localhost:3000")
    .transform((u) => u.replace(/\/$/, "")),
  /** Without a key, leads are still saved but no email is sent. */
  RESEND_API_KEY: optionalString,
  /** Sender, e.g. "Meterline <reports@your-verified-domain.com>". Resend only sends from verified domains. */
  EMAIL_FROM: z.string().trim().default("Meterline Cost Check <onboarding@resend.dev>"),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}
