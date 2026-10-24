# Toolbench build tracker

Single source of truth for what is done, in progress, pending, blocked or deferred.

- **Last updated:** 2026-10-24
- **Baseline measured:** 72 live tools, 8 categories, 72 tool pages, 72 specs
- **Current measured:** 108 live tools, 11 categories, 108 tool pages, 108 specs, 120 HTML pages
- **Current QA:** `node .shots/verify.js` all green: 5316 tool assertions, 0 failures, 123 links checked, 120 pages theme-checked, fonts and GA4 checks green; `node .shots/theme-audit.js` 0 WCAG AA failures in both themes; `node .shots/audit/probe-all.js` all 120 pages clean at 1440px and 390px
- **Registry is still authoritative for live status.** This tracker is the work plan. When they disagree, run `node .shots/sync-status.js` and update both.
- **Scope status:** D7 approved Releases 1 and 2. R1 and R2 are complete; the 131-tool plan below remains the longer-term proposal, not approved.
- **Proposed roadmap target:** 131 tools, 12 categories, 12 site pages, 131 specs
- **Research caveat:** the 131 target assumes all six R7 file/PDF tools pass their spike. If one is a no-go, subtract it from the target.
- **Backlog source:** `new.md` is the full wishlist. This tracker schedules 59 of those ideas and records the notable deferred ones in section 9.

## Status key

| Status | Meaning |
|---|---|
| **DONE** | Built, tested and shipped. Do not reopen without a reason. |
| **IN PROGRESS** | Actively being worked on now. |
| **PENDING** | Scheduled, not started. |
| **BLOCKED** | Cannot start until a decision or dependency is resolved. |
| **RESEARCH** | Needs a spike before it can be estimated or promised. |
| **DEFERRED** | Deliberately not in the current roadmap. |
| **OPTIONAL** | Useful, but not required for launch. |

A tool is **DONE** only when all of these are true:

1. Registry entry exists with `desc`, `keys` and `libs`.
2. `assets/js/tools/<id>.js` exists and renders.
3. `.shots/specs/<id>.js` exists with 8 to 20 assertions.
4. `tools/<id>.html` is generated.
5. `node .shots/qa-tools.js <id>` passes.
6. Copy/download, empty/zero/negative/malformed cases, mobile and accessibility are covered.
7. Privacy review is done if it reads a file or makes a network request.

A page is **DONE** only when it has the theme snippet, one `h1`, a title and description, no console errors, no horizontal overflow at 390px and 1440px, passing axe in both themes, working links, and a place in the page manifest.

---

## 1. Dashboard

| Area | Done | Target | Pending | Status |
|---|---:|---:|---:|---|
| Live tools | 108 | 131 | 23 | R4 complete |
| Categories | 11 | 12 | 1 | R4 added web |
| Category pages | 11 | 12 | 1 | R4 added web |
| Tool pages | 108 | 131 | 23 | R4 complete |
| Tool specs | 108 | 131 | 23 | R4 complete |
| Site HTML pages | 3 | 10 | 7 | R4 added web |
| Sitemap + robots | 0 | 2 | 2 | Pending |
| HTML pages theme-checked | 102 | 153 | 51 | 102/102 current pages done |
| Guides | 0 | 6 to 10 | 6 to 10 | Optional |
| Releases complete | 2 | 7 | 5 | R2 done |

**Milestones**

| Milestone | Scope | Status |
|---|---|---|
| **M0 Baseline** | 72 tools, 8 categories, 72 specs, all QA green | **DONE** 2026-10-23 |
| **M1 Foundations** | Fonts, page CSS, page manifest, metadata, QA scaffolding | **IN PROGRESS**; fonts complete, the rest pending |
| **M2 Site pages** | All tools, search, about, contact, legal, disclosures, 404 | **PENDING**; legal and consent pages deferred |
| **M3 Crawl layer** | Sitemap, robots, canonical, OG, JSON-LD, SEO checks | **PENDING**; D1 answered, work not started |
| **R1 Quick wins** | 12 tools in existing categories | **DONE** 2026-10-23 |
| **R1 audit** | 93-page MCP sweep, axe in both themes, CLS, labels, links | **DONE** 2026-10-24 |
| **R2 Converters** | 8 tools + `units` extension + new category | **DONE** 2026-10-24 |
| **R3 Generators** | 8 tools + new category | **PENDING** |
| **R4 Web and SEO** | 8 tools + new category | **PENDING** |
| **R5 Productivity** | 8 tools + new category | **PENDING** |
| **R6 Text, developer, network** | 9 tools | **PENDING** |
| **R7 Files and PDF** | 6 tools, research-gated | **RESEARCH** |
| **R8 Guides** | 6 to 10 articles | **OPTIONAL** |
| **Launch readiness** | Full verify, SEO, privacy audit, sitemap, link check | **PENDING** |

**Next action:** R2 is complete: 92 live tools across 9 categories, 102 pages, the full suite green. The next scheduled work is the M2 page shell and M3 crawl layer, or R3 once its scope is approved. Legal and consent pages stay deferred. Run `node .shots/verify.js` after any shared change.

---

## 2. Decisions and blockers

