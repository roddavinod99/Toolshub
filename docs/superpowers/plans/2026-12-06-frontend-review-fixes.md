# DevstackIO Tools — Frontend Review Fixes: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans, inline, one task at a time. Do **not** use superpowers:subagent-driven-development — `AGENTS.md` forbids subagents (40 requests/min API limit). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix every defect from the 2026-12-06 frontend review that lives in shared chrome (masthead, footer, sidebar, category pages, tool-page shell, consent, CSS) — without rebuilding any tool. Make the consent model compliant, make every number/brand/locale on the site agree with the registry, clear the WCAG 2.1/2.2 AA failures in shared code, and delete dead CSS/HTML/JS.

**Architecture:** Hybrid static + API server. All HTML pages are **hand-authored** (`tests/build/gen-pages.js` and `gen-categories.js` are no-op placeholders), so page-wide HTML fixes go through one small, tested Node codemod rather than 201 hand edits. Behaviour changes are in `assets/js/{site,tools,toolkit,home,consent,analytics}.js`; style changes in `assets/css/{base,home,tool,page,tools}.css`. Each task is TDD: failing test → run → implement → run → commit.

**Tech Stack:** Node.js `node:test` (unit), Playwright (E2E, Chromium only — owner decision 2026-12-06), vanilla JS/CSS, PowerShell on Windows (no `&&`/`||`).

**Source of findings:** the review delivered in this session (live DOM measurements at 390/1440/1920 px, source reads, WCAG 2.5.8 / 2.1.4 and ICO PECR text verified against w3.org and ico.org.uk on 2026-12-06).

---

## Decisions — confirmed by the project owner on 2026-12-06

D1, D2, D5 and D8 were put to the owner as explicit choices and confirmed as the recommended options below. D3, D4, D6 and D7 are accepted defaults; override any of them before the affected task starts.

| # | Decision | Default (plan written for this) | Alternative | Affects |
|---|----------|-------------------------------|-------------|---------|
| D1 | Analytics consent model | **Opt-in**: `analytics_storage` defaults to `denied`; `gtag.js` is not requested until the reader clicks "Allow analytics" | Keep opt-out (not compliant with ICO PECR reg. 6 for an `en_GB` site) | Task 5; 6 legal pages |
| D2 | Category codes on the bench | **Renumber sequentially** in display order: CAL-01, NET-02, SEC-03, TXT-04, CHR-05, IMG-06, DEV-07, CLR-08, CNV-09, GEN-10, WEB-11, PRO-12 | Drop codes from the UI (`home.js:173`) | Task 3 |
| D3 | Sibling navigation on tool pages | **Keep `.tool-more`** (JS-rendered, covered by `tests/e2e/pages/navigation.test.js:48`); delete the static, unstyled `.see-also` from 184 pages | Keep static `.see-also`, delete `.tool-more`, rewrite the E2E test | Task 12 |
| D4 | Visible breadcrumb on tool pages | **Delete** the static `.breadcrumb` nav (no CSS anywhere, 72 px tall on mobile, duplicates the JSON-LD `BreadcrumbList` that search engines actually read, and `.tp-head` already links back to the category) | Style it in `tool.css` and delete `.tp-head`'s back link | Task 12 |
| D5 | Single-key shortcuts (`/`, `f`, `r`, simple-calc `/`) | **Keep them, add a persisted on/off toggle** in the masthead (`aria-pressed`), gating every handler — satisfies WCAG 2.1.4 "turn off" | Remove single-key shortcuts, keep only Ctrl+K | Task 6 |
| D6 | Brand casing and locale | **"DevstackIO Tools"** everywhere (matches `og:site_name`, footer `<h2>`, `toolkit.js:732`, `tools.js:69`) and `lang="en-GB"` (matches `og:locale en_GB`, `inLanguage en-GB`, British spelling already used) | Lowercase brand everywhere | Task 4 |
| D7 | Screen-reader result announcements | **Toolkit-level**: after mount, set `aria-live="polite"` on the tool's first `.out` (fallback `.statgrid`) — one change, 184 tools, zero tool-JS edits | Per-tool `TK.announce()` rollout (touches 176 tool scripts → each is a tool edit, see scope guard) | Task 10 |
| D8 | Tool-specific JS edits | **Allowed only for contract-compliance bug fixes** (json-fmt tree `aria-expanded`, shortcut guard in 2 tools). The 16 injected `<style>` blocks are **deferred** to per-tool rebuild plans because `upgrade.md` §11 forbids incremental edits to a tool's implementation | Treat any tool-JS edit as a rebuild → Tasks 7 and 6b move to deferred | Tasks 6, 7 |

---

## Global constraints (from `AGENTS.md`, apply to every task)

- PowerShell: `&&` / `||` are invalid. Run commands separately or join with `;`.
- No tool-specific CSS blocks; use the shared vocabulary in `assets/css/tool.css` (`.wb`, `.pane`, `.field`, `.inp`, `.out`, `.statgrid`, `.callout`, `.tbl`, `.chip`, …).
- `.js`, `.css`, `.woff2` are served `Cache-Control: public, max-age=0, must-revalidate`, never `immutable`.
- Toolkit contract: `tools/<cat>/<id>.html` loads `assets/js/toolkit.js` before its own script; the script calls `TK.mount("<id>", render)`; `#tool-root` ships empty.
- `tb:ready` is dispatched on `document.body` with `{ bubbles: true }`.
- A missing asset answers 404, never `index.html`.
- `@font-face` sources must exist under `assets/fonts/`.
- Never commit `opencode.jsonc`. Never commit `.shots-review/`, `*.log`, `test-results/`, `playwright-report/`.
- `npm test` is **not green today**. Never claim it is without running it. Every task records which failures are pre-existing (Task 0 list) and which are new.
- A CSS rule a media query overrides must come **after** the media query in source order (the `.note` trap in `home.css`).
- Before any task that touches a tool page or tool script, re-read `upgrade.md` §11 and confirm the edit is shared-chrome or a contract-compliance fix (D8).

---

## Scope guard against `upgrade.md`

`upgrade.md` §11: "Whenever I ask you to upgrade, improve, redesign, or rebuild an existing tool … complete redevelopment from scratch … no single line of the old tool's implementation code may be reused."

This plan is **not** a tool upgrade. It changes:

- Shared infrastructure (`site.js`, `tools.js`, `toolkit.js`, `home.js`, `consent.js`, `analytics.js`, all shared CSS) — explicitly permitted by §11.4.
- Page `<head>`/static chrome of tool and category pages (inline scripts, static nav, meta tags) — these are generated by the page template, not by any tool's implementation.
- Tool-specific JS in exactly two places, both contract-compliance bug fixes (D8): `json-fmt.js:533-539` (missing `aria-expanded` on a disclosure button) and a one-line guard in `pw-gen.js` and `simple-calc.js` for the shortcut toggle.

Explicitly **deferred** (each needs its own from-scratch plan per `upgrade.md`):

- The 16 tool scripts that inject `<style>` into `#tool-root`: `b64.js:112`, `ascii-art-generator.js:67`, `calorie.js:14`, `csv-json.js:479`, `csv-validator.js:49`, `csv-sample-generator.js:65`, `diff.js:178`, `csv-report-generator.js:57`, `file-download-time.js:49`, `gst-calculator.js:28`, `json-fmt.js:315`, `markdown-html.js:231`, `sql-seed-generator.js:43`, `text-stats.js:170`, `url-encode.js:182`, `wheel-of-names.js:121`.
- Extracting the ~494-line calculator block (`tool.css:1342-1835`, used by `simple-calc.js` and `sci-calc.js` only) into `assets/css/calc.css`.
- Masthead redesign for small screens.

---

## Working method — how this plan is executed

