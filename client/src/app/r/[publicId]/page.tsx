import type { PublicReport } from "@meterline/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { ResultsView } from "@/components/results/results-view";
import { formatUsd, percentSaved } from "@/lib/format";
import { getPublicReport, reportPath } from "@/lib/reports";
import { site } from "@/lib/site";

function headlineFor(report: PublicReport) {
  const t = report.analysis.totals;
  if (t.monthlySavings < 0.005) {
    return {
      title: "This LLM setup is already lean",
      description: `At ${formatUsd(t.currentMonthly)} a month, this stack is already close to the cheapest option that meets its quality bar.`,
    };
  }
  return {
    title: `${formatUsd(t.monthlySavings)} a month in LLM savings`,
    description: `${percentSaved(t.currentMonthly, t.optimizedMonthly)}% off a ${formatUsd(t.currentMonthly)}/month LLM bill (${formatUsd(t.annualSavings)} a year) from cheaper models, caching, batch and routing.`,
  };
}

export async function generateMetadata({ params }: PageProps<"/r/[publicId]">): Promise<Metadata> {
  const { publicId } = await params;
  const report = await getPublicReport(publicId);
  if (!report) return { title: "Report not found", robots: { index: false } };

  const { title, description } = headlineFor(report);
  const url = reportPath(publicId);
  // Images come from opengraph-image.tsx / twitter-image.tsx in this folder, so they aren't listed here.
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", title, description, url, siteName: site.productName },
    twitter: { card: "summary_large_image", title, description },
    // Shared on purpose, but not meant to be found through search engines.
    robots: { index: false, follow: true },
  };
}

async function Report({ params }: { params: PageProps<"/r/[publicId]">["params"] }) {
  const { publicId } = await params;
  const report = await getPublicReport(publicId);
  if (!report) notFound();

  const { title } = headlineFor(report);
  const created = new Date(report.createdAt).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
  const lines = report.analysis.lines.length;

  return (
    <>
      <p className="text-sm font-medium text-primary">Shared savings report</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
      <p className="mt-3 text-muted-foreground">
        {lines} workload{lines === 1 ? "" : "s"} checked with {site.productName} on {created}, using list prices
        checked on {report.pricesCheckedAt}.
      </p>
      <section aria-labelledby="report-details-title" className="mt-8">
        <h2 id="report-details-title" className="sr-only">
          Report details
        </h2>
        <ResultsView
          analysis={report.analysis}
          workload={report.workload}
          variant="public"
          pricesCheckedAt={report.pricesCheckedAt}
        />
      </section>
    </>
  );
}

function ReportSkeleton() {
  return (
    // At least one screen tall, so the footer starts below the fold and doesn't jump when the report arrives.
    <div aria-busy="true" aria-label="Loading report" className="min-h-screen animate-pulse">
      <div className="h-4 w-40 rounded bg-muted" />
      <div className="mt-3 h-10 w-full max-w-lg rounded bg-muted" />
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-xl border bg-card" />
        ))}
      </div>
      <div className="mt-8 h-64 rounded-xl border bg-card" />
    </div>
  );
}

/**
 * Public, read-only view of a saved report. With Cache Components the page
 * shell is static; the report itself streams in inside <Suspense> and is then
 * cached (it never changes), so later visits are served from the cache.
 */
export default function ReportPage({ params }: PageProps<"/r/[publicId]">) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <Suspense fallback={<ReportSkeleton />}>
            <Report params={params} />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
