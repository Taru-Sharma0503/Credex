import { conversionBranch, type LeadRequest, type LeadResult } from "@meterline/shared";
import { HttpError } from "../../utils/http";
import type { Mailer } from "../email/mailer";
import { renderReportEmail } from "../email/report-email";
import type { ReportService } from "../reports/report.service";
import type { LeadStore } from "./lead-store";

export interface LeadService {
  submit(request: LeadRequest): Promise<LeadResult>;
}

/**
 * At most this many report emails per address per 24 hours. The per-IP rate
 * limit stops one client from flooding us; this stops someone from using the
 * form to flood *someone else's* inbox from many IPs.
 */
export const MAX_EMAILS_PER_ADDRESS_PER_DAY = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export function createLeadService({
  store,
  reports,
  mailer,
  siteUrl,
  productName,
  now = () => new Date(),
}: {
  store: LeadStore;
  reports: ReportService;
  /** Null when no email provider is configured: leads are still saved. */
  mailer: Mailer | null;
  siteUrl: string;
  productName: string;
  now?: () => Date;
}): LeadService {
  return {
    async submit({ website, ...lead }) {
      // Honeypot filled in ⇒ a bot. Look successful so it doesn't adapt, but store and send nothing.
      if (website) return { emailSent: true };

      // Throws 404 for unknown ids. The follow-up is decided from the stored numbers, never by the client.
      const report = await reports.getPublic(lead.publicId);
      const followUp = conversionBranch(report.analysis.totals.monthlySavings);

      const saved = await store.upsert({ ...lead, followUp });
      if (!saved) throw new HttpError(404, "REPORT_NOT_FOUND", "This report doesn't exist.");
      const { lead: stored, created } = saved;

      // Same report and address again: never resend, just report what happened the first time.
      if (!created) return { emailSent: stored.emailStatus === "sent" };

      if (!mailer) {
        await store.setEmailStatus(stored.id, "not_configured");
        return { emailSent: false };
      }

      const sentToday = await store.countSentSince(lead.email, new Date(now().getTime() - DAY_MS));
      if (sentToday >= MAX_EMAILS_PER_ADDRESS_PER_DAY) {
        await store.setEmailStatus(stored.id, "limited");
        return { emailSent: false };
      }

      const email = renderReportEmail({
        report,
        followUp,
        reportUrl: `${siteUrl}/r/${report.publicId}`,
        productName,
      });
      try {
        await mailer.send({ to: lead.email, ...email, idempotencyKey: `lead-${stored.id}` });
      } catch (error) {
        // The lead is saved either way; the page still shows the report link.
        console.error("[email]", error instanceof Error ? error.message : "send failed");
        await store.setEmailStatus(stored.id, "failed");
        return { emailSent: false };
      }
      await store.setEmailStatus(stored.id, "sent", now());
      return { emailSent: true };
    },
  };
}
