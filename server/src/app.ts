import cors from "cors";
import express from "express";
import helmet from "helmet";
import type { Env } from "./config/env";
import { errorHandler, notFound } from "./middleware/error-handler";
import { createIntakeRateLimit, createLeadRateLimit, createReportRateLimit } from "./middleware/rate-limit";
import { createApiRouter, type RouterDeps } from "./routes";

/**
 * Builds the Express app without listening, so tests can drive it with
 * Supertest. Services are passed in (not imported), so tests can use fakes
 * for Gemini and the database.
 */
export function createApp(env: Env, deps: Partial<RouterDeps> = {}) {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1); // Render sits behind one proxy; needed for correct per-IP rate limits.
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS }));
  app.use(express.json({ limit: "32kb" })); // Small cap: no endpoint needs large bodies.

  app.use(
    "/api",
    createApiRouter({
      intake: deps.intake ?? null,
      intakeRateLimit: deps.intakeRateLimit ?? createIntakeRateLimit(),
      reports: deps.reports ?? null,
      reportRateLimit: deps.reportRateLimit ?? createReportRateLimit(),
      leads: deps.leads ?? null,
      leadRateLimit: deps.leadRateLimit ?? createLeadRateLimit(),
    }),
  );

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
