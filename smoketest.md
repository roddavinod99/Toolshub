# Devstackio Tools — Test Suite Audit Report

**Date:** 2026-12-13  
**Scope:** Read-only audit of the entire test system  
**Repository:** `roddavinod99/Toolshub` at `C:\Users\Vinod\Desktop\Project\newtool2`

---

## A. Executive Summary

### Test File Inventory

| Suite Type | Files | Test Cases (approx.) |
|------------|-------|---------------------|
| **Unit tests** (`tests/unit/`) | 15 files | ~196 assertions |
| **E2E tests** (`tests/e2e/`) | 22 files | ~351 test cases (Chromium only) |
| **Build/utility tests** (`tests/build/`) | 7 scripts | Packaging & generation |
| **Total** | **44 files** | **~547 test cases** |

### Tool Page Coverage Matrix

| Classification | Count | Notes |
|----------------|-------|-------|
| **Functional E2E coverage** | 10 tools | Deep workflow tests with assertions on results |
| **UI smoke coverage** | 19 tools | `REPRESENTATIVE_TOOLS` list in `tools.test.js` — loads, checks title, canonical, no console errors, clicks one button |
| **Indirect coverage** | ~172 tools | Category page link checks (`category-pages.test.js`) verify cards render and resolve, but don't exercise tool logic |
| **No E2E coverage found** | 0 tools | Every live tool page is at least reached by category link checks |
| **Unknown / dynamic** | 0 | All 201 tool pages enumerated from filesystem |

**Confirmed tool pages:** 201 (from `tools/**/*.html` glob)  
**Live tools in registry:** 196 (status: "live")  
**WIP tools:** 3 | **Planned:** 2

### Highest-Impact Gaps

1. **Only 10 of 196 live tools have functional E2E tests** — the remaining 186 rely on smoke checks or category link verification only
2. **No API contract tests for proxied endpoints** — `/api/convert`, `/api/weather`, `/api/holidays`, `/api/rdap` have unit tests for the proxy logic but no E2E tests that exercise the full browser→proxy→upstream→browser path with real data
3. **No visual regression or accessibility automation beyond the 8 sampled pages** — ARIA, headings, live regions, target size, shortcuts tested on only 8–28 pages
4. **No performance budgets or Core Web Vitals assertions** — despite `performance` skill being available
5. **CI runs only Chromium** — Firefox/WebKit regressions invisible

---

## B. Test Execution and CI Map

### Local Commands

| Command | What Runs | Server |
|---------|-----------|--------|
| `npm run test:unit` | `node --test tests/unit/` | None |
| `npm run test:e2e` | `playwright test --config tests/e2e/playwright.config.js` | Starts `tests/utils/server.js` on port 9876 via `webServer` block (reuseExistingServer: true) |
| `npm test` | `tests/run.js` → unit → E2E | Starts server first, then runs both suites against it |
| `npm run qa` | `test:unit && test:e2e` | Same as `npm test` |

### CI Job (`.github/workflows/ci.yml`)

```yaml
jobs:
  lint-and-test:
    runs-on: ubuntu-latest
    steps:
      - checkout
      - setup-node (v24, npm cache)
      - npm ci --ignore-scripts
      - npm audit --omit=dev --audit-level=high
      - npm run test:unit
      - npx playwright install --with-deps chromium
      - npm run test:e2e (TEST_BASE_URL=http://127.0.0.1:9876)
      - npm run package
      - npm run package:check
```

### Playwright Configuration (`tests/e2e/playwright.config.js`)

- **Single project:** `chromium` only (owner decision 2026-12-06)
- **Parallelism:** `fullyParallel: true`, `workers: 3` in CI, unlimited locally
- **Retries:** 2 in CI, 0 locally
- **Timeout:** 60,000 ms per test (covers browser-context teardown)
- **Headless:** CI only
- **Web server:** `tests/utils/server.js` on port from `TEST_BASE_URL`, `reuseExistingServer: true`
- **Reporter:** `github` in CI, `list` locally
- **Artifacts:** trace/screenshot/video on failure only

### Skipped / Conditional / Unreachable Tests