| ID | Decision | Needed for | Status | Answer |
|---|---|---|---|---|
| **D1** | Production origin and base path, for example `https://tools.example.com/` or `https://user.github.io/newtool/` | Canonical, OG, sitemap, robots, 404 hosting | **ANSWERED** | `https://tools.devstackio.com/` |
| **D2** | Public contact email | Contact, privacy, terms, disclosures | **ANSWERED** | `contact@devstackio.com` |
| **D3** | Operator legal name and jurisdiction | Terms, privacy, disclosures | **ANSWERED** | Vinod Kumar Rodda, India; owns `www.devstackio.com` |
| **D4** | Hosting provider and whether it keeps access logs | Privacy, 404 configuration, deployment | **ANSWERED** | Oracle OCI, nginx, access logs retained about two weeks |
| **D5** | Monetisation: none, affiliate, or advertising | Disclosures, cookies, privacy, consent | **ANSWERED** | GA4 `G-TLJG5X1F8F` now; AdSense only after approval; publisher ID pending; legal and consent pages deferred |
| **D6** | Network policy for new tools: offline-only or opt-in public APIs | Web tools, privacy | **ANSWERED** | APIs allowed where a tool requires one; opt-in, disclosed, no browser-exposed secrets |
| **D7** | Approve scope: Release 1 + Release 2 first, or a different set | Whole roadmap | **APPROVED** | Releases 1 and 2 approved and complete |
| **D8** | Self-host fonts and remove Google Fonts | Privacy, performance | **APPROVED** | Self-host the exact 13 existing subsets and keep the families and weights |
| **D9** | Reserve the masthead height in CSS to remove systemic CLS | Layout, Core Web Vitals | **APPROVED** | `min-height: 61px`, `108px` below 900px; layout unchanged, throttled 390px CLS 0.00 |
| **D10** | Fix the light theme's signal contrast in the solver, never by hand | Theme, accessibility | **APPROVED** | Tint composited over the worst surface; `--signal` `#a24a00`; dark theme untouched |
| **D11** | Default method for every bug | All work | **APPROVED** | Bait debugging: probe the boundary, bisect one variable, fix the cause, keep the assertion; see `AGENTS.md` |

Recorded answers and consequences:

- **D1:** canonical, OG, sitemap and robots can use `https://tools.devstackio.com/`. They are not built yet.
- **D2 to D4:** the real contact, operator and hosting details are recorded. Legal and consent pages remain deferred, so no placeholder legal copy ships.
- **D5:** GA4 is the only analytics, and it loads on the production host only. AdSense is not loaded and no publisher ID is in the code. The legal and consent pages are still deferred.
- **D6:** the privacy rule now allows an opt-in API only when a tool genuinely needs one, the call is disclosed, and no secret is exposed in the browser. The three lookup tools and the production GA4 pageview are the current network exceptions.
- **D8:** the exact 13 woff2 subsets are in `assets/fonts/`; `node .shots/font-check.js` pins their names, sizes, hashes, unicode ranges and licences.
- **D9:** the masthead reserves its own height before `site.js` fills it, so the page below is not pushed down after first paint. The layout is unchanged; the fix is the reserved box, not a different header.
- **D10:** the light primary moved from `#ac5300` to `#a24a00` in the solver, with `--signal-soft` and `--signal-line` following it. `node .shots/original-check.js` records those three as the only differences from the original token set, and the dark theme is untouched.
- **D11:** every bug starts with a bait at the boundary that fails loudly, then one-variable bisection, then a fix to the cause. A probe that guards a real invariant becomes a permanent assertion; throwaway probes are deleted. The full method, the bait-placement table and a worked example are in `AGENTS.md`.

---

## 3. Foundation work

### 3.1 Registry, categories and navigation

- [x] Registry exists and drives home, category pages and search
- [x] 9 categories with codes, blurbs and counts
- [x] 92 tools with status, description and search keys
- [x] Add the `converters` category record (CNV-07)
- [ ] Add 3 category records when their first wave lands: `generators`, `web`, `productivity`
- [ ] Add category icons to one shared map, not duplicated in `home.js` and `tools.js`
- [ ] Add a Site column to the footer: All tools, Search, About, Contact, Privacy, Terms, Cookies, Disclosures
- [ ] Change the “All tools” crumb on tool and category pages to `all-tools.html`
- [ ] Add “Browse all live tools” to the homepage
- [x] Replace the hard-coded “Eight benches” copy with a count-free line
- [x] Update the homepage meta description when the new categories land
- [ ] Make the global search index live-only, and change the placeholder to the live count
- [ ] Update `AGENTS.md` with the tracker pointer, new categories and new page layout

### 3.2 Fonts and privacy

- [x] Download Inter Tight and JetBrains Mono woff2 files into `assets/fonts/`
- [x] Add the SIL OFL licence files under `assets/fonts/licenses/`
- [x] Add `@font-face` rules to `base.css` with `font-display: swap`
- [x] Remove the Google Fonts `preconnect` and stylesheet links from every page and from `gen-pages.js`
- [x] Verify no shipped page contains `fonts.googleapis.com` or `fonts.gstatic.com`
- [x] Add `node .shots/font-check.js` for exact file hashes, 13 faces, unicode ranges, 102 preloads and licences
- [x] Add the production-only GA4 loader to every page and to `gen-pages.js`
- [x] Add `node .shots/analytics-check.js` for the loader, production guard, measurement ID and no AdSense
- [ ] Update the footer privacy line: no uploads, but the three lookup tools say when they call the network, and GA4 pageviews are disclosed
- [ ] Audit every `fetch` and `XMLHttpRequest` in `assets/js/tools/` and record it in the privacy page
- [ ] Confirm `dns` uses `dns.google`, `whois` uses `rdap.org`, and `port-check` calls the host and port the user enters
- [ ] Confirm no other tool makes a network request
- [ ] Add the legal and consent copy for GA4 when those pages leave the deferred list

### 3.3 Page shell and CSS

- [ ] Add `assets/css/page.css` for prose, legal pages, page headers and tables of contents
- [ ] Use colour tokens only, no hard-coded colours
- [ ] Add `page.css` to the CSS file list in `token-contract.js` and `theme-audit.js`
- [ ] Add a shared page template: head, theme snippet, skip link, masthead, main, footer
- [ ] Add a `<noscript>` fallback with links to home and all tools
- [ ] Keep legal pages readable without JavaScript

### 3.4 Build and QA scaffolding

