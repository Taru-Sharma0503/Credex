import { defineConfig, devices } from "@playwright/test";
import { E2E } from "./support/ports";

/**
 * End-to-end tests run against a production build of the client (what users
 * get, including Cache Components behaviour) and the real Express app with
 * in-memory storage (see support/api-server.ts).
 *
 * Both servers are always started fresh, so the per-IP rate limits and the
 * in-memory data start empty on every run.
 */
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: E2E.clientUrl,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, grepInvert: /@mobile/ },
    // Mobile layout checks only, on a Chromium-based phone profile.
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: [
    {
      command: "npx tsx support/api-server.ts",
      url: `${E2E.apiUrl}/api/health`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      // Build then serve, from the repo root. The env bakes the e2e URLs into the client bundle.
      command: `npm run build -w client && npm run start -w client -- -p ${E2E.clientPort}`,
      cwd: "..",
      url: E2E.clientUrl,
      reuseExistingServer: false,
      timeout: 240_000,
      env: {
        NEXT_PUBLIC_API_URL: E2E.apiUrl,
        NEXT_PUBLIC_SITE_URL: E2E.clientUrl,
      },
    },
  ],
});
