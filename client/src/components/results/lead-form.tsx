"use client";

import { LEAD_LIMITS, SPEND_BANDS, SPEND_BAND_LABELS, type ConversionBranch, type LeadResult } from "@meterline/shared";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { ReportLink } from "@/hooks/use-report-link";
import { apiPost } from "@/lib/api";

const SUBMIT_LABEL: Record<ConversionBranch, string> = {
  "meterline-cta": "Talk to Meterline",
  standard: "Email me this report",
  "already-lean": "Tell me when prices drop",
};

const PRIVACY: Record<ConversionBranch, string> = {
  "meterline-cta": "We'll email you this report and contact you once about a call. Nothing else.",
  standard: "We'll email you this report. Nothing else.",
  "already-lean": "We'll email you this report and again only if a price change makes a switch worth it.",
};

type State =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "done"; email: string; emailSent: boolean }
  | { kind: "error"; message: string };

/**
 * Email capture, shown only after the results (the assignment's rule). Saves
 * the report first if it hasn't been shared yet, then attaches the lead to it.
 * Company, role and spend band are optional.
 */
export function LeadForm({ branch, link, disabled }: { branch: ConversionBranch; link: ReportLink; disabled: boolean }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "");
    setState({ kind: "submitting" });

    const saved = await link.ensureSaved();
    if (!saved.ok) {
      setState({ kind: "error", message: saved.error.message });
      return;
    }
    const res = await apiPost<LeadResult>("/api/leads", {
      publicId: saved.data,
      email: field("email"),
      company: field("company"),
      role: field("role"),
      spendBand: field("spendBand") || undefined,
      website: field("website"),
    });
    if (!res.ok) {
      setState({
        kind: "error",
        message: res.error.code === "NETWORK" ? "We couldn't reach our server. Please try again." : res.error.message,
      });
      return;
    }
    setState({ kind: "done", email: field("email").trim(), emailSent: res.data.emailSent });
  };

  if (state.kind === "done") {
    return (
      <div role="status" className="mt-4 flex gap-2 text-sm">
        <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-savings" />
        <p>
          {state.emailSent ? (
            <>
              Done. Check <span className="font-medium">{state.email}</span> for your report link.
            </>
          ) : (
            <>
              Saved. We couldn&apos;t send the email right now, so keep this link:{" "}
              <a href={link.url ?? "#"} className="font-medium break-all text-primary underline underline-offset-4">
                {link.url}
              </a>
            </>
          )}
        </p>
      </div>
    );
  }

  const busy = state.kind === "submitting";
  return (
    <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Label htmlFor="lead-email">Work email</Label>
          <Input
            id="lead-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={LEAD_LIMITS.emailMax}
            placeholder="you@company.com"
            className="h-10 bg-card"
            aria-describedby="lead-privacy"
          />
        </div>
        <Button type="submit" className="h-10 px-4" disabled={disabled || busy}>
          {busy ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
          {busy ? "Sending…" : SUBMIT_LABEL[branch]}
        </Button>
      </div>

      <details className="group text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
          Add company, role and spend (optional)
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="lead-company">Company</Label>
            <Input id="lead-company" name="company" autoComplete="organization" maxLength={LEAD_LIMITS.companyMax} className="h-10 bg-card" />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="lead-role">Role</Label>
            <Input id="lead-role" name="role" autoComplete="organization-title" maxLength={LEAD_LIMITS.roleMax} className="h-10 bg-card" />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="lead-spend">Monthly LLM spend</Label>
            <NativeSelect id="lead-spend" name="spendBand" defaultValue="">
              <option value="">Prefer not to say</option>
              {SPEND_BANDS.map((band) => (
                <option key={band} value={band}>
                  {SPEND_BAND_LABELS[band]}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
      </details>

      {/* Honeypot: hidden from people and assistive tech; bots that fill every field reveal themselves. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="lead-website">Website</label>
        <input id="lead-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <p id="lead-privacy" className="text-xs text-muted-foreground">
        {PRIVACY[branch]} Your email and company never appear on the public report.
      </p>
      {state.kind === "error" ? (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
