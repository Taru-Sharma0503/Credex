import { describe, expect, it } from "vitest";
import { PublicIdSchema, toPublicWorkload } from "./report";
import type { WorkloadLine } from "./workload";

const line: WorkloadLine = {
  id: "client-chosen-id",
  label: "Acme Corp support bot",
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

describe("toPublicWorkload", () => {
  it("drops free-text labels and replaces line ids, keeping models and volumes", () => {
    const result = toPublicWorkload({ lines: [line, { ...line, label: undefined }] });
    expect(JSON.stringify(result)).not.toContain("Acme");
    expect(result.lines.map((l) => l.id)).toEqual(["line-1", "line-2"]);
    expect(result.lines[0]).not.toHaveProperty("label");
    expect(result.lines[0]).toMatchObject({ modelId: "some-model", requestsPerMonth: 40_000, avgInputTokens: 2_000 });
  });
});

describe("PublicIdSchema", () => {
  it("accepts exactly 12 URL-safe characters", () => {
    expect(PublicIdSchema.safeParse("aB3_-xYz0123").success).toBe(true);
    expect(PublicIdSchema.safeParse("short").success).toBe(false);
    expect(PublicIdSchema.safeParse("aB3_-xYz012/").success).toBe(false);
    expect(PublicIdSchema.safeParse("aB3_-xYz01234").success).toBe(false);
  });
});
