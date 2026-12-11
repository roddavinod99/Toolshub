# Fix Broken API Tools + Site-Wide Font Regression — Implementation Plan

> **Historical plan (2026-11-30).** Kept as the record of that work. It predates the
> tool-page restructure and the toolkit cleanup, so `tools/<id>.html` now lives at
> `tools/<category>/<id>.html` and the toolkit no longer renders a visible
> breadcrumb (the JSON-LD `BreadcrumbList` remains). Current conventions are in
> `AGENTS.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the four API-backed tools (`currency-live`, `weather-live`, `holidays-live`, `pokemon-api`) actually work and match the site's design system, and restore the site-wide typography that broke in commit `22d95cf`.

**Architecture:** Every one of the site's 178 tools is a thin page shell plus a script that registers itself with the shared runtime in `assets/js/toolkit.js` via `TK.mount(id, render)`. The toolkit then builds the breadcrumb, category header, "About this tool" section and "More in \<category\>" chips, and hands the tool the `#tool-root` element to fill. The four new tools skipped this entirely: they hand-wrote their own markup, shipped their own CSS vocabulary, and waited on a `tb:ready` event that never reaches their `document` listener.

**Tech Stack:** Node 26, Express 4, `node:test` for unit tests, Playwright for E2E, vanilla JS/CSS tool pages.

**Spec:** This plan. Root cause evidence is in the "Diagnostics" section below.

## Global Constraints

- Do not remove the cookies/consent banner.
- Do not add new runtime dependencies.
- Tool pages must use the shared `toolkit.js` runtime and the existing CSS vocabulary in `assets/css/tool.css` — no bespoke per-tool CSS.
- Frontend code must call the site's own `/api/*` proxy, never a third-party API directly.
- `AGENTS.md` is edited in place with targeted edits, not rewritten.
- The House M.D. bait-driven root-cause debugging protocol and the Chromium APIs section stay in `AGENTS.md`.
- `.gitignore` must not ignore `assets/js/vendor/`, `assets/js/data/`, `assets/fonts/licenses/`.

## Review Focus

Most likely failure modes this spec implies but no single task's test covers:

1. A tool page that loads `toolkit.js` but leaves stale markup inside `#tool-root` — the toolkit would overwrite it, so the page renders but the HTML ships dead weight. → asserted in Task 1.
2. A tool script that never calls `TK.mount` — the toolkit renders the "no implementation registered yet" callout. → asserted in Task 1.
3. A missing asset requested by CSS/JS — if the server answers with `index.html` and `text/html`, the browser reports a MIME/decode error instead of a clean 404, hiding the real fault. → asserted in Task 1, fixed in Task 3.
4. A tool script that registers with the toolkit but whose `render` throws — the toolkit catches it, so the page shows an error callout rather than a blank page. → verified in Task 6 in the browser.
5. An API-backed tool that renders its controls but never shows a loading, empty or error state because the request failed. → asserted in Task 6 by driving each tool's error path.

## Diagnostics (evidence gathered)

| Observation | Evidence |
|---|---|
| Tool scripts load but never call the API | Browser network capture of `/tools/currency-live.html`: 11 requests, **zero** under `/api/*` |
| `init()` never runs | `#from-currency` had 0 `<option>` children and `#result` was empty |
| The event never arrives | `site.js:799` dispatches `new CustomEvent("tb:ready")` on `document.body`; `CustomEvent` defaults to `bubbles: false`, so a `document`-level listener never fires |
| Bait experiment confirms it | Dispatching `new CustomEvent("tb:ready")` on body → body listener fires, document listener does not. Dispatching the same event with `{ bubbles: true }` → both fire, and the tool immediately populated 30 currency options and rendered `1.00 USD = 93.00 INR` |
| Every page renders in the wrong typeface | `/assets/fonts/geist-latin.woff2` responded `200` with `Content-Type: text/html`, body starting `<!DO` (Chrome: `OTS parsing error: invalid sfntVersion: 1008813135`) |
| The font files genuinely do not exist | `assets/fonts/` contains only `inter-tight-*` and `jetbrains-mono-*`; `git ls-tree HEAD -- assets/fonts` confirms the Geist files were never committed |
| The regression's origin | `git log -S "geist-latin" -- assets/css/base.css` → only `22d95cf` ("lets make some changes"), which replaced Inter Tight + JetBrains Mono with Geist without adding the files |
| The four tools bypass the design system | They are the only tool scripts in `assets/js/tools/` that do not call `TK.mount`; their pages are the only tool pages that omit `assets/js/toolkit.js` |

