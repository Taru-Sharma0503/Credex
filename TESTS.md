# Tests

106 automated tests:

- 28 in `shared` (cost engine and schemas)
- 49 in `server` (API, AI output validation, spend cap, reports, leads), plus 4 that need a Postgres database
- 11 in `client` (form and display logic)
- 14 end-to-end tests in Playwright

## How to run

| Command | Runs | Needs |
|---|---|---|
| `npm test` | Every Vitest suite in `shared`, `server` and `client` | Nothing. The server tests use in-memory stores and fake Gemini and Resend clients |
| `npm test -w shared` (or `-w server`, `-w client`) | One workspace | Nothing |
| `npx vitest run src/engine/engine.test.ts` (inside `shared/`) | One file | Nothing |
| `TEST_DATABASE_URL=postgres://… npm test -w server` | Also the 4 `*.pg.test.ts` tests (skipped otherwise) | A **disposable** Postgres database with migrations applied (`npm run db:migrate -w server` with `DATABASE_URL` pointing at it) |
| `npm run test:e2e` | 14 Playwright tests | Chromium once: `npx -w e2e playwright install chromium`. The run builds the client and starts it on port 3210, with the real Express app on port 4210 using in-memory storage and a recording mailer (`e2e/support/api-server.ts`) |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, `npm test` and the server build in one job, and the Playwright suite in a second job.

**Not covered by automated tests:** real Gemini, Neon and Resend calls. The Postgres tests exist but haven't been run against a real database yet. See PROMPTS.md for the live prompt status.

## Assignment minimums

| Requirement | Where |
|---|---|
| 8+ tests | 106 in total |
| 5+ on the cost engine | 17 in `shared/src/engine/engine.test.ts` |
| One proving levers aren't double-counted | `engine.test.ts`: "no double-counting / lever savings add up exactly to the total saving on every line", and "measures caching on the recommended model, not on the model being replaced" |
| 2+ on validating LLM output | 8 in `server/tests/gemini-output.test.ts`, plus the 502 and 422 paths in `server/tests/intake.test.ts` |

## Cost engine and shared schemas (`shared`)

### `shared/src/engine/engine.test.ts`

| Group | Test |
|---|---|
| current monthly cost | is requests × (input × input price + output × output price) / 1M |
| current monthly cost | switches to long-context rates above the provider's threshold |
| current monthly cost | blends DeepSeek peak and off-peak rates for an evenly spread workload |
| prompt caching | uses the provider's own cache write and read prices |
| prompt caching | is not applied when cache writes would cost more than they save |
| prompt caching | does not stack with batch on Groq, as Groq documents |
| batch pricing | applies only to the share of requests that can wait |
| no double-counting | lever savings add up exactly to the total saving on every line |
| no double-counting | measures caching on the recommended model, not on the model being replaced |
| recommendations | never recommends below the user's quality requirement |
| recommendations | never recommends a model without a public benchmark score |
| recommendations | is honest when the setup is already efficient |
| recommendations | applies the 20% commitment discount to what is left after the other levers |
| recommendations | is deterministic |
| recommendations | rejects models that aren't in the catalog |
| quality tiers | promotes small models for narrow tasks and excludes weak ones from agentic work |
| catalog integrity | covers all six providers with sourced, non-negative prices |

### `shared/src/schemas/workload.test.ts`

| Group | Test |
|---|---|
| WorkloadLineSchema | accepts a complete, valid line |
| WorkloadLineSchema | rejects non-positive and fractional request counts |
| WorkloadLineSchema | rejects shares outside 0–1 |
| WorkloadLineSchema | rejects unknown providers and task types |
| WorkloadLineSchema | returns a readable message for the failing field |
| WorkloadSchema | requires at least one line |

### `shared/src/schemas/report.test.ts`

| Group | Test |
|---|---|
| toPublicWorkload | drops free-text labels and replaces line ids, keeping models and volumes |
| PublicIdSchema | accepts exactly 12 URL-safe characters |

### `shared/src/schemas/lead.test.ts`

| Group | Test |
|---|---|
| LeadRequestSchema | normalises the email and treats blank optional fields as missing |
| LeadRequestSchema | rejects bad emails, oversized fields, unknown spend bands and malformed report ids |
| LeadRequestSchema | accepts every optional field |

## AI intake and LLM output validation (`server`)

### `server/tests/gemini-output.test.ts`

| Group | Test |
|---|---|
| normalizeGeminiOutput | maps a complete line and converts percentages to shares |
| normalizeGeminiOutput | converts per-day volumes to per-month in code, not in the model |
| normalizeGeminiOutput | assumes per month when no period is given, and flags it |
| normalizeGeminiOutput | trusts the catalog over a conflicting provider guess |
| normalizeGeminiOutput | drops out-of-range or unknown values instead of clamping them |
| normalizeGeminiOutput | keeps only known inferred names, and only for fields that have a value |
| normalizeGeminiOutput | rejects text that is not JSON, and reports when nothing was found |
| normalizeGeminiOutput | caps lines at the form limit and notes at three |

### `server/tests/intake.test.ts`