1. **Branch and tag first.** `git switch -c review/frontend-fixes`; `git tag pre-review-fixes`. Rollback is `git switch main` at any point; every task is one commit, so any single task can be reverted alone.
2. **Inline execution, no subagents.** One task at a time with the `executing-plans` skill. Progress is tracked by ticking the checkboxes in this file (there is no todo tool in this harness).
3. **TDD per task.** Write the failing test → run only that file and read the failure → implement the smallest change → run the file again → run the whole unit suite → commit. Never write implementation before the test exists.
4. **Research before compliance-touching code.** `webfetch` the official page in the task's "Reference" line before writing code (already done for WCAG 2.5.8, 2.1.4 and ICO PECR; GA4 Consent Mode is fetched in Task 5).
5. **Verification gates.** After each phase: `npm run test:unit`, `npm run test:e2e`, `npm run package:check`. Before claiming anything is done: the `verification-before-completion` skill — run the command, read the output, quote it. After each phase: `requesting-code-review`. At the end: `finishing-a-development-branch`.
6. **No screenshots.** This model cannot view images. All layout claims are `getBoundingClientRect` / `getComputedStyle` measurements, accessibility-tree snapshots and console output via Playwright.
7. **Any failure → the bait protocol below before touching code.** Use `systematic-debugging` + `diagnosing-bugs` skills.
8. **Instrumentation is temporary.** Any `console.debug("[bait] …")` added during diagnosis is removed before the commit; `git diff --cached | Select-String "\[bait\]"` must return nothing.

---

## Bait-driven debugging protocol (House M.D.) — how issues are diagnosed

**Rule:** no fix is written until the root cause is confirmed by an experiment that makes the failure appear and disappear on demand.

### The loop

1. **Observe** — exact error text, test name, browser, viewport, console, network status, `git diff` of the current task, whether it reproduces in a fresh context.
2. **Differential** — write down **at least three** hypotheses. For each: evidence for, evidence against, the one experiment that decides it.
3. **Bait** — run the deciding experiments, **one variable at a time**, against a recorded baseline. Record expected vs actual for each.
4. **Eliminate** — drop every hypothesis the evidence contradicts. Assume there may be two causes.
5. **Confirm** — answer all six: *what* is broken, *where* (file:line), *why*, *under what conditions*, *which experiment demonstrates it*, *does removing the cause remove the failure*.
6. **Treat** — smallest change that removes the cause. No symptom patches. No unrelated "while I'm here" edits.
7. **Verify** — rerun the exact failing experiment, then the edge cases, then the whole suite. A 200 or a green build is not proof.
8. **Prevent** — the regression test that failed in step 3 stays in the suite. Update this plan's "Outcome" section with the root cause.

### Bait catalogue (reusable stimuli for this codebase)

| ID | Bait | How | What it exposes |
|----|------|-----|-----------------|
| B1 | Cold vs warm cache | `page.route("**/*", r => r.continue({ headers: { ...r.request().headers(), "cache-control": "no-cache" } }))` or DevTools "Disable cache" | 304-masked stale CSS/JS after a change |
| B2 | No-JS page | `browser.newContext({ javaScriptEnabled: false })` | What crawlers and no-JS readers see; whether static chrome still makes sense after Task 12 |
| B3 | Viewport sweep | 320 / 390 / 768 / 1280 / 1920 px; measure `document.documentElement.scrollWidth > clientWidth`, masthead height, first-input offset | Overflow, wrapping, fold regressions |
| B4 | Storage states | Fresh context; `tb-consent` = absent / `{"analytics":false,…}` / `"{not json"` / 200 days old; `tb-theme=light`; `tb-contrast=high`; `tb-keys=off` | Default paths, expiry, malformed input |
| B5 | GPC on/off | `addInitScript` defining `navigator.globalPrivacyControl` | Consent precedence |
| B6 | Reduced motion | `browser.newContext({ reducedMotion: "reduce" })` | Reveal animations, scroll behaviour |
| B7 | Network stubs | `page.route("https://www.googletagmanager.com/**", abort)` + `page.on("request")` recorder | Whether `gtag.js` is requested before consent (must be 0 after Task 5) |
| B8 | Keyboard-only | `page.keyboard.press("Tab")` from load; press `/`, `f`, `r` with focus on `body` vs inside an `<input>` | Shortcut guards, focus traps, skip link |
| B9 | Accessibility tree | `page.locator("body").ariaSnapshot()` before/after | What a screen reader actually hears for tree buttons, counts, results |
| B10 | Clean vs existing state | Fresh `browser.newContext()` vs a context that already visited the page | Order-dependent bugs, storage leaks between tests |
| B11 | One variable at a time | `git stash` → run the single failing test → `git stash pop` | Is the failure mine or pre-existing? |
| B12 | Codemod honesty | `git diff --stat`; then `git diff -U0 <file> \| Select-String '^[-+]' \| Select-String -NotMatch '<expected pattern>'` must be empty | The codemod changed only what it was meant to |

### Per-phase bait tables (run these when a task in the phase misbehaves)

**Phase 1 — consent, counts, codes, brand**

| Hypothesis | Bait | If true | If false |
|-----------|------|---------|----------|
| `gtag.js` is still requested before consent | B7 + B4 (fresh context) on `/` | request recorder shows a `googletagmanager.com` hit before any click | zero hits until `#cb-accept` is clicked |
| The banner never shows because `choice` is no longer `null` | B4: absent storage | `#consent-banner` absent | `#consent-banner` present |
| A stored refusal from the old model is ignored | B4: `{"analytics":false,…}` | `allowed()` true | `allowed()` false, no gtag request |
| Homepage count test fails because `home.js` overwrites the static text with a different sentence | B2 (no-JS) vs JS: compare `#cats-lede` text | texts differ | texts identical |
| Category-code test fails because a code is referenced elsewhere (CSS, JSON-LD, sitemap) | `git grep -n "CAL-01\|NET-02\|SEC-01"` | hits outside `registry.js`/`home.js` | only those two files |
| Brand codemod lowercased a URL or e-mail | B12 with pattern `devstackio tools` | a `href=`/`@` line changed | only `<title>`, `og:title`, `twitter:title`, JSON-LD `name` lines changed |

**Phase 2 — shortcuts, target size, tree, live regions**

| Hypothesis | Bait | If true | If false |
|-----------|------|---------|----------|
| `/` still focuses search with `tb-keys=off` | B4 + B8 | `document.activeElement.id === "q"` | `activeElement` is `body` |
| The guard also blocks typing `/` in an input | B8: focus `#q`, press `/` | input value empty | input value `/` |
| The toggle button wraps the masthead at 390 px | B3 before/after | masthead height grows > 8 px | unchanged → keep in masthead; else move to footer Keys block |
| Footer links still fail 2.5.8 because `column-count` clips padding | B3 + measure `getBoundingClientRect` of every `.footer a` | any height < 24 **and** nearest-neighbour centre distance < 24 | all ≥ 24 or spaced ≥ 24 |
| `.jf-key` `aria-expanded` is stale after a click | B9 after clicking a branch | attribute unchanged | attribute flips |
| Toolkit-level `aria-live` landed on the input pane | B9 on bmi, json-fmt, word-count, simple-calc, timestamp | the `[aria-live]` element contains an `<input>`/`<textarea>` | it contains only result text |
| `aria-live` announces on every keystroke (text-stats) | B9 after typing 5 chars with 100 ms gaps | 5 separate announcements queued | one coalesced announcement (acceptable) |

**Phase 3 — codemod, dead CSS, tokens**

| Hypothesis | Bait | If true | If false |
|-----------|------|---------|----------|
| Removing the subset script broke theme/contrast before first paint | B4 `tb-theme=light`, `tb-contrast=high`; `addInitScript` reading `document.documentElement.dataset` at the earliest moment | `data-theme` is `dark` at first read | `light`/`high` |
| The codemod removed a non-duplicate script | B12 with pattern `tb-contrast` only | a removed block contained `tb-theme` | every removed block is a strict subset |
| Deleting `.breadcrumb` left a dangling `</nav>` or ate `#tool-root` | `npm run test:unit` (`tool-pages.test.js` checks `#tool-root` empty) + B2 | test fails or no-JS page lacks `#tool-root` | clean |
| Deleting `page.css` blog rules broke a page | `git grep -n "share-toggle\|article-hero\|reading-progress"` across `*.html` and `assets/js` (excluding the deleted lines) | any hit | none |
| Defining `--err` etc. changed a non-calculator tool | B1 + B3 on 3 non-calc tools, compare computed styles of `.callout[data-tone=bad]` | changed | unchanged |
| A token is still undefined in one theme | unit test `css-tokens.test.js` (Task 14) | test names the token | green |

**Phase 4 — theme-color, fold, final**

