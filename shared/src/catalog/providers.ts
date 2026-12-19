import { z } from "zod";

/**
 * The six providers the assignment requires. Groq is our hosted open-weight
 * provider (it serves Llama and other open models). Model lists and prices
 * live in models.ts and must each cite an official pricing page.
 */
export const PROVIDER_IDS = ["openai", "anthropic", "google", "mistral", "deepseek", "groq"] as const;

export const ProviderIdSchema = z.enum(PROVIDER_IDS, {
  error: "Choose a provider from the list.",
});
export type ProviderId = z.infer<typeof ProviderIdSchema>;

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq (open-weight)",
};
