const steps = [
  {
    title: "Describe each workload",
    body: "Model, monthly volume, prompt and reply length, task type and how good the answer has to be.",
  },
  {
    title: "We price every lever",
    body: "Cheaper models in the same quality tier, prompt caching, batch pricing and routing, applied in order so nothing is counted twice.",
  },
  {
    title: "Share or save the report",
    body: "Each report gets a public link with no personal details. Add your email only if you want a copy.",
  },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="border-t bg-card">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 id="how-title" className="text-2xl font-semibold tracking-tight">
          How it works
        </h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title}>
              <span className="flex size-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
                {i + 1}
              </span>
              <h3 className="mt-3 font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