| Hypothesis | Bait | If true | If false |
|-----------|------|---------|----------|
| `theme-color` meta is not updated on toggle | B4 `tb-theme=light` reload; read `meta[name=theme-color]` | still `#111111` | `#f1faee` |
| Hiding `.tool-static-how` under 640 px also hides it on desktop | B3 at 1280 | `.tool-static-how` `display:none` | visible |
| Swapping about/more order broke `navigation.test.js` | run that file | fails on `.tool-more-list` | green |

### When a test fails — decision tree

1. Is the test name in the Task 0 baseline failure list? → **pre-existing**. Log it in "Outcome". Do not fix it in this plan.
2. Does it fail on `main` too (`git stash; run; git stash pop`)? → **environment/flaky**. Record the exact command and output; rerun once with `--repeat-each=3`. If it still fails on `main`, treat as pre-existing.
3. Otherwise it is **mine**. Differential with ≥ 3 hypotheses, bait table for the phase, confirm, treat, verify, keep the test.

---

## Review focus — failure modes no task's tests exercise yet

- A reader who refused analytics under the **old** model has `{"analytics":false}` stored; under the new model that must still mean "off" (Task 5 test covers it).
- The codemod runs over 201 files; a single malformed page (unclosed `<script>`) could make the dedupe regex eat real content → Task 1 idempotence test + Task 11 B12 check.
- `aria-live` on `.out` in a tool that re-renders its whole root on each keystroke → chatter (Task 10 bait).
- `lang="en-GB"` on `<html>` changes hyphenation/spell-check hints only; no layout effect expected, but B3 sweep is run once after Task 4.
- `theme-color` with `media` attributes is ignored by some browsers; the JS update in Task 15 is the real mechanism.

---

## Phase 0 — Baseline and safety net

### Task 0: Record the baseline and isolate the work

**Files:**
- Create: `docs/superpowers/plans/2026-12-06-baseline.md`
- No source changes.

- [ ] **Step 1: Branch and tag**
  `git switch -c review/frontend-fixes` ; `git tag pre-review-fixes`
- [ ] **Step 2: Run the unit suite and save the output**
  `npm run test:unit 2>&1 | Tee-Object -FilePath docs\superpowers\plans\2026-12-06-baseline-unit.txt`
- [ ] **Step 3: Run the E2E suite and save the output** (starts its own server if 9876 is free; if a dev server is already running on 9876 it reuses it)
  `npm run test:e2e 2>&1 | Tee-Object -FilePath docs\superpowers\plans\2026-12-06-baseline-e2e.txt`
- [ ] **Step 4: Write `2026-12-06-baseline.md`** — a table of every failing test: name, file, first line of the error, and "pre-existing" (all of them are, by definition). This list is the reference for the decision tree above.
- [ ] **Step 5: Commit** — `git add docs/superpowers/plans/2026-12-06-baseline*; git commit -m "test: record pre-review test baseline"`

Expected: a non-empty failure list (AGENTS.md says the suite is not green). If the suite is unexpectedly fully green, record that instead.

### Task 1: Page codemod (infrastructure for Tasks 4, 11, 12, 15)

**Files:**
- Create: `tests/build/codemod-pages.js`
- Create: `tests/unit/codemod.test.js`
- Modify: `package.json` scripts — add `"codemod": "node tests/build/codemod-pages.js"`

**Interfaces:**
- Produces: `transforms` object `{ name: (html: string) => string }`; CLI `node tests/build/codemod-pages.js <name> [--write]`. Without `--write` it prints one line per file that would change (`<path> <changed-lines>`). With `--write` it rewrites files. Exit 0 always; exit 1 on unknown transform name.
- Page set: every `*.html` in the repo root, `tools/*.html`, `tools/*/*.html`. Never `node_modules/`, `dist/`, `.shots-review/`, `tests/`.
- Every transform must be **idempotent**: `t(t(x)) === t(x)`.

- [ ] **Step 1: Write the failing tests** in `tests/unit/codemod.test.js` using fixture strings (not real files):
  - `dedupeInlineScripts`: given a page with script A (sets theme+contrast) and script B (sets contrast only) → output has only A; given A, B, A, B (category page) → output has A, B once each; given two *different* scripts → both kept; running twice changes nothing.
  - `removeBlock(html, "breadcrumb")`: removes `<nav class="breadcrumb" …>…</nav>` including the case where `</nav>` is immediately followed by `<div id="tool-root"></div>` on the same line; leaves other navs alone.
  - `removeBlock(html, "see-also")`: removes `<section class="see-also" …>…</section>`.
  - `brand`: `— devstackio tools</title>` → `— DevstackIO Tools</title>`; same for `og:title` and `twitter:title` content; `"name":"devstackio tools"` → `"name":"DevstackIO Tools"`; `<html lang="en"` → `<html lang="en-GB"`; does not touch `https://www.devstackio.com` or e-mail addresses.
  - `themeColor`: inserts `<meta name="theme-color" content="#111111">` after the `color-scheme` meta if absent; idempotent.
  - `pages()` returns ≥ 200 paths and none under `node_modules`/`dist`/`tests`.
- [ ] **Step 2: Run** `node --test tests/unit/codemod.test.js` — Expected: all fail (module missing).
- [ ] **Step 3: Implement `tests/build/codemod-pages.js`** (~120 lines). `dedupeInlineScripts` parses `<script>` blocks without `src` and without `type="application/ld+json"`, normalises each body by stripping `/* … */` comments and whitespace, and drops a block whose normalised body is contained in an earlier block's normalised body. `removeBlock` uses a non-greedy regex anchored on the exact opening tag with the class attribute. `brand` uses anchored replacements on `<title>`, `property="og:title"`, `name="twitter:title"`, `"name":"devstackio tools"`, and `<html lang="en"` followed by `>` or a space.
- [ ] **Step 4: Run** `node --test tests/unit/codemod.test.js` — Expected: all pass.
- [ ] **Step 5: Dry-run every transform** — `node tests/build/codemod-pages.js dedupe-inline-scripts` etc. — Expected: no file is modified (no `--write`), the printed list is plausible (≈ 190 files for dedupe, 189 for breadcrumb, 184 for see-also, ≈ 210 for brand).
- [ ] **Step 6: Commit** — `git add tests/build/codemod-pages.js tests/unit/codemod.test.js package.json; git commit -m "build: add tested page codemod (dry-run by default)"`

---

## Phase 1 — P0: correctness and compliance

### Task 2: Homepage count comes from the registry (and the typo)

**Files:**
- Modify: `index.html:96` and `index.html:122`
- Modify: `assets/js/home.js:28-29` (`renderStat`)
- Create: `tests/unit/homepage-copy.test.js`

**Interfaces:**
- `index.html` gets `<p id="cats-lede">12 workbenches, 184 tools. Each one opens in this tab and runs locally.</p>` (static fallback for no-JS/crawlers; the numbers are the current registry values).
- `home.js renderStat()` sets `#cats-lede`.textContent to `TB.totals.categories + " workbenches, " + TB.totals.tools + " tools. Each one opens in this tab and runs locally."` — the same sentence shape, so the unit test can check both.

- [ ] **Step 1: Write the failing test**
  ```js
  test("homepage lede count matches the registry", () => {
    const html = read("index.html");
    const m = /id="cats-lede"[^>]*>\s*(\d+) workbenches, (\d+) tools\./.exec(html);
    assert.ok(m, "static lede fallback missing");
    assert.equal(Number(m[1]), TB.totals.categories);
    assert.equal(Number(m[2]), TB.totals.tools);
  });
  test("homepage copy has no 'stays open' typo", () => {
    assert.doesNotMatch(read("index.html"), /tools stays open/);
    assert.match(read("index.html"), /The tool stays open\./);
  });
  ```
- [ ] **Step 2: Run** `node --test tests/unit/homepage-copy.test.js` — Expected: both fail (`cats-lede` missing; typo present).
- [ ] **Step 3: Edit `index.html:96`** to the `<p id="cats-lede">` form with the current numbers; **`:122`** "The tools stays open." → "The tool stays open."
- [ ] **Step 4: Edit `home.js` `renderStat()`** — after the `cats-note` line, set the lede from `TB.totals`.
- [ ] **Step 5: Run** the test file — Expected: pass. Then `npm run test:unit` — Expected: no new failures vs baseline.
- [ ] **Step 6: Bait B2** — load `/` with JS disabled; the lede must still read "12 workbenches, 184 tools…".
- [ ] **Step 7: Commit** — `git add index.html assets/js/home.js tests/unit/homepage-copy.test.js; git commit -m "fix(home): render the workbench/tool count from the registry; fix typo"`

