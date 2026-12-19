import { Gauge } from "lucide-react";
import Link from "next/link";
import { site } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="border-b bg-card/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Gauge aria-hidden="true" className="size-4" />
          </span>
          {site.productName}
        </Link>
        <Link
          href="/#workload"
          className="rounded-md px-3 py-2 text-sm font-medium text-primary hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Check my bill
        </Link>
      </div>
    </header>
  );
}
