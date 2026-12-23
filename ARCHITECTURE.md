# Architecture

## System diagram

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js page<br/>form · results · email form"]
    ENG1["Cost engine<br/>(shared, runs locally)"]
    UI --> ENG1
  end

  subgraph Vercel["Vercel (Next.js 16)"]
    PAGE["/r/[publicId]<br/>public report, cached"]
    OG["opengraph-image / twitter-image<br/>generated PNG"]
  end

  subgraph Render["Render (Express 5)"]
    INTAKE["POST /api/intake<br/>rate limit 10/15 min/IP"]
    REPORTS["POST /api/reports<br/>GET /api/reports/:id"]
    LEADS["POST /api/leads<br/>rate limit 5/h/IP"]
    ENG2["Cost engine<br/>(same shared code)"]
    LEDGER["Spend ledger<br/>reserve → settle"]
    REPORTS --> ENG2
    INTAKE --> LEDGER
  end

  subgraph Neon["Neon Postgres"]
    T1[(llm_daily_spend)]
    T2[(report)]
    T3[(lead)]
  end

  GEMINI["Gemini 3.5 Flash-Lite"]
  RESEND["Resend"]

  UI -- description --> INTAKE
  INTAKE -- "one call, store:false" --> GEMINI
  UI -- workload only --> REPORTS
  UI -- email + report id --> LEADS
  LEDGER --> T1
  REPORTS --> T2
  LEADS --> T3
  LEADS --> RESEND
  PAGE -- fetch, cached --> REPORTS
  OG -- fetch, cached --> REPORTS