---

### Task 1: Regression tests (RED)

**Files:**
- Create: `tests/unit/tool-pages.test.js`

**Interfaces:**
- Consumes: `assets/js/registry.js` (exports `window.TB.tools`), `assets/js/toolkit.js`, `assets/css/base.css`, `server.js`
- Produces: a passing test suite that fails on today's tree

- [ ] **Step 1: Write the failing tests**

Create `tests/unit/tool-pages.test.js` with `node:test` + `node:assert`, following the style of `tests/unit/registry.test.js` (same `loadRegistry()` VM trick). Assertions:

1. *"every live tool page loads the shared toolkit"* — for each `tool.status === "live"`, `tools/<id>.html` exists and contains `assets/js/toolkit.js`.
2. *"every live tool page leaves tool-root empty for the toolkit to fill"* — the `#tool-root` element in `tools/<id>.html` contains no element children.
3. *"every live tool page declares its tool id on the body"* — `tools/<id>.html` contains `data-tool="<id>"`.
4. *"every live tool script registers itself with the toolkit"* — `assets/js/tools/<id>.js` matches `/TK\.mount\(/`.
5. *"every font-face source exists on disk"* — extract every `url("…")` from the `@font-face` blocks of `assets/css/base.css`, resolve it relative to `assets/css/`, assert the file exists.
6. *"the server answers a missing asset with 404, not the home page"* — `require("../../server")` (the module must export the app and must not listen when imported), start it on port 0, `fetch("/assets/fonts/does-not-exist.woff2")`, assert `status === 404` and that the body is not `<!DOCTYPE html>`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm run test:unit`
Expected: the six new tests FAIL — the four tool pages miss `toolkit.js` and the `TK.mount` registration, `base.css` points at 14 non-existent Geist files, and the server returns `index.html` for the missing asset.

---

### Task 2: Restore the site-wide typography

**Files:**
- Modify: `assets/css/base.css:11-146` (the `@font-face` block) and `assets/css/base.css:202-205` (`--ff-ui`, `--ff-mono`)

**Interfaces:**
- Consumes: the font files already committed at `assets/fonts/inter-tight-*.woff2` and `assets/fonts/jetbrains-mono-*.woff2` (licences tracked at `assets/fonts/licenses/`)
- Produces: `--ff-ui: "Inter Tight", …` and `--ff-mono: "JetBrains Mono", …`

- [ ] **Step 1: Replace the 14 Geist `@font-face` rules**

Restore the exact pre-regression declarations from `git show 22d95cf^:assets/css/base.css` (lines 1–147): seven Inter Tight subsets at `font-weight: 400 700` and six JetBrains Mono subsets at `font-weight: 400 500`, with the matching `unicode-range` values. Update the block comment to name Inter Tight and JetBrains Mono.

- [ ] **Step 2: Update the font tokens**

`--ff-ui` → `"Inter Tight", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`
`--ff-mono` → `"JetBrains Mono", ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace`

- [ ] **Step 3: Run the tests to verify the font test passes**

Run: `npm run test:unit`
Expected: *"every font-face source exists on disk"* now PASSES; the other five new tests still FAIL.

---

### Task 3: Make the server 404 on missing assets

**Files:**
- Modify: `server.js:144-166`

**Interfaces:**
- Consumes: `express`, `path`
- Produces: `module.exports = app`; `app.listen` only runs when `require.main === module`

- [ ] **Step 1: Export the app and guard the listener**

Replace the unconditional `app.listen(...)` with:

```js
if (require.main === module) {
  app.listen(PORT, "127.0.0.1", () => {
    console.log(`Devstackio hybrid server listening on http://127.0.0.1:${PORT}`);
  });
}

