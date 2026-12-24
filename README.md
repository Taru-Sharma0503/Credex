# Meterline Cost Check

Meterline Cost Check is a free tool for developers and founders who pay for LLM APIs. You describe your workloads in a form or in plain English and get a line-by-line report: what you pay today, which cheaper models meet your quality bar, which pricing levers (prompt caching, batch, routing) you're missing, and what all of it saves per month and year. Every number comes from a deterministic engine priced from official provider pages. The LLM only reads your description; it never does the maths.

**Live app:** https://meterline-cost-check.vercel.app  
**API health check:** https://meterline-api-alwe.onrender.com/api/health  
**Sample report:** https://meterline-cost-check.vercel.app/r/4kIC_Qs69p38  
**Demo video:** https://meterline-cost-check.vercel.app/demo.mp4 (59 seconds, no sound)

## Screenshots

**Workload form**

![Workload form with one support chatbot line filled in](docs/screenshots/form.png)

**Savings report**

![Savings report showing current spend, optimised spend and annual savings](docs/screenshots/results.png)

**Shared report**

![Public read-only report page](docs/screenshots/shared-report.png)

**Link preview image for a shared report**

![Preview image showing the monthly savings figure](docs/screenshots/link-preview.png)

## Lighthouse (mobile, live site)

| Page | Performance | Accessibility | Best Practices |
|---|---|---|---|
| [Home](https://pagespeed.web.dev/analysis/https-meterline-cost-check-vercel-app/c75kckcmvgq58qs6fs5qhq?form_factor=mobile) | 100 | 100 | 96 |
| [Shared report](https://pagespeed.web.dev/analysis/https-meterline-cost-check-vercel-app-r-4kIC_Qs69p38/uvkznfxtg4jn0o43maim8f?form_factor=mobile) | 99 | 100 | 100 |

One PageSpeed Insights run per page on 2026-12-23; scores vary a little between runs. Home lost points on Best Practices because the API was asleep and its status request timed out.

## Quick start

Requirements: Node 24 (see `.nvmrc`) and npm 11.

```bash
npm install
cp .env.example .env          # then fill in the values you need (see below)
npm run dev:server            # API on http://localhost:4000
npm run dev:client            # web app on http://localhost:3000
```

The app works with an empty `.env`: the calculator runs in the browser, and features that need a database or keys turn themselves off and say so in the UI.

| To enable | Set | Then |
|---|---|---|
| Saved reports, share links, lead capture | `DATABASE_URL` (Postgres, e.g. Neon) | `npm run db:migrate -w server` |
| Plain-English intake ("Describe it instead") | `GEMINI_API_KEY` **and** `DATABASE_URL` | AI stays off without a database, because the $5/day cap is stored there |
| Report emails | `RESEND_API_KEY`, `EMAIL_FROM` | Resend only delivers from a verified domain |

### Checks

```bash
npm run lint          # ESLint in every workspace
npm run typecheck     # TypeScript (strict) in every workspace
npm test              # Vitest unit and API tests
npm run test:e2e      # Playwright: builds the client and runs it against an in-memory API
```

See [TESTS.md](TESTS.md) for what each test covers.

### Environment variables

All variables are listed with comments in [`.env.example`](.env.example).

| Variable | Used by | Required | Purpose |
|---|---|---|---|
| `PORT` | server | no (4000) | API port |
| `CORS_ORIGINS` | server | yes in production | Comma-separated origins allowed to call the API |
| `DATABASE_URL` | server | for reports, leads and AI | Postgres connection string |
| `GEMINI_API_KEY` | server | for AI intake | Gemini key. Server only, never sent to the browser |
| `GEMINI_MODEL` | server | no | Must be a Google model in the price catalog (default `gemini-3.5-flash-lite`) |
| `LLM_DAILY_CAP_USD` | server | no | Daily LLM spend cap. Can be lowered, never above 5 |
| `INTAKE_TIMEOUT_MS` | server | no | Time budget for a Gemini call and its one retry (default 15000) |
| `RESEND_API_KEY` | server | for emails | Resend key |
| `EMAIL_FROM` | server | for emails | Sender address on a verified domain |
| `PUBLIC_SITE_URL` | server | yes in production | Web app URL, used for links in emails |
| `NEXT_PUBLIC_API_URL` | client | yes in production | API base URL |
| `NEXT_PUBLIC_SITE_URL` | client | yes in production | Web app URL, used for share links and preview images |
| `TEST_DATABASE_URL` | tests | no | Disposable Postgres DB that turns on the `*.pg.test.ts` tests |

### Deploy

The web app runs on Vercel, the API on Render and the database on Neon. Vercel and Render both deploy on every push to `main`.

1. **Database (Neon):** create a database, set `DATABASE_URL` in the root `.env`, then apply the migrations with `npm run db:migrate -w server`. Migrations don't run during a deploy, so repeat this whenever one is added.
2. **API (Render web service, repo root):**
   - Build command: `npm ci --include=dev && npm run build -w server`
   - Start command: `npm run start -w server`
   - Health check path: `/api/health`
   - Set the server variables above, with `CORS_ORIGINS` and `PUBLIC_SITE_URL` set to the Vercel URL (no trailing slash). Render sets `PORT` itself.
3. **Web app (Vercel):**
   - Root directory: `client`, with "Include source files outside of the Root Directory" turned on, because the client imports the `shared` workspace
   - Install command: `cd .. && npm ci --include=dev`. The default installs only the client workspace, and the build then fails because `@types/node` is listed in the root `package.json`.
   - Node.js version: 24.x
   - Set `NEXT_PUBLIC_API_URL` to the Render URL and `NEXT_PUBLIC_SITE_URL` to the Vercel URL. They are baked in at build time, so redeploy after changing them.

Current limits of the live version:

- The API is on Render's free plan and sleeps when idle, so the first request after a break can take up to a minute.
- Report emails are off, because no Resend key is set. Leads are still saved.
- Gemini is sometimes overloaded. The server retries once, then asks the user to fill in the form.

## Decisions

1. **One cost engine, run in two places.** The engine is plain TypeScript in `shared/` with no I/O. The browser runs it for instant results with no network round trip. The server runs the same code again when a report is saved and stores *its own* result, so a shared link can't show numbers someone edited in a request. The cost: the client bundle carries the whole price catalog, and the client and server must be deployed from the same commit, or their numbers could briefly differ.

2. **The LLM extracts; code calculates.** Gemini only turns a description into form fields. Each field it estimated gets an "AI guess" badge until the user edits it, and nothing is calculated until the user presses Calculate. I chose the cheapest Gemini model (Flash-Lite) with minimal thinking, because this is extraction, not reasoning. The trade-off is weaker handling of messy descriptions, which the review step and the always-available manual form absorb.

3. **The $5/day cap reserves before it spends.** Each AI call first reserves its *worst-case* cost (all 4,096 output and thinking tokens) with one conditional Postgres upsert, then settles to the real cost afterwards. This holds under concurrent requests without Redis, but it is conservative: near the cap, a request can be refused even if its real cost would have fit. Without a database, AI intake is switched off entirely rather than tracking the cap in memory.

4. **Levers apply in a fixed order, each measured on what's left.** The order is downgrade, then routing, caching, batch, and finally the Meterline commitment discount. Each saving is the difference between two consecutive scenarios, so the parts always add up to the total and nothing is counted twice; a test checks this on every line. The cost: how the total is attributed between levers depends on the order (caching measured after a downgrade looks smaller than it would on the original model). The chart states the order.

5. **Saved reports are snapshots, and public ones carry no free text.** A report stores the engine's result at save time plus the price-check date, so a shared link keeps showing the same numbers after prices change. The downside is that old links can show outdated prices; the date is printed on the page. Workload names are removed before saving, because people type company names into them. Email, company and role live in a separate `lead` table that the public endpoint never reads.

## Repository layout

| Path | What it holds |
|---|---|
| `shared/` | Zod schemas, model price catalog, quality tiers, cost engine, follow-up rules. Used by both server and client |
| `server/` | Express 5 API: AI intake, spend ledger, reports, leads, email. Prisma for Postgres |
| `client/` | Next.js 16 app: landing page, workload form, results, public report pages with preview images |
| `e2e/` | Playwright tests against a production build |

More detail: [ARCHITECTURE.md](ARCHITECTURE.md) · [PRICING_SOURCES.md](PRICING_SOURCES.md) · [MODEL_TIERS.md](MODEL_TIERS.md) · [PROMPTS.md](PROMPTS.md) · [TESTS.md](TESTS.md)
