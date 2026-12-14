# DevstackIO Tools — agent notes

## Project filesystem boundary

Work only inside the repository containing this file. Never list, search, read, copy, create, edit, move or delete files outside this root, including sibling projects, other worktrees and global configuration. Keep temporary files and generated output inside the repository.

Apply this boundary to every tool, including shell commands, scripts, MCP servers and CodeGraph. Check resolved paths, including symlinks and junctions. If a target is outside the repository or its scope is unclear, stop and explain the blocker. Never bypass the restriction through another tool. Public documentation lookups are still allowed.

Hybrid static + API server of free browser tools (calculators, converters, networking, security, text, image, developer, color, generators). Static HTML/CSS/JS is served by `server.js`, which also proxies public API calls through `/api/*`. Marketing/legal pages live at the repo root; each tool page lives at `tools/<category>/<id>.html` (the category page itself, which lists the tools, is `tools/<category>.html`); shared JS/CSS live in `assets/js` and `assets/css`; API routes live in `server.js`.

## NON-NEGOTIABLE ENGINEERING PRINCIPLE

Use internet to get resources, examples and official documentation to implement a correct, secure and maintainable solution.

Use 'webfetch' to access the offical documentation and resources. Do not use Subagents to access the internet, as they are not reliable and may not provide accurate information.

Follow the Data structure and algorithm rules, best practices and standards, when writing code.

Stop using Subagents, the AI API limit is only 40 requests per minute, and Subagents will exceed this limit. Use the installed skills instead of Subagents.

You are not permitted to take shortcuts that compromise correctness, security, functionality or maintainability.

Before implementing anything, investigate whether a better, established and officially documented solution already exists.

Use relevant installed skills, conduct technical research, verify compatibility, implement the solution, test it and validate the final result.

When something fails, apply the House M.D. Bait-Driven Root Cause Debugging Protocol.

When something works, verify that it works securely, efficiently and reliably.

Never confuse completing a task with completing it correctly.

### MCP tools in any project session

Use the relevant connected tools on demand. Discover the current tool names and arguments with Code Mode `search({ namespace: "server-name" })`; use directly exposed tools as listed. Check `/mcps` or `opencode mcp list` if a server is missing. Report unavailable checks rather than guessing results or changing global settings.

- `codegraph`: inspect project symbols and callers first. `filesystem`: confirm the allowed root before batch reads. Use native patch for changes and respect read-only agent roles.
- `context7`: library and framework docs. `mdn`: web standards and browser compatibility. `web-search`: find current sources, then verify against official docs. Consult `ai-resources.yaml` for project references.
- `playwright`: isolated browser checks. `chrome-devtools`: console, network and performance diagnostics. `browse`: user-authorized browser sessions only. `pagespeed`: public URL audits.
- `cloudflare-cli` and `cloudflare-pro`: inspect this site's configuration. Require explicit confirmation of the exact operation, zone and profile before any change.
- `sequential-thinking`: optional for complex troubleshooting. Verify conclusions with tests or observations.

Do not configure or use MCP connections to the project's hosting server. Never use MCP tools to bypass agent permissions or the project boundary. Never send secrets or private project files to external services.

**The standard is production-quality engineering, not merely code that passes a build.**

Before creating or modifying any tool or tool page, read and follow:

`C:\Users\Vinod\Desktop\Project\newtool2\upgrade.md`

Apply the referenced requirements throughout implementation and final validation.

## Public API integration

- Use <https://github.com/public-apis/public-apis.git>, to integrate public APIs in our project. Make sure to properly integrate the APIs and test them before final deployment.

## Commands

- `npm run dev` — hybrid static + API server on `http://127.0.0.1:9876` (override `PORT`). Serves static files and proxies public API calls through `/api/*`.
- `npm test` — unit tests (`node:test` on `tests/unit/`) then Playwright E2E (Chromium only); starts the dev server itself if port 9876 isn't serving
- `npm run test:unit` — unit tests only
- `npm run test:e2e` — Playwright against `tests/e2e/playwright.config.js` (`TEST_BASE_URL` defaults to `http://127.0.0.1:9876`). The config's `webServer` block starts `tests/utils/server.js` on that port when nothing is serving there and reuses a server that already is.
- `npm run qa` — `test:unit && test:e2e`

