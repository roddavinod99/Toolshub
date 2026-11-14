/* Dev only: run the whole verification suite in order.

   node .shots/verify.js

   The browser steps need the site served on http://127.0.0.1:8817. If
   nothing is serving it, this starts the dev server itself and stops it
   again at the end, so the suite is one command and nothing is left
   running behind it.
*/
const { execFileSync, spawn } = require("child_process");
const http = require("http");
const path = require("path");

const root = path.resolve(__dirname, "..");
const PORT = Number(process.env.TB_PORT || 8817);
const BASE = "http://127.0.0.1:" + PORT;

const steps = [
  ["shared libraries", "lib-test.js", []],
  ["self-hosted fonts", "font-check.js", []],
  ["GA4 analytics", "analytics-check.js", []],
  ["AGENTS.md docs", "agents-check.js", []],
  ["token contract", "token-contract.js", []],
  ["derived tokens", "light-theme-solve.js", ["--check"]],
  ["original tokens", "original-check.js", []],
  ["token pairs", "verify-pairs.js", []],
  ["theme snippet", "theme-snippet.js", ["--check"]],
  ["theme behaviour", "theme-probe.js", []],
  ["shell pages", "qa.js", []],
  ["static pages", "qa-pages.js", []],
  ["SEO metadata", "seo-check.js", []],
  ["category JSON-LD", "cat-jsonld-check.js", []],
  ["sitemap and robots", "sitemap-check.js", []],
  ["tool pages", "qa-tools.js", []],
  ["shipping", "ship-check.js", []]
];

/* is something already serving the site on the port? */
function served() {
  return new Promise(function (resolve) {
    const req = http.get(BASE + "/index.html", function (res) {
      res.resume();
      resolve(true);
    });
    req.on("error", function () { resolve(false); });
    req.setTimeout(1500, function () {
      req.destroy();
      resolve(false);
    });
  });
}

/* start the dev server and wait for it to answer */
async function startServer() {
  if (await served()) {
    console.log("using the server already on " + BASE);
    return null;
  }
  const child = spawn(process.execPath, [path.join(root, ".shots/serve.js"), String(PORT)], {
    cwd: root,
    stdio: ["ignore", "ignore", "ignore"]
  });
  for (let i = 0; i < 40; i++) {
    await new Promise(function (r) { setTimeout(r, 150); });
    if (await served()) {
      console.log("started the dev server on " + BASE);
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
    console.log("!! " + e.message);
    process.exit(1);
  }

  let failed = 0;
  for (const [label, file, args] of steps) {
    console.log("\n=== " + label + " ===");
    try {
      const out = execFileSync(process.execPath, [path.join(root, ".shots", file), ...args], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"]
      });
      console.log(out.trim());
    } catch (e) {
      failed++;
      console.log((e.stdout || "").trim());
      console.log((e.stderr || "").trim());
      console.log("!! " + label + " FAILED");
    }
  }

  if (server) server.kill();

  console.log(failed ? "\n" + failed + " step(s) failed" : "\nall steps green");
  process.exit(failed ? 1 : 0);
})();
