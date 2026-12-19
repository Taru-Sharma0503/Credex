import { randomBytes } from "node:crypto";
import {
  EngineError,
  PRICES_CHECKED_AT,
  PUBLIC_ID_LENGTH,
  PublicIdSchema,
  analyzeWorkload,
  toPublicWorkload,
  type PublicReport,
  type SavedReportRef,
  type Workload,
} from "@meterline/shared";
import { HttpError } from "../../utils/http";
import type { ReportStore } from "./report-store";

export interface ReportService {
  save(workload: Workload): Promise<SavedReportRef>;
  getPublic(publicId: string): Promise<PublicReport>;
}

/** 9 random bytes → exactly 12 base64url characters. */
export function generatePublicId(): string {
  return randomBytes((PUBLIC_ID_LENGTH * 3) / 4).toString("base64url");
}

/** A collision at 72 bits is astronomically unlikely; retrying a few times just makes it impossible to matter. */
const MAX_ID_ATTEMPTS = 3;

export function createReportService({
  store,
  newId = generatePublicId,
}: {
  store: ReportStore;
  newId?: () => string;
}): ReportService {
  return {
    async save(workload) {
      const publicWorkload = toPublicWorkload(workload);
      let analysis;
      try {
        // The server computes the numbers itself; the client's own result is never trusted or stored.
        analysis = analyzeWorkload(publicWorkload);
      } catch (error) {
        if (error instanceof EngineError) {
          throw new HttpError(400, "UNKNOWN_MODEL", "One of your models is no longer in our price list. Please pick it again.");
        }
        throw error;
      }

      for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt++) {
        const publicId = newId();
        const created = await store.create({ publicId, workload: publicWorkload, analysis, pricesCheckedAt: PRICES_CHECKED_AT });
        if (created) return { publicId };
      }
      throw new Error("Could not allocate a unique report id.");
    },

    async getPublic(publicId) {
      // Malformed ids can't exist, so skip the database round trip.
      const report = PublicIdSchema.safeParse(publicId).success ? await store.findPublic(publicId) : null;
      if (!report) throw new HttpError(404, "REPORT_NOT_FOUND", "This report doesn't exist.");
      return report;
    },
  };
}
