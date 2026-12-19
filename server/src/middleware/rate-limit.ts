import { rateLimit } from "express-rate-limit";
import type { ApiFailure } from "../utils/http";

interface LimitOptions {
  limit: number;
  windowMs: number;
}

/**
 * Per-IP limits. They use the default in-memory store: fine for a single Render
 * instance, but limits reset on restart and aren't shared if we ever scale out.
 */
function perIpLimit({ limit, windowMs }: LimitOptions, message: string) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      const body: ApiFailure = { ok: false, error: { code: "RATE_LIMITED", message } };
      res.status(429).json(body);
    },
  });
}

const FIFTEEN_MINUTES = 15 * 60 * 1000;

/**
 * AI intake. The daily spend cap is the real cost guard; this limit stops a
 * single client from using up the whole day's budget.
 */
export function createIntakeRateLimit({ limit = 10, windowMs = FIFTEEN_MINUTES }: Partial<LimitOptions> = {}) {
  return perIpLimit(
    { limit, windowMs },
    "Too many AI requests from your network. Please wait a few minutes or fill in the form yourself.",
  );
}

/**
 * Saving reports. Each save is one small database row, so the limit is looser
 * than for AI, but it still stops a script from filling the table.
 */
export function createReportRateLimit({ limit = 20, windowMs = FIFTEEN_MINUTES }: Partial<LimitOptions> = {}) {
  return perIpLimit({ limit, windowMs }, "Too many reports saved from your network. Please wait a few minutes and try again.");
}

/**
 * The email form. Tighter than reports because every accepted request can send
 * an email; the per-address daily cap in the lead service is the second guard.
 */
export function createLeadRateLimit({ limit = 5, windowMs = 60 * 60 * 1000 }: Partial<LimitOptions> = {}) {
  return perIpLimit({ limit, windowMs }, "Too many requests from your network. Please wait a while and try again.");
}