module.exports = app;
```

- [ ] **Step 2: Replace the catch-all fallback**

The current `app.use((req, res) => res.sendFile(index.html))` answers *every* unmatched path — including `/assets/fonts/geist-latin.woff2` — with `index.html` and `Content-Type: text/html`. That is what turned a missing font into a confusing decode error. Replace it with a fallback that serves `index.html` only for a page navigation (no file extension **and** the request accepts HTML), and a plain `404` for everything else:

```js
app.use((req, res) => {
  const acceptsHtml = (req.headers.accept || "").includes("text/html");
  if (path.extname(req.path) === "" && acceptsHtml) {
    return res.sendFile(path.join(root, "index.html"));
  }
  res.status(404).type("text/plain").send("Not found");
});
```

- [ ] **Step 3: Run the tests to verify the server test passes**

Run: `npm run test:unit`
Expected: *"the server answers a missing asset with 404, not the home page"* now PASSES.

---

### Task 4: Make `tb:ready` reach `document`

**Files:**
- Modify: `assets/js/site.js:799`

**Interfaces:**
- Consumes: nothing
- Produces: `document.body.dispatchEvent(new CustomEvent("tb:ready", { bubbles: true }))`

- [ ] **Step 1: Add `bubbles: true`**

`new CustomEvent("tb:ready")` defaults to `bubbles: false`, so the event stopped at `document.body` and never reached `document`-level listeners. Any tool listening on `document` therefore never started. Change the dispatch to `new CustomEvent("tb:ready", { bubbles: true })`. `body`-level listeners are unaffected, and no other code listens to `tb:ready`.

- [ ] **Step 2: Note the ordering contract in `AGENTS.md`**

See Task 9.

---

### Task 5: Rebuild the four tool pages on the toolkit convention

**Files:**
- Modify: `tools/currency-live.html`
- Modify: `tools/weather-live.html`
- Modify: `tools/holidays-live.html`
- Modify: `tools/pokemon-api.html`

**Interfaces:**
- Consumes: the page shell of `tools/percentage.html` as the canonical template
- Produces: four pages whose `<div id="tool-root"></div>` is empty and which load `registry.js`, `site.js`, `toolkit.js`, `tools/<id>.js` in that order

- [ ] **Step 1: Rewrite each page shell**

Each of the four pages becomes the canonical shell: same `<head>` block as `tools/percentage.html` (consent, analytics, canonical, Open Graph, Twitter card, font preload, `base.css`, `tool.css`, the theme and contrast scripts, the inline SVG favicon, the JSON-LD block), `<body data-root="../" data-tool="<id>" data-cat="<cat>">`, a `<header class="tool-static">` holding the title, lede and "How it works" line, an **empty** `<div id="tool-root"></div>`, the footer, the `<noscript>` block, and the four script tags in order — ending with `toolkit.js` before the tool script.

Per-page values:

| File | `data-cat` | title | lede |
|---|---|---|---|
| `tools/currency-live.html` | `converters` | Live Currency Converter | Convert between 30 currencies at the latest published exchange rate. |
| `tools/weather-live.html` | `calculators` | Live Weather | Current conditions and a seven-day forecast for any coordinates. |
| `tools/holidays-live.html` | `converters` | Public Holidays | Public holidays for a country and year, with dates, local names and types. |
| `tools/pokemon-api.html` | `developer` | Pokédex Lookup | Pokémon data by name or Pokédex number: types, stats, size and artwork. |

Each "How it works" line must state that the request leaves the page through the site's own server.

- [ ] **Step 2: Run the tests**

Run: `npm run test:unit`
Expected: tests 1–3 PASS for all four tools; test 4 (*`TK.mount`*) still FAILS.

---

### Task 6: Rebuild the four tool scripts on the toolkit runtime

**Files:**
- Modify: `assets/js/tools/currency-live.js`
- Modify: `assets/js/tools/weather-live.js`
- Modify: `assets/js/tools/holidays-live.js`
- Modify: `assets/js/tools/pokemon-api.js`

**Interfaces:**
- Consumes: `window.TK` — `TK.mount(id, fn)`, `TK.esc(s)`, `TK.num(v, fallback)`, `TK.fmt(n, dp)`, `TK.on(el, ev, fn)`, `TK.debounce(fn, ms)`, `TK.copyFrom(btn, text)`, `TK.toast(msg)`
- Produces: `TK.mount("<id>", render)` where `render(root, tool)` fills `root`, and `render.about` — an HTML string rendered into the toolkit's "About this tool" section

- [ ] **Step 1: `currency-live.js`**

`render(root)` builds a `.wb wb--split` workbench: an input pane (amount `.inp`, a `.grid2` of two `.sel` currency selects with a swap button between them, a hint line) and a result pane (`.out out--big`, a `.statgrid` of three `.stat` cells — converted amount, exchange rate, rate date — and a `.out-line` copy row).

Rules:
- The currency list comes from `/api/currencies`; both selects are populated from it and the base currency is the first key of that response, the quote currency the second.
- The amount is read with `TK.num`, and a non-positive or non-numeric amount renders the toolkit's `bad` `.callout` rather than a NaN.
- The rate comes from `/api/convert?from=&to=&amount=`; the rate and its date come from the same response, so the two can never disagree.
- The "last updated" line must show the rate date returned by the API, never the browser's clock.
- `render.about` explains that rates are published once per business day by the European Central Bank, that weekend and holiday dates show the previous working day's rate, and that the request goes through the site's server.

- [ ] **Step 2: `weather-live.js`**

`render(root)` builds a `.wb wb--split` workbench: an input pane (latitude and longitude `.inp` fields, a "use my location" button that calls `navigator.geolocation` behind a feature check) and a result pane (`.out out--big` for the temperature, a `.statgrid` of four `.stat` cells — apparent temperature, humidity, wind, precipitation — and a `.tbl` of the seven-day forecast).

Rules:
- The result pane must always show a state: a loading `.callout`, an error `.callout` when the request fails, a "no data" `.callout` when the API returns an empty forecast, or the populated forecast.
- The WMO weather code is translated to a plain-English description through a lookup table held in the script; an unknown code renders "Unknown conditions" rather than a raw number.
- The seven-day table renders in a `.tbl-wrap` so it scrolls instead of overflowing on a narrow screen.
- `render.about` explains the WMO code mapping, that the forecast comes from Open-Meteo through the site's server, and that the "use my location" button asks the browser for a position only when pressed.

- [ ] **Step 3: `holidays-live.js`**

`render(root)` builds a `.wb wb--split` workbench: an input pane (country code `.inp`, year `.inp`, a `.chips` row of common country codes that fill the field) and a result pane (`.tbl-wrap` + `.tbl` of holidays, with a `.statgrid` of three `.stat` cells — holiday count, first date, last date).

Rules:
- The country code is upper-cased and trimmed; the year must be a four-digit number in a sane range. Both invalid inputs render the `bad` `.callout`.
- The API returns `[]` for a valid country with no data — that is an empty state, not an error: render a `.callout` saying no holidays were found for that country and year.
- Each row shows the date, the English name, the local name and the holiday type. The local name and type are absent for some countries, so each cell must degrade to `—` rather than printing "undefined".
- `render.about` explains that the list is public holidays only, that regional and observance holidays vary by country, and that the request goes through the site's server.

- [ ] **Step 4: `pokemon-api.js`**

`render(root)` builds a `.wb wb--split` workbench: an input pane (name-or-number `.inp`, a lookup button, a `.chips` row of example names that fill the field) and a result pane (the Pokémon name and Pokédex number as `.out out--big`, a `.statgrid` of four `.stat` cells — types, height, weight, base experience — and a `.tbl` of the six base stats).

Rules:
- The input accepts a name or a numeric Pokédex number; a numeric input is looked up by number, a non-numeric one by name.
- An unknown name must render the `bad` `.callout` with a message that names the input, not a generic failure.
- The official artwork is loaded as an image with a text alternative naming the Pokémon; if the image cannot load, the tool must not show a broken-image glyph.
- `render.about` explains that the data comes from PokéAPI through the site's server, that stats are base values and ignore levels, moves and items, and that artwork is owned by its respective rights holders and is not ours to redistribute.

- [ ] **Step 5: Run the tests**

Run: `npm run test:unit`
Expected: all six new tests PASS and the pre-existing 42 still PASS.

---

### Task 7: Remove the bespoke CSS

**Files:**
- Modify: `assets/css/tool.css` — delete the `/* api tools */` block appended earlier

- [ ] **Step 1: Delete the ad-hoc block**

The block added earlier (`.msg`, `.msg--info`, `.msg--error`, `.result-card`, `.result-value`, `.result-rate`, `.result-date`, `#rate-meta`, `.pair`, `.swap`, `.weather-current`, `.weather-main`, `.weather-temp`, `.weather-desc`, `.weather-details`, `.weather-day*`, `.holidays-header`, `.holidays-table`, `.holiday-*`, `.country-list`, `.pokemon-card`, `.pokemon-sprite`, `.pokemon-info`, `.pokemon-id`, `.pokemon-types`, `.type`, `.pokemon-stats*`, `.stat-name`, `.stat-value`) duplicates the vocabulary the other 174 tools already use (`.out`, `.statgrid`, `.stat`, `.tbl`, `.tbl-wrap`, `.callout`, `.chips`, `.chip`, `.out-line`, `.copy`). Delete it so the four tools render in the site's own design language.

