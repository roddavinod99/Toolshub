/* ==========================================================================
   DevstackIO Tools — unified test runner
   Runs unit tests (Node) then E2E tests (Playwright against a local server).
   ========================================================================== */

"use strict";

const { execFileSync } = require("node:child_process");
const { spawn } = require("node:child_process");
const http = require("node:http");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const PORT = Number(process.env.TB_PORT || 9876);
const BASE = "http://127.0.0.1:" + PORT;

let failures = 0;

function log(msg) {
  process.stdout.write(msg + "\n");
}

/* Is something already serving the site on the port? */
function served() {
  return new Promise((resolve) => {
    const req = http.get(BASE + "/index.html", (res) => {
      res.resume();
      resolve(true);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(1500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

/* Start the dev server and wait for it to answer */
async function startServer() {
  if (await served()) {
    log("using the server already on " + BASE);
    return null;
  }
  const child = spawn(process.execPath, [path.join(root, "tests/utils/server.js"), String(PORT)], {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"]
  });
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 150));
    if (await served()) {
      log("started the dev server on " + BASE);
      return child;
    }
  }
  child.kill();
  throw new Error("the dev server did not come up on " + BASE);
}

(async function () {
  let server = null;
  try {
    server = await startServer();
  } catch (e) {
    log("!! " + e.message);
    process.exit(1);
  }

  /* 1. Unit tests */
  log("\n=== unit tests ===");
  try {
    const out = execFileSync(process.execPath, [
      "--test",
      "tests/unit/**/*.test.js"
    ], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    log(out.trim());
  } catch (e) {
    failures++;
    log((e.stdout || "").trim());
    log((e.stderr || "").trim());
    log("!! unit tests FAILED");
  }

  /* 2. E2E tests */
  log("\n=== e2e tests ===");
  try {
    /* Run the Playwright CLI through Node. `npm` is npm.cmd on Windows, and
       execFileSync cannot spawn a .cmd without a shell (ENOENT), which made
       this step report a failure while running nothing at all. */
    const playwrightCli = require.resolve("@playwright/test/cli");
    const out = execFileSync(process.execPath, [
      playwrightCli,
      "test",
      "--config",
      path.join(root, "tests/e2e/playwright.config.js"),
      ...process.argv.slice(2)
    ], { cwd: root, env: { ...process.env, TEST_BASE_URL: BASE }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    log(out.trim());
  } catch (e) {
    failures++;
    log((e.stdout || "").trim());
    log((e.stderr || "").trim());
    log("!! e2e tests FAILED: " + (e.message || "").split("\n")[0]);
  }

  if (server) server.kill();

  log(failures ? "\n" + failures + " test group(s) failed" : "\nall tests green");
  process.exit(failures ? 1 : 0);
})();
