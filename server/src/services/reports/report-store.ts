import type { PublicReport, Workload, WorkloadAnalysis } from "@meterline/shared";
import type { Prisma, PrismaClient } from "../../generated/prisma/client";

export interface NewReport {
  publicId: string;
  workload: Workload;
  analysis: WorkloadAnalysis;
  pricesCheckedAt: string;
}

/**
 * Storage for saved reports. Same pattern as the spend ledger: a Postgres
 * implementation for real use and an in-memory one for tests.
 */
export interface ReportStore {
  /** Inserts the report. Returns false if the public id is already taken. */
  create(report: NewReport): Promise<boolean>;
  findPublic(publicId: string): Promise<PublicReport | null>;
}

/** Postgres unique-constraint violation. */
const UNIQUE_VIOLATION = "P2002";

export class PrismaReportStore implements ReportStore {
  constructor(private readonly prisma: PrismaClient) {}

  async create(report: NewReport): Promise<boolean> {
    try {
      await this.prisma.report.create({
        data: {
          publicId: report.publicId,
          // Prisma's JSON input type is looser than our interfaces; both are plain JSON data.
          workload: report.workload as unknown as Prisma.InputJsonValue,
          analysis: report.analysis as unknown as Prisma.InputJsonValue,
          pricesCheckedAt: report.pricesCheckedAt,
        },
      });
      return true;
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === UNIQUE_VIOLATION) return false;
      throw error;
    }
  }

  async findPublic(publicId: string): Promise<PublicReport | null> {
    // An explicit `select`: the public endpoint only ever reads these columns.
    const row = await this.prisma.report.findUnique({
      where: { publicId },
      select: { publicId: true, createdAt: true, pricesCheckedAt: true, workload: true, analysis: true },
    });
    if (!row) return null;
    return {
      publicId: row.publicId,
      createdAt: row.createdAt.toISOString(),
      pricesCheckedAt: row.pricesCheckedAt,
      // We wrote these columns ourselves from validated data, so we trust their shape.
      workload: row.workload as unknown as Workload,
      analysis: row.analysis as unknown as WorkloadAnalysis,
    };
  }
}

export class InMemoryReportStore implements ReportStore {
  private readonly rows = new Map<string, PublicReport>();

  constructor(private readonly now: () => Date = () => new Date()) {}

  create(report: NewReport): Promise<boolean> {
    if (this.rows.has(report.publicId)) return Promise.resolve(false);
    // Round-trip through JSON like a jsonb column would.
    this.rows.set(report.publicId, JSON.parse(JSON.stringify({ ...report, createdAt: this.now().toISOString() })));
    return Promise.resolve(true);
  }

  findPublic(publicId: string): Promise<PublicReport | null> {
    return Promise.resolve(this.rows.get(publicId) ?? null);
  }
}
