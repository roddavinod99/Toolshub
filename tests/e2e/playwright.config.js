/* ==========================================================================
   Devstackio Tools — Playwright configuration for E2E tests
   Enterprise-grade: deterministic, parallel, with CI/CD-friendly reporting.
   ========================================================================== */

const baseURL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

module.exports = {
  testDir: __dirname,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 3 : undefined,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    headless: !!process.env.CI,
    viewport: { width: 1280, height: 900 },
    ignoreHTTPSErrors: true,
    launchOptions: {
      args: process.env.CI
        ? ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"]
        : []
    },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure"
  },
  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium" }
    },
    {
      name: "firefox",
      use: { browserName: "firefox" }
    },
    {
      name: "webkit",
      use: { browserName: "webkit" }
    }
  ],
  expect: {
    timeout: 10000
  }
};
