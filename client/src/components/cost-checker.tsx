"use client";

import { EngineError, analyzeWorkload, type Workload, type WorkloadAnalysis } from "@meterline/shared";
import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ResultsView } from "@/components/results/results-view";
import { ShareReport } from "@/components/results/share-report";
import { WorkloadForm } from "@/components/workload/workload-form";

type State =
  | { kind: "empty" }
  | { kind: "ready"; workload: Workload; analysis: WorkloadAnalysis; stale: boolean }
  | { kind: "error"; message: string };

/**
 * Owns the form → engine → results flow. The engine is pure and deterministic,
 * so it runs right here in the browser: no network round trip, and the numbers
 * are identical to what the server will compute for a saved report.
 */
export function CostChecker() {
  const [state, setState] = useState<State>({ kind: "empty" });
  const resultsRef = useRef<HTMLElement>(null);
  // Bumped on every calculation; focusing after the commit is reliable, unlike a timer.
  const [focusRequest, setFocusRequest] = useState(0);

  useEffect(() => {
    if (focusRequest > 0) resultsRef.current?.focus();
  }, [focusRequest]);

  const calculate = (workload: Workload) => {
    try {
      setState({ kind: "ready", workload, analysis: analyzeWorkload(workload), stale: false });
    } catch (error) {
      // Only expected for a saved draft that references a model we've since removed.
      const message =
        error instanceof EngineError
          ? "One of your models is no longer in our price list. Please pick it again."
          : "Something went wrong while calculating. Please try again.";
      setState({ kind: "error", message });
    }
    // Move focus (and the viewport) to the report once it has rendered.
    setFocusRequest((n) => n + 1);
  };

  const markStale = () =>
    setState((prev) => (prev.kind === "ready" && !prev.stale ? { ...prev, stale: true } : prev));

  return (
    <>
      <WorkloadForm onCalculate={calculate} onEdit={markStale} />

      {state.kind !== "empty" ? (
        <section
          ref={resultsRef}
          tabIndex={-1}
          aria-labelledby="results-title"
          className="mt-12 scroll-mt-4 outline-none"
        >
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <h2 id="results-title" className="text-2xl font-semibold tracking-tight">
              Your savings report
            </h2>
            {state.kind === "ready" ? (
              // A new key per calculation resets any link, so it always matches the numbers shown.
              <ShareReport key={focusRequest} workload={state.workload} disabled={state.stale} />
            ) : null}
          </div>
          {state.kind === "error" ? (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              {state.message}
            </p>
          ) : (
            <>
              {state.stale ? (
                <p
                  role="status"
                  className="mb-6 flex items-center gap-2 rounded-lg border border-chart-3/40 bg-chart-3/10 px-4 py-3 text-sm"
                >
                  <RefreshCw aria-hidden="true" className="size-4 shrink-0" />
                  You changed your inputs. Press &ldquo;Calculate my savings&rdquo; to update this report.
                </p>
              ) : null}
              <div className={state.stale ? "opacity-60 transition-opacity" : undefined}>
                <ResultsView analysis={state.analysis} workload={state.workload} />
              </div>
            </>
          )}
        </section>
      ) : null}
    </>
  );
}