### Task 3: Category codes are unique and sequential (D2)

**Files:**
- Modify: `assets/js/registry.js:18,25,32,39,46,53,60,…` (the 12 `code:` values)
- Modify: `tests/unit/registry.test.js` (append tests)

**Interfaces:** `code` = 3 uppercase letters + `-` + two-digit ordinal equal to the category's 1-based index in `CATEGORIES`.

- [ ] **Step 1: Write the failing tests**
  ```js
  test("category codes are unique", …)            // new Set(codes).size === codes.length
  test("category codes are numbered in display order", …) // code suffix === String(i+1).padStart(2,"0")
  test("category code prefix is three uppercase letters", …) // /^[A-Z]{3}-\d{2}$/
  ```
- [ ] **Step 2: Run** `node --test tests/unit/registry.test.js` — Expected: uniqueness fails (CAL-01 ×2, TXT-02 ×2), order fails.
- [ ] **Step 3: Bait** — `git grep -n -E "(CAL|NET|SEC|TXT|CHR|IMG|DEV|CLR|CNV|GEN|WEB|PRO)-0[0-9]" -- . ":!assets/js/registry.js"` — Expected: hits only in `assets/js/home.js` (rendering). If any CSS/HTML/JSON-LD/test references a literal code, stop and add it to this task.
- [ ] **Step 4: Renumber** the 12 codes in `registry.js` per D2.
- [ ] **Step 5: Run** the file — Expected: pass. Live check: load `/`, read all `.cat-code` texts — Expected: 12 unique, in order.
- [ ] **Step 6: Commit** — `git add assets/js/registry.js tests/unit/registry.test.js; git commit -m "fix(registry): unique sequential category codes"`

### Task 4: One brand, one locale (D6)

**Files:**
- Modify (via codemod `brand`, `--write`): all ≈ 210 HTML pages
- Create: `tests/unit/brand.test.js`

**Interfaces:** every page: `<html lang="en-GB"`, `<title>… — DevstackIO Tools</title>`, `og:title`/`twitter:title` with the same suffix, JSON-LD `"name":"DevstackIO Tools"`. `og:site_name` is already correct.

- [ ] **Step 1: Write the failing test** — enumerate every HTML file the codemod's `pages()` returns; for each assert: `/<html lang="en-GB"/`, `/<title>[^<]*— DevstackIO Tools<\/title>/`, `!/>([^<]*)devstackio tools([^<]*)</` (no lowercase brand in a text node or attribute value that is not a URL), `!/"name":"devstackio tools"/`. Collect offenders into one assertion message.
- [ ] **Step 2: Run** `node --test tests/unit/brand.test.js` — Expected: fails with a long offender list (that list is the work).
- [ ] **Step 3: Dry-run** `node tests/build/codemod-pages.js brand` — Expected: ≈ 210 files; spot-check 3 printed diffs.
- [ ] **Step 4: Write** `node tests/build/codemod-pages.js brand --write`.
- [ ] **Step 5: Bait B12** — `git diff -U0 -- index.html tools/text.html tools/text/json-fmt.html | Select-String '^[-+]' | Select-String -NotMatch 'devstackio tools|DevstackIO Tools|lang="en'` — Expected: empty.
- [ ] **Step 6: Run** `node --test tests/unit/brand.test.js` — Expected: pass. Then `npm run test:unit`.
- [ ] **Step 7: Bait B3** — load `/`, one tool page, one category page at 390 and 1280; confirm no new overflow (lang change should not affect layout, but measure).
- [ ] **Step 8: Commit** — `git add -A -- '*.html' tests/unit/brand.test.js; git commit -m "fix(seo): consistent brand casing and en-GB locale on every page"`

### Task 5: Analytics is opt-in (D1)

**Reference (fetch before coding):** GA4 Consent Mode — basic vs advanced: `https://developers.google.com/tag-platform/security/concepts/consent-mode`. ICO PECR cookies guidance (verified 2026-12-06): `https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/`.

**Files:**
- Modify: `assets/js/consent.js:3-5` (header), `:50` (`allowed`), `:79-83` (banner copy and buttons)
- Modify: `assets/js/analytics.js:1-4` (header), `:20` (default), `:65-66` (load timing), `:68-78` (subscribe)
- Modify: `tests/unit/analytics.test.js` (rewrite the tests listed below)
- Modify: `tests/e2e/security/consent.test.js`
- Modify: `privacy.html`, `cookies.html`, `about.html`, `contact.html`, `do-not-sell.html`, `disclosures.html` (copy only)

**Interfaces:**
- `TB_PRIVACY.analyticsAllowed()` returns `true` **only** when a non-expired acceptance is stored and GPC is off. Absent choice → `false`.
- Banner (shown when no choice): `<p>Google Analytics 4 runs only if you allow it. You can change this at any time.</p>`; buttons `#cb-accept` "Allow analytics" (`btn btn--primary`) and `#cb-reject` "No thanks" (`btn btn--quiet`). The unit harness reads `banner.html`, so the test matches on the sentence.
- `analytics.js`: `analytics_storage: "denied"` default; `loadGtag()` is called **only** from the subscriber when `allowed === true` (and once). On `false` after load: `updateConsent(false)`; `consent.js` already clears `_ga*`.
- Legal pages: every sentence matching the current default-on wording (the alternatives in `tests/unit/analytics.test.js:333`: `runs by default|default to off|stays off|default and can be turned off|opt-out model`) is replaced with "Google Analytics 4 runs only if you allow it from the Analytics choices banner." `cookies.html` must list `_ga` and `_ga_*` as set only after consent.

- [ ] **Step 1: Rewrite the unit tests first** (they define the new contract):
  - `"analytics is off until the reader accepts"` — `loadAll()` → `analyticsAllowed() === false`.
  - `"GA4 does not request gtag.js before consent"` — `browser.scripts.length === 0` after `loadAll()`.
  - `"GA4 requests gtag.js once after acceptance"` — click `cb-accept` → `scripts.length === 1`, matches googletagmanager.
  - `"consent default is denied"` — dataLayer default `analytics_storage === "denied"`.
  - Keep: refusal never expires; acceptance expires after 180 days; GPC overrides acceptance; malformed → off (change expectation from `true` to `false`); expired acceptance → off.
  - `"the banner asks for permission"` — `/only if you allow it/i` present, `/runs on this site by default/i` absent.
  - `"turning analytics off is reported and stored"` — unchanged.
  - `"keeping analytics on after refusal updates consent to granted"` — unchanged, but now also asserts `scripts.length === 1`.
  - Notices: invert both tests — notices must **not** contain any default-on phrase and **must** contain `/only if you allow/i`.
- [ ] **Step 2: Run** `node --test tests/unit/analytics.test.js` — Expected: the rewritten tests fail; the kept ones pass.
- [ ] **Step 3: Implement `consent.js`** — header comment, `allowed()`, banner copy, button classes.
- [ ] **Step 4: Implement `analytics.js`** — default denied; remove the boot-time `loadGtag()`; in the subscriber: `if (allowed) { loadGtag(); } updateConsent(allowed);`. Keep the GPC branch.
- [ ] **Step 5: Run** the unit file — Expected: all pass except the two notice tests (legal pages not yet edited).
- [ ] **Step 6: Edit the six legal pages** — `git grep -n -E "runs by default|default to off|stays off|default and can be turned off|opt-out model" -- *.html` to find every sentence; replace with the opt-in sentence. In `cookies.html`, confirm the `_ga`/`_ga_*` rows say "set only after you allow analytics".
- [ ] **Step 7: Run** the unit file — Expected: all pass.
- [ ] **Step 8: Rewrite `tests/e2e/security/consent.test.js`** — (a) default denied and **no** request to `googletagmanager.com` before any click (B7 recorder); (b) after clicking `#cb-accept`, exactly one gtag request and a consent `update` to `granted`; (c) GPC → denied, banner shows the GPC sentence, accept button disabled; (d) stored refusal → no banner, no request; (e) reject after accept → `update` denied and `document.cookie` has no `_ga`.
- [ ] **Step 9: Run** `npx playwright test --config tests/e2e/playwright.config.js tests/e2e/security/consent.test.js` — Expected: pass on chromium (then the full E2E suite at the phase gate).
- [ ] **Step 10: Bait B4 + B5 + B7** on `/` and one tool page: fresh, refused, malformed, GPC — record `scripts`, `dataLayer`, requests for each in the commit message body.
- [ ] **Step 11: Commit** — `git add assets/js/consent.js assets/js/analytics.js tests/unit/analytics.test.js tests/e2e/security/consent.test.js privacy.html cookies.html about.html contact.html do-not-sell.html disclosures.html; git commit -m "feat(consent): analytics is opt-in; gtag loads only after an explicit grant"`

