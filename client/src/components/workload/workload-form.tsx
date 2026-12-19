"use client";

import { LIMITS, type IntakeResult, type Workload } from "@meterline/shared";
import { Plus, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useIsClient, usePersistedState } from "@/hooks/use-persisted-state";
import {
  DraftStateSchema,
  createEmptyLine,
  createInitialDraftState,
  draftFromIntake,
  isBlankLine,
  validateDraft,
  type DraftErrors,
  type DraftField,
  type WorkloadLineDraft,
} from "./draft";
import { DescribePanel } from "./describe-panel";
import { WorkloadLineCard } from "./workload-line-card";

const STORAGE_KEY = "meterline:workload-draft:v1";

type Status = { kind: "idle" } | { kind: "invalid"; message: string };

interface WorkloadFormProps {
  /** Called with the validated workload when the user submits a valid form. */
  onCalculate: (workload: Workload) => void;
  /** Called on any edit, so the parent can mark existing results as out of date. */
  onEdit?: () => void;
}

export function WorkloadForm(props: WorkloadFormProps) {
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
  return <WorkloadFormInner {...props} />;
}

function WorkloadFormInner({ onCalculate, onEdit }: WorkloadFormProps) {
  const [draft, setDraft] = usePersistedState(STORAGE_KEY, DraftStateSchema, createInitialDraftState);
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Record<string, true>>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [aiSummary, setAiSummary] = useState<{ count: number; notes: string[] } | null>(null);
  const aiSummaryRef = useRef<HTMLDivElement>(null);

  // After an AI fill, move focus to the review summary once it has rendered.
  useEffect(() => {
    if (aiSummary) aiSummaryRef.current?.focus();
  }, [aiSummary]);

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
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((l) => {
        if (l.id !== id) return l;
        // Editing a field means the user has checked it: drop its "AI guess" badge.
        const aiInferred = l.aiInferred?.filter((f) => !(f in patch));
        return { ...l, ...patch, ...(aiInferred ? { aiInferred } : {}) };
      }),
    }));
    setStatus({ kind: "idle" });
    onEdit?.();
  };

  const markTouched = (id: string, field: DraftField) =>
    setTouched((prev) => (prev[`${id}:${field}`] ? prev : { ...prev, [`${id}:${field}`]: true }));

  const addLine = () => {
    const line = createEmptyLine();
    setDraft((prev) => ({ ...prev, lines: [...prev.lines, line] }));
    onEdit?.();
    // Move focus to the new line's first field once it renders.
    requestAnimationFrame(() => document.getElementById(`line-${line.id}-label`)?.focus());
  };

  const removeLine = (id: string) => {
    setDraft((prev) => ({ ...prev, lines: prev.lines.filter((l) => l.id !== id) }));
    onEdit?.();
  };

  /**
   * AI results replace any blank lines and are appended after lines the user
   * already filled (up to the line limit). Every field of the new lines is
   * marked touched, so anything the AI couldn't find shows as "required" at once.
   */
  const applyIntake = (result: IntakeResult) => {
    const filled = result.lines.map(draftFromIntake);
    const kept = lines.filter((l) => !isBlankLine(l));
    const next = [...kept, ...filled].slice(0, LIMITS.maxLines);
    const added = next.length - kept.length;
    setDraft((prev) => ({ ...prev, lines: next }));
    setTouched((prev) => {
      const t = { ...prev };
      for (const line of filled) for (const field of Object.keys(line)) t[`${line.id}:${field}`] = true;
      return t;
    });
    setStatus({ kind: "idle" });
    setAiSummary({ count: added, notes: result.notes });
    onEdit?.();
  };

  const reset = () => {
    setDraft(createInitialDraftState());
    setSubmitted(false);
    setTouched({});
    setStatus({ kind: "idle" });
    setAiSummary(null);
    onEdit?.();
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
    setStatus({ kind: "idle" });
    onCalculate(validation.workload);
  };

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      <DescribePanel onFilled={applyIntake} />

      {aiSummary ? (
        <div
          ref={aiSummaryRef}
          tabIndex={-1}
          role="status"
          className="rounded-xl border border-chart-3/40 bg-chart-3/10 px-4 py-3 text-sm outline-none"
        >
          <p className="flex items-center gap-2 font-medium">
            <Sparkles aria-hidden="true" className="size-4 shrink-0" />
            AI filled {aiSummary.count} workload{aiSummary.count === 1 ? "" : "s"}. Please review before calculating.
          </p>
          <p className="mt-1 text-muted-foreground">
            Values marked &ldquo;AI guess&rdquo; were estimated, not stated. Fields left empty weren&apos;t in your
            description and need your input.
          </p>
          {aiSummary.notes.length ? (
            <ul className="mt-2 list-disc pl-5 text-muted-foreground">
              {aiSummary.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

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

      <div role="status" aria-live="polite" className="outline-none">
        {status.kind === "invalid" ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {status.message}
          </p>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">Your inputs are saved in this browser only, so a reload won&apos;t lose them.</p>
    </form>
  );
}