- [x] Add `font-check.js` and `analytics-check.js` to `verify.js`
- [ ] Add `.shots/page-manifest.js` with static pages, category pages and live tool pages
- [ ] Use the manifest in `qa.js`, `qa-pages.js`, `ship-check.js`, `theme-audit.js` and `gen-sitemap.js`
- [ ] Centralise the library bundle map into `.shots/lib-map.js`
- [ ] Add `ramp` and the new bundles to the shared map
- [ ] Extend `gen-pages.js` to generate category pages
- [ ] Extend `gen-pages.js` to generate `all-tools.html`
- [ ] Add `.shots/gen-sitemap.js` for `sitemap.xml` and `robots.txt`
- [ ] Add `.shots/site.config.js` for origin, base path, name, email and legal details
- [ ] Make `gen-pages.js` add `noindex` to WIP and planned tool pages
- [ ] Add canonical, OG, Twitter and JSON-LD to generated pages, gated on D1
- [ ] Add `qa-pages.js` to test static pages and directory behaviour
- [ ] Add `seo-check.js` to test titles, descriptions, canonicals, OG and JSON-LD
- [ ] Add `sitemap-check.js` to test XML, URLs, robots and noindex exclusions
- [ ] Add `qa-pages`, `seo-check` and `sitemap-check` to `verify.js`
- [x] Make the theme audit portable: axe-core 4.10.2 vendored under `.shots/vendor/axe-core/` with its MPL-2.0 licences; no temp path
- [ ] Update `package.json` scripts for the new checks
- [ ] Update `BUILD-BRIEF.md` for the new bundles, page rules and privacy rule
- [ ] Update `AGENTS.md` with new categories, pages, commands and tracker pointer

---

## 4. Page tracker

### 4.1 `index.html` — existing, needs updates

- [x] Page exists
- [x] Hero stat, progress bar, category index and build queue render from the registry
- [x] Replace “Eight benches” with a line that does not go stale
- [ ] Add “Browse all 92 live tools” link to `all-tools.html`
- [ ] Add “Search all tools” link or make the search result count clear
- [x] Update the meta description when categories expand
- [ ] Add a canonical, OG and JSON-LD block
- [ ] QA: 390px and 1440px, both themes, no console errors

### 4.2 `all-tools.html` — PENDING

- [ ] Add to the page manifest
- [ ] Generate a static list of live tools, grouped by category
- [ ] Add live counts per category and a total
- [ ] Add a text filter, category filter and A to Z or category sort
- [ ] Add an empty state with a link back to the categories
- [ ] Do not link to queued or WIP tools by default
- [ ] Add a note with the number of tools still in the queue and a link to the home queue
- [ ] Add footer and homepage links
- [ ] Add to sitemap
- [ ] Add canonical, OG and JSON-LD `CollectionPage` / `ItemList`
- [ ] QA: filter, counts, keyboard, 390px, file://

### 4.3 `search.html` — PENDING

- [ ] Add to the page manifest
- [ ] Build the shell with `data-search="hero"` so the masthead search does not duplicate ids
- [ ] Expose `TB.search(query, options)` from `site.js` for the dropdown and this page
- [ ] Search live tools only; queued tools stay on category pages
- [ ] Read `?q=` on load
- [ ] Render grouped results with category, description and link
- [ ] Add result count and `aria-live="polite"`
- [ ] Add a category filter and sort
- [ ] Add a no-results state with category suggestions
- [ ] Update the URL with `history.replaceState` inside `try/catch` so file:// does not throw
- [ ] Add `meta name="robots" content="noindex,follow"`
- [ ] Add footer link
- [ ] QA: known query, empty query, no results, category filter, keyboard, 390px

### 4.4 Category pages — 9 existing, 3 PENDING

- [x] `tools/calculators.html`
- [x] `tools/networking.html`
- [x] `tools/security.html`
- [x] `tools/text.html`
- [x] `tools/character.html`
- [x] `tools/image.html`
- [x] `tools/developer.html`
- [x] `tools/color.html`
- [x] `tools/converters.html`
- [ ] Generate category pages from the registry instead of hand-copying the shell
- [ ] Add `tools/generators.html` with R3
- [ ] Add `tools/web.html` with R4
- [ ] Add `tools/productivity.html` with R5
- [ ] Add category icons for the three new categories
- [ ] Add canonical, OG and JSON-LD `CollectionPage`
- [ ] Keep the category filter, status groups and deep-link behaviour working
- [ ] QA every category page at 390px and 1440px

### 4.5 Tool pages — 92 existing, 39 PENDING

- [x] 92 generated pages
- [ ] Add canonical, OG and JSON-LD `SoftwareApplication` and `BreadcrumbList`
- [ ] Add `noindex` to WIP and planned tool pages
- [ ] Change the crumb “All tools” link to `all-tools.html`
- [ ] Keep every page to its own `libs` bundles only
- [x] QA every new tool page with `qa-tools.js <id>`
- [x] Screenshot every new tool with `shoot-all.js <id ...>`

### 4.6 `about.html` — PENDING

- [ ] Write the page: what Toolbench is, how tools are built, how they are tested, privacy stance, who runs it
- [ ] Link to all tools, privacy policy and contact
- [ ] Add title, description, canonical, OG and JSON-LD `AboutPage`
- [ ] Add footer link
- [ ] QA both themes and 390px

### 4.7 `contact.html` — PENDING

- [x] Get the public email address: `contact@devstackio.com`
- [ ] Explain what to include in a bug report: tool id, browser, steps, expected and actual
- [ ] Explain what a feature request should include
- [ ] Use an honest `mailto:` link, not a fake form with no backend
- [ ] Add title, description, canonical, OG and JSON-LD `ContactPage`
- [ ] Add footer link
- [ ] QA the mailto link and both themes

### 4.8 `privacy.html` — DEFERRED

