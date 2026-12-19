"use client";

import type { LeverSavings } from "@meterline/shared";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatUsd } from "@/lib/format";

export const LEVER_ROWS: { key: keyof LeverSavings; label: string; hint: string }[] = [
  { key: "downgrade", label: "Cheaper model", hint: "Same quality tier, lower price" },
  { key: "routing", label: "Routing", hint: "Easy requests to a small model" },
  { key: "caching", label: "Prompt caching", hint: "Repeated prefix billed at cache rates" },
  { key: "batch", label: "Batch / off-peak", hint: "Work that can wait, at discounted rates" },
  { key: "commitment", label: "Meterline commitment", hint: "Assumed 20% off; not a published offer" },
];

interface Row {
  label: string;
  hint: string;
  value: number;
  assumption: boolean;
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-sm shadow-md">
      <p className="font-medium">{row.label}</p>
      <p className="text-muted-foreground">{row.hint}</p>
      <p className="mt-1 font-medium tabular-nums">{formatUsd(row.value)} / month</p>
    </div>
  );
}

/**
 * Monthly saving per lever. One series, so one colour (the savings green), no
 * legend; the hypothetical commitment lever is drawn lighter and labelled as an
 * assumption so it can't be mistaken for a self-serve saving. Values are also
 * listed in an sr-only table, because a chart alone isn't accessible.
 */
export function LeverChart({ levers }: { levers: LeverSavings }) {
  const rows: Row[] = LEVER_ROWS.map((r) => ({
    label: r.label,
    hint: r.hint,
    value: Math.max(0, levers[r.key]),
    assumption: r.key === "commitment",
  }));

  return (
    <figure>
      <div aria-hidden="true" className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 4, bottom: 4, left: 4 }} barCategoryGap={10}>
            <CartesianGrid horizontal={false} stroke="var(--color-border)" />
            <XAxis
              type="number"
              tickFormatter={(v: number) => (v === 0 ? "$0" : formatUsd(v))}
              tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={124}
              tick={{ fill: "var(--color-foreground)", fontSize: 13 }}
              axisLine={false}
              tickLine={false}
            />
            {/*
              Values as a right-hand column rather than bar-end labels: Recharts skips
              zero-value bars (and their labels), but a $0 lever should still read "$0.00".
            */}
            <YAxis
              yAxisId="values"
              orientation="right"
              type="category"
              dataKey="label"
              width={68}
              tickFormatter={(label: string) => formatUsd(rows.find((r) => r.label === label)?.value ?? 0)}
              tick={{ fill: "var(--color-foreground)", fontSize: 13, fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--color-muted)" }} />
            <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={28} isAnimationActive={false}>
              {rows.map((row) => (
                <Cell
                  key={row.label}
                  fill="var(--color-savings)"
                  fillOpacity={row.assumption ? 0.4 : 1}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Monthly savings by lever</caption>
        <thead>
          <tr>
            <th scope="col">Lever</th>
            <th scope="col">Monthly saving</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{formatUsd(row.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="mt-2 text-xs text-muted-foreground">
        Levers are applied in this order and each is measured after the ones above it, so they add up to the total
        without double-counting. The lighter bar is the Meterline assumption.
      </figcaption>
    </figure>
  );
}
