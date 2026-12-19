import { describe, expect, it } from "vitest";
import { WorkloadLineSchema, WorkloadSchema, type WorkloadLine } from "./workload";

const validLine: WorkloadLine = {
  id: "line-1",
  provider: "openai",
  modelId: "some-model",
  requestsPerMonth: 40_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 300,
  taskType: "chat",
  quality: "good_enough",
  cacheablePrefixShare: 0.6,
  batchableShare: 0,
};

describe("WorkloadLineSchema", () => {
  it("accepts a complete, valid line", () => {
    expect(WorkloadLineSchema.safeParse(validLine).success).toBe(true);
  });

  it("rejects non-positive and fractional request counts", () => {
    expect(WorkloadLineSchema.safeParse({ ...validLine, requestsPerMonth: 0 }).success).toBe(false);
    expect(WorkloadLineSchema.safeParse({ ...validLine, requestsPerMonth: 10.5 }).success).toBe(false);
  });

  it("rejects shares outside 0–1", () => {
    expect(WorkloadLineSchema.safeParse({ ...validLine, cacheablePrefixShare: 1.2 }).success).toBe(false);
    expect(WorkloadLineSchema.safeParse({ ...validLine, batchableShare: -0.1 }).success).toBe(false);
  });

  it("rejects unknown providers and task types", () => {
    expect(WorkloadLineSchema.safeParse({ ...validLine, provider: "acme" }).success).toBe(false);
    expect(WorkloadLineSchema.safeParse({ ...validLine, taskType: "poetry" }).success).toBe(false);
  });

  it("returns a readable message for the failing field", () => {
    const result = WorkloadLineSchema.safeParse({ ...validLine, avgInputTokens: 0 });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["avgInputTokens"]);
      expect(result.error.issues[0]?.message).toBe("Input tokens must be at least 1.");
    }
  });
});

describe("WorkloadSchema", () => {
  it("requires at least one line", () => {
    expect(WorkloadSchema.safeParse({ lines: [] }).success).toBe(false);
  });
});
