import { rateLimit } from "express-rate-limit";
import type { ApiFailure } from "../utils/http";

/**
 * Per-IP limit on AI intake. Uses the default in-memory store: fine for a
 * single Render instance, but limits reset on restart and aren't shared if we
 * ever scale out. The daily spend cap is the real cost guard; this one stops a
 * single client from using up the whole day's budget.
 */
export function createIntakeRateLimit({ limit = 10, windowMs = 15 * 60 * 1000 } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      const body: ApiFailure = {
        ok: false,
        error: { code: "RATE_LIMITED", message: "Too many AI requests from your network. Please wait a few minutes or fill in the form yourself." },
      };
      res.status(429).json(body);
    },
  });
}