- [x] Effective date basis and data-controller details recorded in section 2
- [ ] State what is collected: no tool input leaves the browser; production GA4 records a page view
- [ ] List localStorage keys: `tb-theme` and any `tb.` tool settings
- [ ] State that files and pasted text are processed in the browser and never uploaded
- [ ] List the three network tools, their endpoints and what is sent
- [ ] State that fonts are self-hosted
- [ ] Describe hosting access logs: Oracle OCI, nginx, about two weeks
- [ ] State that GA4 may set first-party analytics cookies on the production host, and that local/file use loads no analytics
- [ ] State that advertising cookies are off: Google signals and ad personalisation are disabled, and AdSense is not loaded
- [ ] List third parties: Google Analytics on production only, plus the opt-in lookup services
- [ ] Add children, rights, changes and contact sections
- [ ] Add title, description, canonical, OG and JSON-LD `WebPage`
- [ ] Audit the page against the actual code before marking done
- [ ] Add footer link
- [ ] QA both themes and 390px

### 4.9 `terms.html` — DEFERRED

- [x] Get the operator legal name and jurisdiction: Vinod Kumar Rodda, India
- [ ] Write acceptance, as-is service, no warranty, accuracy limits and no professional advice
- [ ] Cover financial, health and tax tools explicitly: they are estimates, not advice
- [ ] Write acceptable use, intellectual property, third-party links, liability, changes and contact
- [ ] Add title, description, canonical, OG and JSON-LD `WebPage`
- [ ] Add footer link
- [ ] QA both themes and 390px

### 4.10 `cookies.html` — DEFERRED

- [ ] State that GA4 may set `_ga` and `_ga_*` first-party analytics cookies on the production host
- [ ] State that local and file:// use loads no analytics and sets no such cookie
- [ ] State that advertising cookies are not used
- [ ] Add a table of localStorage keys and their purpose
- [ ] Explain how to clear them in the browser
- [ ] Link to the privacy policy
- [ ] Add title, description, canonical, OG and JSON-LD `WebPage`
- [ ] Add footer link
- [ ] QA both themes and 390px

### 4.11 `disclosures.html` — DEFERRED

- [x] Advertising status recorded: no AdSense until approval; publisher ID pending
- [ ] State the current affiliate status
- [ ] State whether any sponsor has ever paid for placement
- [ ] State the ranking rule: tools rank by usefulness, not payment
- [ ] Split into `affiliate-disclosure.html` and `advertising.html` only if monetisation starts
- [ ] Add title, description, canonical, OG and JSON-LD `WebPage`
- [ ] Add footer link
- [ ] QA both themes and 390px

### 4.12 `404.html` — PENDING

- [ ] Write the page: “That page is not on the bench”
- [ ] Link to all tools, search page and the main categories
- [ ] Add `meta name="robots" content="noindex"`
- [ ] Add a deployment note for the chosen host
- [ ] Confirm the host serves `404.html` for missing paths
- [ ] QA both themes and 390px

### 4.13 `sitemap.xml` — PENDING

- [x] Origin and base path recorded: `https://tools.devstackio.com/`
- [ ] Add origin and base path to `.shots/site.config.js`
- [ ] Generate from the page manifest
- [ ] Include `/`, all site pages, all category pages and all live tool pages
- [ ] Exclude `search.html`, `404.html` and WIP or planned tool pages
- [ ] Add guides when they exist
- [ ] Validate the XML
- [ ] Check every URL resolves
- [ ] Check no duplicates

### 4.14 `robots.txt` — PENDING

- [ ] Allow crawling
- [ ] Add the absolute sitemap URL
- [ ] Confirm `search.html` uses `noindex` rather than a robots block
- [ ] QA with `sitemap-check.js`

### 4.15 Guides — OPTIONAL

- [ ] Choose 6 to 10 topics
- [ ] Add `guides/index.html`
- [ ] Add a shared article template
- [ ] Write 800 to 1500 words per guide
- [ ] Link each guide to 2 to 4 tools
- [ ] Add `Article` and `BreadcrumbList` schema
- [ ] Add to sitemap
- [ ] QA both themes, 390px and file://

Candidate topics:

- How loan amortisation actually works
- Percentage change without sign errors
- CIDR and subnet masks
- Hash lengths and what they tell you
- WCAG contrast in practice
- Cron syntax
- QR error correction
- JSON, YAML and XML
- Time zones and daylight saving
- Password entropy

---

## 5. Category tracker

| Category | Registry id | Live | Planned new | Target | Category page | Status |
|---|---|---:|---:|---:|---|---|
| Calculators | `calculators` | 19 | 0 | 19 | yes | **DONE** R1 |
| Networking | `networking` | 9 | 2 | 11 | yes | **DONE** baseline |
| Security | `security` | 11 | 0 | 11 | yes | **DONE** baseline |
| Text | `text` | 11 | 6 | 17 | yes | **DONE** R1 |
| Character | `character` | 7 | 0 | 7 | yes | **DONE** baseline |
| Image | `image` | 8 | 4 | 12 | yes | **DONE** baseline |
| Developer | `developer` | 12 | 1 | 13 | yes | **DONE** R1 |
| Color | `color` | 7 | 0 | 7 | yes | **DONE** baseline |
| Converters | `converters` | 8 | 2 | 10 | yes | **DONE** R2 |
| Generators | `generators` (proposed) | 0 | 8 | 8 | no | **PENDING** R3 |
| Web and SEO | `web` (proposed) | 0 | 8 | 8 | no | **PENDING** R4 |
| Productivity | `productivity` (proposed) | 0 | 8 | 8 | no | **PENDING** R5 |
| **Total** | | **92** | **39** | **131** | **9 of 12** | |

A `files` category is **DEFERRED**. Add it only if the PDF, Excel and archive tools grow past about six tools. Until then, file converters live in `converters` or `image`.