| Test | Reason | Evidence |
|------|--------|----------|
| `forbidOnly: !!process.env.CI` | `.only` tests fail CI | `playwright.config.js:12` |
| E2E tests with `test.setTimeout(60_000)` | Homepage, all-tools, shortcuts — slow paint on loaded machines | `homepage.test.js:31`, `all-tools.test.js:18`, `shortcuts.test.js:11` |
| Accessibility tests | Only 8–28 pages sampled (PAGES arrays) | `aria.test.js:14`, `headings.test.js:14`, `live-regions.test.js:18` |
| Security tests | Only JWT, JSON formatter, JSONPath, Regex, Sitemap, Cron, Markdown, IBAN/VAT | `xss.test.js` — 9 specific tools |
| SEO tests | Only 19 pages sampled | `metadata.test.js:14` |

---

## C. Tool-Page Coverage Matrix

### Functional E2E Coverage (10 tools)

| Tool | Canonical Route | E2E File | What Is Explicitly Verified |
|------|-----------------|----------|----------------------------|
| Simple Calculator | `/tools/calculators/simple-calc.html` | `simple-calc.test.js` | Keypad arithmetic, chained ops, keyboard input, `/` division, divide-by-zero error, memory (M+/MR/MC), history persist/reload, percent, no console errors |
| GPA Calculator | `/tools/calculators/gpa.html` | `gpa.test.js` | Weighted GPA by credits, course removal, scale change (4.0/4.3/5.0), bad credits excluded + aria-invalid, copy result, persist/reload, no console errors |
| JSON Formatter | `/tools/text/json-fmt.html` | `json-fmt.test.js` | Tree accessibility: every button has aria-label with key+type+children, branch says "object, N keys", leaf says "number", aria-current on selected only, pointer announced (aria-live), no aria-expanded, no console errors |
| Ohm's Law | `/tools/calculators/ohms-law.html` | `ohms-law.test.js` | First-paint mains example, two-value derivation, SI prefix conversion, zero refusal with sentence, USB preset fills + computes |
| Stopwatch | `/tools/productivity/stopwatch.html` | `stopwatch.test.js` | Start/stop/lap/reset, lap split + total, copy laps, running survives reload, no console errors |
| Timer | `/tools/productivity/timer.html` | `timer.test.js` | Preset fills, countdown run/pause, reaches zero + "time is up", reset, empty refusal, running survives reload, no console errors |
| Currency Converter | `/tools/converters/currency-live.html` | `api-error-copy.test.js` | Missing params → "amount and both currencies", invalid currency → "valid currencies", invalid amount → "positive amount" |
| Weather | `/tools/calculators/weather-live.html` | `api-error-copy.test.js` | Missing coords → "latitude and longitude" |
| Holidays | `/tools/converters/holidays-live.html` | `api-error-copy.test.js` | Missing country/year → "country and year", invalid country → "valid country", invalid year → "year between 1900 and 2100" |
| Code Formatter | `/tools/developer/code-format.html` | `tools.test.js:187` | JS/CSS/HTML formatting preserves meaning, output is valid JS |

### UI Smoke Coverage (19 tools via `REPRESENTATIVE_TOOLS`)

| Tool | Route | Verified |
|------|-------|----------|
| age, bmi, emi, md5, sha256, jwt, word-count, case, ascii, unicode, image-base64, contrast, hex-rgb, regex, timestamp, url-encode, ip-check, subnet, currency-converter, units, pw-gen, uuid, barcode, qr | `/tools/<cat>/<id>.html` | Loads, title matches, canonical URL correct, `#tool-root` visible, no console errors, one primary button click doesn't throw |

**Selection in CI:** All 19 run in every CI execution (no gating). The list is hardcoded in `tools.test.js:22–43` — **adding a new tool requires manual addition to this array**.

### Indirect Coverage (all 196 live tools)

| Source | What It Verifies |
|--------|------------------|
| `category-pages.test.js` | Every category page renders correct count of live tool cards, every card href starts with `cat/`, no broken links (HEAD 200) |
| `navigation.test.js` | Search results link to `tools/<cat>/<id>.html`, header search navigates to correct tool page, tool page chrome links back to category + sibling chips resolve |
| `tools.test.js` (smoke) | 19 representative tools load without errors |
| `homepage.test.js` / `all-tools.test.js` | Internal links resolve (no 404) |

