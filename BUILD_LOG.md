# Build Log

Assumption: Day 1 is 2026-12-19, the date of the first commit, which makes Day 6 2026-12-24.

How this was built: Claude Code wrote most of the code and documentation, and I directed it phase by phase. Hours are active Claude Code session time taken from the session timestamps, ignoring breaks over 15 minutes. They leave out time spent outside those sessions, such as setting up accounts.

## Day 1 -- 2026-12-19
**Hours worked:** 1.4
**Shipped today:** Read the brief end to end and planned the build. Set up an npm-workspaces monorepo (`shared`, `server`, `client`) with strict TypeScript, ESLint, Vitest and a GitHub Actions CI workflow. Shared Zod schemas for workload lines. Express API skeleton with `/api/health`, consistent JSON error responses and Supertest tests. Next.js landing page with design tokens and a multi-line workload form: add/remove lines, field-level validation messages, and drafts that survive a page reload. 13 automated tests passing locally. That was the first round of commits. Later the same day: a catalog of 20 models from six providers with prices checked on official pages, quality tiers, and the deterministic cost engine, including a no-double-counting test. Then the results page, plain-English intake through Gemini with the $5/day spending cap, saved reports with public links and preview images, lead capture with Resend emails, and Playwright end-to-end tests in CI. Gemini, Neon and Resend were only tested with fakes at this point.
**Learned:** TypeScript 7 is the latest release but typescript-eslint only supports TypeScript below 6.1, so I pinned TypeScript 6.0.3. Next.js 16 needs `next typegen` before `tsc` for route types such as `LayoutProps`. Reading `localStorage` in a lazy `useState` initialiser, behind a client-only gate, avoids both hydration mismatches and the "setState in effect" lint error.
**Stuck on:** Inputs rendered grey in the browser preview. Cause: rewriting `globals.css` dropped shadcn's `@custom-variant dark` line, so Tailwind fell back to the OS dark-mode preference and dark input styles leaked into the light theme. Restoring the class-based variant fixed it.
**Tomorrow:** Research official prices for 6 providers (flagship, mid-tier and smallest model each), fill the model catalog, and build the deterministic cost engine with tests, including a no-double-counting test. (Written after the first commits; all of this was finished the same day.)

## Day 2 -- 2026-12-20
**Hours worked:** 0.2
**Shipped today:** Documentation: README with setup steps and five design decisions, ARCHITECTURE.md with the system diagram and data flow, and TESTS.md listing every automated test. Added outlines for RETRO.md and the five entrepreneurial files; their content is still to be written. Ignored local Claude Code settings in git. Scanned the history for secrets and pushed the repository to GitHub. No product code changed.
**Learned:** Working out the AI budget for ARCHITECTURE.md: the worst case is about $0.011 per call, so the $5/day cap allows at least 454 calls a day.
**Stuck on:** The database migration command failed even with a filled-in `.env`, because Prisma 7 does not read that file by itself. Not fixed until Day 4.
**Tomorrow:** Get Neon, Gemini and Resend keys, run the app against the real services for the first time, and deploy.

## Day 3 -- 2026-12-21
**Hours worked:** 0
**Shipped today:** Nothing. Day off.
**Learned:** Nothing new, day off.
**Stuck on:** Nothing, day off.
**Tomorrow:** Carry over the Day 2 plan: keys, first real-service tests and deployment.

## Day 4 -- 2026-12-22
**Hours worked:** 1.5
**Shipped today:** First deployment: web app on Vercel, API on Render, database on Neon with all three migrations applied. Checked a saved report, its public link and its preview image on the live site. Fixed the Prisma `.env` problem from Day 2 and an AI intake bug that only the real Gemini API exposed (below) and added a single retry for when Gemini is overloaded, with 6 new tests. Updated the README with the live links and the deploy steps that worked.
**Learned:** Tests with a fake Gemini could not catch a schema the real API rejects, so an integration needs at least one real call before it counts as working. `NEXT_PUBLIC_*` values are fixed at build time, so changing one means redeploying.
**Stuck on:** (1) Neon would not connect: my router's DNS refused the database hostname, and after I switched DNS the connection was slower than Prisma's 5-second limit, so I raised the timeout for the migration run. (2) The first Vercel build failed because only the client workspace was installed and `@types/node` is listed in the root `package.json`; installing from the repo root fixed it. (3) Every live AI request failed with "too many states": array and number limits made the response schema too complex for Gemini. I removed them, since our own validation already enforces them. Gemini still returns "high demand" errors at times; the retry helps but does not remove them.
**Tomorrow:** Write the go-to-market, unit economics, metrics and landing copy files, hold the customer conversations, take README screenshots, and run Lighthouse on the live site.

## Day 5 -- 2026-12-23
**Hours worked:** 1.4
**Shipped today:** GTM.md, UNIT_ECONOMICS.md, METRICS.md, LANDING_COPY.md and RETRO.md, drafted with Claude Code from the build records and stated assumptions. Added screenshots of the live app and a link preview image to the README. CUSTOMER_CONVERSATIONS.md now says plainly that no conversations have taken place. Settled on Meterline Cost Check as the product name. Ran Lighthouse on the live site: mobile Performance on the home page came out at 89, 81 and 55 against a target of 85. The chart library was downloading before anyone needed it, so it now loads when the chart scrolls into view, which cut the initial script from about 324 KB to 206 KB. Also fixed a layout jump and two accessibility problems on shared reports. PageSpeed Insights then scored the live site 100 (home) and 99 (shared report) for mobile Performance.
**Learned:** With my assumptions, about 444 reports are needed for one Meterline customer, so direct outreach is worth more early on than posting widely. Splitting the chart into its own file helped the home page but not the shared report, where it still loaded straight away; waiting until it is on screen fixed both.
**Stuck on:** Customer conversations. I don't know anyone who pays for an LLM API, and I left finding people too late. Also, my connection was too slow in the evening to measure the live site from my computer, so the final scores come from Google's servers. Eight end-to-end tests timed out when many browsers ran at once on low memory; all 14 passed with two at a time.
**Tomorrow:** Look for people who pay for LLM APIs, record the demo video, and finish this log.

## Day 6 -- 2026-12-24
**Hours worked:** 0.1
**Shipped today:** Brought this log up to date: added the Day 5 evening work (performance and accessibility fixes, Lighthouse results) and corrected the Day 5 hours. Recorded a one-minute demo video of the live site and linked it in the README. No product code changed.
**Learned:** Writing the Day 5 entry before the day was over left out most of that day's work, so the log should be the last thing I write each day.
**Stuck on:** No customer conversations have taken place. The demo video covers the manual form and the savings report, but not AI fill or the share link.
**Tomorrow:** The build window ends today. Next would be talking to people who pay for LLM APIs and checking the assumptions in GTM.md and UNIT_ECONOMICS.md against what they say.