---

## 6. Tool inventory

All 92 tools below are **DONE**. Every one has a script, a spec and a generated page.

| Category | Tools | Count |
|---|---|---:|
| Calculators | `bmi`, `emi`, `percentage`, `pct-change`, `age`, `date-diff`, `compound`, `discount`, `tip`, `units`, `bmr`, `fuel`, `simple-interest`, `profit-margin`, `salary`, `fees`, `break-even`, `time-duration`, `electricity` | 19 |
| Networking | `subnet`, `ip-check`, `port-check`, `mac`, `dns`, `whois`, `bandwidth`, `traceroute`, `rssi` | 9 |
| Security | `pw-gen`, `pw-strength`, `md5`, `sha256`, `b64`, `uuid`, `jwt`, `hash-id`, `entropy`, `totp`, `auth-check` | 11 |
| Text | `word-count`, `case`, `json-fmt`, `diff`, `sort-dedupe`, `csv-json`, `lorem`, `url-encode`, `text-stats`, `find-replace`, `whitespace` | 11 |
| Character | `unicode`, `ascii`, `emoji`, `entities`, `invisible`, `morse`, `fonts` | 7 |
| Image | `compress`, `resize`, `convert`, `exif`, `picker`, `palette`, `favicon`, `placeholder` | 8 |
| Developer | `qr`, `timestamp`, `regex`, `cron`, `json-xml`, `slug`, `gitignore`, `http-status`, `markdown-table`, `json-ts`, `json-schema`, `mime` | 12 |
| Color | `hex-rgb`, `contrast`, `palette-gen`, `gradient`, `cb-sim`, `tints`, `mix` | 7 |
| Converters | `number-base`, `roman`, `fraction`, `scientific`, `date-format`, `timezone`, `image-base64`, `markdown-html` | 8 |
| **Total** | | **92** |

**Current QA evidence, 2026-10-24**

- `node .shots/verify.js` all green
- 4341 tool assertions passed, 0 failed
- 112 internal links checked, 0 broken
- 102 pages checked for the dark theme default
- 13 fonts, 102 preloads and 282.2 KiB payload checked
- GA4 loader on 102 pages, production-only, no AdSense
- 16 screenshots for the 8 new tools at 1440px and 390px, all clean
- `ship-check` clean
- file:// operation clean

---

## 7. Release tracker

### Release 1 — Quick wins — DONE 2026-10-23

| ID | Tool | Category | Dependencies | Status | Spec | Page |
|---|---|---|---|---|---|---|
| `simple-interest` | Simple Interest | calculators | none | **DONE** | yes | yes |
| `profit-margin` | Profit Margin | calculators | none | **DONE** | yes | yes |
| `salary` | Salary Converter | calculators | none | **DONE** | yes | yes |
| `fees` | Payment Fee Calculator | calculators | current PayPal, Stripe and Shopify rates | **DONE** | yes | yes |
| `break-even` | Break-Even Calculator | calculators | none | **DONE** | yes | yes |
| `time-duration` | Time Duration | calculators | none | **DONE** | yes | yes |
| `electricity` | Electricity Bill | calculators | none | **DONE** | yes | yes |
| `find-replace` | Find and Replace | text | none | **DONE** | yes | yes |
| `whitespace` | Whitespace Cleaner | text | none | **DONE** | yes | yes |
| `json-ts` | JSON to TypeScript | developer | none | **DONE** | yes | yes |
| `json-schema` | JSON Schema Generator | developer | none | **DONE** | yes | yes |
| `mime` | MIME Type Lookup | developer | local MIME table | **DONE** | yes | yes |

**Release 1 exit criteria — MET 2026-10-23:** 12 tools live, 12 specs, 12 pages, `qa-tools` green for each, `verify.js` green, tracker updated.

### Release 2 — Converters — DONE 2026-10-24

| ID | Tool | Category | Dependencies | Status | Spec | Page |
|---|---|---|---|---|---|---|
| `number-base` | Number Base Converter | converters | `BigInt` | **DONE** | spec | page |
| `roman` | Roman Numeral Converter | converters | none | **DONE** | spec | page |
| `fraction` | Fraction and Decimal | converters | `BigInt` | **DONE** | spec | page |
| `scientific` | Scientific Notation | converters | none | **DONE** | spec | page |
| `date-format` | Date Format Converter | converters | `dates` | **DONE** | spec | page |
| `timezone` | Time Zone Converter | converters | `Intl` | **DONE** | spec | page |
| `image-base64` | Image and Base64 | converters | FileReader | **DONE** | spec | page |
| `markdown-html` | Markdown and HTML | converters | `marked`, `turndown` | **DONE** | spec | page |

**Extensions**

- [x] Add pressure, energy, power, frequency, angle, fuel economy and data rate to `units`
- [x] Add a release note and QA spec coverage for the new unit families
- [x] Add `tools/converters.html`
- [x] Add the `markdown` bundle to the shared library map

**Release 2 exit criteria — MET 2026-10-24:** 8 tools live, 8 specs, 8 pages, `qa-tools` green for each, `verify.js` green, tracker updated.

**Release 3 exit criteria — MET:** 8 generator tools live, 8 specs, 8 pages, `tools/generators.html`, QR logo overlay mode added to `qr`, JsBarcode vendored and wired, `verify.js` green (4957 assertions), tracker updated.

**Release 4 exit criteria — MET:** 8 Web and SEO tools live, 8 specs, 8 pages, `tools/web.html`, `verify.js` green (5316 assertions), tracker updated.

### Release 3 — Generators

