import { afterAll, describe, expect, it } from "vitest";
import { createPrisma } from "../src/db/prisma";
import { PrismaSpendLedger } from "../src/services/spend/ledger";

/**
 * Proves the Postgres cap holds under real concurrency. Needs a disposable
 * database with the migration applied:
 *   TEST_DATABASE_URL=postgres://... npm test -w server
 * Skipped otherwise (the in-memory ledger tests can't prove this part).
 */
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("PrismaSpendLedger (Postgres)", () => {
  const prisma = createPrisma(url ?? "");
  const ledger = new PrismaSpendLedger(prisma);
  const day = "2000-01-01"; // a day production never uses

  afterAll(async () => {
    await prisma.llmDailySpend.deleteMany({ where: { day: new Date(`${day}T00:00:00Z`) } });
    await prisma.$disconnect();
  });

  it("admits exactly as many concurrent reservations as fit under the cap", async () => {
    await prisma.llmDailySpend.deleteMany({ where: { day: new Date(`${day}T00:00:00Z`) } });
    const results = await Promise.all(Array.from({ length: 50 }, () => ledger.reserve(day, 0.3, 5)));
    expect(results.filter(Boolean)).toHaveLength(16); // 16 × 0.3 = 4.8 ≤ 5; the 17th would be 5.1
    expect(await ledger.total(day)).toBeCloseTo(4.8, 6);
  });

  it("settles a reservation down to the actual cost", async () => {
    await ledger.settle(day, 0.3, 0.01);
    expect(await ledger.total(day)).toBeCloseTo(4.51, 6);
  });
});
