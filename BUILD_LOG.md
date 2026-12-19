# Build Log

## Day 1 — 2026-12-19
**Hours worked:** TODO (fill in actual hours)
**Shipped today:** Read the brief end to end and planned the build. Set up an npm-workspaces monorepo (`shared`, `server`, `client`) with strict TypeScript, ESLint, Vitest and a GitHub Actions CI workflow. Shared Zod schemas for workload lines. Express API skeleton with `/api/health`, consistent JSON error responses and Supertest tests. Next.js landing page with design tokens and a multi-line workload form: add/remove lines, field-level validation messages, and drafts that survive a page reload. 13 automated tests passing locally.
**Learned:** TypeScript 7 is the latest release but typescript-eslint only supports TypeScript below 6.1, so I pinned TypeScript 6.0.3. Next.js 16 needs `next typegen` before `tsc` for route types such as `LayoutProps`. Reading `localStorage` in a lazy `useState` initialiser, behind a client-only gate, avoids both hydration mismatches and the "setState in effect" lint error.
**Stuck on:** Inputs rendered grey in the browser preview. Cause: rewriting `globals.css` dropped shadcn's `@custom-variant dark` line, so Tailwind fell back to the OS dark-mode preference and dark input styles leaked into the light theme. Restoring the class-based variant fixed it.
**Tomorrow:** Research official prices for 6 providers (flagship, mid-tier and smallest model each), fill the model catalog, and build the deterministic cost engine with tests, including a no-double-counting test.

## Day 2 — YYYY-MM-DD
**Hours worked:**
**Shipped today:**
**Learned:**
**Stuck on:**
**Tomorrow:**

## Day 3 — YYYY-MM-DD
**Hours worked:**
**Shipped today:**
**Learned:**
**Stuck on:**
**Tomorrow:**

## Day 4 — YYYY-MM-DD
**Hours worked:**
**Shipped today:**
**Learned:**
**Stuck on:**
**Tomorrow:**

## Day 5 — YYYY-MM-DD
**Hours worked:**
**Shipped today:**
**Learned:**
**Stuck on:**
**Tomorrow:**

## Day 6 — YYYY-MM-DD
**Hours worked:**
**Shipped today:**
**Learned:**
**Stuck on:**
**Tomorrow:**
