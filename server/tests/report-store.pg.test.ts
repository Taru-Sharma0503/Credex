import { analyzeWorkload, type Workload } from "@meterline/shared";
import { afterAll, describe, expect, it } from "vitest";
import { createPrisma } from "../src/db/prisma";
import { PrismaReportStore } from "../src/services/reports/report-store";

/**
 * Checks the real jsonb round trip and the unique public id. Needs a disposable
 * database with the migrations applied (see ledger.pg.test.ts). Skipped otherwise.
 */
const url = process.env.TEST_DATABASE_URL;

const workload: Workload = {
  lines: [
    {
      id: "line-1",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 30_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 300,
      taskType: "chat",
      quality: "good_enough",
      cacheablePrefixShare: 0.6,
      batchableShare: 0.2,
    },
  ],
};

describe.skipIf(!url)("PrismaReportStore (Postgres)", () => {
  const prisma = createPrisma(url ?? "");
  const store = new PrismaReportStore(prisma);
  const publicId = "test_ZZZZZZZ"; // 12 chars, never produced by base64url of random bytes in practice

  afterAll(async () => {
    await prisma.report.deleteMany({ where: { publicId } });
    await prisma.$disconnect();
  });

  it("stores a report, reads it back unchanged, and refuses a duplicate id", async () => {
    await prisma.report.deleteMany({ where: { publicId } });
    const analysis = analyzeWorkload(workload);
    const report = { publicId, workload, analysis, pricesCheckedAt: "2026-12-19" };

    expect(await store.create(report)).toBe(true);
    expect(await store.create(report)).toBe(false);

    const found = await store.findPublic(publicId);
    expect(found?.analysis).toEqual(JSON.parse(JSON.stringify(analysis)));
    expect(found?.workload).toEqual(workload);
    expect(await store.findPublic("nope_nope_no")).toBeNull();
  });
});
