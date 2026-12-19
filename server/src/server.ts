import { createApp } from "./app";
import { loadEnv } from "./config/env";
import { createPrisma } from "./db/prisma";
import type { PrismaClient } from "./generated/prisma/client";
import { createIntakeService, type IntakeService } from "./services/intake/intake.service";
import { GeminiLlmClient } from "./services/intake/llm-client";
import { ResendMailer } from "./services/email/mailer";
import { PrismaLeadStore } from "./services/leads/lead-store";
import { createLeadService, type LeadService } from "./services/leads/lead.service";
import { PrismaReportStore } from "./services/reports/report-store";
import { createReportService, type ReportService } from "./services/reports/report.service";
import { PrismaSpendLedger } from "./services/spend/ledger";

const env = loadEnv();

/** One shared Prisma client (one connection pool) for every service, or none without a database. */
const prisma: PrismaClient | null = env.DATABASE_URL ? createPrisma(env.DATABASE_URL) : null;

/**
 * AI intake needs both a Gemini key and the database: without Postgres the
 * $5/day cap can't be enforced across restarts, so we fail closed and the
 * app runs with the manual form only.
 */
function buildIntake(): IntakeService | null {
  if (!env.GEMINI_API_KEY || !prisma) {
    console.log("AI intake: off (needs GEMINI_API_KEY and DATABASE_URL). Manual form only.");
    return null;
  }
  console.log(`AI intake: on (model ${env.GEMINI_MODEL}, cap $${env.LLM_DAILY_CAP_USD}/day).`);
  return createIntakeService({
    llm: new GeminiLlmClient(env.GEMINI_API_KEY, env.GEMINI_MODEL),
    ledger: new PrismaSpendLedger(prisma),
    modelId: env.GEMINI_MODEL,
    capUsd: env.LLM_DAILY_CAP_USD,
    timeoutMs: env.INTAKE_TIMEOUT_MS,
  });
}

/** Saving and sharing reports needs Postgres; without it the endpoints answer 503 and results still work. */
function buildReports(): ReportService | null {
  if (!prisma) {
    console.log("Saved reports: off (needs DATABASE_URL).");
    return null;
  }
  return createReportService({ store: new PrismaReportStore(prisma) });
}

/** Leads need the database (they belong to a saved report). Email is optional on top. */
function buildLeads(reports: ReportService | null): LeadService | null {
  if (!prisma || !reports) return null;
  if (!env.RESEND_API_KEY) console.log("Report emails: off (needs RESEND_API_KEY). Leads are still saved.");
  return createLeadService({
    store: new PrismaLeadStore(prisma),
    reports,
    mailer: env.RESEND_API_KEY ? new ResendMailer(env.RESEND_API_KEY, env.EMAIL_FROM) : null,
    siteUrl: env.PUBLIC_SITE_URL,
    productName: "Meterline Cost Check",
  });
}

const reports = buildReports();
const app = createApp(env, { intake: buildIntake(), reports, leads: buildLeads(reports) });

app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});
