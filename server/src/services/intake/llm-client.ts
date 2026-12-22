import { GoogleGenAI } from "@google/genai";
import { RESPONSE_JSON_SCHEMA, SYSTEM_PROMPT, buildUserPrompt } from "./prompt";

/** Hard limits on one extraction call; also used to compute the worst-case cost reservation. */
export const MAX_OUTPUT_TOKENS = 2048;
/** Extra headroom for "thinking" tokens, which are billed as output (we keep thinking minimal). */
export const THINKING_TOKEN_ALLOWANCE = 2048;

export interface LlmUsage {
  inputTokens: number;
  /** Visible output plus thinking tokens: both are billed at the output rate. */
  outputTokens: number;
}

export interface LlmExtraction {
  text: string;
  usage: LlmUsage | null;
}

/** The seam between our code and Gemini, so tests can use a fake. */
export interface LlmClient {
  extract(description: string, timeoutMs: number): Promise<LlmExtraction>;
}

export class LlmTimeoutError extends Error {
  constructor() {
    super("The AI provider did not answer in time.");
    this.name = "LlmTimeoutError";
  }
}

/** The provider refused the call because it is overloaded (HTTP 503). Usually passes within seconds. */
export class LlmOverloadedError extends Error {
  constructor(message = "The AI provider is overloaded.") {
    super(message);
    this.name = "LlmOverloadedError";
  }
}

/** The SDK's API errors carry the HTTP status. */
const isOverloaded = (error: Error) => "status" in error && error.status === 503;

export class GeminiLlmClient implements LlmClient {
  private readonly ai: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async extract(description: string, timeoutMs: number): Promise<LlmExtraction> {
    try {
      const interaction = await this.ai.interactions.create(
        {
          model: this.model,
          system_instruction: SYSTEM_PROMPT,
          input: buildUserPrompt(description),
          response_format: { type: "text", mime_type: "application/json", schema: RESPONSE_JSON_SCHEMA },
          generation_config: { max_output_tokens: MAX_OUTPUT_TOKENS, thinking_level: "minimal" },
          // Don't keep users' descriptions on Google's side, and never auto-continue
          // (each continuation hop is billed again and would break our cost estimate).
          store: false,
          automatic_continuation: false,
        },
        // The SDK never retries: the intake service does, so each attempt is reserved against the daily cap.
        { timeout_ms: timeoutMs, retries: { strategy: "none" } },
      );

      const usage = interaction.usage;
      return {
        text: interaction.output_text ?? "",
        usage: usage
          ? {
              inputTokens: usage.total_input_tokens ?? 0,
              outputTokens: (usage.total_output_tokens ?? 0) + (usage.total_thought_tokens ?? 0),
            }
          : null,
      };
    } catch (error) {
      if (error instanceof Error && /timeout|timed out|abort/i.test(`${error.name} ${error.message}`)) {
        throw new LlmTimeoutError();
      }
      if (error instanceof Error && isOverloaded(error)) throw new LlmOverloadedError(error.message);
      throw error;
    }
  }
}
