/* ==========================================================================
   Devstackio Tools — Playwright configuration for E2E tests
   Deterministic, parallel, with CI/CD-friendly reporting.
   Chromium is the only browser project (owner decision, 2026-12-06). The
   webServer block below starts the test server when nothing is serving on
   baseURL, so `npm run test:e2e` works on its own; `npm test` starts its own
   server first and this config reuses it.
   ========================================================================== */

const path = require("node:path");

const baseURL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";
/* The server is started on the same port the tests load from, so the two
   cannot drift apart when TEST_BASE_URL is overridden. */
const port = new URL(baseURL).port || "9876";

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
    /* The budget has to cover the browser context teardown, not only the
       assertions: on a loaded machine the teardown alone can take longer
       than 30 s, and a test whose assertions all passed would then be
       reported as failed. Two files (homepage, all-tools) already ask for
       60 s on their own; this puts the floor under the whole suite. */
    timeout: 60_000,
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
    }
  ],
  /* Starts the static test server when nothing is serving on baseURL, so
     `npm run test:e2e` works on its own. reuseExistingServer is always true:
     `npm test` (tests/run.js) starts the server before invoking Playwright,
     and the `!process.env.CI` idiom from the docs would throw "already
     listening" there. The same server script is used by both entry points. */
  webServer: {
    command: `node tests/utils/server.js ${port}`,
    cwd: path.resolve(__dirname, "..", ".."),
    url: baseURL,
    reuseExistingServer: true,
    timeout: 30_000,
    stdout: "ignore",
    stderr: "pipe"
  },
  expect: {
    timeout: 10000
  }
};