---

## Phase 2 — P1: accessibility (WCAG 2.1 A / 2.2 AA)

### Task 6: Keyboard-shortcut toggle (D5)

**Reference:** WCAG 2.1 SC 2.1.4 Character Key Shortcuts (verified 2026-12-06): `https://www.w3.org/WAI/WCAG21/Understanding/character-key-shortcuts.html` — a single-character shortcut must be turn-off-able, remappable, or focus-scoped.

**Files:**
- Modify: `assets/js/site.js:102-106` (masthead actions: add `#keys` button), `:633` (guard `/`), `:139-144` (footer Keys list: add a line about the toggle)
- Modify: `assets/js/tools.js:172` (guard `f`)
- Modify (D8, one line each): `assets/js/tools/pw-gen.js` (~`:599`, guard `r`), `assets/js/tools/simple-calc.js` (its `/` handler — locate with `git grep -n 'e.key === "/"' assets/js/tools/simple-calc.js`)
- Modify: `index.html:117-118` ("Keyboard ready" note mentions the toggle)
- Create: `tests/e2e/accessibility/shortcuts.test.js`
- Create: `tests/unit/keys.test.js`

**Interfaces:**
- `window.TB_keysEnabled()` in `site.js` (same global-helper pattern as `TB_esc`, `TB_pad`): `try { return localStorage.getItem("tb-keys") !== "off"; } catch (e) { return true; }`. `window.TB_setKeys(on)` writes/removes the key and dispatches `tb:keys` on `document.body` with `{ bubbles: true }`.
- Masthead: `<button class="theme-btn" id="keys" type="button" aria-pressed="true" aria-label="Turn off keyboard shortcuts">` + icon + `<span>keys</span>`. Pressing toggles `aria-pressed` and the label ("Turn on keyboard shortcuts").
- Every single-key handler adds `&& TB_keysEnabled()`. Ctrl+K is **not** gated (modifier shortcut, exempt from 2.1.4).

- [ ] **Step 1: Write the failing E2E tests** (`shortcuts.test.js`, chromium):
  1. default: press `/` on `/` → `#q` is focused.
  2. click `#keys` → `aria-pressed="false"`, `localStorage["tb-keys"] === "off"`; reload; press `/` → `document.activeElement === document.body`.
  3. on `/tools/text.html` with keys off, press `f` → `#filter` is **not** focused; with keys on → focused.
  4. with keys off, focus `#q`, type `/` → input value is `/` (typing is never blocked).
  5. Ctrl+K focuses `#q` regardless of the toggle.
- [ ] **Step 2: Write the failing unit test** — `TB_keysEnabled()` with no storage → true; `"off"` → false; any other value → true; storage throwing → true.
- [ ] **Step 3: Run both** — Expected: fail (no `#keys`, no `TB_keysEnabled`).
- [ ] **Step 4: Implement** `site.js` helpers + button + guard; `tools.js` guard; the two tool guards (D8).
- [ ] **Step 5: Run** — Expected: pass. Then `npm run test:unit`.
- [ ] **Step 6: Bait B3** — masthead height at 390 px before/after. If it grows more than 8 px, move `#keys` to the footer Keys block (`site.js:139-144`) as `<li><button id="keys" …>Keyboard shortcuts: on</button></li>` and rerun the E2E (the test locates `#keys` by id, so it is placement-agnostic).
- [ ] **Step 7: Bait B8** — Tab from load on `/`: skip link → … → `#keys` must be reachable and announce its pressed state (B9 `ariaSnapshot`).
- [ ] **Step 8: Commit** — `git add assets/js/site.js assets/js/tools.js assets/js/tools/pw-gen.js assets/js/tools/simple-calc.js index.html tests/e2e/accessibility/shortcuts.test.js tests/unit/keys.test.js; git commit -m "feat(a11y): persisted keyboard-shortcut toggle (WCAG 2.1.4)"`

### Task 7: json-fmt tree buttons expose state (D8)

**Files:**
- Modify: `assets/js/tools/json-fmt.js:533-539` (button markup) and the click handler that toggles a branch (locate with `git grep -n "jf-key" assets/js/tools/json-fmt.js`)
- Create: `tests/e2e/tools/json-fmt.test.js`

**Interfaces:** each `.jf-key` button gets `aria-expanded="true|false"` matching the branch's collapsed state and `aria-label="<label>, <type>, <n> items|keys"` (leaves: `"<label>, <type>"`). The click handler updates `aria-expanded` on toggle. No visual change.

- [ ] **Step 1: Write the failing E2E test** — open `/tools/text/json-fmt.html`, fill the input with `{"a":{"b":1},"c":[1,2]}`, switch to tree view (locate the control with `git grep -n "tree" assets/js/tools/json-fmt.js | Select-String "btn|mode|view"`), then: every `.jf-key` has `aria-expanded`; clicking the `a` button flips it; the root button's label contains "object" and "2 keys".
- [ ] **Step 2: Run** the file — Expected: fail (no `aria-expanded`).
- [ ] **Step 3: Implement** — pass `collapsed` into the node renderer; emit the attributes; update in the handler.
- [ ] **Step 4: Run** — Expected: pass. Bait B9: `ariaSnapshot()` of the tree before/after a click shows "expanded"/"collapsed".
- [ ] **Step 5: Commit** — `git add assets/js/tools/json-fmt.js tests/e2e/tools/json-fmt.test.js; git commit -m "fix(json-fmt): tree buttons expose expanded state and a descriptive name"`

### Task 8: Target size ≥ 24 px for footer links and the category filter (SC 2.5.8)

**Reference:** WCAG 2.2 SC 2.5.8 (verified 2026-12-06): `https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html` — 24×24 CSS px, or a 24 px-diameter circle centred on the target that does not intersect another target.

**Files:**
- Modify: `assets/css/base.css:1136-1143` (`.footer li + li`, `.footer a`)
- Modify: `assets/css/tools.css` (`.tool-filter input` — locate with `git grep -n "tool-filter" assets/css/tools.css`)
- Create: `tests/e2e/accessibility/target-size.test.js`

**Interfaces:** `.footer a { display: inline-block; padding-block: 4px; }`; `.footer li + li { margin-top: 0; }` (pitch stays 24 px). `.tool-filter input { min-height: 32px; }`. Sidebar tool links already measure ≈ 34 px; the sidebar **category** toggle is measured by the test and fixed in the same rule if < 24 px.

- [ ] **Step 1: Write the failing E2E test** — at 390 × 844 on `/`: for every `a, button, input` inside `#footer`, `#masthead`, `#tb-sidebar` (after opening it) and `#filter` on `/tools/text.html`: `rect.height >= 24` **or** the distance from its centre to the nearest other target's centre is ≥ 24. Report offenders as `tag#id height=… nearest=…`.
- [ ] **Step 2: Run** — Expected: fails with footer links at 16 px / 23 px pitch and the filter at 23 px.
- [ ] **Step 3: Implement** the CSS.
- [ ] **Step 4: Run** — Expected: pass. Bait B3 at 1280 px: footer column layout unchanged (column-count still 2, no new overflow).
- [ ] **Step 5: Commit** — `git add assets/css/base.css assets/css/tools.css tests/e2e/accessibility/target-size.test.js; git commit -m "fix(a11y): 24px minimum target size for footer links and category filter"`

### Task 9: Category filter count is announced; filter is a search field

**Files:**
- Modify: `assets/js/tools.js:158-163`
- Modify: `tests/e2e/pages/category-pages.test.js` (append one test)

**Interfaces:** `<span class="dat" id="tool-count" aria-live="polite" aria-atomic="true">`; `<input id="filter" type="search" …>` (keeps `aria-label`).

