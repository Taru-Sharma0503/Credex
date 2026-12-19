const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Money for display. Whole dollars from $100 up (cents there are noise next to
 * estimates), cents below so small workloads don't all read "$0".
 */
export function formatUsd(value: number): string {
  // Avoid "-$0" from tiny negative floating-point leftovers.
  const v = Math.abs(value) < 0.005 ? 0 : value;
  return Math.abs(v) >= 100 ? whole.format(v) : cents.format(v);
}

/** Share saved, as a whole percentage. Returns 0 when there is nothing to compare. */
export function percentSaved(before: number, after: number): number {
  if (before <= 0) return 0;
  return Math.max(0, Math.round((1 - after / before) * 100));
}

const integer = new Intl.NumberFormat("en-US");
export function formatInteger(value: number): string {
  return integer.format(Math.round(value));
}
