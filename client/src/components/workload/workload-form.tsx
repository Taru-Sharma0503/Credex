"use client";

import { LIMITS } from "@meterline/shared";
import { Plus, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useIsClient, usePersistedState } from "@/hooks/use-persisted-state";
import {
  DraftStateSchema,
  createEmptyLine,
  createInitialDraftState,
  validateDraft,
  type DraftErrors,
  type DraftField,
  type WorkloadLineDraft,
} from "./draft";
import { WorkloadLineCard } from "./workload-line-card";

const STORAGE_KEY = "meterline:workload-draft:v1";

type Status = { kind: "idle" } | { kind: "invalid"; message: string } | { kind: "valid"; lineCount: number };

export function WorkloadForm() {
  const isClient = useIsClient();
  if (!isClient) {
    // Saved drafts live in localStorage, which the server can't read. Reserve the
    // space of one empty line card so restoring the draft causes no layout shift.
    return (
      <div
        aria-busy="true"
        aria-label="Loading your saved workload"
        className="h-[52rem] animate-pulse rounded-xl border bg-card sm:h-[36rem] lg:h-[29rem]"
      />
    );
  }
  return <WorkloadFormInner />;
}

function WorkloadFormInner() {
  const [draft, setDraft] = usePersistedState(STORAGE_KEY, DraftStateSchema, createInitialDraftState);
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Record<string, true>>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const statusRef = useRef<HTMLDivElement>(null);

  const lines = draft.lines;
  const validation = validateDraft(lines);
  const allErrors: DraftErrors = validation.ok ? {} : validation.errors;

  /** Errors appear after a field is left once, or for every field after a submit attempt. */
  const visibleErrors = (lineId: string) => {
    const lineErrors = allErrors[lineId] ?? {};
    if (submitted) return lineErrors;
    return Object.fromEntries(
      Object.entries(lineErrors).filter(([field]) => touched[`${lineId}:${field}`]),
    );
  };

  const updateLine = (id: string, patch: Partial<WorkloadLineDraft>) => {
    setDraft((prev) => ({ ...prev, lines: prev.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
    setStatus({ kind: "idle" });
  };

  const markTouched = (id: string, field: DraftField) =>
    setTouched((prev) => (prev[`${id}:${field}`] ? prev : { ...prev, [`${id}:${field}`]: true }));

  const addLine = () => {
    const line = createEmptyLine();
    setDraft((prev) => ({ ...prev, lines: [...prev.lines, line] }));
    // Move focus to the new line's first field once it renders.
    requestAnimationFrame(() => document.getElementById(`line-${line.id}-label`)?.focus());
  };

  const removeLine = (id: string) =>
    setDraft((prev) => ({ ...prev, lines: prev.lines.filter((l) => l.id !== id) }));

  const reset = () => {
    setDraft(createInitialDraftState());
    setSubmitted(false);
    setTouched({});
    setStatus({ kind: "idle" });
  };

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    if (!validation.ok) {
      const count = Object.values(validation.errors).reduce((n, e) => n + Object.keys(e).length, 0);
      setStatus({
        kind: "invalid",
        message: validation.formError ?? `Please fix the ${count} highlighted field${count === 1 ? "" : "s"} above.`,
      });
      // Send keyboard and screen-reader users to the first invalid field.
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
      return;
    }
    // Phase 2 replaces this with the deterministic cost engine + results view.
    setStatus({ kind: "valid", lineCount: validation.workload.lines.length });
    statusRef.current?.focus();
  };

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {lines.map((line, index) => (
        <WorkloadLineCard
          key={line.id}
          line={line}
          index={index}
          errors={visibleErrors(line.id)}
          canRemove={lines.length > 1}
          onChange={updateLine}
          onBlurField={markTouched}
          onRemove={removeLine}
        />
      ))}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="lg" onClick={addLine} disabled={lines.length >= LIMITS.maxLines}>
            <Plus aria-hidden="true" />
            Add workload
          </Button>
          <Button type="button" variant="ghost" size="lg" onClick={reset}>
            <RotateCcw aria-hidden="true" />
            Start over
          </Button>
        </div>
        <Button type="submit" size="lg" className="h-11 px-6 text-base">
          Calculate my savings
        </Button>
      </div>

      <div ref={statusRef} tabIndex={-1} role="status" aria-live="polite" className="outline-none">
        {status.kind === "invalid" ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {status.message}
          </p>
        ) : status.kind === "valid" ? (
          <p className="rounded-lg border bg-accent px-4 py-3 text-sm text-accent-foreground">
            {status.lineCount} workload line{status.lineCount === 1 ? " is" : "s are"} valid. The cost breakdown is
            being built next.
          </p>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">Your inputs are saved in this browser only, so a reload won&apos;t lose them.</p>
    </form>
  );
}
