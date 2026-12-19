import { describe, expect, it } from "vitest";
import { formatUsd, percentSaved } from "../../lib/format";
import { conversionBranch } from "./conversion";

describe("conversionBranch", () => {
  it("shows the Meterline CTA only above $1,000/month", () => {
    expect(conversionBranch(1000.01)).toBe("meterline-cta");
    expect(conversionBranch(1000)).toBe("standard");
  });

  it("is honest about small savings below $50/month", () => {
    expect(conversionBranch(49.99)).toBe("already-lean");
    expect(conversionBranch(0)).toBe("already-lean");
    expect(conversionBranch(50)).toBe("standard");
  });
});

describe("formatUsd", () => {
  it("shows cents below $100 and whole dollars above", () => {
    expect(formatUsd(7.534)).toBe("$7.53");
    expect(formatUsd(1120)).toBe("$1,120");
    expect(formatUsd(274.77)).toBe("$275");
  });

  it("never renders negative zero", () => {
    expect(formatUsd(-0.000001)).toBe("$0.00");
  });
});

describe("percentSaved", () => {
  it("rounds and handles an empty bill", () => {
    expect(percentSaved(1120, 274.77)).toBe(75);
    expect(percentSaved(0, 0)).toBe(0);
  });
});