- [ ] **Step 2: Confirm nothing references the deleted classes**

Run: `Select-String -Path "assets\js\tools\*.js","tools\*.html" -Pattern "result-card|weather-current|pokemon-card|holidays-table|msg--"`
Expected: no matches.

---

### Task 8: Browser verification

**Files:** none

- [ ] **Step 1: Restart the server and check the console is clean**

Run: `node server.js` in the background, then load `/tools/currency-live.html` in the browser MCP with console capture on.
Expected: no `Failed to decode downloaded font`, no `OTS parsing error`, no uncaught errors, and the font requests return `Content-Type: font/woff2`.

- [ ] **Step 2: Drive each of the four tools and confirm real data renders**

For each tool: load the page, interact with it, and confirm a populated result. Also drive one failure path per tool (an invalid country code, an unknown Pokémon, malformed coordinates) and confirm the `bad` `.callout` appears rather than a blank pane.

- [ ] **Step 3: Check the pages that share the changed CSS**

Load `/index.html` and one existing tool page (e.g. `/tools/percentage.html`).
Expected: both render in Inter Tight / JetBrains Mono with no console errors and no layout regression.

- [ ] **Step 4: Check the responsive layouts**

Emulate the viewport at 320px, 768px, 1024px and 1440px on each new tool page.
Expected: no horizontal overflow, no overlapping content, controls remain reachable.

