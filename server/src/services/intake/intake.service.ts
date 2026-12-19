import { getModelById, type IntakeResult, type IntakeStatus } from "@meterline/shared";
import { HttpError } from "../../utils/http";
import { utcDay, type SpendLedger } from "../spend/ledger";
import { normalizeGeminiOutput } from "./gemini-output";
import { LlmTimeoutError, MAX_OUTPUT_TOKENS, THINKING_TOKEN_ALLOWANCE, type LlmClient, type LlmUsage } from "./llm-client";
import { SYSTEM_PROMPT, buildUserPrompt } from "./prompt";

export interface IntakeServiceOptions {
  llm: LlmClient;
  ledger: SpendLedger;
  /** Catalog id of the Gemini model, used to price each call. */
  modelId: string;
  capUsd: number;
  timeoutMs: number;
  now?: () => Date;
}

export interface IntakeService {
  status(): Promise<IntakeStatus>;
  extract(description: string): Promise<IntakeResult>;
}

/**
 * Worst-case input tokens. Real tokenizers average ~4 characters per token for
 * English; dividing by 3 over-estimates on purpose so the reservation is never
 * too small.
 */
export function worstCaseInputTokens(description: string): number {
  return Math.ceil((SYSTEM_PROMPT.length + buildUserPrompt(description).length) / 3);
}

export function createIntakeService(options: IntakeServiceOptions): IntakeService {
  const { llm, ledger, capUsd, timeoutMs } = options;
  const now = options.now ?? (() => new Date());
  const model = getModelById(options.modelId);
  if (!model) throw new Error(`Gemini model "${options.modelId}" is not in the price catalog.`);
  const prices = model.standard;

  const costOf = (usage: LlmUsage) =>
    (usage.inputTokens * prices.inputPerMTok + usage.outputTokens * prices.outputPerMTok) / 1_000_000;

  /** The most one call can cost; reserved before calling so the cap holds under concurrency. */
  const worstCaseCost = (description: string) =>
    costOf({
      inputTokens: worstCaseInputTokens(description),
      outputTokens: MAX_OUTPUT_TOKENS + THINKING_TOKEN_ALLOWANCE,
    });

  return {
    async status() {
      // "Enough left for one more typical call" counts as enabled; a long description may still be refused.
      const spent = await ledger.total(utcDay(now()));
      return spent + worstCaseCost("x".repeat(500)) > capUsd
        ? { enabled: false, reason: "daily_cap_reached" }
        : { enabled: true };
    },

    async extract(description) {
      const day = utcDay(now());
      const reserved = worstCaseCost(description);

      if (!(await ledger.reserve(day, reserved, capUsd))) {
        throw new HttpError(
          503,
          "DAILY_CAP_REACHED",
          "AI fill has reached today's usage limit. Please fill in the form yourself; it works the same way.",
        );
      }

      let extraction;
      try {
        extraction = await llm.extract(description, timeoutMs);
      } catch (error) {
        // We can't know whether a failed call was billed, so the reservation is kept (conservative).
        if (error instanceof LlmTimeoutError) {
          throw new HttpError(504, "AI_TIMEOUT", "The AI took too long to answer. Please try again or fill in the form yourself.");
        }
        console.error("[intake] Gemini call failed:", error instanceof Error ? error.message : "unknown error");
        throw new HttpError(502, "AI_FAILED", "The AI service is unavailable right now. Please fill in the form yourself.");
      }

      // Replace the reservation with the real cost when Gemini reports usage; otherwise keep the worst case.
      // The real cost is recorded even if it exceeds the estimate: the ledger must reflect actual spend.
      if (extraction.usage) {
        await ledger.settle(day, reserved, costOf(extraction.usage));
      }

      const normalized = normalizeGeminiOutput(extraction.text);
      if (!normalized.ok) {
        throw normalized.reason === "empty"
          ? new HttpError(
              422,
              "NO_WORKLOADS",
              "We couldn't find an LLM workload in that description. Try naming the model, how many requests you make and what they do.",
            )
          : new HttpError(502, "AI_BAD_OUTPUT", "The AI returned something we couldn't use. Please try again or fill in the form yourself.");
      }
      return normalized.result;
    },
  };
}