**API proxy endpoints** (in `server.js`): `/api/health`, `/api/currencies`, `/api/convert`, `/api/latest-rates`, `/api/weather`, `/api/countries`, `/api/holidays`, `/api/pokemon/:name`. Frontend tool code calls these instead of third-party APIs directly (avoids CORS, no keys exposed).

Proxy rules the browser depends on:

- Validate the query before the upstream call and answer a bad request with `400` and a named error (`invalid_currency_code`, `invalid_year`, `coordinates_out_of_range`, …). The tool script turns each named error into a sentence a reader can act on.
- An upstream that answers "I have no data for this" is **not** a service failure. Nager.Date answers `400` for a year it does not hold and `404` for a country it does not know; both are mapped to `404 no_holidays_found`. Only an unreachable or broken upstream is `502`. Getting this wrong shows the reader "the service did not answer" instead of "no holidays for that year".
- `NAGER_API` overrides the Nager.Date base URL so the proxy can be tested against a local stub without the network.
- Asset URLs are not fingerprinted, so `.js`, `.css` and `.woff2` are served with `Cache-Control: public, max-age=0, must-revalidate`, never `immutable`. A one-year immutable cache on an unhashed path keeps serving the previous release's script after a deploy, and a page and its script then disagree.

**Packaging:** the release scripts (`build`, `categories`, `sitemap`, `package`, `package:check`, `domain:check`) are backed by `tests/build/*.js` and exist in `package.json`. `npm run package` builds `dist/` from the repo root; `npm run package:check` verifies all tool pages and scripts are packaged and that `dist/` holds the site and nothing else. The package is an **allow-list**: `assets/`, `tools/`, every `*.html`, `server.js`, `package.json`, `robots.txt`, `sitemap.xml`, `llms.txt`, `ads.txt`, `Dockerfile`, `.dockerignore` and `LICENSE` ship into `dist/`; everything else in the working tree — the agent ledgers (`.superpowers/`), the CodeGraph index (`.codegraph/`), the Playwright artefacts (`test-results/`, `playwright-report/`, `.playwright-mcp/`), the agent skills (`.agents/`), the internal notes (`docs/`, `research/`, `AGENTS.md`, `upgrade.md`, `foragent.md`) and every `.log` file — does not. The Oracle release bundle moves `server.js` and `package.json` out of `public/` alongside private `node_modules/`; Caddy serves only `current/public`. **A new file at the repository root only ships if it matches the allow-list in `tests/build/package-site.js`.**

## Tests

- E2E runs Chromium only (owner decision 2026-12-06). `npm run test:e2e` starts its own test server through the config's `webServer` block; `npm test` starts one first and the config reuses it. CI goes headless with `--no-sandbox`, 2 retries, 3 workers. Pages load over HTTP via the dev server — never `file://`.
- `tests/unit/registry.test.js` enforces: tool ids kebab-case, status `live`/`wip`/`planned`, category exists, every `live` tool has `assets/js/tools/<id>.js` on disk.
- `npm test` was green on 2026-12-06 (196 unit, 351 E2E on Chromium) after the frontend-review fixes recorded in `docs/superpowers/plans/2026-12-06-frontend-review-fixes.md`; the Task 0 baseline is in `2026-12-06-baseline.md`. Do not claim it is green without running it; a failure that is not in that baseline is new.
- The E2E budget (`timeout: 60_000` in `tests/e2e/playwright.config.js`) has to cover the browser-context teardown, not only the assertions. With less than about 3 GB free, four Chromium workers starve the teardown and tests are reported as failed with `Tearing down "context" exceeded the test timeout` even though their assertions passed — run `npm run test:e2e -- --workers=2` on such a machine, and clear stale `node`/`chrome` processes before a run.

## Adding a tool

1. Add one entry to `assets/js/registry.js` (id kebab-case, `cat`, `name`, `desc`, `status`, `keys[]`) — this is the single source of truth for the homepage grid, category pages, and search index.
2. Create `assets/js/tools/<id>.js` (required when `status: "live"`).
3. Create `tools/<cat>/<id>.html` following the existing `tools/<cat>/*.html` pattern (canonical `https://www.devstackio.com/tools/<cat>/<id>.html`, asset paths `../../assets/...`). Every link to a tool must carry the category folder: `tools/<cat>/<id>.html` from the repo root, `<cat>/<id>.html` from `/tools/`, and `../<cat>.html` back to the category page from inside a tool page.
4. For API-backed tools, add a proxy route in `server.js` under `/api/*` and call it from the tool JS (not the third-party API directly).

