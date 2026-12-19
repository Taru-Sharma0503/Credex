/**
 * Which follow-up the results page shows. Thresholds come from the assignment:
 * a Meterline CTA when savings pass $1,000/month, and an honest "your setup is
 * already lean" message with a price-drop alert below $50/month.
 *
 * We compare against the savings the user can make **on their own** (cheaper
 * models, routing, caching, batch), not the figure that includes the
 * hypothetical Meterline commitment discount, so the CTA is never triggered by
 * our own assumption.
 */
export const CTA_THRESHOLD_MONTHLY = 1000;
export const LOW_SAVINGS_THRESHOLD_MONTHLY = 50;

export type ConversionBranch = "meterline-cta" | "standard" | "already-lean";

export function conversionBranch(selfServeMonthlySavings: number): ConversionBranch {
  if (selfServeMonthlySavings > CTA_THRESHOLD_MONTHLY) return "meterline-cta";
  if (selfServeMonthlySavings < LOW_SAVINGS_THRESHOLD_MONTHLY) return "already-lean";
  return "standard";
}