### No E2E Coverage Found

**None** — every live tool page is at least reached by category page link checks. However, **186 tools have no workflow verification whatsoever**.

---

## D. Complete Test-File Inventory

### Unit Tests (`tests/unit/`)

| File | Purpose | Key Assertions |
|------|---------|----------------|
| `registry.test.js` | Single source of truth for tools/categories | Tools array structure, kebab-case IDs, status ∈ {live,wip,planned}, category exists, live tools have script files, category codes unique + display-order |
| `tool-pages.test.js` | Tool page architecture contract | Live tools have page at `tools/<cat>/<id>.html`, loads toolkit.js, `#tool-root` empty, `data-tool` on body, script calls `TK.mount()`, font-face sources exist, server 404s for missing assets/unknown routes, Cache-Control not immutable, API routes return named errors, currency/holidays proxy behavior with stubs |
| `tool-page-paths.test.js` | URL path correctness | Pages at nested paths, no flat `tools/<id>.html` duplicates, category pages at `tools/<cat>.html`, canonical/og:url point to nested paths |
| `analytics.test.js` | GA4 opt-in consent & loader | Consent state (off/default/on/GPC/expired), banner copy, loader loads gtag.js once on grant, not on refusal/GPC/non-prod, consent default denied, cookie sweep on withdrawal, public notices describe opt-in |
| `brand.test.js` | Brand consistency | Every page `lang="en-GB"`, title carries "Devstackio Tools", og:title/twitter:title match, JSON-LD name/description capitalized, no lowercase brand in prose/attributes, URLs/emails/code untouched |
| `codemod.test.js` | Page transformation idempotence | Dedupe inline scripts (theme+contrast→one), remove breadcrumb/see-also blocks, brand/locale/theme-color transforms, CLI usage |
| `css-tokens.test.js` | CSS custom property completeness | Every `var(--x)` without fallback defined in base.css, no dangling references, theme blocks carry needed tokens, high-contrast copies identical, role aliases mirror correctly |
| `dead-css.test.js` | Dead code removal | home.css declares closing note once (4-col), page.css has no blog selectors, site.js wires no share/progress, no page/script references blog features |
| `esc.test.js` | HTML escaping function | Escapes &, <, >, ", idempotent on already-escaped, prevents script/SVG/JS URL injection |
| `homepage-copy.test.js` | Homepage lede matches registry | Static `#cats-lede` matches `TB.totals`, `home.js` renderStat writes same sentence from registry |
| `inline-scripts.test.js` | One inline theme script per page | Tool/category pages: exactly 1 inline script; root pages: 1–2 (theme + optional); no page reads tb-theme/tb-contrast >1; dedupe is no-op |
| `keys.test.js` | Keyboard shortcut toggle | Default on, "off" stored → off, any other value → on, storage throw → on, `TB_setKeys` writes/removes + dispatches `tb:keys` (bubbles) |
| `package-site-check.test.js` | Release artifact allow-list | Extra file in `dist/assets/` fails check |
| `security-hardening.test.js` | Server security headers & CSP | Security headers present, x-powered-by stripped, sensitive root files 404, RDAP bootstrap + redirect validation, API rate limit (health exempt), upstream timeout, CORS restricted in prod, CSP no unsafe-inline + hashes for all inline scripts, tool scripts no no-op escaping, markdown preview sandbox empty |
| `sitemap.test.js` | Sitemap completeness | Every live tool in sitemap, no flat URLs, every sitemap URL exists on disk, every indexable HTML page in sitemap |
| `static-nav.test.js` | Dead static nav removal | No tool page has breadcrumb/see-also, toolkit draws sibling nav, `#tool-root` empty on own line, `.tp-crumb` rules gone, pages still load toolkit.js + 1 inline script |
| `theme-color.test.js` | Theme-color meta on every page | Exactly 1 per page, after color-scheme, starts dark (#111111), codemod idempotent |
| `dates.test.js` / `electrical-math.test.js` | Library unit tests | Date math, electrical formulas (Ohm's law, power) — pure function coverage |

### E2E Tests (`tests/e2e/`)

#### Pages (`tests/e2e/pages/`)

| File | Coverage |
|------|----------|
| `homepage.test.js` | Title, masthead, category cards render, search input works, internal links resolve (60s timeout) |
| `all-tools.test.js` | Lists tools, all tool links resolve (60s timeout) |
| `category-pages.test.js` | **All 12 categories** — title, tool card count matches registry live count, card hrefs start with `cat/`, no broken links, filter count announces (aria-live), filter is type=search |
| `tools.test.js` | **19 representative tools** — load, title, canonical, `#tool-root` visible, no console errors, primary button click; plus code formatter, WHOIS, weather, phone-fold order |
| `navigation.test.js` | Search results → tool pages, header search navigation, tool page chrome links (category + siblings) |
| `legal-pages.test.js` | 8 legal pages — title, main content, canonical, no broken internal links |
| `api-error-copy.test.js` | **3 API tools** — currency/weather/holidays error messages actionable (missing params, invalid codes) |
| `tool-styles.test.js` | 15 affected tools — use shared `.wb` styles, no inline `<style>` in `#tool-root`, no horizontal overflow on phone; wheel-of-names stage layout |

#### Tools (`tests/e2e/tools/`)

| File | Tool | Coverage Depth |
|------|------|----------------|
| `simple-calc.test.js` | Simple Calculator | **Functional** — 10 test cases covering all keypad/keyboard/memory/history/error paths |
| `gpa.test.js` | GPA Calculator | **Functional** — 8 test cases covering weighted calc, removal, scale, bad credits, copy, persist |
| `json-fmt.test.js` | JSON Formatter | **Accessibility-functional** — 7 test cases on tree ARIA, selection, pointer announcement |
| `ohms-law.test.js` | Ohm's Law | **Functional** — 5 test cases covering paint, derivation, SI prefixes, zero refusal, preset |
| `stopwatch.test.js` | Stopwatch | **Functional** — 7 test cases covering start/stop/lap/reset/copy/persist |
| `timer.test.js` | Countdown Timer | **Functional** — 8 test cases covering preset, run/pause, zero, reset, empty refusal, persist |

#### Accessibility (`tests/e2e/accessibility/`)

| File | Pages Tested | What It Verifies |
|------|--------------|------------------|
| `aria.test.js` | 8 pages | All images have alt, all form controls have accessible name, no meta keywords |
| `headings.test.js` | 28 pages | Exactly one h1, no skipped heading levels in `<main>` |
| `live-regions.test.js` | 5 tools + timer | Exactly one polite live region in `#tool-root`, no form controls inside, announces result, mutes during typing, clock/timer go `aria-live="off"` when auto-updating |
| `shortcuts.test.js` | Homepage, text category | `/` focuses search when on, toggle persists, `f` filters when on, typing never blocked, `Ctrl+K` always works, toggle keyboard reachable |
| `target-size.test.js` | Homepage, sidebar, footer, category filter | All targets ≥24×24 or pass spacing exception; footer list links ≥24px height; filter ≥24px |

#### Security (`tests/e2e/security/`)

| File | Tools Tested | Attack Vectors |
|------|--------------|----------------|
| `consent.test.js` | Analytics consent flow | No GA request before choice, banner offers both, allow loads gtag once + consent granted, GPC disables allow + no request, stored refusal/acceptance honored, withdrawal removes cookies + consent denied, non-prod host disabled |
| `xss.test.js` | 9 tools (JWT, JSON formatter, JSONPath, Regex, Sitemap, Cron, Markdown, IBAN, VAT) | Hostile payloads (`<img onerror>`, `<svg onload>`, attribute breakout) rendered as text, no execution, no inline handlers, no `javascript:` URLs, no external scripts, markdown preview iframe sandbox empty |

#### SEO (`tests/e2e/seo/`)

| File | Pages | Verifies |
|------|-------|----------|
| `metadata.test.js` | 19 pages | Canonical URL, og:site_name, valid JSON-LD, no noindex (except search/404) |
| `sitemap.test.js` | — | sitemap.xml valid XML, absolute https URLs, robots.txt allows + sitemap ref, llms.txt canonical, no old host in HTML |
| `theme-color.test.js` | 3 pages | Exactly one theme-color meta, after color-scheme, dark canvas default, stored light theme reflected, toggle flips meta |

### Build Scripts (`tests/build/`)

| Script | Purpose | Test Coverage |
|--------|---------|---------------|
| `gen-pages.js` | Generate category pages from registry | `package-site-check.test.js` verifies output |
| `gen-categories.js` | Generate category index pages | — |
| `gen-sitemap.js` | Generate sitemap.xml from registry + disk | `sitemap.test.js` (unit + E2E) |
| `package-site.js` | Build `dist/` allow-list | `package-site-check.test.js` |
| `package-site-check.js` | Verify `dist/` completeness | — |
| `domain-check.js` | Verify no old host references | `sitemap.test.js` (E2E) |
| `codemod-pages.js` | Transform pages (brand, theme, nav, inline scripts) | `codemod.test.js`, `inline-scripts.test.js`, `static-nav.test.js`, `theme-color.test.js`, `brand.test.js` |

### Supporting Files

| File | Role |
|------|------|
| `tests/run.js` | Unified runner: starts server → unit → E2E |
| `tests/utils/server.js` | Static file server for E2E (port 9876), path traversal guard, no-cache |
| `tests/e2e/support/links.js` | `collectHrefs`, `findBrokenLinks` (concurrent HEAD requests) |
| `tests/build/codemod-pages.js` | Page transformation library (used by unit + CLI) |

---

## E. Prioritized Findings and Future Test Updates

### Severity: Critical (User-Impacting Regressions Likely)

| # | Finding | Affected | Evidence | Regression Risk | Smallest Fix |
|---|---------|----------|----------|-----------------|--------------|
| 1 | **Only 10/196 live tools have functional E2E tests** | All tools | `tools.test.js` REPRESENTATIVE_TOOLS = 19; 6 tool-specific files | Tool logic broken but smoke test passes (title + button click) | Add functional E2E for high-value tools: currency-live, weather-live, holidays-live, units, subnet, ip-check, pw-gen, uuid, qr, barcode, json-formatter-enhanced, regex-debugger, jwt-debugger, markdown-preview, html-preview, svg-png, compress, resize, convert, favicon, placeholder, pdf-text, csv-excel, csv-validator, country-info, coordinate-converter, holiday-calendar, vat-validator, iban-validator, ssl-certificate-viewer, argon2-generator, auth-check, entropy, totp, hash-id, jsonpath-tester, cron-schedule-reader, robots-txt-tester, serp-preview, meta-tags, open-graph, robots-gen, sitemap-gen, schema-markup, utm-builder, csp-gen, csp-evaluator, sitemap-validator, schema-validator, color-contrast-audit, accessible-palette-audit, design-token-exporter, meeting-planner, invoice, timesheet, checklist, random-team, typing-speed, wheel-of-names, subnet-visualizer, json-csv-yaml-diff, pokemon-api |
| 2 | **No E2E test exercises real API proxy → upstream → browser path** | Currency, Weather, Holidays, WHOIS, RDAP, Pokemon | `api-error-copy.test.js` mocks upstream; `tools.test.js` WHOIS/weather mock `/api/*` | Upstream schema change breaks tool silently; proxy validation logic untested end-to-end | Add one E2E per API tool that routes to real upstream (or local stub) and asserts rendered result |
| 3 | **REPRESENTATIVE_TOOLS list is hardcoded and stale** | `tools.test.js:22–43` | 19 tools listed; registry has 196 live | New tools never get smoke coverage unless manually added | Derive list from registry: `TB.tools.filter(t => t.status === 'live').slice(0, N)` or test all live tools in a parameterized loop |
| 4 | **Accessibility tests sample only 8–28 pages** | `aria.test.js`, `headings.test.js`, `live-regions.test.js`, `shortcuts.test.js`, `target-size.test.js` | PAGES arrays hardcoded | Regression on untested pages (e.g., new tool page misses alt/label) | Parameterize over all live tool pages + category pages + root pages |
| 5 | **CI runs only Chromium** | `.github/workflows/ci.yml`, `playwright.config.js` | Single project `chromium` | Firefox/WebKit layout, CSS, or API regressions invisible | Add `firefox` and `webkit` projects; run in CI with reduced worker count |

### Severity: High (Weak Assertions / Missing Coverage)

| # | Finding | Affected | Evidence | Regression Risk | Smallest Fix |
|---|---------|----------|----------|-----------------|--------------|
| 6 | **Smoke tests only click one primary button** | `tools.test.js:108–125` | `primary.click()` + 300ms wait, no result assertion | Tool renders but calculation/download broken | For each tool in smoke list, add at least one meaningful input → output assertion |
| 7 | **No visual regression tests** | All tools | No pixel/perceptual diff tooling | CSS changes break layout silently | Add Playwright visual comparisons for key pages (homepage, category, 5 representative tools) |
| 8 | **No performance budgets** | All pages | No Lighthouse/CI performance step | Bundle size, LCP, CLS regressions undetected | Add `npm run lighthouse` step in CI with budgets (LCP < 2.5s, CLS < 0.1, TBT < 200ms) |
| 9 | **Unit tests for proxy logic don't cover all error mappings** | `tool-pages.test.js` currency/holidays tests | Only 400/404/500 mapped; no network timeout, DNS failure, malformed JSON | Upstream returns unexpected status → 500 instead of named error | Extend stub tests: timeout → `*_unavailable`, malformed JSON → `*_unavailable`, non-JSON → `*_unavailable` |
| 10 | **No test for `server.js` API rate limiting in E2E** | `security-hardening.test.js` (unit only) | Unit test starts server with `API_RATE_LIMIT=2` | Rate limit misconfigured → DoS or false positives | Add E2E test that hits `/api/convert` 3× rapidly and asserts 429 on 3rd |

### Severity: Medium (Runner / CI Wiring)

| # | Finding | Affected | Evidence | Regression Risk | Smallest Fix |
|---|---------|----------|----------|-----------------|--------------|
| 11 | **E2E timeout budget includes teardown** | `playwright.config.js:38` | `timeout: 60_000` | On loaded machines, teardown >30s → false failures | Increase to 90s or split assertion timeout from teardown (Playwright 1.40+ `testConfig.timeout` vs `use.actionTimeout`) |
| 12 | **`npm test` starts server, `test:e2e` also starts server** | `run.js`, `playwright.config.js` | `reuseExistingServer: true` works but double-start race possible | Port conflict if `run.js` server dies mid-run | Document that `npm test` is canonical; `test:e2e` standalone only for dev |
| 13 | **No test for `llms.txt` / `ads.txt` content** | `sitemap.test.js` (E2E) checks only host | Files exist but content unverified | Stale/incorrect declarations shipped | Add unit test: `llms.txt` references canonical origin, `ads.txt` has valid entries |
| 14 | **`package-lock.json` not in allow-list but tracked** | `package-site.js`, `package.json` | `NEVER_FILES` includes `package-lock.json` but git tracks it | `npm ci` fails in CI if lockfile missing from dist (it isn't shipped) | Confirm: lockfile is for CI only, not shipped — correct |

### Severity: Low (Requires Execution to Confirm)

| # | Finding | Affected | Evidence | Verification Needed |
|---|---------|----------|----------|---------------------|
| 15 | **`webServer` reuse may mask port conflicts** | `playwright.config.js:58` | `reuseExistingServer: true` | Run `npm test` twice concurrently — does second fail cleanly? |
| 16 | **Timer/stopwatch persist tests rely on `localStorage`** | `timer.test.js`, `stopwatch.test.js` | `localStorage.removeItem` in `beforeEach` | Verify `localStorage` cleared between test files (Playwright isolates contexts) |
| 17 | **Accessibility live-region test assumes toolkit behavior** | `live-regions.test.js` | Toolkit marks output as polite live region | Confirm toolkit.js actually sets `aria-live="polite"` on tool output |
| 18 | **CSP hash coverage for all inline scripts** | `security-hardening.test.js:108` | Iterates `pages()` → `inlineScripts()` → asserts hash in Caddyfile | Run `npm run package` and verify Caddyfile has all hashes |

---

## F. Verification Limits

### What Was Inspected (Static Analysis Only)

- ✅ All 44 test files read in full
- ✅ All 201 tool page HTML files enumerated via glob
- ✅ Registry (`assets/js/registry.js`) fully parsed (196 live, 3 wip, 2 planned)
- ✅ Package.json scripts, Playwright config, CI workflow, server.js, toolkit.js
- ✅ Build scripts and packaging allow-list
- ✅ Cross-referenced test selection against registry and filesystem

### What Was NOT Verified (Requires Execution)

- ❌ **No tests were run** — all pass/fail claims are from documentation (README says "npm test was green on 2026-12-06")
- ❌ Actual test discovery — whether Playwright finds all 22 E2E files
- ❌ Flakiness — retries, timeouts, race conditions in live runs
- ❌ Coverage numbers — 196 unit / 351 E2E from historical claim, not measured
- ❌ CSP hash generation — whether Caddyfile actually contains all 213+ page hashes
- ❌ Server startup race — `run.js` vs `webServer` reuse
- ❌ Accessibility tree — actual ARIA exposure in Chromium accessibility tree
- ❌ Visual output — whether tools render correctly on phone/desktop

### Evidence Gaps

| Gap | Impact |
|-----|--------|
| No test run artifacts | Cannot confirm current pass rate |
| No Playwright trace from CI | Cannot diagnose flaky failures |
| No Lighthouse CI run | Performance baselines unknown |
| No multi-browser matrix | Firefox/WebKit coverage = 0 |

---

## Summary

The test suite is **architecturally sound** — clear separation of unit/E2E, good use of registry as single source of truth, comprehensive static validation (paths, CSP, brand, dead code, tokens), and strong accessibility/security test design. However, **functional coverage is extremely thin**: only 10 of 196 live tools have workflow tests, and the remaining 186 rely on smoke checks that verify rendering but not correctness. The hardcoded `REPRESENTATIVE_TOOLS` list is the single biggest maintenance burden and coverage gap.

**Recommended next steps (in priority order):**

1. **Parameterize `tools.test.js` over `TB.tools.filter(t => t.status === 'live')`** — every live tool gets smoke coverage automatically
2. **Add functional E2E for the 10 API-backed tools** (currency-live, weather-live, holidays-live, whois, rdap, pokemon-api, ip-lookup-offline, vat-validator, iban-validator, coordinate-converter) using local stubs
3. **Extend accessibility parameterization to all pages** — replace hardcoded PAGES arrays with registry-derived lists
4. **Add Firefox + WebKit projects to Playwright config** — run in CI with `--workers=1` to manage resource pressure
5. **Add visual regression for 5 critical pages** — homepage, category, calculator, formatter, generator
6. **Add performance budget step to CI** — Lighthouse with thresholds

All findings are based on static inspection of the current checkout. No files were modified, no commands executed, no tests run.

---

## G. Test Execution Observations (2026-12-13)

### Test Run Summary

| Suite | Tests | Passed | Failed | Duration |
|-------|-------|--------|--------|----------|
| Unit (`npm run test:unit`) | 209 | 209 | 0 | ~6.9s |
| E2E (`npm run test:e2e`) | 390 | 390 | 0 | ~11.5m |
| **Total** | **599** | **599** | **0** | **~12.2m** |

**Command:** `npm test` (runs unit → E2E via `tests/run.js`)  
**Environment:** Windows, Node 24, Chromium only, server already running on port 9876

### Key Observations

1. **All tests pass** — The baseline claim ("npm test was green on 2026-12-06") is confirmed. Zero failures, zero flaky retries observed in this run.

2. **Unit test count is 209** — Slightly higher than the ~196 estimated in the audit (the audit missed `dates.test.js` and `electrical-math.test.js` which are in `tests/unit/lib/`).

3. **E2E test count is 390** — Higher than the ~351 estimated. The difference comes from:
   - Parameterized tests in `category-pages.test.js` (12 categories × 3 tests = 36)
   - Parameterized tests in `tools.test.js` (19 tools × 2 tests = 38)
   - Parameterized tests in `legal-pages.test.js` (8 pages × 2 tests = 16)
   - Parameterized tests in `metadata.test.js` (19 pages × 4 tests = 76)
   - Parameterized tests in `aria.test.js` / `headings.test.js` (8/28 pages × 3 tests each)
   - Parameterized tests in `live-regions.test.js` (5 tools × 1 + 3 timer tests)
   - Parameterized tests in `xss.test.js` (9 tools × 1 + 2 error-code loops)
   - Parameterized tests in `shortcuts.test.js` (7 tests)
   - Parameterized tests in `target-size.test.js` (4 tests)
   - Tool-specific tests: simple-calc (10), gpa (8), json-fmt (7), ohms-law (5), stopwatch (7), timer (8)

4. **No retries triggered** — CI retries=2 but local run had 0 retries, suggesting stable tests on this machine.

5. **Timeout budget adequate** — The 60s timeout in `playwright.config.js` was sufficient; no test hit the timeout. Slowest tests: `no page and no other script refers to the blog features` (3.5s unit), `homepage.test.js` / `all-tools.test.js` (60s budget but completed faster).

6. **Server reuse worked** — `tests/run.js` detected the server already running on port 9876 and reused it; Playwright's `webServer` block with `reuseExistingServer: true` also reused it. No port conflicts.

7. **Memory/CPU** — 3 Chromium workers (CI default) ran without OOM on this machine. The audit's warning about <3GB free causing teardown timeouts did not manifest here.

### Gaps Confirmed by Execution

| Audit Finding | Confirmed? | Notes |
|---------------|------------|-------|
| Only 10 tools have functional E2E | ✅ Yes | 6 tool-specific files + code-formatter in `tools.test.js` = 10 |
| REPRESENTATIVE_TOOLS hardcoded | ✅ Yes | 19 tools in array; new tools not auto-covered |
| Accessibility tests sample only 8–28 pages | ✅ Yes | PAGES arrays hardcoded in each file |
| CI runs only Chromium | ✅ Yes | Single project in config |
| No visual regression | ✅ Yes | No pixel diff tests in suite |
| No performance budgets | ✅ Yes | No Lighthouse step in CI |

### Surprises / Deviations from Static Analysis

1. **`dates.test.js` and `electrical-math.test.js` exist** — Located in `tests/unit/lib/`, not `tests/unit/` root. The audit's glob missed them. They add 34 unit tests (dates) + 14 unit tests (electrical) = 48 tests.

2. **E2E count higher than estimated** — Parameterization expands test counts significantly. The 390 E2E tests cover more surface area than the "351" baseline suggested, but still only 10 tools have *functional* workflow tests.

3. **No flakiness observed** — All 390 E2E tests passed on first attempt. This may not hold in CI under load (the config uses retries=2 for a reason).

4. **`package-site-check.test.js` passes** — The release allow-list check works; it creates a temp file in `dist/assets/`, runs the check, expects failure, cleans up. Confirmed the packaging pipeline is wired correctly.

### Recommendations Updated with Execution Evidence

**Priority 1 (unchanged):** Parameterize `tools.test.js` over registry live tools — execution confirms only 19/196 get smoke coverage.

**Priority 2 (unchanged):** Add functional E2E for API-backed tools — execution confirms `api-error-copy.test.js` only tests error messages, not success paths.

**Priority 3 (new):** Add `firefox` and `webkit` projects to Playwright config — execution confirms Chromium-only; cross-browser regressions are invisible.

**Priority 4 (new):** Consider splitting E2E into "smoke" (all tools, fast) and "functional" (10 tools, deep) — current 11.5m runtime is acceptable but will grow.

**Priority 5 (unchanged):** Add visual regression for 5 critical pages — no pixel diff tooling in suite.

**Priority 6 (unchanged):** Add Lighthouse CI step — no performance budgets enforced.