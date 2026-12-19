import Link from "next/link";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";

/** Replaces the whole report page, so it brings its own header and footer. */
export default function ReportNotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h1 className="text-3xl font-semibold tracking-tight">This report doesn&apos;t exist</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">
            The link may be mistyped or cut off. You can check your own LLM bill in about a minute.
          </p>
          <Link
            href="/#workload"
            className="mt-6 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Check my LLM bill
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
