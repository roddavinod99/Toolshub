# DevstackIO Website Upgrade Plan: Organic Traffic and $500/Month in Ad Revenue

**Repository:** `C:\Users\Vinod\Desktop\Project\newtool2`
**Status:** Draft for review
**Scope:** Tool quality, organic search, advertising readiness, frontend and backend upgrades
**Assessment date:** Wed Dec 16 2026

---

## 1. Overview

**Goal: earn $500 per month in gross advertising revenue while keeping tools free and easy to use.** Start by measuring search demand, improving the most promising tools and testing advertising on a small group of pages. Keep the current static site as the baseline. A framework migration is a separate decision, not a prerequisite for revenue.

### 1.1 How much traffic is needed?

Google defines [Page RPM](https://support.google.com/adsense/answer/112030) as estimated earnings per 1,000 pageviews. Use the same reporting period, currency and set of pages for both figures.

```text
Estimated monthly earnings = monthly pageviews × Page RPM / 1,000
Required monthly pageviews = round up(500 × 1,000 / Page RPM)
```

| Assumed Page RPM (USD) | Monthly pageviews for $500 | Daily average, rounded up (30 days) |
|---:|---:|---:|
| $1 | 500,000 | 16,667 |
| $2 | 250,000 | 8,334 |
| $3 | 166,667 | 5,556 |
| $5 | 100,000 | 3,334 |
| $8 | 62,500 | 2,084 |
| $10 | 50,000 | 1,667 |
| $15 | 33,334 | 1,112 |
| $20 | 25,000 | 834 |

**Planning example:** 150,000 monthly site pageviews at an effective sitewide RPM of $3.34 would yield $501 before expenses. At 1.5 pages per visit, that is about 3,334 visits per day. These are assumptions, not measured rates or a forecast. Geography, device, season, consent and ad coverage affect earnings.

For a limited rollout, calculate effective sitewide RPM as `1,000 × earnings / all site pageviews`, including ad-free pages. For example, 50,000 AdSense pageviews at $5 Page RPM yield $250, even if the site records 100,000 total pageviews. Track differences between analytics and publisher counts. Search clicks, visits, pageviews and ad impressions are distinct metrics.

### 1.2 Six-month working targets

Use the following milestones to plan work. Replace them after collecting the baseline. The revenue column assumes a **$5 effective sitewide RPM** for illustration; budget zero ad income until approval and serving are confirmed.

| Month | Main work | Monthly site pageviews | Illustrative gross revenue |
|---|---|---:|---:|
| 1 | Establish search baseline, verify indexing and prepare for publisher review | 5,000 | $25 |
| 2 | Improve the first 20 tools in small batches; evaluate the frontend pilot | 15,000 | $75 |
| 3 | Publish original guides answering questions found in search data | 30,000 | $150 |
| 4 | Expand successful topics and evaluate ad placements if approved | 50,000 | $250 |
| 5 | Improve pages with impressions but few clicks; measure repeat usage | 75,000 | $375 |
| 6 | Expand proven pages and recalculate the traffic gap at measured RPM | 100,000 | $500 |

Suggested effort split: 40% tool quality and original content, 25% organic discovery, 20% frontend and backend engineering, 15% ads, analytics and revenue measurement. Revisit monthly. At $3.34 effective RPM, 100,000 pageviews produce only $334; the higher traffic target still applies.

### 1.3 Existing platform

DevstackIO is a hybrid static + API server of free browser tools (calculators, converters, networking, security, text, image, developer, color, generators). Static HTML/CSS/JS is served by `server.js`, which also proxies public API calls through `/api/*`. Marketing/legal pages live at the repo root; each tool page lives at `tools/<category>/<id>.html`; shared JS/CSS live in `assets/js` and `assets/css`; API routes live in `server.js`.

This document captures:
- The current state assessment (frontend, backend, performance, deployment).
- Official source/documentation links.
- A detailed, step-by-step upgrade process for the frontend and backend.

---

## 2. Current State Assessment

### 2.1 Technology stack

| Layer | Current technology | Notes |
|---|---|---|
| Frontend | HTML, CSS, Vanilla JavaScript | Shared runtime in `assets/js/toolkit.js` owns page chrome. |
| Backend | Node.js + Express | `server.js` hosts API proxy, image conversion, RDAP, PDF signatures. |
| Reverse proxy | Caddy | `deploy/Caddyfile`; terminates TLS, forwards `/api/*` to `127.0.0.1:9876`. |
| Edge / cache | Cloudflare | Caches pages; bot-challenges live traffic. |
| CI / CD | GitHub Actions | `ci.yml`, `deploy.yml`; Node 24 / Node 26 matrix. |
| Packaging | `npm run package` | Allow-list based; builds `dist/` from repo root. |
| Tests | `node:test` + Playwright | Unit + E2E (Chromium only); `npm run qa`. |
| Runtime | Node >=24 | `engines` in `package.json`; Node 20 EOL April 2026. |

### 2.2 Live performance measurements

PageSpeed Insights (mobile simulation) was run against the public site:

| Page | Performance | FCP | LCP | CLS | TBT |
|---|---:|---:|---:|---:|---:|
| Homepage | 🟢 100/100 | 1.1s | 1.1s | 0.009 | 0ms |
| Web tools category | 🟢 100/100 | 1.1s | 1.1s | 0.014 | 0ms |
| PDF Signature | 🟢 100/100 | — | — | — | — |
| Live Currency | 🟢 100/100 | — | — | — | — |
| JSON Formatter | 🟢 100/100 | — | — | — | — |

Real-user Core Web Vitals (CrUX) could not be confirmed because the CrUX API returned `403 Permission denied`.

### 2.3 Key findings

- **Strengths:** Excellent lab performance scores, shared toolkit contract, allow-list packaging, existing CSP/rubust Caddy config, rate limiting, input validation, graceful shutdown, existing CI (lint, format, audit, unit, E2E, package check).
- **Areas to improve:**
  - `server.js` exceeds ~1,160 lines and mixes API proxying with image processing, RDAP, and PDF signature verification.
  - Upstream timeout in `server.js:35-40` is cleared when headers resolve, before the response body finishes; a stalled body is not covered by the existing timeout test.
  - Conflicting messaging in `tools/gov/pdf-signature.html` (line 59 says file is posted to server; line 69 says "runs entirely in your browser"); this generic wording appears across 186 pages.
  - Search already shares ranking between the dropdown and results page. Evaluate typo handling, favourites, recents and task-specific links beyond the toolkit's existing sibling links.
  - Real-user performance, current traffic, publisher approval and actual RPM remain unverified.

### 2.4 Advertising readiness at assessment

| Evidence | Required action before launch |
|---|---|
| `index.html` promises “no ads”; `about.html` and `privacy.html` say advertising is disabled | Review all public claims. Coordinate the wording with the actual launch and rollback state. |
| The [public ads.txt](https://www.devstackio.com/ads.txt) and repository copy contain a commented example | Use the account's authorized seller record when available. A placeholder does not establish account status. |
| `assets/js/consent.js` covers analytics only | Separate advertising choices from analytics; test refusal and withdrawal. |
| `deploy/Caddyfile` has a policy for a site without advertising | Test the strict CSP design in Phase 4 before serving ad scripts. |
| All 202 sampled tool files contained an H1, a static explanation and a `noscript` block | Review usefulness and accuracy individually. Presence alone does not prove indexing or content quality. |

### 2.5 Architecture options and decision

| Option | Benefit | Cost and decision |
|---|---|---|
| A. Keep generated HTML, shared CSS and JavaScript | Preserves current tool URLs, lightweight pages and packaging | **Default.** Improve the generator and shared toolkit first. Measure how much work repeated content changes require. |
| B. Pilot Astro with optional TypeScript | Static templates and structured guides with selective interactivity | **Evaluate on three pages** after dependency approval. Migration adds build and deployment work; adopt only if it improves publishing without regressions. |
| C. Full application framework such as Next.js | Could support future account dashboards or saved projects | Defer until those features have demonstrated demand. Ad revenue alone does not justify a rewrite. |

Keep Cloudflare → Caddy → static pages and `/api/*` → Node.js as the deployment model. Evaluate Express 5 separately. Introduce persistent storage only for a demonstrated data requirement.

---

## 3. Official Sources and Documentation

All links below point to official project documentation. Use these as the authoritative reference when implementing each part of the upgrade.

### 3.1 Core platform (Node.js / backend)

| Source | URL | Purpose |
|---|---|---|
| Node.js official website | https://nodejs.org/ | Runtime download, LTS schedule, security policy. |
| Node.js API reference (v24) | https://nodejs.org/docs/latest-v24.x/api/ | `http`, `fs`, `crypto`, `stream`, `child_process`, `test` module docs. |
| Node.js test runner | https://nodejs.org/docs/latest-v24.x/api/test.html | Built-in `node:test` used by `npm run test:unit`. |
| Express.js official guide | https://expressjs.com/en/guide/routing.html | Routing, middleware, error handling patterns. |
| Express.js API reference | https://expressjs.com/en/api.html | `app`, `req`, `res`, `Router`, static serving. |
| Caddy official documentation | https://caddyserver.com/docs/ | Reverse proxy, TLS, `file_server`, `encode`, header/caching directives. |
| GitHub Actions documentation | https://docs.github.com/en/actions | CI/CD workflows, `webServer`, caching, artifact upload. |
| Playwright official documentation | https://playwright.dev/ | E2E browser testing, configuration, webServer reuse. |
| @lhci CLI documentation | https://github.com/GoogleChrome/lighthouse-ci | Lighthouse CI for performance regression tracking. |

### 3.2 Frontend / web standards

| Source | URL | Purpose |
|---|---|---|
| MDN Web Docs | https://developer.mozilla.org/en-US/docs/Web | HTML, CSS, JavaScript, Web API reference and browser compatibility. |
| Web.dev Core Web Vitals | https://web.dev/vitals/ | LCP, INP, CLS definitions and thresholds. |
| Core Web Vitals thresholds | https://web.dev/articles/defining-core-web-vitals-thresholds/ | Recommended 75th-percentile targets. |
| Optimize LCP | https://web.dev/articles/optimize-lcp/ | Loading performance guidance. |
| Optimize INP | https://web.dev/articles/optimize-inp/ | Interactivity guidance. |
| Optimize CLS | https://web.dev/articles/optimize-cls/ | Visual stability guidance. |
| Lighthouse | https://developer.chrome.com/docs/lighthouse/ | Lab audit for performance, accessibility, SEO, best practices. |
| PageSpeed Insights | https://pagespeed.web.dev/ | Public URL performance analysis. |
| Chrome Extensions API | https://developer.chrome.com/docs/extensions/reference/api | `chrome.storage`, `runtime`, `scripting`, `tabs`, `alarms`. |
| web-vitals library | https://github.com/GoogleChrome/web-vitals | JavaScript RUM measurement of Core Web Vitals. |

### 3.3 Public APIs and data

| Source | URL | Purpose |
|---|---|---|
| Public APIs directory | https://github.com/public-apis/public-apis.git | Curated public APIs for integration into tools. |

### 3.4 Project references (inside repository)

| File | Location | Purpose |
|---|---|---|
| Upgrade methodology | `upgrade.md` | Tool upgrade research/build phases (market research, feature inventory, correctness/reliability). |
| Engineering constraints | `AGENTS.md` | Packaging allow-list, deploy process, CSP rules, testing commands, Node version policy. |
| Resource manifest | `ai-resources.yaml` | Official documentation URLs for CSS, Node.js, testing, MDN, web.dev. |

---

### 3.5 Official references for the growth plan

Use the matching `routing` entries in [ai-resources.yaml](ai-resources.yaml) when working on each area.

| Task route | Sources and relevant sections |
|---|---|
| `organic_search` | [Search Console performance report](https://support.google.com/webmasters/answer/7576553), [people-first content](https://developers.google.com/search/docs/fundamentals/creating-helpful-content), [spam policies](https://developers.google.com/search/docs/essentials/spam-policies), [JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) |
| `web_performance` | [Core Web Vitals thresholds](https://web.dev/articles/vitals), [PageSpeed Insights](https://pagespeed.web.dev/), [CrUX field data](https://developer.chrome.com/docs/crux/), [Lighthouse CI configuration](https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/configuration.md) |
| `adsense` | [Site readiness](https://support.google.com/adsense/answer/7299563), [program policies](https://support.google.com/adsense/answer/48182), [placement rules](https://support.google.com/adsense/answer/1346295), [ads.txt setup](https://support.google.com/adsense/answer/7532444) |
| `advertising_consent` | [EU user consent policy](https://www.google.com/about/company/user-consent-policy/), [certified CMP requirements](https://support.google.com/adsense/answer/13554116), [Consent Mode](https://developers.google.com/tag-platform/security/guides/consent) |
| `advertising_csp` | [AdSense strict CSP integration](https://support.google.com/adsense/answer/16283098), [MDN CSP guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP), [Caddyfile](https://caddyserver.com/docs/caddyfile) |
| `ad_revenue` | [Page RPM definition](https://support.google.com/adsense/answer/112030), [GA4 collection](https://developers.google.com/analytics/devguides/collection/ga4) |
| `frontend_stack_evaluation` | [Astro islands](https://docs.astro.build/en/concepts/islands/), [content collections](https://docs.astro.build/en/guides/content-collections/), [TypeScript](https://www.typescriptlang.org/docs/) |
| `express_upgrade` | [Express support schedule](https://expressjs.com/en/support/), [Express 5 migration guide](https://expressjs.com/en/guide/migrating-5/) |

## 4. Step-by-Step Upgrade Process

This section is the detailed implementation plan. Follow the phases in order. Each phase ends with a verification checkpoint before moving to the next.

### Phase 0 — Preparation and Baseline

**Goal:** Capture the current working state so changes can be measured and rolled back.

1. **Create an upgrade branch inside this repository.**
   - Branch from `main` (e.g., `website-upgrade/frontend-backend`).
   - Do not modify `main` until the design and baseline are approved.

2. **Record baseline metrics.**
   - Run `npm test` locally and record unit/E2E results.
   - Run `npm run lint:css` and `npm run format:css`.
   - Run `npm audit --omit=dev --audit-level=high`.
   - Capture PageSpeed Insights results for homepage and key tool pages.
   - Store baseline output in `docs/upgrade-baseline-YYYY-MM-DD.md`.

3. **Inventory all tool pages and scripts.**
   - Confirm each `live` tool has `assets/js/tools/<id>.js` on disk (enforced by `tests/unit/registry.test.js`).
   - List all `/api/*` routes in `server.js`.
   - Confirm packaging allow-list coverage in `tests/build/package-site.js`.

4. **Validate environment.**
   - Confirm Node >=24 is installed.
   - Confirm `package-lock.json` is present and committed (required for `npm ci`).
   - Confirm no `.env` secrets are committed.

5. **Measure demand before selecting the first 20 tools.**
   - Export the last 28 complete days and the preceding 28 days from Search Console. Record clicks, impressions, CTR and average position by landing page, query, country and device. Compare year over year where seasonal demand matters.
   - Compare expected live canonical URLs against sitemap entries and indexing reports. Inspect representative missing pages for blocked crawling, incorrect canonicals, redirects, soft 404s and missing internal links.
   - Record GA4 pageviews, sessions and landing pages where consent allows. Record AdSense approval, reporting currency, earnings and Page RPM if available. Mark unavailable data as unknown.
   - Define successful use for each pilot tool, such as a valid conversion or a completed calculation. Measure aggregate completions per start with consent. Never send inputs, filenames, file contents, generated results or raw search terms to analytics.
   - Prioritize existing pages with meaningful impressions, room to improve and a specific user problem. Inspect the search results and document what each improved tool will offer beyond existing answers. Keep similar unchanged pages for comparison.

**Exit criteria:** Record baseline checks and missing data, shortlist 20 pages with reasons, and identify any failing tests before implementation. If search data is unavailable, label the shortlist provisional.

---

### Phase 1 — Frontend: Design System and Shared Shell

**Goal:** Modernize the shared frontend without changing the toolkit contract.

1. **Audit shared CSS.**
   - Review `assets/css/base.css`, `assets/css/home.css`, `assets/css/tool.css`, `assets/css/page.css`, `assets/css/tools.css`.
   - Check `@font-face` sources point at existing files under `assets/fonts/` (Inter Tight and JetBrains Mono; Geist files were never added).
   - Confirm font license files exist in `assets/fonts/licenses/`.
   - Put responsive overrides after equally specific base rules in the same cascade layer. Check computed styles at each breakpoint.

2. **Improve visual design.**
   - Typography, spacing, and sizing scale.
   - Light/dark theme consistency (respect `prefers-color-scheme`).
   - Mobile and tablet responsive layouts.
   - Form controls: `.field`, `.lbl`, `.inp`, `.sel` vocabulary from `tool.css`.
   - Loading, empty, populated, and failure states for every tool (`#tool-root`).
   - Failure state: `.callout[data-tone="bad"]` with an actionable sentence.
   - Respect `prefers-reduced-motion` for animations.

3. **Add shared UI components.**
   - Copy, export, and download buttons using `.out-line` and `.copy`.
   - Stat grids using `.statgrid` and `.stat`.
   - Tables using `.tbl` and `.tbl-wrap`.
   - Chips using `.chips` and `.chip`.
   - Do **not** add tool-specific CSS blocks; use the shared vocabulary.

4. **Fix known inconsistency.**
   - Correct `tools/gov/pdf-signature.html` and any other page where "runs entirely in your browser" contradicts actual server-side processing.
   - Add an automated consistency check (or unit test) that flags pages with mismatched processing descriptions.

5. **Improve search and discovery.**
   - Typo-tolerant search in `assets/js/site.js` (`TB_SEARCH.find`).
   - Recently used tools (client-side `localStorage` initially; no accounts required).
   - Favourite tools (client-side `localStorage` initially).
   - Search suggestions and related-tool recommendations.
   - Category filtering and status tags (live / in build / queued).

**Exit criteria:** Meet the budgets in Section 7, investigate regressions against the original sample, and pass CSS lint, formatting and console checks.

---

### Phase 2 — Frontend: Tool Experiences and Homepage

**Goal:** Standardize individual tool pages and the homepage.

1. **Homepage upgrades.**
   - Hero search (`/kbd/` shortcuts already exist).
   - Popular/recent tool cards.
   - Category grid with live counts.
   - Keep "Some interactive features need JavaScript. The page content stays readable without it." progressive enhancement.

2. **Standardize every tool page shell.**
   - Page loads `assets/js/toolkit.js` **before** its own script.
   - Tool script calls `TK.mount("<id>", render)`.
   - `#tool-root` ships empty in HTML; markup inside it is overwritten by the render function.
   - Breadcrumb, category header, "About this tool" section, and sibling chips are owned by the toolkit.
   - Render function may carry an `about` property; toolkit renders it under the tool.

3. **Per-tool states.**
   - Loading, empty, populated, failure.
   - Sample inputs where useful.
   - Clear/reset controls.
   - Input validation with actionable error messages.
   - Copy and export functionality.
   - Privacy/processing information (client-side vs server-side).

4. **Accessibility.**
   - `lang` attribute on `<html>`.
   - Labels for all form inputs.
   - Visible focus indicators.
   - Skip links for keyboard users.
   - Valid HTML (no duplicate IDs, proper nesting).
   - ARIA used correctly; prefer native elements.

5. **Publish the first batch of improvements.**
   - Start with five of the 20 candidates. Follow [upgrade.md](upgrade.md) for research, evidence, correctness and validation. Repeat in batches after reviewing results.
   - Keep the tool near the top. Follow it with a tested example, expected output, common errors, limits, processing location, useful next steps and primary references. Add FAQs only for real questions. Keep essential explanations and related links in static HTML outside `#tool-root`.
   - Give each page a distinct title, H1 and description. Keep existing URLs and self-canonicals. Link from the category to the tool and from guides back to the relevant step. Avoid near-duplicate pages for every keyword or file size.

   | Candidate topic | Existing starting points | Original value to test |
   |---|---|---|
   | Developer data conversion | CSV ↔ JSON, CSV validator, JSON formatter, JSON Schema | A reproducible example showing quoted commas, missing values and nested data; link validation to conversion. |
   | Image and PDF workflows | Compress, resize, PDF signature | Demonstrate quality versus file size with an original sample. Explain integrity versus certificate trust and identify any uploads. |
   | Finance and business | EMI, GST calculator, GST invoice | Show a worked calculation, rounding and assumptions. Verify current rules with primary sources and display review dates. |
   | Indian application photos | JEE, NEET, SSC, RRB, PAN and passport tools | Cite current official notices, show acceptable dimensions and file limits, and recheck requirements each application cycle. |

   Treat these as hypotheses. Consider networking, unit conversion, text and colour tools next if query data supports them. Neither demand nor category RPM has been measured.

6. **Evaluate the optional frontend pilot.**
   - After approval, reproduce one category page, one browser-only tool and one API tool using static Astro output. Trial a guide in a content collection and keep the existing tool scripts where possible.
   - Compare the same content change in both implementations: time to publish, duplicated edits, HTML output, shipped JavaScript, build duration, accessibility and mobile performance.
   - Verify identical paths, canonical links, toolkit mounting, CSP, sitemap and release packaging. Expand only if publishing becomes measurably easier and all checks pass. Otherwise keep the current generator.

**Exit criteria:** All tool pages mount correctly, sampled pages pass accessibility and workflow checks, and each pilot has a recorded before/after comparison.

---

### Phase 3 — Backend: Modularize and Harden `server.js`

**Goal:** Split the monolithic `server.js` into maintainable modules and fix reliability gaps.

1. **Modularize `server.js`.**
   - Create `backend/routes/` for domain areas:
     - `currency.js` — Frankfurter (`/api/currencies`, `/api/convert`, `/api/latest-rates`).
     - `government.js` — Nager.Date (`/api/countries`, `/api/holidays`), IFSC (`/api/ifsc`), PIN (`/api/pincode`).
     - `networking.js` — RDAP (`/api/rdap`).
     - `images.js` — Image conversion (`/api/convert` POST, `sharp`).
     - `pdf.js` — PDF signatures (`POST /api/pdf-signature`, `express.raw`).
     - `pokemon.js` — PokéAPI (`/api/pokemon/:name`).
   - Create `backend/services/` for upstream clients with timeouts, retries, and caching.
   - Create `backend/middleware/` for rate limiting, CORS, validation, error handling.
   - Create `backend/validators/` for shared input validation (currency codes, country codes, PIN codes, IFSC codes).
   - Create `backend/utils/` for `fetchWithTimeout`, caching, logging helpers.
   - Keep `server.js` as the app bootstrap: middleware registration, route mounting, `app.listen`, graceful shutdown (`SIGTERM`/`SIGINT`).

   **Note:** Update `deploy/release.sh`, `deploy.yml`, and `tests/build/package-site.js` because they explicitly reference `server.js`. The packaging allow-list already includes `server.js`.

2. **Fix upstream timeout bug.**
   - Current `fetchWithTimeout` clears its abort timer when headers arrive, leaving subsequent body reads outside the deadline.
   - Wrap response-body reading in the same timeout, or use `AbortSignal` with the full request/response lifecycle.
   - Add a unit test for a stalled response body (headers arrive, body never completes) expecting `502` within `UPSTREAM_TIMEOUT_MS`.

3. **Strengthen API reliability.**
   - Centralized error handler (named errors: `invalid_currency_code`, `invalid_year`, `coordinates_out_of_range`, `no_holidays_found`, `502` for unreachable upstreams).
   - Response size limits on all API routes.
   - Route-specific rate limiting (current `API_RATE_LIMIT` is global; consider per-route buckets).
   - Selective in-memory caching for reference data (currency lists, exchange rates, holidays, countries, RDAP bootstrap). Bound the cache (TTL + max entries).
   - Structured operational logging (no secrets, no request bodies containing user files).

4. **File-processing reliability (image conversion and PDF signatures).**
   - Explicit oversized-upload rejection (current busboy limit: `50 * 1024 * 1024` per file).
   - File-count and total-request-size limits.
   - Image dimension and pixel limits (`sharp` metadata).
   - Concurrent processing limits.
   - Processing deadlines.
   - Consistent file-validation errors.

5. **Security.**
   - Keep `app.disable("x-powered-by")` and `app.set("trust proxy", "loopback")`.
   - Validate all query/body inputs before upstream calls.
   - Map upstream "no data" responses to `404` (not `502`); only unreachable/broken upstreams are `502`.
   - No exposed source maps in production.
   - CSP is Caddy-only (`deploy/Caddyfile`); verify `blob:` is in `img-src` for image tools and `worker-src 'self'` for vendored pdf.js worker.

6. **Evaluate Express 5 in a separate release.**
   - Confirm the lockfile version and review the support schedule. The project declares Express 4; the published maintenance end target is December 2027. Recheck before scheduling.
   - Compare route patterns, query parsing, async error handling and static 404 behavior against the migration guide. Test GET and POST `/api/convert` separately.
   - Verify API status codes and response shapes, packaged startup and rollback on the supported Node versions. Keep this change independent of the frontend and ad pilots.

**Exit criteria:** Existing API tests and the stalled-body regression test pass; no high-severity audit failures. Confirm any extracted backend modules are shipped privately and the packaged service starts.

---

### Phase 4 — Infrastructure, Caching, and Monitoring

**Goal:** Prepare for production traffic and observability.

1. **Environment configuration.**
   - Validate required env vars at startup (`PORT`, `HOST`, `STATIC_ROOT`, upstream API overrides like `FRANKFURTER_API`, `NAGER_API`, `IFSC_API`, `PIN_API`).
   - Fail fast on missing or invalid configuration.

2. **Caching layer.**
   - Start with bounded in-memory cache (TTL + max entries).
   - Add cache invalidation verification tests.
   - Consider a shared cache (Redis) only when traffic or multiple instances justify it.

3. **Monitoring and logging.**
   - Structured logs (JSON) for API requests, errors, and upstream failures.
   - Health check endpoint (`/api/health`) must return 200.
   - Memory and CPU monitoring for the Node process.
   - API latency and error rate dashboards (Grafana/Prometheus optional; start with logs).

4. **Reverse proxy and edge.**
   - Review `deploy/Caddyfile`: `encode zstd gzip`, `Cache-Control: public, max-age=0, must-revalidate` for static assets (never `immutable` on unhashed paths).
   - Confirm CSP permits `blob:` for image tools and `worker-src 'self'` for vendored workers.
   - Confirm `/package-lock.json` returns 404 on the published release (packaging excludes it).
   - Confirm `/api/health` returns 200 on the published release.

5. **Prepare the AdSense pilot.**
   - Review the site against the readiness and program policies in Section 3.5. Verify account and site status in AdSense, complete ownership verification and record the review outcome. Keep ad serving off until approval.
   - Update the public claims identified in Section 2.4 to match what is active. Explain the provider, purposes, data use and how visitors can change their choices. Use the exact authorized record from AdSense in `ads.txt` and verify it at the root domain and in the publisher console.
   - Implement separate advertising choices. For personalized ads in the EEA, UK and Switzerland, follow Google's certified consent management platform (CMP) and Transparency and Consent Framework requirements. Review other regional requirements before launch. Do not infer ad consent from analytics consent.
   - Keep ads off by default. Start with an explicit list of approved pages and one reserved responsive slot after useful explanatory content. Avoid upload, copy, navigation, download, result and reset controls. Keep sensitive workflows such as document verification ad-free during the pilot.
   - Example order: breadcrumb → title and processing notice → interactive tool → worked example → clearly separated advertisement → troubleshooting and related tools. Test category and guide placements separately.

6. **Resolve strict CSP and caching before loading ad code.**
   - Google's AdSense integration guide specifies strict CSP. Identify where the response layer can produce a fresh unpredictable nonce for each HTML response and apply it to the policy and trusted scripts together. Never put a fixed nonce into generated HTML.
   - Verify that Caddy and Cloudflare do not reuse a nonce or mix a cached document with another response's header. Test repeated requests, consent scripts, existing inline scripts, image previews and PDF workers. Keep the placement disabled if this cannot be demonstrated.
   - Provide a single switch to stop ad requests without disabling tools, relaxing CSP or changing analytics preferences.

**Exit criteria:** Validate configuration and health checks. Before enabling ads, verify publisher approval, consent behavior, CSP, seller record and the disable switch. Other website upgrades can ship independently.

---

### Phase 5 — Testing and Quality Assurance

**Goal:** Prevent regressions and lock in quality.

1. **Unit tests (`npm run test:unit`).**
   - Add tests for new backend modules (routes, validators, services).
   - Add stalled-body timeout test.
   - Add file-upload limit tests (image conversion, PDF).
   - Add frontend consistency test for processing descriptions.

2. **E2E tests (`npm run test:e2e`).**
   - Playwright against `tests/e2e/playwright.config.js` (Chromium only).
   - `TEST_BASE_URL` defaults to `http://127.0.0.1:9876`.
   - Run with `--workers=2` on machines with <3 GB free RAM to avoid teardown timeouts.
   - Clear stale `node`/`chrome` processes before runs.
   - Production CSP tests (re-serve document with header from `deploy/Caddyfile`) for image tools and pdf.js worker features.

3. **Performance regression checks.**
   - `npm run lighthouse` and `npm run release:smoke`.
   - Lighthouse CI (`@lhci/cli`) for performance budgets.
   - Compare at least three equivalent mobile and desktop runs with and without the reserved ad slot. Record medians and spread. Use TBT as a lab diagnostic; assess INP separately from real interactions.

4. **Packaging checks.**
   - `npm run package` builds `dist/`.
   - `npm run package:check` verifies all tool pages and scripts are packaged.
   - `npm run domain:check` validates domain configuration.
   - Confirm `dist/` holds the site and nothing else; allow-list excludes agent ledgers, CodeGraph index, Playwright artefacts, agent skills, internal notes, and `.log` files.

5. **Test advertising without generating live ad traffic.**
   - Use local stubs for the ad and consent providers. Test first visit, acceptance, refusal, withdrawal, blocked scripts, slow loading, no fill and the disabled switch. Inspect network requests for each state.
   - Verify that ads cannot cover controls, move buttons under a pointer or prevent tool completion. Check keyboard navigation, narrow screens, both themes and the production CSP. Never automate clicks on real ads.

**Exit criteria:** `npm run qa` is green; packaging check passes; performance budgets met. Ad-enabled releases also require the consent and placement checks.

---

### Phase 6 — Deployment and Rollout

**Goal:** Ship safely with rollback capability.

1. **CI pipeline.**
   - `ci.yml`: Node 24/26, `npm ci --ignore-scripts`, lint, format, audit, unit tests, E2E, package, package:check.
   - `deploy.yml`: Node 26, `npm ci --ignore-scripts`, audit, package, package:check, release:smoke.

2. **Release process (`deploy/release.sh`).**
   - The deploy workflow bundles `server.js`, `package.json`, `package-lock.json`, `public/` and `Caddyfile`. The release script stages the release and delegates activation to the installed publish helper.
   - Verify the active helper applies the intended Caddy configuration, switches `current` and restarts the API. Confirm rollback in staging before relying on it.

3. **Post-deployment verification.**
   - Do **not** rely on a live public host check after activation (Cloudflare caches and bot-challenges).
   - Verify internally: `/api/health` returns 200, key API routes respond, homepage loads.
   - Monitor logs and error rates for 24–48 hours.

4. **Rollback.**
   - If the API service fails to start, `deploy/release.sh` rolls back to the previous `current`.
   - Confirm the previous public files, CSP and API are active together after rollback.

5. **Roll out advertising gradually.**
   - Start with five eligible pages and keep comparable pages ad-free. Record the release date, device mix, consent states, placement and baseline completion rates. Avoid simultaneous redesigns on these pages.
   - Check the published `/ads.txt`, `/package-lock.json` (404) and `/api/health` (200) separately from automated activation. Investigate edge challenges separately from origin errors.
   - Review the first 24–48 hours for technical problems. Compare complete 28-day windows before expanding where traffic permits. Pause immediately for consent errors, accidental-click risks or broken controls.

**Exit criteria:** Successful staging deploy; health checks pass; rollback procedure documented and tested.

---

### Phase 7 — Post-Launch Monitoring and Maintenance

**Goal:** Sustain quality after launch.

1. **Real-user monitoring.**
   - Add `web-vitals` library (optional, opt-in via consent/analytics) to measure LCP, INP, CLS in the field.
   - Report to analytics endpoint only after user opts in (`assets/js/analytics.js` pattern).

2. **Dependency updates.**
   - Regular `npm audit` and dependency bumps.
   - Track `node-fetch`, `express`, `cors`, `busboy`, `sharp` versions.

3. **Content and SEO.**
   - `robots.txt`, `sitemap.xml`, `llms.txt`, `ads.txt` (already shipped via allow-list).
   - Canonical URLs: `https://www.devstackio.com/tools/<cat>/<id>.html`.
   - Unique titles and meta descriptions per tool page.

4. **Quarterly review.**
   - Full Lighthouse audit.
   - Accessibility audit with real users / screen readers.
   - Review Search Console and CrUX trends (when CrUX access is granted).
   - Dependency security review.

5. **Run the monthly revenue review.**
   - Weekly: check indexing, top query/page changes, tool errors, publisher policy alerts and ad coverage. Investigate unexpected traffic before expanding placements.
   - Monthly: compare matching periods by page group, country and device. Record clicks, impressions, CTR, site pageviews, successful uses per start, publisher pageviews, earnings, effective sitewide RPM and field performance.
   - Recalculate `remaining revenue = max(0, 500 − monthly earnings)`. At a positive measured sitewide RPM, estimate additional pageviews as `ceil(1,000 × remaining revenue / effective sitewide RPM)`. If RPM is zero or unknown, investigate approval, coverage and reporting first.
   - If impressions rise but clicks lag, review search intent and titles. If visits rise but completion falls, test the workflow and placement. If usage holds but revenue lags, review coverage and audience mix before adding another ad.
   - Judge the recurring goal against finalized earnings for three consecutive months. Record hosting and operating costs separately to distinguish revenue from profit.

---

## 5. Detailed Task Checklist

| # | Task | Phase | Verification |
|---|------|-------|--------------|
| 1 | Create upgrade branch | 0 | `git branch website-upgrade/...` |
| 2 | Record baseline metrics | 0 | `docs/upgrade-baseline-*.md` |
| 3 | Inventory tools and API routes | 0 | `registry.js`, `server.js` routes |
| 4 | Audit shared CSS and fonts | 1 | `assets/css/*`, `assets/fonts/` |
| 5 | Fix CSS cascade/media-query ordering | 1 | No unintended overrides |
| 6 | Improve typography, spacing, themes | 1 | Visual QA |
| 7 | Add shared UI components | 1 | `.statgrid`, `.tbl`, `.chips`, etc. |
| 8 | Fix PDF signature wording and audit 186 uses of the generic message | 1 | Flag only verified processing mismatches |
| 9 | Upgrade search: typo tolerance, favourites, recents | 1 | `assets/js/site.js` |
| 10 | Standardize tool page shell and `#tool-root` | 2 | `TK.mount`, `about` property |
| 11 | Per-tool states: loading, empty, populated, failure | 2 | `.callout[data-tone="bad"]` |
| 12 | Accessibility: labels, focus, skip links, valid HTML | 2 | axe/Lighthouse |
| 13 | Modularize `server.js` into `backend/` | 3 | Modules import cleanly |
| 14 | Fix stalled-body upstream timeout | 3 | New unit test |
| 15 | Centralized error handling and named errors | 3 | 400/404/502 mapping |
| 16 | Add bounded in-memory API cache | 3 | TTL + max entries tests |
| 17 | File-processing limits (image, PDF) | 3 | Size/pixel/count tests |
| 18 | Environment config validation | 4 | Fail-fast startup test |
| 19 | Structured logging and health check | 4 | `/api/health` returns 200 |
| 20 | Caddy and CSP review | 4 | `blob:`, `worker-src 'self'` |
| 21 | Add unit and E2E tests | 5 | `npm run qa` green |
| 22 | Performance budgets and Lighthouse CI | 5 | Compare lab runs and field data separately |
| 23 | Packaging and domain checks | 5 | `npm run package:check`, `domain:check` |
| 24 | Staging deploy and rollback test | 6 | `deploy/release.sh` |
| 25 | Post-launch RUM and monitoring | 7 | `web-vitals`, logs |
| 26 | Establish traffic and revenue baseline | 0 | Two comparable 28-day periods or documented gaps |
| 27 | Improve 20 priority tools in batches | 2 | Tested examples, search visibility and completion rates |
| 28 | Evaluate Astro, TypeScript and Express 5 separately | 2–3 | Recorded adoption or rejection decisions |
| 29 | Prepare publisher review, disclosures, CMP and ads.txt | 4 | Account status and choices verified |
| 30 | Verify strict CSP, caching and placements | 4–5 | Fresh nonces, network checks, no control overlap |
| 31 | Pilot ads on five pages and verify disable switch | 6 | Compare against ad-free pages |
| 32 | Review the $500/month goal | 7 | Finalized earnings, sitewide RPM and remaining traffic gap |

---

## 6. Rollback Plan

1. If the API fails to start, verify that the publish helper restored the previous `current` release and restarted the service. Check health and a representative API operation before declaring recovery.
2. For ad-specific failures, disable the ad integration first. Verify no new ad requests, check the live privacy wording and confirm the tools still work. If needed, restore the previous release and matching Caddy policy through the deployment workflow.
3. Frontend-only changes can be reverted by redeploying the previous `dist/` build.
4. Database migrations are not applicable yet (no application database); if one is introduced later, use expand/contract (rename/drop column without downtime).

---

## 7. Success Metrics

| Metric | Target |
|---|---|
| Gross advertising revenue | $500/month for three consecutive months |
| Traffic | Recalculate using observed sitewide RPM; 150,000 monthly views at $3.34 is one scenario |
| Tool completion | Investigate declines against comparable ad-free pages before expanding |
| Lighthouse performance | Mobile ≥90, desktop ≥95; investigate regressions from baseline even above these floors |
| Lighthouse accessibility and SEO | ≥95 each, plus manual keyboard and content checks |
| LCP | ≤2.5s (field 75th percentile by device) |
| INP | ≤200ms (field 75th percentile by device) |
| CLS | ≤0.1 (field 75th percentile by device) |
| Accessibility errors | 0 (axe/Lighthouse) |
| Console errors | 0 |
| `npm run qa` | Green |
| `/api/health` | 200 |
| `/package-lock.json` | 404 on published release |

---

## 8. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| CSS media-query cascade breaks layouts | Medium | Medium | Order rules correctly; visual QA on breakpoints |
| Backend refactor introduces route regressions | Medium | High | Keep existing tests; add module-level tests |
| Stalled upstream body not covered by timeout | Medium | Medium | Fix `fetchWithTimeout`; add stalled-body test |
| CrUX permission prevents RUM baseline | Low | Low | Use lab data first; request CrUX access later |
| Packaging allow-list omits new file | Low | Medium | `npm run package:check` catches omissions |
| Teardown timeouts on low-RAM E2E runs | Medium | Low | `--workers=2`; clear stale processes |

---

## 9. Official Documentation Summary (Quick Reference)

- **Node.js:** https://nodejs.org/docs/latest-v24.x/api/
- **Express.js:** https://expressjs.com/en/api.html
- **Caddy:** https://caddyserver.com/docs/
- **GitHub Actions:** https://docs.github.com/en/actions
- **Playwright:** https://playwright.dev/
- **MDN Web Docs:** https://developer.mozilla.org/en-US/docs/Web
- **Web.dev / Core Web Vitals:** https://web.dev/vitals/
- **Lighthouse:** https://developer.chrome.com/docs/lighthouse/
- **PageSpeed Insights:** https://pagespeed.web.dev/
- **Chrome Extensions API:** https://developer.chrome.com/docs/extensions/reference/api
- **Public APIs:** https://github.com/public-apis/public-apis.git
- **Project upgrade methodology:** `upgrade.md` (repository root)
- **Project engineering constraints:** `AGENTS.md` (repository root)

---

**End of document.** Review and approve this plan before implementing Phase 1. No project files or production settings were changed during this assessment; this file is a planning artifact only.
