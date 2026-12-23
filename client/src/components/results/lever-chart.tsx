"use client";

import type { LeverSavings } from "@meterline/shared";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { formatUsd } from "@/lib/format";
import type { Row } from "./lever-bars";

function ChartUnavailable() {
  return (
    <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
      The chart couldn&apos;t load. The savings for each workload are listed below.
    </p>
  );
}

/**
 * The chart library is our largest download, so it is fetched only when the
 * chart scrolls into view. If that fails, the rest of the report still works.
 */
const LeverBars = dynamic(() => import("./lever-bars").catch(() => ({ default: ChartUnavailable })), { ssr: false });

const LEVER_ROWS: { key: keyof LeverSavings; label: string; hint: string }[] = [
  { key: "downgrade", label: "Cheaper model", hint: "Same quality tier, lower price" },
  { key: "routing", label: "Routing", hint: "Easy requests to a small model" },
  { key: "caching", label: "Prompt caching", hint: "Repeated prefix billed at cache rates" },
  { key: "batch", label: "Batch / off-peak", hint: "Work that can wait, at discounted rates" },
  { key: "commitment", label: "Meterline commitment", hint: "Assumed 20% off; not a published offer" },
];

/** True once the element has been on screen; stays true so the chart isn't removed again. */
function useHasBeenVisible<T extends Element>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, visible };
}

/**
 * Monthly saving per lever. One series, so one colour (the savings green), no
 * legend; the hypothetical commitment lever is drawn lighter and labelled as an
 * assumption so it can't be mistaken for a self-serve saving. Values are also
 * listed in an sr-only table, because a chart alone isn't accessible.
 */
export function LeverChart({ levers }: { levers: LeverSavings }) {
  const { ref, visible } = useHasBeenVisible<HTMLDivElement>();
  const rows: Row[] = LEVER_ROWS.map((r) => ({
    label: r.label,
    hint: r.hint,
    value: Math.max(0, levers[r.key]),
    assumption: r.key === "commitment",
  }));

  return (
    <figure>
      <div ref={ref} aria-hidden="true" className="h-64 w-full">
        {visible ? <LeverBars rows={rows} /> : null}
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
