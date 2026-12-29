import { defineConfig } from "@playwright/test";

/** The site as `pnpm dev` serves it. A dev server that already runs is used and left running. */
const SITE = "http://localhost:3000/supplements-compare-mt/";

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  fullyParallel: true,
  workers: 8,
  timeout: 45_000,
  expect: { timeout: 20_000 },
  reporter: "list",
  use: { baseURL: SITE, channel: "chrome", actionTimeout: 8000, screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    {
      name: "phone",
      use: { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true },
    },
  ],
  webServer: { command: "pnpm dev", url: SITE, reuseExistingServer: true },
});
