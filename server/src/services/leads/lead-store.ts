import type { ConversionBranch, SpendBand } from "@meterline/shared";
import type { PrismaClient } from "../../generated/prisma/client";

export type EmailStatus = "pending" | "sent" | "failed" | "not_configured" | "limited";

export interface NewLead {
  publicId: string;
  email: string;
  company?: string;
  role?: string;
  spendBand?: SpendBand;
  followUp: ConversionBranch;
}

export interface StoredLead {
  id: string;
  emailStatus: EmailStatus;
}

/**
 * Storage for leads. The only table that holds personal data, and nothing in
 * the public report path reads from it.
 */
export interface LeadStore {
  /**
   * Creates the lead, or returns the existing one for the same report and
   * address (resubmitting must not duplicate rows or resend). Returns null if
   * the report doesn't exist.
   */
  upsert(lead: NewLead): Promise<{ lead: StoredLead; created: boolean } | null>;
  /** How many emails were sent to this address since `since` (anti-abuse cap). */
  countSentSince(email: string, since: Date): Promise<number>;
  setEmailStatus(leadId: string, status: EmailStatus, sentAt?: Date): Promise<void>;
}

export class PrismaLeadStore implements LeadStore {
  constructor(private readonly prisma: PrismaClient) {}

  async upsert(lead: NewLead) {
    const report = await this.prisma.report.findUnique({ where: { publicId: lead.publicId }, select: { id: true } });
    if (!report) return null;

    const where = { reportId_email: { reportId: report.id, email: lead.email } };
    const existing = await this.prisma.lead.findUnique({ where, select: { id: true, emailStatus: true } });
    if (existing) return { lead: { id: existing.id, emailStatus: existing.emailStatus as EmailStatus }, created: false };

    // `upsert` with an empty update covers the race where two identical submits arrive together.
    const row = await this.prisma.lead.upsert({
      where,
      update: {},
      create: {
        reportId: report.id,
        email: lead.email,
        company: lead.company ?? null,
        role: lead.role ?? null,
        spendBand: lead.spendBand ?? null,
        followUp: lead.followUp,
      },
      select: { id: true, emailStatus: true },
    });
    return { lead: { id: row.id, emailStatus: row.emailStatus as EmailStatus }, created: true };
  }

  countSentSince(email: string, since: Date) {
    return this.prisma.lead.count({ where: { email, emailSentAt: { gte: since } } });
  }

  async setEmailStatus(leadId: string, status: EmailStatus, sentAt?: Date) {
    await this.prisma.lead.update({ where: { id: leadId }, data: { emailStatus: status, emailSentAt: sentAt ?? null } });
  }
}

interface MemoryLead extends NewLead {
  id: string;
  emailStatus: EmailStatus;
  emailSentAt: Date | null;
}

/** In-memory implementation for tests. `reportExists` stands in for the report table's foreign key. */
export class InMemoryLeadStore implements LeadStore {
  readonly rows: MemoryLead[] = [];

  constructor(private readonly reportExists: (publicId: string) => Promise<boolean>) {}

  async upsert(lead: NewLead) {
    if (!(await this.reportExists(lead.publicId))) return null;
    const existing = this.rows.find((r) => r.publicId === lead.publicId && r.email === lead.email);
    if (existing) return { lead: { id: existing.id, emailStatus: existing.emailStatus }, created: false };
    const row: MemoryLead = { ...lead, id: `lead-${this.rows.length + 1}`, emailStatus: "pending", emailSentAt: null };
    this.rows.push(row);
    return { lead: { id: row.id, emailStatus: row.emailStatus }, created: true };
  }

  countSentSince(email: string, since: Date) {
    return Promise.resolve(this.rows.filter((r) => r.email === email && r.emailSentAt && r.emailSentAt >= since).length);
  }

  setEmailStatus(leadId: string, status: EmailStatus, sentAt?: Date) {
    const row = this.rows.find((r) => r.id === leadId);
    if (row) {
      row.emailStatus = status;
      row.emailSentAt = sentAt ?? null;
    }
    return Promise.resolve();
  }
}
