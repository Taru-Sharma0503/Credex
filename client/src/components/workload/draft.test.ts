import { describe, expect, it } from "vitest";
import { createEmptyLine, draftFromIntake, isBlankLine, validateDraft, type WorkloadLineDraft } from "./draft";

const filled = (overrides: Partial<WorkloadLineDraft> = {}): WorkloadLineDraft => ({
  ...createEmptyLine(),
  provider: "openai",
  modelId: "some-model",
  requestsPerMonth: "40,000",
  avgInputTokens: "2000",
  avgOutputTokens: "300",
  taskType: "chat",
  quality: "good_enough",
  cacheablePrefixPercent: "60",
  batchablePercent: "0",
  ...overrides,
});

describe("validateDraft", () => {
  it("converts form strings into the shared workload shape", () => {
    const result = validateDraft([filled()]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.workload.lines[0]).toMatchObject({
        requestsPerMonth: 40_000, // thousands separators accepted
        cacheablePrefixShare: 0.6, // 60% → 0.6
        batchableShare: 0,
      });
    }
  });

  it("reports missing required fields against the field the user edits", () => {
    const line = createEmptyLine();
    const result = validateDraft([line]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const errors = result.errors[line.id];
      expect(errors?.provider).toBe("Choose a provider from the list.");
      expect(errors?.requestsPerMonth).toBe("Requests per month is required.");
      expect(errors?.cacheablePrefixPercent).toBeUndefined(); // defaults to 0%, which is valid
    }
  });

  it("maps out-of-range percentages to the percent field", () => {
    const line = filled({ batchablePercent: "150" });
    const result = validateDraft([line]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[line.id]?.batchablePercent).toBe("Share that can wait 24h can't be above 100%.");
  });

  it("flags non-numeric text instead of silently coercing it", () => {
    const line = filled({ avgInputTokens: "about 2k" });
    const result = validateDraft([line]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[line.id]?.avgInputTokens).toBe("Input tokens must be a number.");
  });
});

describe("draftFromIntake", () => {
  it("fills found values, keeps missing ones empty, and carries AI guesses", () => {
    const draft = draftFromIntake({
      label: "Support bot",
      provider: "anthropic",
      modelId: "claude-sonnet-5-5",
      requestsPerMonth: 60876,
      avgInputTokens: 1500,
      cacheablePrefixShare: 0.625,
      inferred: ["avgInputTokens", "cacheablePrefixShare"],
    });
    expect(draft).toMatchObject({
      label: "Support bot",
      provider: "anthropic",
      modelId: "claude-sonnet-5-5",
      requestsPerMonth: "60876",
      avgInputTokens: "1500",
      avgOutputTokens: "",
      taskType: "",
      cacheablePrefixPercent: "62.5",
      batchablePercent: "0",
      aiInferred: ["avgInputTokens", "cacheablePrefixPercent"],
    });
    // Still needs the user's input before it can be calculated.
    expect(validateDraft([draft]).ok).toBe(false);
  });

  it("treats only untouched lines as blank", () => {
    expect(isBlankLine(createEmptyLine())).toBe(true);
    expect(isBlankLine({ ...createEmptyLine(), requestsPerMonth: "5" })).toBe(false);
  });
});
