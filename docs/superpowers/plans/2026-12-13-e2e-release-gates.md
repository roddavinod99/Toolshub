# E2E Release Gates Implementation Plan

> **For agentic workers:** Implement task-by-task in the current session; review each change and do not overwrite unrelated working-tree changes.

**Goal:** Keep meaningful browser coverage without running the 2,001-case suite on the production VM or blocking every routine change for an hour.

**Architecture:** Three explicit gates: fast PR checks on a CI runner, a repaired exhaustive suite on an isolated runner before a release candidate is approved (and on a schedule), and a handful of read-only probes against production after promotion. Keep `npm test`/`npm run qa` as the explicit full-suite commands unless the owner approves a change to their meaning.

**Tech stack:** Node 24+, `node:test`, Playwright Chromium, GitHub Actions, Caddy/Node release.

**Spec:** User request in this conversation; existing release procedure in `deploy/README.md`. No implementation or production change is approved by this plan.

## Baseline and constraints

- `npx playwright test --list` reports **2,001 cases in 27 files**. Of these, `aria.test.js` generates 624, `headings.test.js` 416, and `tools.test.js` 372. The suite is Chromium-only by owner decision.
- A one-worker, zero-retry run against a local test server exceeded **60 minutes** and was terminated, not completed. The log has approximately 1,121 progress marks and the isolated artifact directory contains 101 failed-case contexts. Of those, 77 report `page.fill` timeouts, four `page.selectOption` timeouts, 12 live-region count failures, and five empty-result failures. Do not report a pass rate from this incomplete run.
- Reproduction: the `hex-rgb` live-region case waits for `#hr-hex` and times out; `assets/js/tools/hex-rgb.js` renders `#hx-in`. A targeted rerun with a seven-second timeout failed for exactly that locator.
- `tests/e2e/playwright.config.js` puts `timeout: 60_000` under `use`, but Playwright's test timeout is a **top-level** config option; the failure artifacts show the default 30,000 ms. Fixing that setting alone would make missing-selector failures slower, not solve them.
- `tests/utils/server.js` serves the source tree, not the packaged `dist/` or the production API proxy. It cannot alone validate the published release. `.github/workflows/ci.yml` already runs on GitHub-hosted runners; `deploy/README.md:15-19` does not say where its pre-release `npm test` is to run.
- The working tree already contains uncommitted changes to the E2E tests and CI workflow. Preserve them; do not reset or replace them wholesale. No test or browser install is to run on the production VM.
- Treat a failing check as a blocker until it is diagnosed. Do not turn failures into skips, auto-update visual baselines, or call a shorter suite equivalent to full coverage.

## Approaches

1. **Run the full suite with more workers everywhere:** may shorten clean runs but magnifies memory pressure and cannot cure 30-second waits for nonexistent selectors. Reject.
2. **Delete or skip bulk tests:** quick, but loses all-page checks without replacement. Reject.
3. **Repair and tier coverage (recommended):** retain all-page assertions in efficient checks, select meaningful fast E2E for PRs, run full browser checks off-production before release and periodically, and probe the live site lightly. Proceed only after owner review.

## File map

- `tests/e2e/accessibility/live-regions.test.js`: repair fixture selectors and result expectations, separately from any genuine application defects.
- `tests/e2e/accessibility/headings.test.js`, `tests/e2e/accessibility/aria.test.js`, `tests/e2e/pages/tools.test.js`, `tests/e2e/seo/metadata.test.js`: remove false-positive assertions and consolidate repeated page navigations where coverage is preserved.
- `tests/e2e/playwright.config.js`, `package.json`: correct timeout placement and introduce explicit, documented fast/full entry points without changing the existing full commands unexpectedly.
- `.github/workflows/ci.yml`: fast PR gate and isolated exhaustive release/scheduled gate; retain audit, unit, package, and package-check checks.
- `deploy/README.md`: specify off-VM pre-release test location and a read-only post-deploy verification/rollback procedure.
- `tests/unit/`: add or extend cheap checks for static all-page contracts instead of reopening every page in Chromium for them.

## Tasks

### Task 1: Establish a trustworthy full-suite baseline

