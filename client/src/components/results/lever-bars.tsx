"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatUsd } from "@/lib/format";

export interface Row {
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
 * The drawn chart. Kept in its own file so Recharts, our largest dependency,
 * is only downloaded once there is a report to show (see lever-chart.tsx).
 */
export default function LeverBars({ rows }: { rows: Row[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={rows}
        layout="vertical"
        margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
        barCategoryGap={10}
        // The chart is aria-hidden (a table carries the data), so it must not be a keyboard stop either.
        accessibilityLayer={false}
      >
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
  );
}