| Group | Test |
|---|---|
| GET /api/intake/status | reports AI as not configured when there is no Gemini key or database |
| GET /api/intake/status | reports the daily cap once it is used up |
| POST /api/intake | returns 503 with a manual-fallback message when AI is off |
| POST /api/intake | validates input length before spending anything |
| POST /api/intake | returns validated lines with inferred fields marked, and records the real cost |
| POST /api/intake | refuses without calling Gemini once the daily cap is reached |
| POST /api/intake | never lets concurrent requests exceed the cap |
| POST /api/intake | returns 504 on timeout and keeps the reservation |
| POST /api/intake | returns 502 for unusable model output and 422 when no workload was found |
| POST /api/intake | does not leak provider error details |
| when Gemini is overloaded | retries once and succeeds, within the original time budget |
| when Gemini is overloaded | gives up after one retry and keeps both reservations |
| when Gemini is overloaded | does not retry when the daily cap can't cover a second call |
| when Gemini is overloaded | does not retry when too little time is left |
| when Gemini is overloaded | does not retry other failures |
| when Gemini is overloaded | recognises a real SDK 503 and leaves retrying to the service |
| POST /api/intake | rate-limits per IP |

## Reports, leads and API basics (`server`)

### `server/tests/reports.test.ts`

| Group | Test |
|---|---|
| POST /api/reports | saves a report and returns a 12-character public id |
| POST /api/reports | rejects invalid workloads before storing anything |
| POST /api/reports | returns 400 for a model that is not in the catalog |
| POST /api/reports | retries when a generated id is already taken |
| POST /api/reports | rate-limits per IP |
| POST /api/reports | answers 503 when there is no database |
| GET /api/reports/:publicId | returns the server-computed analysis without labels or client ids |
| GET /api/reports/:publicId | ignores any numbers the client sends with the workload |
| GET /api/reports/:publicId | returns 404 for unknown and malformed ids |
| generatePublicId | produces distinct 12-character URL-safe ids |

### `server/tests/leads.test.ts`

| Group | Test |
|---|---|
| POST /api/leads | saves the lead with optional details and emails a link to the report |
| POST /api/leads | decides the follow-up from the stored numbers, not from the client |
| POST /api/leads | never shows lead details on the public report |
| POST /api/leads | does not duplicate or resend when the same address submits twice |
| POST /api/leads | sends at most 3 emails per address per day, but keeps the leads |
| POST /api/leads | silently drops bot submissions that fill the honeypot |
| POST /api/leads | keeps the lead when email is not configured or the provider fails |
| POST /api/leads | validates input and rejects unknown reports |
| POST /api/leads | rate-limits per IP |
| POST /api/leads | answers 503 when there is no database |
| escapeHtml | neutralises markup |

### `server/tests/app.test.ts`

| Group | Test |
|---|---|
| API basics | GET /api/health returns ok |
| API basics | unknown routes return a consistent 404 body |
| API basics | malformed JSON returns 400 without leaking internals |

## Postgres-only (`server`, skipped without `TEST_DATABASE_URL`)

### `server/tests/ledger.pg.test.ts`

| Group | Test |
|---|---|
| PrismaSpendLedger (Postgres) | admits exactly as many concurrent reservations as fit under the cap |
| PrismaSpendLedger (Postgres) | settles a reservation down to the actual cost |

### `server/tests/report-store.pg.test.ts`

| Group | Test |
|---|---|
| PrismaReportStore and PrismaLeadStore (Postgres) | stores a report, reads it back unchanged, and refuses a duplicate id |
| PrismaReportStore and PrismaLeadStore (Postgres) | stores one lead per report and address, and keeps it out of the public read |

## Client logic (`client`)

### `client/src/components/results/conversion.test.ts`

| Group | Test |
|---|---|
| conversionBranch | shows the Meterline CTA only above $1,000/month |
| conversionBranch | is honest about small savings below $50/month |
| formatUsd | shows cents below $100 and whole dollars above |
| formatUsd | never renders negative zero |
| percentSaved | rounds and handles an empty bill |

### `client/src/components/workload/draft.test.ts`

| Group | Test |
|---|---|
| validateDraft | converts form strings into the shared workload shape |
| validateDraft | reports missing required fields against the field the user edits |
| validateDraft | maps out-of-range percentages to the percent field |
| validateDraft | flags non-numeric text instead of silently coercing it |
| draftFromIntake | fills found values, keeps missing ones empty, and carries AI guesses |
| draftFromIntake | treats only untouched lines as blank |

## End to end (`e2e`, Playwright)

The mobile tests run on a Pixel 7 profile; everything else runs on desktop Chrome.

### `e2e/tests/calculator.spec.ts`

| Group | Test |
|---|---|
| cost calculator | turns a manual workload into a savings report |
| cost calculator | says so honestly when there is little to save |
| cost calculator | falls back to the manual form when AI fill is off |
| cost calculator | points to the missing fields instead of calculating |
| cost calculator | keeps inputs after a reload |
| cost calculator | marks the report out of date after an edit and blocks sharing it |

### `e2e/tests/share.spec.ts`

| Group | Test |
|---|---|
| shareable report | opens as a read-only public page without the workload name |
| shareable report | has link-preview tags and a generated preview image |
| shareable report | explains a missing report |

### `e2e/tests/lead.spec.ts`

| Group | Test |
|---|---|
| email lead capture | saves the lead with optional details and emails the report link |
| email lead capture | offers a price-drop alert when the setup is already lean |
| email lead capture | does not submit an invalid email |

### `e2e/tests/mobile.spec.ts`

| Group | Test |
|---|---|
| mobile layout @mobile | results and the email form fit a phone screen |
| mobile layout @mobile | the shared report fits a phone screen |