| ID | Tool | Category | Dependencies | Status | Spec | Page |
|---|---|---|---|---|---|---|
| `random` | Random Number and String | generators | crypto | **DONE** | spec | page |
| `dummy-json` | Dummy JSON and CSV | generators | local word lists | **DONE** | spec | page |
| `vcard` | vCard Generator | generators | none | **DONE** | spec | page |
| `wifi-qr` | Wi-Fi QR | generators | `qr` | **DONE** | spec | page |
| `barcode` | Barcode Generator | generators | JsBarcode | **DONE** | spec | page |
| `css-shadow` | CSS Box Shadow | generators | none | **DONE** | spec | page |
| `css-radius` | CSS Border Radius | generators | none | **DONE** | spec | page |
| `html-boilerplate` | HTML Boilerplate | generators | none | **DONE** | spec | page |

**Extensions**

- [x] Add a logo overlay mode to `qr`
- [x] Add `tools/generators.html`
- [x] Add the barcode library to the shared library map and licence folder

### Release 4 — Web and SEO

| ID | Tool | Category | Dependencies | Status | Spec | Page |
|---|---|---|---|---|---|---|
| `serp-preview` | SERP Snippet Preview | web | none | **DONE** | spec | page |
| `meta-tags` | Meta Tag Generator | web | none | **DONE** | spec | page |
| `open-graph` | Open Graph Preview | web | none | **DONE** | spec | page |
| `robots-gen` | robots.txt Generator | web | none | **DONE** | spec | page |
| `sitemap-gen` | Sitemap Generator | web | none | **DONE** | spec | page |
| `schema-markup` | Schema Markup Generator | web | none | **DONE** | spec | page |
| `utm-builder` | UTM Link Builder | web | none | **DONE** | spec | page |
| `csp-gen` | CSP Header Generator | web | none | **DONE** | spec | page |

**Release 4 notes**

- All eight are offline and paste-based. No new network calls.
- `robots-gen` can also parse pasted robots text in a check mode.
- `sitemap-gen` can also validate pasted sitemap XML in a check mode.
- Add `tools/web.html`.

### Release 5 — Productivity

| ID | Tool | Category | Dependencies | Status | Spec | Page |
|---|---|---|---|---|---|---|
| `pomodoro` | Pomodoro Timer | productivity | WebAudio and optional Notifications | **PENDING** | — | — |
| `meeting-planner` | Meeting Time Planner | productivity | `Intl` | **PENDING** | — | — |
| `invoice` | Invoice Generator | productivity | print CSS | **PENDING** | — | — |
| `timesheet` | Timesheet Calculator | productivity | CSV download | **PENDING** | — | — |
| `checklist` | Checklist Generator | productivity | localStorage | **PENDING** | — | — |
| `random-team` | Random Team Maker | productivity | crypto | **PENDING** | — | — |
| `typing-speed` | Typing Speed Test | productivity | none | **PENDING** | — | — |
| `wheel-of-names` | Wheel of Names | productivity | canvas | **PENDING** | — | — |

**Release 5 notes**

- Invoice and timesheet need a clear print/download story before they start.
- Meeting planner needs DST tests for at least two regions.
- Add `tools/productivity.html`.

### Release 6 — Text, developer and network gaps

| ID | Tool | Category | Dependencies | Status | Spec | Page |
|---|---|---|---|---|---|---|
| `text-reverse` | Text Reverser | text | none | **PENDING** | — | — |
| `code-format` | Code Formatter | developer | `js-beautify` and a SQL formatter, or own | **PENDING** | — | — |
| `markdown-preview` | Markdown Preview | text | `marked`, sandboxed iframe | **PENDING** | — | — |
| `html-preview` | HTML Preview | text | sandboxed iframe | **PENDING** | — | — |
| `csv-viewer` | CSV Viewer | text | CSV parser | **PENDING** | — | — |
| `extract` | Email and URL Extractor | text | none | **PENDING** | — | — |
| `text-binary` | Text and Binary | text | none | **PENDING** | — | — |
| `ipv6` | IPv6 Calculator | networking | `BigInt` | **PENDING** | — | — |
| `ip-convert` | IP Address Converter | networking | `BigInt` | **PENDING** | — | — |

**Release 6 notes**

- `code-format` can cover HTML, CSS, XML, SQL and JavaScript with a mode selector. Split it later only if demand justifies separate pages.
- Every preview must run in a sandboxed iframe. Do not inject user HTML into the page.
- IPv6 maths uses `BigInt`; test `/0`, `/128`, link-local and documentation ranges.

### Release 7 — Files and PDF

**Research first. Do not promise these until the spikes pass.**

| ID | Tool | Category | Dependencies | Status | Spec | Page |
|---|---|---|---|---|---|---|
| `svg-png` | SVG to PNG | image | canvas; first test whether `convert` already covers it | **RESEARCH** | — | — |
| `png-ico` | PNG to ICO | image | ICO encoder | **RESEARCH** | — | — |
| `image-pdf` | Image to PDF | image | `pdf-lib` or a minimal PDF writer | **RESEARCH** | — | — |
| `pdf-text` | PDF to Text | converters | `pdfjs-dist` | **RESEARCH** | — | — |
| `pdf-images` | PDF to Images | image | `pdfjs-dist` | **RESEARCH** | — | — |
| `csv-excel` | CSV and Excel | converters | SheetJS | **RESEARCH** | — | — |

**Research gate**

- [ ] Load the library from a local file and test from `file://`.
- [ ] Test the worker setup for `pdfjs-dist` under `file://`.
- [ ] Measure the bundle size and decide whether to lazy-load.
- [ ] Confirm the licence is compatible and add it to `assets/js/vendor/licenses/`.
- [ ] Test a 20 MB file and a 100-page PDF.
- [ ] Confirm memory use and mobile behaviour.
- [ ] Decide go/no-go per tool before adding a registry entry.

### Release 8 — Guides (optional)

- [ ] Choose the first 6 topics
- [ ] Write the guide template
- [ ] Write the articles
- [ ] Add internal links to tools
- [ ] Add `Article` schema
- [ ] Add to sitemap
- [ ] Add a “Guides” footer link
- [ ] QA

