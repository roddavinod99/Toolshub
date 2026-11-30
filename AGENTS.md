# Devstackio Tools — agent notes

Static, client-only site of free browser tools (calculators, converters, networking, security, text, image, developer, color, generators). Nothing is uploaded; no backend. Tool HTML lives at the repo root (marketing/legal pages) and `tools/<id>.html`; shared JS/CSS live in `assets/js` and `assets/css`.

## NON-NEGOTIABLE ENGINEERING PRINCIPLE

Use internet to get resources, examples and official documentation to implement a correct, secure and maintainable solution.

Stop using Subagents, the AI API limit is only 40 reqeusts per minute, and Subagents will exceed this limit. Use the installed skills instead of Subagents.

You are not permitted to take shortcuts that compromise correctness, security, functionality or maintainability.

Before implementing anything, investigate whether a better, established and officially documented solution already exists.

Use relevant installed skills, conduct technical research, verify compatibility, implement the solution, test it and validate the final result.

When something fails, apply the House M.D. Bait-Driven Root Cause Debugging Protocol.

When something works, verify that it works securely, efficiently and reliably.

Never confuse completing a task with completing it correctly.

Use mcps that are available and verify if the project is built as intended.

**The standard is production-quality engineering, not merely code that passes a build.**

Before creating or modifying any tool or tool page, read and follow:

`C:\Users\Vinod\Desktop\Project\newtool2\upgrade.md`

Apply the referenced requirements throughout implementation and final validation.

## Public API integration

- Use <https://github.com/public-apis/public-apis.git>, to integrate public APIs in our project. Make sure to properly integrate the APIs and test them before final deployment.

## Commands

- `npm run dev` — dev server on `http://127.0.0.1:9876` (override `TB_PORT`)
- `npm test` — unit tests (`node:test` on `tests/unit/`) then Playwright E2E (Chromium/Firefox/WebKit); starts the dev server itself if port 9876 isn't serving
- `npm run test:unit` — unit tests only
- `npm run test:e2e` — Playwright against `tests/e2e/playwright.config.js` (`TEST_BASE_URL` defaults to `http://127.0.0.1:9876`)
- `npm run qa` — `test:unit && test:e2e`

**Gotcha:** `npm run build`, `categories`, `sitemap`, `package`, `package:check`, `domain:check` all reference `tests/build/*.js`, but `tests/build/` does not exist — those scripts fail. Do not use them.

## Tests

- E2E runs 3 browsers; CI goes headless with `--no-sandbox`, 2 retries, 3 workers. Pages load over HTTP via the dev server — never `file://`.
- `tests/unit/registry.test.js` enforces: tool ids kebab-case, status `live`/`wip`/`planned`, category exists, every `live` tool has `assets/js/tools/<id>.js` on disk.
- The working tree has **known pre-existing test failures** — `npm test` is not green yet. Do not claim it is without running it.

## Adding a tool

1. Add one entry to `assets/js/registry.js` (id kebab-case, `cat`, `name`, `desc`, `status`, `keys[]`) — this is the single source of truth for the homepage grid, category pages, and search index.
2. Create `assets/js/tools/<id>.js` (required when `status: "live"`).
3. Create `tools/<id>.html` following the existing `tools/*.html` pattern (canonical `https://www.devstackio.com/tools/<id>.html`, asset paths `../assets/...`).

## Never commit

- `opencode.jsonc` — contains API keys (context7, Google/Pagespeed). Gitignored; never add it.
- Also gitignored: `node_modules/`, `dist/`, `shots/`, `.shots/`, `*.log`, `serve.out`, `serve.err`, `.playwright-mcp/`, `test-results/`, `playwright-report/`, `.vscode/`, `.idea/`.

## Deploy

See `deploy/README.md`: Oracle VM + Caddy, serve **only** the output of `npm run package` from `/srv/devstackio/current` — never the source checkout or `.shots/serve.js`. Release flow: `npm ci`, `npm audit --omit=dev --audit-level=high`, `npm run domain:check`, `npm test`, `npm run package:check`, `npm run package`, then atomic symlink swap `releases/<id> -> current`. Verify `/.shots/serve.js` and `/package-lock.json` return 404 on the published release.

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
