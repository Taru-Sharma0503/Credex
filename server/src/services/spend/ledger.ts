import type { PrismaClient } from "../../generated/prisma/client";

/**
 * Tracks LLM spend per UTC day so the backend can enforce a hard daily cap.
 *
 * Flow for every Gemini call:
 *   1. `reserve` the worst-case cost *before* calling. If that would exceed the
 *      cap, the call is refused and never made.
 *   2. After the call, `settle` replaces the reservation with the real cost
 *      (from the token counts Gemini reports).
 *
 * Reserving the worst case first is what makes the cap safe under concurrency:
 * two requests racing for the last few cents can't both be let through.
 */
export interface SpendLedger {
  /** Atomically adds `usd` to today's total if the result stays ≤ `capUsd`. Returns false if refused. */
  reserve(day: string, usd: number, capUsd: number): Promise<boolean>;
  /** Swaps a reservation for the actual cost (actual ≤ reserved in practice). */
  settle(day: string, reservedUsd: number, actualUsd: number): Promise<void>;
  /** Today's reserved-or-spent total. */
  total(day: string): Promise<number>;
}

/** The UTC calendar day, e.g. "2026-12-19". The cap resets at 00:00 UTC. */
export function utcDay(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Postgres implementation. `reserve` is a single INSERT … ON CONFLICT DO UPDATE
 * … WHERE statement: Postgres locks the day's row, re-checks the WHERE against
 * the latest committed total, and only then adds. No read-then-write gap, so no
 * race, and no Redis needed.
 */
export class PrismaSpendLedger implements SpendLedger {
  constructor(private readonly prisma: PrismaClient) {}

  async reserve(day: string, usd: number, capUsd: number): Promise<boolean> {
    if (usd > capUsd) return false;
    const affected = await this.prisma.$executeRaw`
      INSERT INTO "llm_daily_spend" ("day", "reserved_usd", "updated_at")
      VALUES (${day}::date, ${usd}, now())
      ON CONFLICT ("day") DO UPDATE
        SET "reserved_usd" = "llm_daily_spend"."reserved_usd" + EXCLUDED."reserved_usd",
            "updated_at" = now()
        WHERE "llm_daily_spend"."reserved_usd" + EXCLUDED."reserved_usd" <= ${capUsd}`;
    return affected === 1;
  }

  async settle(day: string, reservedUsd: number, actualUsd: number): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE "llm_daily_spend"
      SET "reserved_usd" = GREATEST(0, "reserved_usd" + ${actualUsd - reservedUsd}),
          "updated_at" = now()
      WHERE "day" = ${day}::date`;
  }

  async total(day: string): Promise<number> {
    const row = await this.prisma.llmDailySpend.findUnique({ where: { day: new Date(`${day}T00:00:00Z`) } });
    return row ? Number(row.reservedUsd) : 0;
  }
}

/**
 * In-memory implementation for tests and local runs without a database.
 * JavaScript runs one callback at a time, so check-then-add is atomic here.
 * Not for production: it resets on restart and isn't shared across instances.
 */
export class InMemorySpendLedger implements SpendLedger {
  private readonly days = new Map<string, number>();

  reserve(day: string, usd: number, capUsd: number): Promise<boolean> {
    const current = this.days.get(day) ?? 0;
    if (current + usd > capUsd) return Promise.resolve(false);
    this.days.set(day, current + usd);
    return Promise.resolve(true);
  }

  settle(day: string, reservedUsd: number, actualUsd: number): Promise<void> {
    const current = this.days.get(day) ?? 0;
    this.days.set(day, Math.max(0, current + actualUsd - reservedUsd));
    return Promise.resolve();
  }

  total(day: string): Promise<number> {
    return Promise.resolve(this.days.get(day) ?? 0);
  }
}