---

## 8. Extend-before-add tracker

These are not new pages. They are improvements to existing tools that cover items from `new.md`.

| Existing tool | Extension | Status |
|---|---|---|
| `units` | pressure, energy, power, frequency, angle, fuel economy, data rate | **PENDING** R2 |
| `emi` | mortgage mode, extra payments, payoff date | **PENDING** backlog |
| `discount` | GST and VAT inclusive/exclusive presets | **PENDING** backlog |
| `age` | “as of” date | **PENDING** backlog |
| `qr` | logo overlay, Wi-Fi and vCard presets | **PENDING** R3 for logo |
| `regex` | pattern library and code snippets | **PENDING** backlog |
| `cron` | builder mode | **PENDING** backlog |
| `resize` | crop already implemented | **DONE** baseline |
| `convert` | test SVG input and SVG to PNG output | **PENDING** R7 research |
| `csv-json` | delimiter detection and viewer mode | **PENDING** backlog |
| `json-xml` | YAML validation mode | **PENDING** backlog |
| `pw-gen` | passphrase already implemented | **DONE** baseline |
| `md5`, `sha256` | file checksum already implemented | **DONE** baseline |
| `date-diff` | working days already implemented | **DONE** baseline |
| `text-stats` | reading time already implemented | **DONE** baseline |
| `word-count` | character, sentence and paragraph counts already implemented | **DONE** baseline |

---

## 9. Deferred and blocked ideas

| Idea | Why it is not in the current roadmap | Disposition |
|---|---|---|
| Short link generator / URL shortener | Needs a backend, a database and abuse controls | **DEFERRED** |
| HTTP header checker | Browser CORS makes it unreliable without a proxy | **DEFERRED** |
| Redirect checker | Same CORS problem; proxy would leak the URL | **DEFERRED** |
| SSL certificate checker | Cannot inspect arbitrary certificates from the browser | **DEFERRED** |
| Website status checker | CORS and privacy | **DEFERRED** |
| IP geolocation lookup | Needs a network service; existing `ip-check` is offline | **DEFERRED** |
| PDF to DOCX / DOCX to PDF | Heavy libraries and poor layout fidelity | **DEFERRED** |
| Income tax calculator | Country and year specific; needs dated brackets and maintenance | **DEFERRED** |
| Carbon footprint | Needs emission factors and disclosed assumptions | **DEFERRED** |
| Crossword generator | Grid and word-list algorithm; lower priority | **DEFERRED** |
| Word search generator | Same | **DEFERRED** |
| Sudoku generator | Same | **DEFERRED** |
| ZIP size estimator | Any number would be a guess | **DEFERRED** |
| Report generator / testimonial generator | Too vague; needs a concrete spec | **DEFERRED** |
| CSS animation generator | Useful, but lower priority than the core gaps | **BACKLOG** |
| Tailwind class helper | Tailwind changes too quickly to keep a useful local reference | **DEFERRED** |
| Docker Compose generator | Template tool; lower priority | **BACKLOG** |
| Nginx config generator | Template tool; lower priority | **BACKLOG** |
| Website ROI calculator | Pure maths, but lower priority | **BACKLOG** |
| Ad revenue calculator | Pure maths, but lower priority | **BACKLOG** |
| Affiliate commission calculator | Pure maths, but lower priority | **BACKLOG** |
| Loan payoff calculator | Better as an `emi` extension | **BACKLOG** |
| Mortgage calculator | Better as an `emi` extension | **BACKLOG** |
| GST / VAT calculator | Better as a `discount` extension | **BACKLOG** |
| Age on a specific date | Better as an `age` extension | **BACKLOG** |
| ASCII art generator | Needs font data; lower priority | **BACKLOG** |
| HTML table generator | Overlaps with `markdown-table` and `csv-json` | **BACKLOG** |
| HTML, CSS and XML validators | A real validator is large; basic checks can mislead | **BACKLOG** |
| SQL seed generator | Could be a `dummy-json` mode | **BACKLOG** |
| CSV sample generator | Could be a `dummy-json` mode | **BACKLOG** |
| Sitemap report generator | Could be a `sitemap-gen` check mode | **BACKLOG** |
| CSV report generator | Could be a `timesheet` or `invoice` export | **BACKLOG** |
| PDF report generator | Depends on the PDF research gate | **BACKLOG** |

---

## 10. QA tracker

| Check | Command | Baseline | Current | Status |
|---|---|---|---|---|
| Shared libraries | `node .shots/lib-test.js` | green | 113 pass, 0 fail | **DONE** |
| Self-hosted fonts | `node .shots/font-check.js` | new | green, 13 files, 120 pages | **DONE** |
| GA4 analytics | `node .shots/analytics-check.js` | new | green, 120 pages, no AdSense | **DONE** |
| Token contract | `node .shots/token-contract.js` | green | clean, 26 colour tokens | **DONE** |
| Theme snippet | `node .shots/theme-snippet.js --check` | green, 81 pages | green, 120 pages | **DONE** |
| Theme behaviour | `node .shots/theme-probe.js` | green | green, 120 pages | **DONE** |
| Shell pages | `node .shots/qa.js` | green | green, 123 links | **DONE** |
| Tool pages | `node .shots/qa-tools.js` | 72 tools, 3237 checks, 0 fail | 108 tools, 5316 checks, 0 fail | **DONE** |
| Shipping | `node .shots/ship-check.js` | clean, 90 links | clean, 123 links, file:// | **DONE** |
| Full suite | `node .shots/verify.js` | all green | all green | **DONE** |
| Page QA | `node .shots/qa-pages.js` | not written | — | **PENDING** |
| SEO check | `node .shots/seo-check.js` | not written | — | **PENDING** |
| Sitemap check | `node .shots/sitemap-check.js` | not written | — | **PENDING** |
| Axe on new pages | `node .shots/theme-audit.js` | existing pages pass | 120 pages, 0 AA failures in dark and light | **DONE** |
| All-pages probe | `node .shots/audit/probe-all.js` | new | 120 pages clean at 1440px and 390px | **DONE** |
| file:// on new pages | `ship-check.js` | existing pages pass | representative page + home | **PENDING** |
| Privacy audit | manual | not done | GA4 disclosed in `AGENTS.md`; legal copy deferred | **PENDING** |
| Final launch verify | `node .shots/verify.js` | baseline green | R2 green; launch checks not started | **PENDING** |