### The toolkit contract

Every tool page is a shell; the shared runtime in `assets/js/toolkit.js` owns the chrome.

- The page loads `assets/js/toolkit.js` **before** its own script, and the tool script calls `TK.mount("<id>", render)`.
- The toolkit owns the breadcrumb, the category header, the "About this tool" section and the sibling chips. The tool fills `#tool-root` itself.
- `#tool-root` ships **empty** in the HTML. Markup inside it is overwritten, and the page then carries two copies of the tool.
- The render function may carry an `about` property; the toolkit renders it under the tool. Put the explanation of what the numbers mean, what is not included and where the request goes in that text.
- Use the shared vocabulary from `assets/css/tool.css` — `.wb`, `.pane`, `.pane-h`, `.pane-b`, `.field`, `.lbl`, `.inp`, `.sel`, `.out`, `.statgrid`, `.stat`, `.callout`, `.tbl`, `.tbl-wrap`, `.chips`, `.chip`, `.out-line`, `.copy`. Do not add a tool-specific CSS block; a bespoke class set is how the four API tools stopped matching the site.
- Every state needs a state: loading, empty, populated and failure. A failure is a `.callout[data-tone="bad"]` with a sentence that says what to do; an empty answer is a plain row, not an error.

### Traps

- `site.js` dispatches `tb:ready` on `document.body`. A listener on `document` only sees it because the event **bubbles**. `new CustomEvent("tb:ready")` without `{ bubbles: true }` never reaches a document listener, so the tool never mounts and the page silently does nothing.
- The server answers a missing asset and an unknown page with `404`. An HTML navigation receives `404.html` with the 404 status and `noindex`, never `index.html` with a 200. A 200 whose body is unrelated to the URL is a soft 404, and a catch-all returning the home page turns every typo into a duplicate of it. A missing font answered with the home page arrives as `text/html` and the browser reports an OTS decode error instead of a plain 404.
- `@font-face` sources in `assets/css/base.css` must point at files that exist under `assets/fonts/`; the OFL licences for the shipped fonts live in `assets/fonts/licenses/`. The fonts are Inter Tight and JetBrains Mono — the Geist files were never added to the repository.
- A CSS rule that a media query is meant to override has to come **after** the media query, or the cascade gives the wide-screen rule to every width. The closing note on the home page was a four-column grid at 320px because its base rule sat below the rule that collapses it.
- The production CSP is **Caddy-only**: `server.js` and the E2E server send none, so a directive that blocks a feature the tools use passes the whole suite and breaks only the live site. Every image tool decodes the reader's file through `URL.createObjectURL(file)` → `<img src="blob:…">`, which needs `blob:` in `img-src` (`'self'` does not match the `blob:` scheme); the vendored pdf.js worker needs `worker-src 'self'`. Any E2E that touches such a feature must re-serve the document with the header from `deploy/Caddyfile` — see `tests/e2e/tools/production-csp.test.js`.
- A third-party browser library is vendored under `assets/js/vendor/<lib>/` with its licence and a README pinning the version and integrity. Never load one from a CDN: `script-src` allows no third-party host, which is exactly what broke the PDF text tool (pdf.js from cdnjs, blocked, layout extraction always failing).

## Never commit

- `opencode.jsonc` — contains API keys (context7, Google/Pagespeed). Gitignored; never add it.
- Also gitignored: `node_modules/`, `dist/`, `.shots-*.png`, `*.log`, `serve.out`, `serve.err`, `.playwright-mcp/`, `test-results/`, `playwright-report/`, `.vscode/`, `.idea/`.
- `package-lock.json` **is** tracked (since 2026-12-07). `npm ci` refuses to run without it and `npm audit` checks against it. It does not ship: the packaging allow-list excludes it, and `/package-lock.json` must return 404 on the published release.

## Deploy

See `deploy/README.md`: Oracle VM + Caddy. CI checks the site, builds and validates `dist/`. On a successful CI run for a `main` commit, `.github/workflows/deploy.yml` rebuilds the archive, ships `public/` plus private `server.js`/`package.json`/`package-lock.json`, and `deploy/release.sh` installs `releases/<sha>`, atomically switches `current`, restarts the API and rolls back if the service fails to start. The job deliberately does **not** check the public host after activation: Cloudflare caches and bot-challenges, so a live release would be reported as failed. VM/GitHub setup and SSH ingress policy still require the owner's approval. Verify `/package-lock.json` returns 404 and `/api/health` returns 200 on the published release.

