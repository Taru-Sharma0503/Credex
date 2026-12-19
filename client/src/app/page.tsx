import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { WorkloadForm } from "@/components/workload/workload-form";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Hero />
        <section
          id="workload"
          aria-labelledby="workload-title"
          className="mx-auto max-w-6xl scroll-mt-4 px-4 pb-16 sm:px-6"
        >
          <div className="mb-6">
            <h2 id="workload-title" className="text-2xl font-semibold tracking-tight">
              Your LLM workloads
            </h2>
            <p className="mt-1 text-muted-foreground">
              Add one line per use case, for example a support chatbot and a nightly tagging job.
            </p>
          </div>
          <WorkloadForm />
        </section>
        <HowItWorks />
      </main>
      <SiteFooter />
    </>
  );
}
