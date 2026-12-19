"use client";

import { INTAKE_LIMITS, type IntakeResult, type IntakeStatus } from "@meterline/shared";
import { Loader2, Sparkles } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { apiGet, apiPost } from "@/lib/api";

interface DescribePanelProps {
  onFilled: (result: IntakeResult) => void;
}

type Availability = "checking" | "available" | "off" | "cap";

/**
 * Optional shortcut: describe workloads in plain English and let the server
 * (Gemini) pre-fill the form. Nothing is calculated here: the result lands in
 * the normal form for review. When AI is unavailable the panel says so and the
 * form below works exactly the same.
 */
export function DescribePanel({ onFilled }: DescribePanelProps) {
  const textareaId = useId();
  const [availability, setAvailability] = useState<Availability>("checking");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiGet<IntakeStatus>("/api/intake/status", controller.signal).then((res) => {
      if (controller.signal.aborted) return;
      if (!res.ok) setAvailability("off");
      else if (res.data.enabled) setAvailability("available");
      else setAvailability(res.data.reason === "daily_cap_reached" ? "cap" : "off");
    });
    return () => controller.abort();
  }, []);

  const tooShort = text.trim().length < INTAKE_LIMITS.minChars;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = await apiPost<IntakeResult>("/api/intake", { description: text });
    setBusy(false);
    if (res.ok) {
      onFilled(res.data);
      return;
    }
    setError(res.error.message);
    if (res.error.code === "DAILY_CAP_REACHED") setAvailability("cap");
  };

  if (availability === "checking") return null;

  if (availability !== "available") {
    return (
      <p className="rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">
        {availability === "cap"
          ? "AI fill has reached today's usage limit. Fill in the form below; the results are calculated the same way."
          : "AI fill is unavailable right now. Fill in the form below; the results are calculated the same way."}
      </p>
    );
  }

  return (
    <div className="rounded-xl border bg-accent/40 p-4 sm:p-6">
      <Label htmlFor={textareaId} className="flex items-center gap-2 text-base font-semibold">
        <Sparkles aria-hidden="true" className="size-4 text-primary" />
        Describe it instead (optional)
      </Label>
      <p id={`${textareaId}-hint`} className="mt-1 text-sm text-muted-foreground">
        For example: &ldquo;A support bot on Claude Sonnet 5.5, about 2,000 chats a day with a long system prompt,
        and a nightly job tagging 50k tickets with GPT-6.1 Terra.&rdquo; AI fills the form below; you review every
        value before anything is calculated.
      </p>
      <textarea
        id={textareaId}
        aria-describedby={`${textareaId}-hint${error ? ` ${textareaId}-error` : ""}`}
        aria-invalid={error ? true : undefined}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={INTAKE_LIMITS.maxChars}
        rows={4}
        className="mt-3 w-full resize-y rounded-lg border border-input bg-card px-3 py-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm"
      />
      <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground tabular-nums">
          {text.length.toLocaleString("en-US")} / {INTAKE_LIMITS.maxChars.toLocaleString("en-US")} characters. Sent to
          Google Gemini only to fill the form. We don&apos;t save it.
        </p>
        <Button type="button" onClick={submit} disabled={busy || tooShort} className="shrink-0">
          {busy ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Sparkles aria-hidden="true" />}
          {busy ? "Reading your description…" : "Fill the form for me"}
        </Button>
      </div>
      <div role="status" aria-live="polite">
        {error ? (
          <p id={`${textareaId}-error`} className="mt-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
