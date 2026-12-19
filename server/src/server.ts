import { createApp } from "./app";
import { loadEnv } from "./config/env";
import { createPrisma } from "./db/prisma";
import { createIntakeService, type IntakeService } from "./services/intake/intake.service";
import { GeminiLlmClient } from "./services/intake/llm-client";
import { PrismaSpendLedger } from "./services/spend/ledger";

const env = loadEnv();

/**
 * AI intake needs both a Gemini key and the database: without Postgres the
 * $5/day cap can't be enforced across restarts, so we fail closed and the
 * app runs with the manual form only.
 */
function buildIntake(): IntakeService | null {
  if (!env.GEMINI_API_KEY || !env.DATABASE_URL) {
    console.log("AI intake: off (needs GEMINI_API_KEY and DATABASE_URL). Manual form only.");
    return null;
  }
  console.log(`AI intake: on (model ${env.GEMINI_MODEL}, cap $${env.LLM_DAILY_CAP_USD}/day).`);
  return createIntakeService({
    llm: new GeminiLlmClient(env.GEMINI_API_KEY, env.GEMINI_MODEL),
    ledger: new PrismaSpendLedger(createPrisma(env.DATABASE_URL)),
    modelId: env.GEMINI_MODEL,
    capUsd: env.LLM_DAILY_CAP_USD,
    timeoutMs: env.INTAKE_TIMEOUT_MS,
  });
}

const app = createApp(env, { intake: buildIntake() });

app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});
