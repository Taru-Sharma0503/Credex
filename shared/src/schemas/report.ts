import { z } from "zod";
import type { WorkloadAnalysis } from "../engine/engine";
import { WorkloadSchema, type Workload } from "./workload";

/**
 * Contract for saved, shareable reports.
 *
 * The client sends only the workload. The server re-runs the engine itself and
 * stores the result, so a public report can never show numbers the engine
 * didn't produce (a crafted request can't put fake savings on our domain).
 */
export const SaveReportRequestSchema = WorkloadSchema;
export type SaveReportRequest = z.infer<typeof SaveReportRequestSchema>;

/** 12 URL-safe characters = 72 random bits: unguessable, and short enough to share. */
export const PUBLIC_ID_LENGTH = 12;
export const PublicIdSchema = z.string().regex(new RegExp(`^[A-Za-z0-9_-]{${PUBLIC_ID_LENGTH}}$`));

export interface SavedReportRef {
  publicId: string;
}

/**
 * What anyone with the link can see. Built only from model choices, volumes and
 * numbers: free-text line labels are dropped before storage because people
 * type company or product names into them. Email and company (Phase 5) live in
 * a separate table that the public endpoint never reads.
 */
export interface PublicReport {
  publicId: string;
  /** ISO timestamp. */
  createdAt: string;
  /** The catalog's price-check date at the moment the report was saved. */
  pricesCheckedAt: string;
  workload: Workload;
  analysis: WorkloadAnalysis;
}

/**
 * Strips what must not appear publicly and replaces client-chosen line ids
 * with neutral ones. Applied before the engine runs, so the stored analysis
 * carries no labels either.
 */
export function toPublicWorkload(workload: Workload): Workload {
  return {
    lines: workload.lines.map(({ label: _label, ...line }, i) => ({ ...line, id: `line-${i + 1}` })),
  };
}
