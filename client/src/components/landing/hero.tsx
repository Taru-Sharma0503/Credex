import { ArrowDown, BadgeCheck, Lock, Sparkles } from "lucide-react";
import { site } from "@/lib/site";

const proofPoints = [
  { icon: BadgeCheck, text: "Every price links to the provider's official page" },
  { icon: Lock, text: "No login. Email only if you want to keep the report" },
  { icon: Sparkles, text: "AI reads your description; plain code does the math" },
];

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="mx-auto max-w-6xl px-4 pt-12 pb-10 sm:px-6 sm:pt-20 sm:pb-14">
      <p className="mb-4 text-sm font-medium text-primary">Free tool by {site.company}</p>
      <h1 id="hero-title" className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
        {site.tagline}
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-pretty text-muted-foreground">
        Describe your workloads and see, line by line, what cheaper models, prompt caching, batch pricing and routing
        would save you each month.
      </p>
      <a
        href="#workload"
        className="mt-8 inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-base font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        Check my LLM bill
        <ArrowDown aria-hidden="true" className="size-4" />
      </a>
      <ul className="mt-10 grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
        {proofPoints.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-2">
            <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
