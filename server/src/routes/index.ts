import { Router, type RequestHandler } from "express";
import { getHealth } from "../controllers/health.controller";
import { createIntakeController } from "../controllers/intake.controller";
import type { IntakeService } from "../services/intake/intake.service";

export interface RouterDeps {
  intake: IntakeService | null;
  intakeRateLimit: RequestHandler;
}

export function createApiRouter(deps: RouterDeps) {
  const router = Router();
  const intake = createIntakeController(deps.intake);

  router.get("/health", getHealth);
  router.get("/intake/status", intake.getStatus);
  router.post("/intake", deps.intakeRateLimit, intake.postIntake);

  return router;
}