**Release QA gate**

- [x] `node .shots/gen-pages.js`
- [x] `node .shots/qa-tools.js <new ids>`
- [x] `node .shots/font-check.js`
- [x] `node .shots/analytics-check.js`
- [ ] `node .shots/qa-pages.js`
- [ ] `node .shots/gen-sitemap.js`
- [ ] `node .shots/seo-check.js`
- [ ] `node .shots/sitemap-check.js`
- [x] `node .shots/theme-audit.js`
- [x] `node .shots/audit/probe-all.js`
- [x] `node .shots/ship-check.js`
- [x] `node .shots/verify.js`
- [x] Update `TRACKER.md`
- [x] Update `AGENTS.md` with `node .shots/gen-inventory.js`

---

## 11. Progress log

| Date | Change | Evidence |
|---|---|---|
| 2026-10-23 | Baseline measured and recorded | 72 live tools, 8 categories, 72 specs; `verify.js` all green, 3237 checks passed, 0 failed, 90 links checked, 81 pages theme-checked |
| 2026-10-23 | Build tracker created | This file |
| 2026-10-23 | Added the tracker pointer to `AGENTS.md` | `AGENTS.md` Work state and Layout |
| 2026-10-23 | Decisions D1 to D8 answered or approved | See section 2 |
| 2026-10-23 | Self-hosted the exact 13 Inter Tight and JetBrains Mono woff2 subsets | `font-check.js` green, 282.2 KiB, 93 preloads, no remote font host |
| 2026-10-23 | Completed Release 1: 12 new tools | 12 specs, 540 spec assertions, 0 failures; registry synced to 84 live |
| 2026-10-23 | Added production-only GA4 `G-TLJG5X1F8F` to all 93 pages | `analytics-check.js` green, top-of-head loader, no AdSense, GA4 privacy flags; aligned with the official gtag.js install and GA4 configuration pages |
| 2026-10-23 | Full suite green after R1, fonts and GA4 | 3777 tool assertions, 0 failures, 102 links, 93 theme-checked pages |
| 2026-10-24 | Full MCP audit of all 93 pages | 1440px and true 390px; 0 broken internal links, 0 failed requests; evidence in `.shots/audit/` |
| 2026-10-24 | Removed systemic CLS by reserving the masthead height | `min-height` 61px / 108px below 900px; throttled 390px CLS 0.00, home LCP 1349ms |
| 2026-10-24 | Fixed the accessibility defects the audit found | 9 invalid output labels, 30 unlabelled controls, category group `h2`; Lighthouse 100/100/100/100 on calculators mobile |
| 2026-10-24 | Fixed the light theme's signal contrast in the solver | `--signal` `#a24a00`; tint composited over the worst surface; axe 0 AA in both themes; dark theme untouched |
| 2026-10-24 | Added the footer nav landmark and vendored axe-core | 93/93 pages have a labelled `nav`; theme audit runs offline; all-pages probe clean |
| 2026-10-24 | Completed Release 2: 8 converter tools, the `units` extension and the `converters` category | 92 live tools, 9 categories, 102 pages; 4212 tool assertions, 0 failures; RFC 4648, NIST SP 811, EPA, CommonMark/GFM and timeanddate references checked |
| 2026-10-24 | Adopted bait debugging as the default bug method | Full method, bait-placement table and worked example in `AGENTS.md`; short contract in `.shots/BUILD-BRIEF.md` and the global agent notes |
| 2026-10-24 | Fixed the two unlabelled output textareas the all-pages probe found | Bait probe named `image-base64-output` and `markdown-html-output`; both now use `aria-labelledby`; the specs assert the accessible name (75 and 83 checks) |
| 2026-10-24 | Made every clock-style tool tick live and put Timestamp Converter into live mode by default | Time Zone, Date Format and Cron follow now; Timestamp opens with an empty input, rebuilds every row from one snapshot each second, pins on typed input, shows validation for invalid input, and resumes live when cleared; timezone spec also checks the same instant in New York and Tokyo; full `verify.js` 4341 assertions, 0 failures |

Add one row per completed batch, page or tool. Keep the dashboard and milestone table in sync.

---

## 12. How to update this tracker

1. Pick the next item from the current release.
2. Set it to **IN PROGRESS** in this file.
3. Build the tool or page.
4. Run the release checks for that item.
5. Update the item to **DONE** only when the definition of done is met.
6. Update the dashboard counts, milestone table, QA table and progress log.
7. If a decision changes, update section 2 and unblock the affected items.
8. At the end of a release, run the full `verify.js`, regenerate the inventory, and update `AGENTS.md`.

**Useful commands**

```text
node .shots/gen-pages.js
node .shots/qa-tools.js <id>
node .shots/font-check.js
node .shots/analytics-check.js
node .shots/qa-pages.js
node .shots/gen-sitemap.js
node .shots/seo-check.js
node .shots/sitemap-check.js
node .shots/theme-audit.js
node .shots/ship-check.js
node .shots/verify.js
node .shots/sync-status.js
node .shots/gen-inventory.js
```

**Rule:** do not mark a tool **DONE** because the page renders. It is done when its spec proves the maths, the edge cases and the copy action.
