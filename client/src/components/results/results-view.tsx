import { ASSUMPTIONS, PRICES_CHECKED_AT, type WorkloadAnalysis } from "@meterline/shared";
import { formatUsd, percentSaved } from "@/lib/format";
import { conversionBranch } from "./conversion";
import { ConversionPanel } from "./conversion-panel";
import { LeverChart } from "./lever-chart";
import { LineBreakdown } from "./line-breakdown";

function Stat({ label, value, sub, emphasis }: { label: string; value: string; sub?: string; emphasis?: boolean }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={`mt-1 text-2xl font-semibold tabular-nums sm:text-3xl ${emphasis ? "text-savings" : ""}`}>{value}</dd>
      {sub ? <dd className="mt-0.5 text-xs text-muted-foreground">{sub}</dd> : null}
    </div>
  );
}

/**
 * Everything below the form once the engine has run. Pure presentation: it
 * receives a finished analysis, so the same component can render a shared
 * report later.
 */
export function ResultsView({ analysis }: { analysis: WorkloadAnalysis }) {
  const t = analysis.totals;
  const pct = percentSaved(t.currentMonthly, t.optimizedMonthly);

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="headline-title">
        <h3 id="headline-title" className="sr-only">
          Headline numbers
        </h3>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="You pay today" value={formatUsd(t.currentMonthly)} sub="per month, at list prices" />
          <Stat label="You could pay" value={formatUsd(t.optimizedMonthly)} sub="per month, same quality bar" />
          <Stat
            label="Monthly saving"
            value={formatUsd(t.monthlySavings)}
            sub={pct > 0 ? `${pct}% less` : "nothing to cut"}
            emphasis
          />
          <Stat label="Yearly saving" value={formatUsd(t.annualSavings)} sub="monthly saving × 12" emphasis />
        </dl>
        <p className="mt-3 text-sm text-muted-foreground">
          With Meterline committed capacity (an assumed flat 20% off what&apos;s left) you&apos;d pay{" "}
          <span className="font-medium text-foreground tabular-nums">{formatUsd(t.optimizedWithCommitmentMonthly)}</span> a
          month, saving{" "}
          <span className="font-medium text-foreground tabular-nums">{formatUsd(t.annualSavingsWithCommitment)}</span> a
          year.
        </p>
      </section>

      <ConversionPanel
        branch={conversionBranch(t.monthlySavings)}
        selfServeMonthly={t.monthlySavings}
        withCommitmentMonthly={t.monthlySavingsWithCommitment}
      />

      <section aria-labelledby="levers-title" className="rounded-xl border bg-card p-4 sm:p-6">
        <h3 id="levers-title" className="font-semibold">
          Where the savings come from
        </h3>
        <p className="mb-4 text-sm text-muted-foreground">Monthly saving per lever, across all workloads.</p>
        <LeverChart levers={t.levers} />
      </section>

      <section aria-labelledby="lines-title" className="flex flex-col gap-4">
        <h3 id="lines-title" className="text-xl font-semibold tracking-tight">
          Workload by workload
        </h3>
        {analysis.lines.map((line, i) => (
          <LineBreakdown key={line.lineId} line={line} index={i} />
        ))}
      </section>

      <section aria-labelledby="assumptions-title" className="text-sm text-muted-foreground">
        <h3 id="assumptions-title" className="font-medium text-foreground">
          How we calculated this
        </h3>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {ASSUMPTIONS.map((a) => (
            <li key={a}>{a}</li>
          ))}
          <li>
            Prices are public list prices from each provider&apos;s official pricing page, checked on{" "}
            {PRICES_CHECKED_AT}. Negotiated or enterprise prices may differ.
          </li>
        </ul>
      </section>
    </div>
  );
}
