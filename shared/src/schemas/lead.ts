import { z } from "zod";
import { PublicIdSchema } from "./report";

/**
 * Contract for the email form shown after the results ("lead capture").
 *
 * A lead always points at a saved report: the email we send links to it, and
 * the server reads the report's own numbers to decide which follow-up applies
 * (call offer, report copy or price-drop alert), so the client can't pick one.
 */
export const SPEND_BANDS = ["under_100", "100_1k", "1k_10k", "10k_50k", "over_50k"] as const;

export const SPEND_BAND_LABELS: Record<(typeof SPEND_BANDS)[number], string> = {
  under_100: "Under $100 a month",
  "100_1k": "$100–$1,000 a month",
  "1k_10k": "$1,000–$10,000 a month",
  "10k_50k": "$10,000–$50,000 a month",
  over_50k: "Over $50,000 a month",
};

export const LEAD_LIMITS = {
  /** RFC 5321's practical maximum for an address. */
  emailMax: 254,
  companyMax: 100,
  roleMax: 80,
} as const;

/** Empty strings from blank form fields become `undefined`, so "not given" has one representation. */
const optionalText = (max: number, field: string) =>
  z
    .string()
    .trim()
    .max(max, { error: `${field} can be at most ${max} characters.` })
    .optional()
    .transform((v) => (v ? v : undefined));

export const LeadRequestSchema = z.object({
  publicId: PublicIdSchema,
  email: z
    .string({ error: "Enter your email address." })
    .trim()
    .toLowerCase()
    .max(LEAD_LIMITS.emailMax, { error: "That email address is too long." })
    .pipe(z.email({ error: "Enter a valid email address." })),
  company: optionalText(LEAD_LIMITS.companyMax, "Company"),
  role: optionalText(LEAD_LIMITS.roleMax, "Role"),
  spendBand: z.enum(SPEND_BANDS).optional(),
  /**
   * Honeypot: a field hidden from people (off-screen, not focusable) that
   * simple bots fill in. Any value means "bot"; the server then pretends to
   * succeed and stores nothing.
   */
  website: z.string().max(200).optional(),
});
export type LeadRequest = z.infer<typeof LeadRequestSchema>;
export type SpendBand = (typeof SPEND_BANDS)[number];

export interface LeadResult {
  /** False when sending was skipped or failed; the lead is still saved and the link still works. */
  emailSent: boolean;
}
