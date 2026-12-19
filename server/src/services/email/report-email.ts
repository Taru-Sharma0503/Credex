import { formatUsd, percentSaved, type ConversionBranch, type PublicReport } from "@meterline/shared";

/** Escapes text for HTML. Everything interpolated into the email goes through this. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface Copy {
  subject: string;
  intro: string;
  next: string;
}

function copyFor(followUp: ConversionBranch, report: PublicReport): Copy {
  const t = report.analysis.totals;
  const saving = formatUsd(t.monthlySavings);
  switch (followUp) {
    case "meterline-cta":
      return {
        subject: `Your LLM savings report: ${saving} a month`,
        intro: `We found ${saving} a month (${formatUsd(t.annualSavings)} a year) you could save on a ${formatUsd(t.currentMonthly)}/month LLM bill.`,
        next: `Meterline's committed capacity could take your bill down to about ${formatUsd(t.optimizedWithCommitmentMonthly)} a month (based on an assumed 20% discount). We'll get in touch at this address to set up a short call.`,
      };
    case "standard":
      return {
        subject: `Your LLM savings report: ${saving} a month`,
        intro: `We found ${saving} a month (${percentSaved(t.currentMonthly, t.optimizedMonthly)}% of your ${formatUsd(t.currentMonthly)}/month bill) in savings.`,
        next: "The report lists each change line by line, so you can work through it with your team.",
      };
    case "already-lean":
      return {
        subject: "Your LLM setup is already lean",
        intro: `Your ${formatUsd(t.currentMonthly)}/month LLM bill is already close to the cheapest option that meets your quality bar (we found ${saving} a month).`,
        next: "We'll email you if a provider's price change makes a switch worth it.",
      };
  }
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/** The transactional email: headline numbers and a link to the saved report. No tracking pixels, no marketing. */
export function renderReportEmail({
  report,
  followUp,
  reportUrl,
  productName,
}: {
  report: PublicReport;
  followUp: ConversionBranch;
  reportUrl: string;
  productName: string;
}): RenderedEmail {
  const { subject, intro, next } = copyFor(followUp, report);
  const footer = `You're getting this because this address was entered on ${productName}. We don't send anything else. If it wasn't you, you can ignore this email.`;

  const text = [intro, "", next, "", `Your report: ${reportUrl}`, "", "--", footer].join("\n");

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background:#f9fafb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f171c;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #dae1e3;border-radius:12px;padding:28px;">
    <p style="margin:0 0 16px;font-weight:600;">${escapeHtml(productName)}</p>
    <p style="margin:0 0 12px;font-size:16px;line-height:1.5;">${escapeHtml(intro)}</p>
    <p style="margin:0 0 24px;font-size:16px;line-height:1.5;">${escapeHtml(next)}</p>
    <a href="${escapeHtml(reportUrl)}" style="display:inline-block;background:#005b57;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px;">Open your report</a>
    <p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#535d62;">${escapeHtml(footer)}</p>
  </div>
</body>
</html>`;

  return { subject, html, text };
}
