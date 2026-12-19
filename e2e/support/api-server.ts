/**
 * The real Express app, wired for end-to-end tests: reports and leads live in
 * memory (no Postgres needed) and emails are recorded instead of sent (no
 * Resend key, no real inboxes). AI intake stays off, which also exercises the
 * manual-form fallback. Never used in production.
 *
 * A second tiny server exposes the recorded emails so tests can assert on
 * them; it only listens on localhost.
 */
import { createServer } from "node:http";
import { createApp } from "../../server/src/app";
import { loadEnv } from "../../server/src/config/env";
import { MemoryMailer } from "../../server/src/services/email/mailer";
import { InMemoryLeadStore } from "../../server/src/services/leads/lead-store";
import { createLeadService } from "../../server/src/services/leads/lead.service";
import { InMemoryReportStore } from "../../server/src/services/reports/report-store";
import { createReportService } from "../../server/src/services/reports/report.service";
import { E2E } from "./ports";

const env = loadEnv({ NODE_ENV: "test", CORS_ORIGINS: E2E.clientUrl });
const reportStore = new InMemoryReportStore();
const reports = createReportService({ store: reportStore });
const leadStore = new InMemoryLeadStore(async (id) => (await reportStore.findPublic(id)) !== null);
const mailer = new MemoryMailer();
const leads = createLeadService({
  store: leadStore,
  reports,
  mailer,
  siteUrl: E2E.clientUrl,
  productName: "Meterline Cost Check",
});

createApp(env, { reports, leads }).listen(E2E.apiPort, "127.0.0.1", () => {
  console.log(`e2e API on ${E2E.apiUrl}`);
});

createServer((_req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ emails: mailer.sent, leads: leadStore.rows }));
}).listen(E2E.outboxPort, "127.0.0.1");