**Runtime.** Node 24 or 26 (`"engines": { "node": ">=24" }` in `package.json`; Node 20 reached end of life in April 2026). `playwright` is a dev dependency — a production install (`npm ci --omit=dev`) does not pull it or its browser download.

**Two processes, one public port.** Caddy terminates TLS, serves `/srv/devstackio/current/public` and forwards `/api/*` to private `server.js` on `127.0.0.1:9876` (`deploy/Caddyfile`). `server.js` runs under `deploy/devstackio-api.service` as the unprivileged `devstackio` user, with `STATIC_ROOT` set to `current/public`. It binds the loopback interface by default; the `HOST` env overrides that, and the Dockerfile sets `HOST=0.0.0.0` because a published container port cannot reach a loopback-bound listener. A new release is not live until the API service restarts — `server.js` is read at start.

**CSP and analytics.** The Caddyfile's CSP lists exactly the origins Google documents for "Google Analytics without any Ads features" (`googletagmanager.com` for the script, `*.google-analytics.com` and `*.google.com` for beacons). The tag loads only after the reader opts in (`assets/js/analytics.js`). The E2E test server sends no CSP header, so this interaction is exercised only in production — check the browser console on the live site after the first deploy.

**Docker.** The `Dockerfile` is multi-stage on `node:26-alpine`: the builder runs `npm run package`, the runner copies `dist/` plus production `node_modules` and nothing else, and runs as the base image's `node` user. `.dockerignore` is an allow-list, so the build context never holds the ledgers, the CodeGraph index or the internal notes. Docker is not installed on the development machine, so the image has not been built locally; its packaged `dist/` has been served and probed on port 9877. The Oracle bundle separately relocates private runtime files out of Caddy's public root.

## NON-NEGOTIABLE: House M.D. bait-driven root cause debugging

Diagnose before treating. Never assume the obvious cause is correct.

1. **Observe** — capture error messages, stack traces, console errors, network status codes, logs, config, recent changes, conditions where it does/doesn't occur, expected vs actual behaviour.
2. **Differential diagnosis** — generate at least 3 plausible hypotheses; for each, state supporting/contradicting evidence and the experiment that would prove or disprove it.
3. **Bait experiments** — introduce controlled stimuli to expose hidden failures: valid/empty/malformed/boundary inputs; mock or remove dependencies; compare dev vs prod config and runtime env vars; simulate latency/timeouts/connection failures; execute suspected functions in isolation; test clean state vs existing state and repeated/concurrent execution. Change one variable at a time; establish a baseline first; record expected vs actual outcome.
4. **Eliminate false diagnoses** — reject hypotheses contradicted by evidence; consider multiple coexisting causes.
5. **Confirm root cause** — you must answer: what is broken, where, why, under what conditions, what experiment demonstrates it, and does removing the suspected cause eliminate the failure.
6. **Treat** — smallest change fixing the cause, not symptoms; preserve unrelated functionality; remove temporary instrumentation; document changes.
7. **Verify** — repeat the exact failing experiment; check edge cases, error handling, related integrations, performance regression. A passing build or HTTP 200 does not prove the fix.
8. **Prevent recurrence** — add a regression test reproducing the original failure; improve error handling/logging; update docs; check similar components for the same vulnerability.

## Chromium APIs integration

Many users run Chromium-based browsers. Use Chromium extension APIs where they add user value, then test them before deployment. Relevant APIs:

- `chrome.storage` (local/sync/session) — persist user settings/state across service-worker restarts; sync settings across the user's Chromium browsers. Declare `"storage"` permission in `manifest.json`.
- `chrome.runtime` — lifecycle (`runtime.onInstalled`), messaging (`sendMessage`/`onMessage`) between service worker, content scripts, and extension pages.
- `chrome.scripting` (MV3, Chrome 88+) — execute scripts in different contexts.
- `chrome.tabs` / `chrome.windows` — tab and window management.
- `chrome.alarms` — scheduled background tasks.

Reference: <https://developer.chrome.com/docs/extensions/reference/api>

Guidelines:

- Research the official docs before using an API; confirm required manifest permissions and MV2/MV3 compatibility.
- Test each integrated API under the target Chromium versions before deployment; verify offline behaviour since these tools run client-side.
- Do not introduce browser-specific code that breaks Firefox/WebKit unless gated behind feature detection.
