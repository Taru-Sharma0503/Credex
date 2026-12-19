import { LeadRequestSchema } from "@meterline/shared";
import type { RequestHandler } from "express";
import type { LeadService } from "../services/leads/lead.service";
import { HttpError, ok } from "../utils/http";

/** Thin HTTP layer: validate input, call the service, shape the response. */
export function createLeadController(service: LeadService | null) {
  const postLead: RequestHandler = async (req, res) => {
    if (!service) {
      throw new HttpError(503, "LEADS_DISABLED", "We can't save emails right now. Your report link still works.");
    }
    const parsed = LeadRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    res.status(201).json(ok(await service.submit(parsed.data)));
  };

  return { postLead };
}
