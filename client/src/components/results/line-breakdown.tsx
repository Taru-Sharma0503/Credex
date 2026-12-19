import type { LineAnalysis, WorkloadLine } from "@meterline/shared";
import { ArrowRight, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatInteger, formatUsd, percentSaved } from "@/lib/format";

function actionsFor(line: LineAnalysis): string[] {
  const actions: string[] = [];
  if (line.switchesModel) actions.push(`Switch to ${line.recommendedModelName}`);
  if (line.routing) {
    actions.push(`Route ~${Math.round(line.routing.share * 100)}% of easy requests to ${line.routing.smallModelName}`);
  }
  if (line.usesCaching) actions.push("Turn on prompt caching for the repeated prefix");
  if (line.usesDeferred === "batch-api") actions.push("Send the work that can wait through the Batch API");
  if (line.usesDeferred === "off-peak") actions.push("Run the work that can wait in off-peak hours");
  return actions;
}

/** "30,000 requests/month · 1,500 tokens in · 300 out": the volumes behind the numbers. */
function volumesFor(input: WorkloadLine): string {
  return `${formatInteger(input.requestsPerMonth)} requests/month · ${formatInteger(input.avgInputTokens)} tokens in · ${formatInteger(input.avgOutputTokens)} out`;
}

export function LineBreakdown({ line, input, index }: { line: LineAnalysis; input?: WorkloadLine; index: number }) {
  const title = line.label?.trim() || `Workload ${index + 1}`;
  const saved = line.currentMonthlyCost - line.optimizedMonthlyCost;
  const actions = actionsFor(line);
  const headingId = `result-line-${line.lineId}`;

  return (
    <article aria-labelledby={headingId} className="rounded-xl border bg-card p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h4 id={headingId} className="text-lg font-semibold">
            {title}
          </h4>
          <p className="text-sm text-muted-foreground">Today on {line.currentModelName}</p>
          {input ? <p className="text-xs text-muted-foreground tabular-nums">{volumesFor(input)}</p> : null}
        </div>
        <div className="flex items-center gap-2 text-sm tabular-nums">
          <span className="text-muted-foreground line-through decoration-muted-foreground/50">
            {formatUsd(line.currentMonthlyCost)}
          </span>
          <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
          <span className="text-base font-semibold">{formatUsd(line.optimizedMonthlyCost)}</span>
          <span className="sr-only">per month,</span>
          {saved > 0.005 ? (
            <Badge className="bg-savings-muted text-savings">
              −{percentSaved(line.currentMonthlyCost, line.optimizedMonthlyCost)}%
            </Badge>
          ) : null}
        </div>
      </div>

      <p className="mt-4 text-sm text-pretty">{line.reason}</p>

      {actions.length ? (
        <ul className="mt-3 flex flex-col gap-1.5 text-sm">
          {actions.map((a) => (
            <li key={a} className="flex gap-2">
              <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-savings" />
              {a}
            </li>
          ))}
        </ul>
      ) : null}

      {line.notes.map((note) => (
        <p key={note} className="mt-3 flex gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {note}
        </p>
      ))}

      {line.options.length ? (
        <div className="mt-5">
          <h5 className="mb-2 text-sm font-medium">Cheapest models that meet your quality bar</h5>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th scope="col" className="py-2 pr-3 font-medium">Model</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Tier</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Per month</th>
                  <th scope="col" className="py-2 font-medium">Trade-off</th>
                </tr>
              </thead>
              <tbody>
                {line.options.map((o) => (
                  <tr key={o.modelId} className="border-b last:border-0 align-top">
                    <th scope="row" className="py-2 pr-3 text-left font-medium">
                      {o.modelName}
                      <span className="block text-xs font-normal text-muted-foreground">{o.provider}</span>
                      {o.isCurrent ? <Badge variant="outline" className="mt-1">Current</Badge> : null}
                    </th>
                    <td className="py-2 pr-3">{o.tierLabel}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatUsd(o.monthlyCost)}</td>
                    <td className="py-2 text-muted-foreground">{o.tradeOff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Prices include caching and batch where they help, before any Meterline discount. Test a new model on your
            own prompts before switching.
          </p>
        </div>
      ) : null}
    </article>
  );
}
