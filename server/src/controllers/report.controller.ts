import { SaveReportRequestSchema } from "@meterline/shared";
import type { RequestHandler } from "express";
import type { ReportService } from "../services/reports/report.service";
import { HttpError, ok } from "../utils/http";

const DISABLED_MESSAGE = "Saving reports is unavailable right now. Your results are still shown above.";

/** Thin HTTP layer: validate input, call the service, shape the response. */
export function createReportController(service: ReportService | null) {
  const requireService = (): ReportService => {
    if (!service) throw new HttpError(503, "REPORTS_DISABLED", DISABLED_MESSAGE);
    return service;
  };

  const postReport: RequestHandler = async (req, res) => {
    const reports = requireService();
    const parsed = SaveReportRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    res.status(201).json(ok(await reports.save(parsed.data)));
  };

  const getReport: RequestHandler<{ publicId: string }> = async (req, res) => {
    const report = await requireService().getPublic(req.params.publicId);
    // A saved report never changes, so browsers and CDNs may cache it briefly.
    res.set("Cache-Control", "public, max-age=300");
    res.json(ok(report));
  };

  return { postReport, getReport };
}
