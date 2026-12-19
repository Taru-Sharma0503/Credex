import { Router, type RequestHandler } from "express";
import { getHealth } from "../controllers/health.controller";
import { createIntakeController } from "../controllers/intake.controller";
import { createLeadController } from "../controllers/lead.controller";
import { createReportController } from "../controllers/report.controller";
import type { IntakeService } from "../services/intake/intake.service";
import type { LeadService } from "../services/leads/lead.service";
import type { ReportService } from "../services/reports/report.service";

export interface RouterDeps {
  intake: IntakeService | null;
  intakeRateLimit: RequestHandler;
  reports: ReportService | null;
  reportRateLimit: RequestHandler;
  leads: LeadService | null;
  leadRateLimit: RequestHandler;
}

export function createApiRouter(deps: RouterDeps) {
  const router = Router();
  const intake = createIntakeController(deps.intake);
  const reports = createReportController(deps.reports);
  const leads = createLeadController(deps.leads);

  router.get("/health", getHealth);
  router.get("/intake/status", intake.getStatus);
  router.post("/intake", deps.intakeRateLimit, intake.postIntake);
  router.post("/reports", deps.reportRateLimit, reports.postReport);
  router.get("/reports/:publicId", reports.getReport);
  router.post("/leads", deps.leadRateLimit, leads.postLead);

  return router;
}