---

### Task 9: Update `AGENTS.md`

**Files:**
- Modify: `AGENTS.md`

- [ ] **Step 1: Document the toolkit contract**

In the "Adding a tool" section, state that a tool page must load `assets/js/toolkit.js` before its own script and that the tool script must call `TK.mount("<id>", render)`; the toolkit owns the breadcrumb, the category header, the "About this tool" section and the sibling chips, and the tool fills `#tool-root` itself. Note that `#tool-root` must be empty in the shipped HTML.

- [ ] **Step 2: Document the two traps**

- The `tb:ready` event is dispatched on `document.body`; a listener on `document` only sees it because the event bubbles.
- The server answers a missing asset with `404`; only an extensionless HTML navigation falls back to `index.html`.

- [ ] **Step 3: Note the font rule**

`@font-face` sources in `assets/css/base.css` must point at files that exist under `assets/fonts/`; the OFL licences for the shipped fonts live in `assets/fonts/licenses/`.

---

### Task 10: Final verification

**Files:** none

- [ ] **Step 1: Run the full unit suite**

Run: `npm run test:unit`
Expected: all tests pass.

- [ ] **Step 2: Report what could not be verified**

`npm test` and `npm run test:e2e` are known to be red in this tree for pre-existing reasons (`tests/build/` is absent, and `tests/utils/server.js` does not serve `/api/*`). State this plainly rather than claiming the whole suite is green.