- [ ] **Step 1: Write the failing test** — on `/tools/text.html`, type "json" into `#filter`; `#tool-count` has `aria-live="polite"` and text `4 of 20 match`; `#filter` has `type="search"`.
- [ ] **Step 2: Run** — Expected: fail.
- [ ] **Step 3: Implement** the two attribute changes.
- [ ] **Step 4: Run** — Expected: pass. Bait B9: `ariaSnapshot()` of `#tool-bar` shows the live region.
- [ ] **Step 5: Commit** — `git add assets/js/tools.js tests/e2e/pages/category-pages.test.js; git commit -m "fix(a11y): announce category filter results; type=search"`

### Task 10: Tool results are live regions, toolkit-level (D7)

**Files:**
- Modify: `assets/js/toolkit.js:743-752` (after `fn(root, tool)` succeeds)
- Create: `tests/e2e/accessibility/live-regions.test.js`

**Interfaces:** after a successful mount, if `root.querySelector("[aria-live]")` is null, take `root.querySelector(".out") || root.querySelector(".statgrid")`; if found and it contains no `input`, `textarea` or `select`, set `aria-live="polite"` and `aria-atomic="false"`. Tools that already manage their own region (simple-calc, wheel-of-names) are untouched.

- [ ] **Step 1: Write the failing E2E test** — for `/tools/calculators/bmi.html`, `/tools/text/json-fmt.html`, `/tools/text/word-count.html`, `/tools/calculators/simple-calc.html`, `/tools/developer/timestamp.html`: exactly one `[aria-live]` exists inside `#tool-root` (for simple-calc it is the tool's own), it does not contain a form control, and after producing a result its text is non-empty.
- [ ] **Step 2: Run** — Expected: fails for bmi, json-fmt, word-count, timestamp.
- [ ] **Step 3: Implement** the post-mount hook.
- [ ] **Step 4: Run** — Expected: pass.
- [ ] **Step 5: Bait B9** — on word-count, type 5 characters with 100 ms gaps; confirm the region's text is the stats line and that only the latest state is present (polite regions coalesce). If a tool's `.out` turns out to wrap the whole workbench (input included), the form-control check skips it — record which tools were skipped in the commit message.
- [ ] **Step 6: Commit** — `git add assets/js/toolkit.js tests/e2e/accessibility/live-regions.test.js; git commit -m "feat(a11y): tool result containers are polite live regions"`

---

## Phase 3 — P2: dead code and duplication

### Task 11: One inline theme script per page

**Files:**
- Modify (codemod `dedupe-inline-scripts --write`): 179 tool pages (2 → 1), 12 category pages (4 → 2), any root page with the subset duplicate
- Create: `tests/unit/inline-scripts.test.js`

**Interfaces:** every tool page has exactly one inline `<script>` (no `src`, not `ld+json`); every category page exactly two (theme+contrast, then the contrast block the `verify-pairs.js` note refers to); `localStorage.getItem("tb-contrast")` appears at most once per page.

- [ ] **Step 1: Write the failing test** — enumerate `pages()`; classify by path (`tools/<cat>/<id>.html` → tool, `tools/<cat>.html` → category, else root); count inline scripts with the same parser the codemod uses; assert the counts above.
- [ ] **Step 2: Run** — Expected: fails for 179 + 12 pages.
- [ ] **Step 3: Dry-run** `node tests/build/codemod-pages.js dedupe-inline-scripts` — Expected: 191 files listed. Spot-check `tools/text.html` (4 → 2) and `tools/text/json-fmt.html` (2 → 1).
- [ ] **Step 4: Write** with `--write`.
- [ ] **Step 5: Bait B12** — `git diff -U0 -- tools/text.html | Select-String '^-' | Select-String -NotMatch 'tb-contrast|</?script>|try|catch|var c|if \(c|documentElement|^\-\s*\}|^\-\s*$|^\-\s*/?\*'` — Expected: empty (every removed line is contrast-only or script scaffolding).
- [ ] **Step 6: Bait B4** — `tb-theme=light`, `tb-contrast=high` in storage; load a tool page and a category page; `document.documentElement.dataset` is `{ theme: "light", contrast: "high" }` immediately after `domcontentloaded`.
- [ ] **Step 7: Run** the unit file — Expected: pass. Then `npm run test:unit`.
- [ ] **Step 8: Commit** — `git add -A -- '*.html' tests/unit/inline-scripts.test.js; git commit -m "chore: remove duplicated inline theme scripts (191 pages)"`

### Task 12: One sibling nav, no dead breadcrumb (D3, D4)

**Files:**
- Modify (codemod `remove-block breadcrumb --write`, then `remove-block see-also --write`): 189 and 184 tool pages
- Modify: `assets/css/tool.css:15-39` (delete `.tp-crumb`)
- Create: `tests/unit/static-nav.test.js`

**Interfaces:** no tool page contains `class="breadcrumb"` or `class="see-also"`; `#tool-root` is still empty and present (existing `tool-pages.test.js` keeps checking); `.tool-more` (toolkit) is the single sibling nav.

- [ ] **Step 1: Write the failing test** — no tool page matches `/<nav class="breadcrumb"/` or `/<section class="see-also"/`; `tool.css` has no `.tp-crumb`.
- [ ] **Step 2: Run** — Expected: fail.
- [ ] **Step 3: Dry-run both transforms** — Expected: 189 and 184 files.
- [ ] **Step 4: Write** both.
- [ ] **Step 5: Bait B12** — `git diff -U0 -- tools/text/json-fmt.html | Select-String '^[-+]'` — Expected: only the `<nav class="breadcrumb">…</nav>` lines and the `<section class="see-also">…</section>` lines removed, and `<div id="tool-root"></div>` kept on its own line.
- [ ] **Step 6: Run** `npm run test:unit` (includes `tool-pages.test.js` and `tool-page-paths.test.js`) and `npx playwright test --config tests/e2e/playwright.config.js tests/e2e/pages/navigation.test.js` — Expected: green (navigation uses `.tool-more-list a.chip`).
- [ ] **Step 7: Bait B2** — load a tool page with JS disabled: the static header, lede and noscript message still read correctly; no orphan heading.
- [ ] **Step 8: Commit** — `git add -A -- '*.html' assets/css/tool.css tests/unit/static-nav.test.js; git commit -m "chore: drop unstyled static breadcrumb and see-also; toolkit sibling nav is the only one"`

### Task 13: Delete dead CSS and the blog code that nothing renders

**Files:**
- Modify: `assets/css/home.css:412-447` (keep one `.note` rule with 4 columns and one `h3`/`p` pair; delete lines 416, 420-431 and the now-unneeded comment)
- Modify: `assets/css/page.css:236-530` (delete `.article-hero`, `.article-share`, `.share-toggle`, `.share-list`, `.reading-progress`, `.reading-progress-bar`, `.related-posts`, `.author-bio`, `.newsletter*` and any rule between them that only those selectors use)
- Modify: `assets/js/site.js:807-880` (delete `wireShare`, the reading-progress wiring and their call sites)
- Create: `tests/unit/dead-css.test.js`

**Interfaces:** `home.css` has exactly one `.note {` rule; `page.css` has none of the blog selectors; `site.js` has no `share-toggle`/`reading-progress` strings. No HTML page references any of them (verified by grep in Step 1).

- [ ] **Step 1: Write the failing test** — the three assertions above, plus `git grep`-equivalent in Node: no `*.html` or `assets/js/*.js` contains `share-toggle|article-hero|reading-progress|related-posts|author-bio|newsletter-form`.
- [ ] **Step 2: Run** — Expected: fail.
- [ ] **Step 3: Delete** the CSS and JS.
- [ ] **Step 4: Run** — Expected: pass. `npm run test:unit`.
- [ ] **Step 5: Bait B1 + B3** — load `/`, `/about.html`, `/tools/text.html`, `/tools/text/json-fmt.html` with cache disabled; 0 console errors; no layout change at 390/1280 (measure `main` height before/after on `/about.html`, the heaviest `page.css` consumer).
- [ ] **Step 6: Commit** — `git add assets/css/home.css assets/css/page.css assets/js/site.js tests/unit/dead-css.test.js; git commit -m "chore: remove dead blog styles and the .note cascade duplicate"`

### Task 14: Define the 17 undefined tokens the calculator block uses

**Files:**
- Modify: `assets/css/base.css` — add the tokens to the dark block (`:root`/`[data-theme="dark"]`, ≈ lines 150-215), the light block (`[data-theme="light"]`, ≈ lines 229-290) and the high-contrast block(s)
- Create: `tests/unit/css-tokens.test.js`

**Interfaces:** every `var(--x)` in `assets/css/*.css` without a fallback must have a `--x:` definition in `base.css`. New tokens (aliases of existing semantics): `--err`, `--err-soft`, `--err-soft-strong`, `--err-line`, `--err-contrast` → mirror `--bad*`; `--warn`, `--warn-soft`, `--warn-soft-strong`, `--warn-line`, `--warn-contrast` → mirror `--signal*`; `--ok-contrast`, `--ok-ink` → `--bg` and a darker `--ok`; `--signal-contrast` → `--bg`; `--panel-4` → one step beyond `--panel-3`; `--step-4` → `2.5rem`; `--accent-soft-strong`, `--signal-soft-strong` → the existing soft values at higher alpha.

- [ ] **Step 1: Write the failing test** — collect `var\(\s*(--[a-z0-9-]+)\s*\)` (no fallback) across `assets/css/*.css`; collect definitions `(--[a-z0-9-]+)\s*:` from `base.css`; assert the difference is empty and print the offenders. (Today: 17 tokens, 52 uses.)
- [ ] **Step 2: Run** — Expected: fail listing the 17.
- [ ] **Step 3: Add the tokens** to all three theme blocks in `base.css`.
- [ ] **Step 4: Run** — Expected: pass.
- [ ] **Step 5: Bait B1 + B4** — open `/tools/calculators/sci-calc.html` and `/tools/calculators/simple-calc.html` in dark, light and high contrast; `getComputedStyle(document.querySelector(".calc-btn--clear")).backgroundColor` is a real colour (not `rgba(0, 0, 0, 0)`) in all three; `.calc-btn--eq` likewise.
- [ ] **Step 6: Commit** — `git add assets/css/base.css tests/unit/css-tokens.test.js; git commit -m "fix(css): define the 17 tokens the calculator block references"`

---

## Phase 4 — P3: UX and polish

### Task 15: `theme-color` meta on every page, kept in sync with the toggle

**Files:**
- Modify (codemod `theme-color --write`): all HTML pages
- Modify: `assets/js/site.js` (`wireTheme` — locate with `git grep -n "function wireTheme" assets/js/site.js`)
- Create: `tests/e2e/seo/theme-color.test.js`

**Interfaces:** `<meta name="theme-color" content="#111111">` after `<meta name="color-scheme" …>`. `wireTheme` sets the meta content to the active theme's `--panel` value (`#111111` dark, `#f1faee` light) on load and on toggle.

- [ ] **Step 1: Write the failing E2E test** — `/`, `/tools/text.html`, `/tools/text/json-fmt.html`: meta exists; with `tb-theme=light` stored, content is `#f1faee` after load; clicking `#theme` flips it.
- [ ] **Step 2: Run** — Expected: fail.
- [ ] **Step 3: Dry-run + write the codemod**; implement the `wireTheme` update.
- [ ] **Step 4: Run** — Expected: pass. Bait B12 on one page: only one added line.
- [ ] **Step 5: Commit** — `git add -A -- '*.html' assets/js/site.js tests/e2e/seo/theme-color.test.js; git commit -m "feat: theme-color meta synced with the theme toggle"`

### Task 16: Tool-page fold — sibling navs adjacent, how-to line hidden on phones

**Files:**
- Modify: `assets/js/toolkit.js:679-711` (append `more` before `about`)
- Modify: `assets/css/tool.css` — add, **after** the `.tool-static-how` base rule (line 98-103) and after any existing media query that could override it: `@media (max-width: 640px) { .tool-static-how { display: none; } }`
- Modify: `tests/e2e/pages/tools.test.js` (append one test)

**Interfaces:** DOM order becomes `#tool-root` → `.tool-more` → `.tool-about`. At ≤ 640 px `.tool-static-how` is `display: none`.

- [ ] **Step 1: Write the failing test** — on `/tools/text/json-fmt.html` at 390 px: `.tool-more` precedes `.tool-about` in document order (`compareDocumentPosition`); `.tool-static-how` is not visible; the first `textarea` in `#tool-root` starts < 480 px from the top. At 1280 px `.tool-static-how` is visible.
- [ ] **Step 2: Run** — Expected: fail.
- [ ] **Step 3: Implement** the order swap and the media query (placed after the base rule — the cascade trap).
- [ ] **Step 4: Run** — Expected: pass. Bait B3 at 320/390/768/1280: no overflow; `navigation.test.js` still green.
- [ ] **Step 5: Commit** — `git add assets/js/toolkit.js assets/css/tool.css tests/e2e/pages/tools.test.js; git commit -m "fix(tool-page): tighter mobile fold; sibling navs adjacent"`

### Task 17: Final QA, documentation, cleanup

**Files:**
- Modify: `AGENTS.md` (the "known pre-existing test failures" bullet — replace with the actual current list or "none")
- Modify: this file — fill in "Outcome"
- Delete: `.shots-review/`

- [ ] **Step 1: Full unit suite** — `npm run test:unit 2>&1 | Tee-Object …final-unit.txt`. Compare with the Task 0 baseline: every remaining failure must be in the baseline list.
- [ ] **Step 2: Full E2E suite** — `npm run test:e2e 2>&1 | Tee-Object …final-e2e.txt`. Same comparison.
- [ ] **Step 3: Packaging** — `npm run package:check` ; `npm run package` — Expected: both exit 0; `dist/` tool-page count equals source.
- [ ] **Step 4: Bait B3 sweep** on `/`, `/tools/text.html`, `/tools/text/json-fmt.html`, `/tools/calculators/sci-calc.html` at 320/390/768/1280/1920 — no horizontal overflow; 0 console errors.
- [ ] **Step 5: Bait B7** on `/` — zero requests to `googletagmanager.com` before `#cb-accept` is clicked.
- [ ] **Step 6: `git grep -n "\[bait\]"`** — Expected: empty.
- [ ] **Step 7: Update `AGENTS.md`** and this plan's "Outcome" (what shipped, root causes found during baiting, remaining failures, rollback = `git switch main`).
- [ ] **Step 8: `Remove-Item -Recurse -Force .shots-review`**.
- [ ] **Step 9: Commit** — `git add AGENTS.md docs/superpowers/plans/2026-12-06-frontend-review-fixes.md; git commit -m "docs: record review-fix outcome and current test status"`. Then use `finishing-a-development-branch` to decide merge vs PR.

---

## Deferred / out of scope (each needs its own plan)

- 16 tool scripts injecting `<style>` → per-tool from-scratch rebuilds per `upgrade.md`.
- Calculator CSS extraction to `assets/css/calc.css` (performance; ~494 lines off every tool page).
- Masthead redesign at ≤ 480 px (108 px tall today).
- Per-tool `TK.announce()` with curated summaries (supersedes Task 10's generic region as tools are rebuilt).
- Blog: there is no blog; the deleted styles confirm it. If one is wanted, it is a new feature with its own plan.

## Outcome

**Branch:** `review/frontend-fixes` — 19 commits, `38cf40d..24e98d3`, based on the tag `pre-review-fixes` (`07cbe7b`). `main` was never touched. **Rollback:** `git switch main` (the branch is self-contained); the branch itself can be dropped with `git branch -D review/frontend-fixes`.

**Diff:** 255 files changed, 5,495 insertions, 8,311 deletions — 213 hand-authored pages plus 12 shared-chrome files, 8 tool scripts and the test suite.

### What shipped

| Task | Commit | What changed |
| --- | --- | --- |
| 0 | `38cf40d`, `50b1fed` | The 24 baseline E2E failures fixed (a global button selector resolved to an inert shared-chrome button), the test server wired into the Playwright config, and the baseline recorded |
| 1 | `bcd8d66` | A tested, dry-run-by-default page codemod — the one place a page-wide HTML change is made |
| 2 | `c90e866` | The home page's tool count and workbench numbers read from the registry; the typo fixed |
| 3 | `15e76dc` | The twelve category codes renumbered to their position (CAL-01 … PRO-12) |
| 4 | `4029878` | ONE brand casing and `lang="en-GB"` on all 213 pages |
| 5 | `35fd875` | Analytics is opt-in: `gtag.js` is injected only after an explicit grant; Google Consent Mode v2 basic; GPC honoured but not stored; a withdrawal sweeps the cookie jar |
| 6 | `5788ff3` | A persisted keyboard-shortcut toggle with `aria-pressed` (WCAG 2.1.4); exactly the four handlers named in the plan are gated; Ctrl+K is exempt |
| 7 | `3acb718`, `ea4ce6b` | The json-fmt tree buttons name the node and its type, the node in hand is marked, and the pointer line is a polite live region |
| 8 | `449e669` | 24 px minimum target size for the footer's links and the category filter (SC 2.5.8) |
| 9 | `1240475` | The category filter announces how many tools matched; the field is `type="search"` |
| 10 | `7adf193` | Tool result containers are polite live regions, with a guard that quiets a region that updates without a reader action behind it |
| 11 | `01ea79a` | The duplicated inline theme scripts removed from 191 pages — 4,013 lines of duplicated code gone, one script per page |
| 12 | `d651c60` | The unstyled static breadcrumb and see-also blocks removed; the toolkit's sibling nav is the only one |
| 13 | `181b3bd` | 379 lines of dead CSS (the blog styles, the TOC rules, the duplicated `.callout`) and 72 lines of dead JS (`wireShare`, `wireProgress`, `window.copyLink`) removed |
| 14 | `85ffe1d` | The 17 tokens the calculator block referenced but never defined — plus an 18th, `--accent-contrast` — now declared in every theme |
| 15 | `bb921af` | Every page carries a `theme-color` meta, and `site.js` keeps it in step with the theme |
| 16 | `24e98d3` | The sibling nav sits next to the tool instead of below the prose, and the "how it works" line is hidden at 640 px — the fold moved up 72 px |
| 17 | this commit | The final QA, the docs and the cleanup |

### Test results, before and after

| Suite | Baseline (2026-12-06, `pre-review-fixes`) | Final |
| --- | --- | --- |
| Unit (`npm run test:unit`) | 97 pass, 0 fail | **196 pass, 0 fail** |
| E2E (Chromium) | 306 pass, 0 fail | **351 pass, 0 fail** (8.9 min) |
| `npm run package:check` | — | exit 0 |
| `npm run package` | — | exit 0; `dist/tools/` holds the same 201 HTML files as the source (189 tool pages, 12 category pages) |

The runs are in `docs/superpowers/plans/2026-12-06-final-unit.txt` and `docs/superpowers/plans/2026-12-06-final-e2e.txt`; the baseline is in `2026-12-06-baseline-unit.txt` and `2026-12-06-baseline-e2e.txt`.

The final E2E run was made with `--workers=2` (see root cause 12 below): `npm run test:e2e -- --workers=2`. The suite itself is unchanged — only the number of concurrent browsers.

### The final baits

| Bait | Result |
| --- | --- |
| B3 — viewport sweep at 320 / 390 / 768 / 1280 / 1920 on `/`, `/tools/text.html`, `/tools/text/json-fmt.html` and `/tools/calculators/sci-calc.html` | 0 px horizontal overflow at every width, 0 console errors. The masthead is 108 px tall up to 768 px and 61 px from 1280 px; the JSON formatter's first field is 443 px from the top on a phone |
| B7 — no request to `googletagmanager.com` before `#cb-accept` is clicked | 0 requests before the click; exactly 1 after it (`gtag/js?id=G-TLJG5X1F8F`); the data layer receives `consent update` with `analytics_storage: granted` and the ad signals denied; the banner is removed. `analytics.js` is production-only, so the bait bypasses the hostname guard exactly as `tests/e2e/security/consent.test.js` does — without that bypass the tag is never requested on localhost, which is why the first run of the bait showed zero requests on both sides of the click |
| The instrumentation check | `git grep` for the bait marker returns only this plan's own description of the protocol: no instrumentation was left in the tree |

### Root causes found while baiting

1. **The 24 baseline failures were one selector.** `tools.test.js` asked for `button.btn--primary, button[type=button]` and took the first match — which was the shared chrome's `#tb-sidebar-close`, inert while the sidebar is collapsed. Every click waited until the timeout. Scoping the selector to a visible control inside `#tool-root` fixed all 24.
2. **`npm run test:e2e` had no server.** The Playwright config had no `webServer` block, so the browser tests loaded nothing. The config now starts the same server `tests/run.js` uses.
3. **The plan's category-code defect was the wrong one.** The codes were unique already; the defect was their order — the tail ran one behind its position.
4. **Withdrawing consent left cookies behind.** `_ga` and `_ga_TLJG5X1F8F` survived a withdrawal, because the Google tag sets them a moment after it is requested. `consent.js` now sweeps the jar at 0, 1, 3 and 5 seconds, and stops as soon as analytics is allowed again.
5. **GPC was stored as a refusal.** The old code wrote a permanent refusal to `localStorage` under Global Privacy Control, which hid the banner and outlived the signal — a reader who turned GPC off stayed locked out. GPC is now a standing opt-out that is not stored.
6. **`aria-expanded` on the json-fmt tree would have been a lie.** Nothing in that tree collapses; the attribute is for elements that toggle the visibility of other content. Chromium does not expose `aria-current` in its accessibility tree at all (measured with `Accessibility.getFullAXTree`), so the result of a pick — the pointer line — became a polite live region instead.
7. **The plan's SC 2.5.8 test was stricter than the criterion.** The footer's links are 16 px tall with a 23 px pitch, so they pass through the spacing exception; the test asserts the criterion *and* the size, and the size was fixed as well.
8. **The plan's live-region contract made three clocks read themselves out once a second.** A tool that updates with no reader action behind it is talking to itself, so the region is turned quiet after the second such update and turned live again when the reader acts inside the tool.
9. **The plan's dedupe rule contradicted itself.** It asked for two inline scripts on a category page and, in the next line, for `tb-contrast` to appear at most once per page — and the codemod's own committed test already held the pages to one script. Every page ends with one script.
10. **The plan's literal CSS deletion would have changed the rendering.** "Delete lines 420-431" would have dropped the note's mono heading, its weight and its colour, because the surviving later rule carries only the font size. The two rules were folded into one instead, and a before/after measurement at 390 and 1280 shows no computed style and no height changed.
11. **The pressed calculator buttons were unreadable.** An accent-filled button painted its label in the accent colour — 1.00:1 in all four theme and contrast combinations. An 18th token, `--accent-contrast`, was added and the four `:active` rules now read 12.19:1 (dark) and 9.67:1 (light).
12. **Seven E2E failures in the first final run were the machine, not the code.** Every one was `Tearing down "context" exceeded the test timeout` — the assertions had passed. Four concurrent Chromium workers on a machine with ~2 GB free starve the teardown; the same files pass in 1.1 minutes alone, and the final run was made with two workers.
13. **Three earlier failures were stale processes, not the change.** A Playwright `test-server` left behind by an interrupted run and eight orphaned `npx` wrappers were holding the machine down. The server itself was checked separately: 100 parallel requests answered 200 with identical byte counts every time.

### Known remainder (deliberate, not defects)

- The letter shortcuts inside `sci-calc` and the digit/operator keypad inside `simple-calc` are still live. Gating them means editing tool code, which `upgrade.md` §11 forbids outside a from-scratch plan — they are named in the Deferred list above for the next tool plan.
- 18 live tools have no live region: their results sit in a table or in bare result rows, not in a `.out` or a `.statgrid`. The per-tool `TK.announce()` that would cover them is deferred to the same plan.
- The five static formula pages lost their unstyled breadcrumb with the other 189 pages. They keep the masthead, the footer's category list, their own "Use the calculator" link and their JSON-LD `BreadcrumbList`.
- The calculator CSS still lives inside `assets/css/tool.css`; extracting it is deferred (performance, ~494 lines off every tool page).
- The masthead is still 108 px tall at ≤ 480 px; the redesign is deferred.

### Cleanup

- `.shots-review/` did not exist at Task 17 — nothing to remove.
- No instrumentation marker is left anywhere in the tree.
- `opencode.jsonc`, `node_modules/`, `dist/` and the Playwright artefacts stay out of the repository; `npm run package:check` asserts it.