- [ ] Classify all 101 captured failures by page, assertion, and cause. For each missing control, compare its `produce` selector with the current tool DOM; change the test fixture when the fixture is stale, or file a tool defect when the UI is actually broken. Start with the reproduced `hex-rgb` case (`#hr-hex` versus `#hx-in`); verify it reaches the live-region assertion rather than merely ceasing to time out.
- [ ] Move `timeout: 60_000` to the top level of `tests/e2e/playwright.config.js` and add a small config assertion or targeted verification that a test has the intended timeout. Bound locator failures separately so nonexistent controls fail promptly; do not mask slow legitimate interactions by globally shortening all tests.
- [ ] Inspect the missing visual snapshots under `tests/e2e/visual/`; either review and commit stable baseline images on the supported CI platform or explicitly keep visual comparison out of the release gate pending baseline approval. Never generate reference images by silently accepting a failing run.
- [ ] Rerun a targeted formerly failing test and the affected file, then the full suite on an isolated adequately provisioned runner. Record elapsed time, memory, passing/failing/skipped counts, and repeatable failures. Do not claim the exhaustive gate is green until that run finishes.

### Task 2: Preserve coverage with fewer costly browser visits

- [ ] Move static per-page metadata, heading presence, and `no meta keywords` checks into the existing `tests/unit/` page inventory, where equivalent checks do not depend on runtime DOM. Keep browser coverage for dynamically rendered controls, live regions, and representative heading structures.
- [ ] Consolidate the remaining all-page browser assertions into **one navigation per page** where feasible instead of independent `aria`, `headings`, and `tools` visits. Identify the page in each failure message. Keep all live tool pages covered by a real render/error smoke; do not equate a link returning 200 with a functioning tool.
- [ ] Fix misleading tests: “exactly one h1” must assert one; metadata checks must require tags on pages that promise them; “working interactive controls” must assert a result or be named as an error-only smoke. Confirm a deliberately removed tag, duplicate h1, and broken tool render each fail the intended check.

### Task 3: Create explicit CI gates

- [ ] Add an explicit fast E2E command (for example `test:e2e:smoke`) selecting roughly 20–40 **meaningful** cases: home/search/navigation, one representative tool per relevant category, core calculator/text workflows, consent/security, a mocked API UI flow, and packaged-site/API health checks. A test is included for its release risk, not to hit an arbitrary count. Keep `test:e2e` and `npm test` full.
- [ ] Run unit, audit, package/check, and fast E2E on every PR and push in `.github/workflows/ci.yml`. Run the repaired exhaustive E2E off-production on a schedule and as a required release-candidate gate for the exact artifact/commit to promote. Use a bounded worker count and failure artifacts; never run two large Chromium jobs on the small production VM.
- [ ] On a CI runner, measure the fast gate and require it to finish within an agreed budget (propose **under five minutes** for E2E after dependencies are installed). Compare test listings to ensure the fast command selects only its intended cases and the full command still selects the retained exhaustive suite. Do not treat the budget as evidence that a failing test can be skipped.

### Task 4: Make deployment safe and predictable

- [ ] Update `deploy/README.md` to say explicitly that `npm test`/exhaustive E2E run on CI or an isolated staging runner **before** the production symlink swap, against the approved commit/artifact. Do not install Playwright or invoke it on the production VM.
- [ ] After the atomic swap, run only read-only, bounded checks through Caddy: homepage and representative tool/legal page, static asset and missing-path status, `robots.txt`/`sitemap.xml`, `/package-lock.json` 404, `/api/health` 200, and a safe representative API response. Record status/latency; roll back to the recorded prior release if critical checks fail.
- [ ] Verify the procedure once against a packaged staging release, including a forced failure that exercises the stop/rollback decision, then capture actual gate durations and update the runbook. No DNS, live service, or release changes are part of this planning task.

## Review focus

1. Missing or renamed tool input: fail promptly with the tool ID and selector, rather than consume 30 seconds. Task 1.
2. Missing canonical or duplicate heading: fail, rather than pass due to a conditional `return` or `>= 1`. Task 2.
3. Client-side render throws while HTML still returns 200: per-tool browser smoke must fail. Task 2.
4. PR fast gate passes but exhaustive release gate fails: promotion remains blocked, with full failure artifacts. Task 3.
5. Published static files work but `/api/*` or a missing-file route is broken: post-deploy checks trigger rollback without a production browser run. Task 4.

## Handoff

Review the approach and the fast/full release policy before implementation. This plan does **not** assert the current suite is green, nor authorize a production deployment. Implement natively without subagents, per repository instructions.
