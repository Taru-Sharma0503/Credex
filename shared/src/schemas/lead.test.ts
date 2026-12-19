import { describe, expect, it } from "vitest";
import { LeadRequestSchema } from "./lead";

const base = { publicId: "aB3_-xYz0123", email: "dev@example.com" };

describe("LeadRequestSchema", () => {
  it("normalises the email and treats blank optional fields as missing", () => {
    const result = LeadRequestSchema.parse({ ...base, email: "  Dev@Example.COM ", company: "  ", role: "" });
    expect(result).toEqual({ publicId: base.publicId, email: "dev@example.com", company: undefined, role: undefined });
  });

  it("rejects bad emails, oversized fields, unknown spend bands and malformed report ids", () => {
    expect(LeadRequestSchema.safeParse({ ...base, email: "not-an-email" }).success).toBe(false);
    expect(LeadRequestSchema.safeParse({ ...base, email: `${"a".repeat(250)}@x.io` }).success).toBe(false);
    expect(LeadRequestSchema.safeParse({ ...base, company: "x".repeat(101) }).success).toBe(false);
    expect(LeadRequestSchema.safeParse({ ...base, spendBand: "lots" }).success).toBe(false);
    expect(LeadRequestSchema.safeParse({ ...base, publicId: "../../etc" }).success).toBe(false);
  });

  it("accepts every optional field", () => {
    const parsed = LeadRequestSchema.safeParse({ ...base, company: "Acme", role: "CTO", spendBand: "1k_10k" });
    expect(parsed.success).toBe(true);
  });
});