```

Four npm workspaces: `shared` (schemas, catalog, engine), `server`, `client` and `e2e`. `shared` is imported as TypeScript source by both apps, so the schemas the client validates with are the ones the server enforces.

## Data flow: plain English to final report

1. **Description.** The user types something like "Support bot on GPT-6.3 Astra, about 1,000 chats a day, long system prompt". The client checks the length (20–4,000 characters) and sends it to `POST /api/intake`.
2. **Gates before any spending.**
   - The per-IP rate limit runs first.
   - Zod validates the request.
   - The spend ledger reserves the call's worst-case cost (below). If that would pass today's cap, the call is refused with `DAILY_CAP_REACHED` and the manual form stays available.
3. **One Gemini call.**
   - The system prompt allows extraction only, and structured output is constrained by a JSON Schema.
   - The model reports volumes *as stated* (`requestCount` plus `requestPeriod`). Code converts per-day or per-week figures to per-month, so arithmetic never happens in the model.
4. **Validation of the output** (`gemini-output.ts`).
   - The JSON is parsed and checked against the schema.
   - Unknown models or providers are dropped; the catalog's provider wins if the model and provider disagree.
   - Out-of-range numbers are dropped rather than clamped.
   - `inferredFields` is filtered to known names that actually have a value.
   - Unusable output becomes a 502; an empty result becomes a 422. Both show the manual form.
5. **Settle.** The reservation is replaced by the real cost from Gemini's reported token usage.
6. **Review.** The client merges the lines into the form, replacing only blank lines. Each estimated field shows an "AI guess" badge until the user edits it, and missing fields are flagged as required. Nothing is calculated yet.
7. **Calculate.** On submit, the form is validated with the shared `WorkloadSchema` and `analyzeWorkload` runs in the browser.
   - For each line, it prices today's cost from the catalog (including long-context, DeepSeek peak/off-peak blending, and so on).
   - It finds the cheapest plan that still meets the quality bar for that task type.
   - It reports the lever savings in a fixed order, each measured incrementally.
   - It returns the three cheapest qualifying models with their trade-offs.
8. **Report.** The page shows the headline numbers, the savings-by-lever chart (with a table for screen readers), the line breakdowns and the assumptions. A follow-up panel is chosen from the *self-serve* monthly saving:
   - above $1,000: the Meterline call offer;
   - below $50: "already lean";
   - otherwise: "keep this report".
9. **Save and share** (optional).
   - `POST /api/reports` receives the workload only. The server removes free-text labels, reruns the engine and stores the inputs and result as JSON with a random 12-character public id.
   - `/r/[publicId]` is a Next page whose report fetch is cached with `"use cache"` and `cacheLife("max")`, because reports never change.
   - The page has Open Graph and Twitter tags, and its preview image is generated from the stored numbers.
10. **Lead** (optional).
    - `POST /api/leads` attaches an email (plus optional company, role and spend band) to the saved report.
    - The server picks the follow-up from the stored numbers and sends one Resend email with the report link.
    - Leads live in their own table, which the public endpoint never reads.

## Why this stack

- **Next.js 16 (App Router), React 19, TypeScript.** Server rendering and metadata for the public report page matter for link previews. `next/og` generates the preview image without another service. Cache Components let the immutable report pages be cached after the first visit, while the calculator stays a client component that works without the network.
- **Tailwind 4 and shadcn/ui.** Accessible primitives (Radix) without a dashboard template. Native `<select>` elements are used on purpose, for keyboard support and the phone's own picker.
- **Recharts** for the lever chart, with a value column so a $0 lever is still visible, plus a data table for screen readers. It is our largest download, so it loads only when the chart scrolls into view.
- **Separate Express 5 API on Render** rather than Next API routes. It keeps secrets and LLM calls in one long-running process with one Postgres pool, keeps controllers thin and services testable with Supertest, and matches the assignment's suggested stack. The cost is two deployments and CORS.
- **Postgres (Neon) and Prisma 7.** The spend cap needs an atomic conditional update, which Postgres does in one statement. Reports and leads are relational (lead → report). Prisma gives typed queries; raw SQL is used only for the ledger's conditional upsert.
- **Zod 4** at every boundary: the form, request bodies, environment variables and LLM output.
- **Gemini 3.5 Flash-Lite** for intake: the cheapest Google model in the catalog, with JSON-schema output.
- **Resend** through its REST API with `fetch`. It's one endpoint, so no SDK dependency.
- **Vitest, Supertest and Playwright** for unit, API and end-to-end tests, and **GitHub Actions** for CI.

## Keeping LLM cost and latency bounded

| Bound | How |
|---|---|
| One call per request, two at most | One retry, only when Gemini returns 503 (overloaded) and at least 3 s remain; it makes its own reservation. No automatic continuation, no tool calls, no follow-up prompts |
| Output size | `max_output_tokens` 2,048, plus 2,048 tokens of headroom for thinking (`thinking_level: minimal`) |
| Input size | Description capped at 4,000 characters by Zod before anything is spent; JSON bodies capped at 32 KB |
| Worst case per call | (prompt characters ÷ 3) input tokens + 4,096 output tokens at catalog prices. Dividing by 3 deliberately over-counts (English averages about 4 characters per token). At Flash-Lite's $0.30 / $2.50 per 1M tokens this is $0.0107–$0.0110 per call |
| Daily cap | `LLM_DAILY_CAP_USD`, default and maximum 5. Each call reserves its worst case with one `INSERT … ON CONFLICT DO UPDATE … WHERE total + cost <= cap`, so concurrent requests can't overshoot; a test fires 12 at once against a cap that fits 3 and checks exactly 3 get through. Settling afterwards releases the unused part. The cap therefore allows at least 454 calls a day, and more as reservations settle to real usage |
| Per-client share | 10 intake requests per IP per 15 minutes, so one client can't use the whole day's budget |
| Fail closed | No database means AI intake is off (the cap can't be enforced across restarts), and the UI says so |
| Latency | 15 s Gemini time budget (`INTAKE_TIMEOUT_MS`), shared by the call and any retry; a timeout returns 504 and keeps the reservation, because the call may still be billed |
| Privacy | `store: false`, so descriptions aren't kept on Google's side |

The calculation itself never touches an LLM, so a report costs no LLM spend and appears instantly. The only LLM spend is the optional intake step.

## What I'd change for 10,000 reports a day

10,000 reports a day is about 0.12 per second on average, so raw throughput isn't the problem; the limits are elsewhere:

1. **The LLM budget, not the servers.** If even 30% of visitors used AI intake, that's 3,000 calls a day. At a typical real cost of about $0.001 per call that's around $3, but the worst-case reservations (about $0.011 each) would hit the $5 cap after roughly 450 calls in flight or unsettled.
   - First steps: tighten the reservation using a real token count (Gemini's count-tokens endpoint, or a calibrated characters-per-token ratio), and cache identical descriptions.
   - If the business case holds, raise the cap with Meterline's sign-off; the code would not change.
2. **Shared rate limits.** `express-rate-limit` uses in-process memory, which resets on deploy and isn't shared once Render runs more than one instance. I'd move it to a Postgres or Redis store.
3. **Report reads.** Public pages are already cached by Next after the first visit. Even so, I'd add a `Cache-Control: immutable` CDN layer in front of `GET /api/reports/:id`, and keep the `report` table lean by storing the analysis as `jsonb` (it already is) with no joins on the read path.
4. **Email delivery off the request path.** Today the lead request waits for Resend (10 s timeout). At volume I'd write the lead, return immediately, and send from a queue with retries, while keeping Resend's idempotency key so retries never double-send.
5. **Abuse at scale.** I'd add a bot challenge (for example Cloudflare Turnstile) to report creation, but only if bot traffic shows up in the metrics. I'd also add a job that deletes reports with no lead and no visits after 90 days.
6. **Observability.** Structured logs with request ids, plus metrics for reports created, share-link opens, leads by branch, email failures and AI spend per day, alerting at 80% of the cap.
