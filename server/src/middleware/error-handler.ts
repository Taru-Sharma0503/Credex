import type { ErrorRequestHandler, RequestHandler } from "express";
import { HttpError, type ApiFailure } from "../utils/http";

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new HttpError(404, "NOT_FOUND", "Route not found."));
};

/** Central error handler: known errors keep their status; anything else becomes a generic 500 (no stack traces leak). */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    const body: ApiFailure = {
      ok: false,
      error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },
    };
    res.status(err.status).json(body);
    return;
  }

  // body-parser errors (malformed JSON, payload too large) carry a status.
  if (typeof err === "object" && err !== null && "status" in err && typeof err.status === "number" && err.status < 500) {
    const body: ApiFailure = { ok: false, error: { code: "BAD_REQUEST", message: "The request body could not be read." } };
    res.status(err.status).json(body);
    return;
  }

  console.error("[unhandled]", err instanceof Error ? err.message : err);
  const body: ApiFailure = { ok: false, error: { code: "INTERNAL", message: "Something went wrong on our side." } };
  res.status(500).json(body);
};
