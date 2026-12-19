import { IntakeRequestSchema, type IntakeStatus } from "@meterline/shared";
import type { RequestHandler } from "express";
import type { IntakeService } from "../services/intake/intake.service";
import { HttpError, ok } from "../utils/http";

/** Thin HTTP layer: validate input, call the service, shape the response. */
export function createIntakeController(service: IntakeService | null) {
  const getStatus: RequestHandler = async (_req, res) => {
    const status: IntakeStatus = service ? await service.status() : { enabled: false, reason: "not_configured" };
    res.json(ok(status));
  };

  const postIntake: RequestHandler = async (req, res) => {
    if (!service) {
      throw new HttpError(503, "AI_DISABLED", "AI fill is turned off. Please fill in the form yourself.");
    }
    const parsed = IntakeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    const result = await service.extract(parsed.data.description);
    res.json(ok(result));
  };

  return { getStatus, postIntake };
}
