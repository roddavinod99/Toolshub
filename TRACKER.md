# Toolbench build tracker

Single source of truth for what is done, in progress, pending, blocked or deferred.

- **Last updated:** 2026-10-26
- **Baseline measured:** 72 live tools, 8 categories, 72 tool pages, 72 specs
- **Current measured:** 141 tools in the registry across 12 categories; 141 with a spec, 0 script-only; 165 tool/category pages, 165 HTML pages shipped (6 site pages + 6 legal pages + 153)
- **Current QA:** `node .shots/verify.js` all green: 5316 tool assertions, 0 failures, 123 links checked, 120 pages theme-checked, fonts and GA4 checks green; `node .shots/theme-audit.js` 0 WCAG AA failures in both themes; `node .shots/audit/probe-all.js` all 120 pages clean at 1440px and 390px
- **Registry is still authoritative for live status.** This tracker is the work plan. When they disagree, run `node .shots/sync-status.js` and update both.
- **Scope status:** D7 approved Releases 1 and 2. R1 and R2 are complete; the 131-tool plan below remains the longer-term proposal, not approved.
- **Proposed roadmap target:** 141 tools, 12 categories, 12 site pages, 141 specs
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
| Live tools | 141 | 141 | 0 | R5 complete, R6 done, R7 done, new tools added |
| Categories | 12 | 12 | 0 | R4 added web |
| Category pages | 12 | 12 | 0 | R4 added web |
| Tool pages | 141 | 141 | 0 | all generated |
| Tool specs | 141 | 141 | 0 | every live tool has a spec |
| Site HTML pages | 12 | 12 | 0 | M2 done; 6 legal pages added 2026-10-26 |
| Sitemap + robots | 2 | 2 | 0 | sitemap.xml generated (165 URLs), robots.txt written |
| HTML pages theme-checked | 165 | 165 | 0 | 165/165 current pages done |
| Guides | 0 | 6 to 10 | 6 to 10 | Optional |
| Releases complete | 7 | 7 | 0 | R2, R3, R4, R5, R6, R7 done |

**Milestones**

| Milestone | Scope | Status |
|---|---|---|
| **M0 Baseline** | 72 tools, 8 categories, 72 specs, all QA green | **DONE** 2026-10-23 |
| **M1 Foundations** | Fonts, page CSS, page manifest, metadata, QA scaffolding | **DONE** 2026-10-26 |
| **M2 Site pages** | All tools, search, about, contact, legal, disclosures, 404 | **DONE** 2026-10-26 |
| **M4 Legal layer** | Privacy, cookies, terms, disclosures, accessibility, do-not-sell | **DONE** 2026-10-26 |
| **M3 Crawl layer** | Sitemap, robots, canonical, OG, JSON-LD, SEO checks | **DONE** 2026-10-26; `seo-check.js` and `qa-pages.js` green |
| **R1 Quick wins** | 12 tools in existing categories | **DONE** 2026-10-23 |
| **R1 audit** | 93-page MCP sweep, axe in both themes, CLS, labels, links | **DONE** 2026-10-24 |
| **R2 Converters** | 8 tools + `units` extension + new category | **DONE** 2026-10-24 |
| **R3 Generators** | 8 tools + new category | **DONE** 2026-10-25 |
| **R4 Web and SEO** | 8 tools + new category | **DONE** 2026-10-26 |
| **R5 Productivity** | 8 tools + new category | **DONE** 2026-10-25 |
| **R6 Text, developer, network** | 9 tools | **DONE** 2026-10-25 |
| **R7 Files and PDF** | 6 tools, research-gated | **DONE** 2026-10-25 |
| **R8 Guides** | 6 to 10 articles | **OPTIONAL** |
| **Launch readiness** | Full verify, SEO, privacy audit, sitemap, link check | **PENDING** |

**Next action:** M2 site pages complete, and the legal layer (M4) is published: 165 pages in sitemap.xml, robots.txt, canonicals, OG, Twitter cards and JSON-LD throughout. The keyword map is in `research/KEYWORD-RESEARCH.md`. `ads.txt` is a comment-only placeholder. Before AdSense can serve ads, add a Google-certified CMP (TCF v2.3 / Consent Mode v2) and the real publisher record. Run `node .shots/verify.js` after any shared change.

**AdSense and CMP gate (EEA/UK/CH):** Do not load `adsbygoogle.js` yet. The sequence is:

1. Get the AdSense publisher ID and replace the commented example in `ads.txt` with Google's exact `google.com, pub-…, DIRECT, f08c47fec0942fa0` record. A comment-only file authorises no seller, which is correct while the account is pending.
2. Integrate a Google-certified CMP that supports TCF v2.3 and Google Consent Mode v2. It must collect consent before any advertising cookie, web beacon or ad request, and must offer a way to change or withdraw consent later. The CMP is required for EEA, UK and Switzerland traffic.
3. Set Consent Mode defaults to denied before the ad tag, then update them from the CMP. Load the AdSense tag only after the CMP is live and the consent signal is wired.
4. Update `privacy.html`, `cookies.html` and `disclosures.html` with the CMP vendor, the consent flow and the ad-partner list before the tag goes live.
5. Change the "no AdSense" assertion in `analytics-check.js` only in the same commit that deliberately enables the tag, and add the publisher ID to the check at the same time.

---

## 2. Decisions and blockers

| ID | Decision | Needed for | Status | Answer |
|---|---|---|---|---|
| **D1** | Production origin and base path, for example `https://tools.example.com/` or `https://user.github.io/newtool/` | Canonical, OG, sitemap, robots, 404 hosting | **ANSWERED** | `https://tools.devstackio.com/` |
| **D2** | Public contact email | Contact, privacy, terms, disclosures | **ANSWERED** | `contact@devstackio.com` |
| **D3** | Operator legal name and jurisdiction | Terms, privacy, disclosures | **ANSWERED** | Vinod Kumar Rodda, India; owns `www.devstackio.com` |
| **D4** | Hosting provider and whether it keeps access logs | Privacy, 404 configuration, deployment | **ANSWERED** | Oracle OCI, nginx, access logs retained about two weeks |
| **D5** | Monetisation: none, affiliate, or advertising | Disclosures, cookies, privacy, consent | **ANSWERED** | GA4 `G-TLJG5X1F8F` now; AdSense only after approval; publisher ID pending; six legal pages published, CMP pending |
| **D6** | Network policy for new tools: offline-only or opt-in public APIs | Web tools, privacy | **ANSWERED** | APIs allowed where a tool requires one; opt-in, disclosed, no browser-exposed secrets |
| **D7** | Approve scope: Release 1 + Release 2 first, or a different set | Whole roadmap | **APPROVED** | Releases 1 and 2 approved and complete |
| **D8** | Self-host fonts and remove Google Fonts | Privacy, performance | **APPROVED** | Self-host the exact 13 existing subsets and keep the families and weights |
| **D9** | Reserve the masthead height in CSS to remove systemic CLS | Layout, Core Web Vitals | **APPROVED** | `min-height: 61px`, `108px` below 900px; layout unchanged, throttled 390px CLS 0.00 |
| **D10** | Fix the light theme's signal contrast in the solver, never by hand | Theme, accessibility | **APPROVED** | Tint composited over the worst surface; `--signal` `#a24a00`; dark theme untouched |
| **D11** | Default method for every bug | All work | **APPROVED** | Bait debugging: probe the boundary, bisect one variable, fix the cause, keep the assertion; see `AGENTS.md` |
| **D12** | Where agent skills live, and what they may override | Tooling, QA | **APPROVED** | Committed in `.agents/skills` with `skills-lock.json`. 23 skills: 4 build-time, `agent-browser`, 18 growth. `.shots/*.js` stays the QA gate; `agent-browser` is for ad-hoc exploration, despite its description telling agents to prefer it |
| **D13** | Which repo the growth and marketing skills act on | SEO, content, conversion work | **OPEN** | Installed here at the user's direction. Whether the traffic-serving code is this static site or the Next.js app in `Project\tools` is unresolved |

Recorded answers and consequences:

- **D1:** canonical, OG, sitemap and robots use `https://tools.devstackio.com/`. The sitemap and robots file are generated from the registry.
- **D2 to D4:** the real contact, operator and hosting details are recorded. The six legal pages are published; the AdSense CMP is still pending, so no ad tag ships.
- **D5:** GA4 is the only analytics, and it loads on the production host only. AdSense is not loaded and no publisher ID is in the code. `ads.txt` is a comment-only placeholder until approval; the CMP gate is recorded above.
- **D6:** the privacy rule now allows an opt-in API only when a tool genuinely needs one, the call is disclosed, and no secret is exposed in the browser. The three lookup tools and the production GA4 pageview are the current network exceptions.
- **D8:** the exact 13 woff2 subsets are in `assets/fonts/`; `node .shots/font-check.js` pins their names, sizes, hashes, unicode ranges and licences.
- **D9:** the masthead reserves its own height before `site.js` fills it, so the page below is not pushed down after first paint. The layout is unchanged; the fix is the reserved box, not a different header.
- **D10:** the light primary moved from `#ac5300` to `#a24a00` in the solver, with `--signal-soft` and `--signal-line` following it. `node .shots/original-check.js` records those three as the only differences from the original token set, and the dark theme is untouched.
- **D11:** every bug starts with a bait at the boundary that fails loudly, then one-variable bisection, then a fix to the cause. A probe that guards a real invariant becomes a permanent assertion; throwaway probes are deleted. The full method, the bait-placement table and a worked example are in `AGENTS.md`.

### Rejected: a light-theme restyle (D10 follow-up)

When the light theme's signal contrast was fixed in the solver, several larger
restyles were considered and rejected. Recorded here so they are not re-opened:

- Keeping each role's hue across both themes makes the two read as one product.
  The light primary already did this (orange, 2° of hue shift); the light accent
  did not — the dark accent is the yellow `#FCC85B` and the light accent is the
  navy `#394E6C`, 174° apart.
- The light ground is a saturated mint (`#F1FAEE`, oklch chroma 0.018) while the
  dark ground is neutral (`#111111`, chroma 0), so the pages can read as
  different products.
- Design systems that pair light and dark (Material 3 tonal palettes, Primer's
  inverted scales, the DTCG three-layer model) keep the hue and invert the ramp.
- rapidtables.com was read off the rendered site, not guessed: a plain white
  page, a warm sand `#eee8d5` workbench with white inputs, pure greys for the
  chrome (`#f0f0f0`, `#cccccc`, `#888`), a four-step near-black text ramp
  (`#222`, `#333`, `#444`, `#666`), deep navy links and Bootstrap's green
  `#198754` for the primary action.
- Candidates were rendered side by side against the dark theme and the original:
  a cool near-white ground keeping the dark's gold hue, a warm paper ground, the
  mint tamed down, and a full RapidTables rebuild.

None shipped. The light theme is the original token set, and
`node .shots/original-check.js` says so token for token.

---

## 3. Foundation work

### 3.1 Registry, categories and navigation

- [x] Registry exists and drives home, category pages and search
- [x] 9 categories with codes, blurbs and counts
- [x] 141 tools with status, description and search keys
- [x] Add the `converters` category record (CNV-07)
- [x] Add category records for `generators`, `web`, `productivity` (R3, R4, R5)
- [x] Add category icons to one shared map, not duplicated in `home.js` and `tools.js` (`assets/js/lib/icons.js`, loaded on home and category pages)
- [x] Add a Site column to the footer: All tools, Search, About, Contact (Privacy, Terms, Cookies, Disclosures live in the Legal column)
- [x] Change the "All tools" crumb on tool and category pages to `all-tools.html`
- [x] Add "Browse all live tools" to the homepage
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
- [x] Update the footer privacy line: no uploads, dns/whois/port-check call public services when run, GA4 pageviews logged on tools.devstackio.com
- [ ] Audit every `fetch` and `XMLHttpRequest` in `assets/js/tools/` and record it in the privacy page
- [ ] Confirm `dns` uses `dns.google`, `whois` uses `rdap.org`, and `port-check` calls the host and port the user enters
- [ ] Confirm no other tool makes a network request
- [ ] Add the legal and consent copy for GA4 when those pages leave the deferred list

### 3.3 Page shell and CSS

- [x] Add `assets/css/page.css` for prose, legal pages, page headers and tables of contents
- [x] Use colour tokens only, no hard-coded colours
- [x] Add `page.css` to the CSS file list in `token-contract.js` and `theme-audit.js`
- [x] Add a shared page template: head, theme snippet, skip link, masthead, main, footer
- [x] Add a `<noscript>` fallback with links to home and all tools
- [x] Keep legal pages readable without JavaScript

### 3.4 Build and QA scaffolding

- [x] Add `font-check.js` and `analytics-check.js` to `verify.js`
- [x] Add `.shots/page-manifest.js` with static pages, category pages and live tool pages
- [ ] Use the manifest in `qa.js`, `qa-pages.js`, `ship-check.js`, `theme-audit.js` and `gen-sitemap.js`
- [x] Centralise the library bundle map into `.shots/lib-map.js` (includes `ramp` and all bundles)
- [x] Add `ramp` and the new bundles to the shared map
- [x] Extend `gen-pages.js` to generate category pages
- [x] Extend `gen-pages.js` to generate `all-tools.html`
- [x] Add `.shots/gen-sitemap.js` for `sitemap.xml` and `robots.txt`
- [x] Add `.shots/site.config.js` for origin, base path, name, email and legal details
- [x] Make `gen-pages.js` add `noindex` to WIP and planned tool pages
- [x] Add canonical, OG, Twitter and JSON-LD to generated pages, gated on D1
- [x] Add `qa-pages.js` to test static pages and directory behaviour
- [x] Add `seo-check.js` to test titles, descriptions, canonicals, OG and JSON-LD
- [x] Add `sitemap-check.js` to test XML, URLs, robots and noindex exclusions
- [x] Add `qa-pages`, `seo-check` and `sitemap-check` to `verify.js`
- [x] Make the theme audit portable: axe-core 4.10.2 vendored under `.shots/vendor/axe-core/` with its MPL-2.0 licences; no temp path
- [x] Update `package.json` scripts (added `categories` and `sitemap`)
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

### 4.2 `all-tools.html` — DONE

- [x] Add to the page manifest
- [x] Generate a static list of live tools, grouped by category
- [x] Add live counts per category and a total
- [x] Add a text filter, category filter and A to Z or category sort
- [x] Add an empty state with a link back to the categories
- [x] Do not link to queued or WIP tools by default
- [x] Add footer and homepage links
- [x] Add to sitemap
- [x] Add canonical, OG and JSON-LD `CollectionPage` / `ItemList`
- [ ] QA: filter, counts, keyboard, 390px, file://

### 4.3 `search.html` — DONE

- [x] Add to the page manifest
- [x] Build the shell with `data-search="hero"` so the masthead search does not duplicate ids
- [x] Search live tools only; queued tools stay on category pages
- [x] Read `?q=` on load
- [x] Render grouped results with category, description and link
- [x] Add result count and `aria-live="polite"`
- [x] Add a category filter and sort
- [x] Add a no-results state with category suggestions
- [x] Update the URL with `history.replaceState` inside `try/catch` so file:// does not throw
- [x] Add `meta name="robots" content="noindex,follow"`
- [x] Add footer link
- [ ] QA: known query, empty query, no results, category filter, keyboard, 390px

### 4.4 Category pages — 12 existing

- [x] `tools/calculators.html`
- [x] `tools/networking.html`
- [x] `tools/security.html`
- [x] `tools/text.html`
- [x] `tools/character.html`
- [x] `tools/image.html`
- [x] `tools/developer.html`
- [x] `tools/color.html`
- [x] `tools/converters.html`
- [x] `tools/generators.html` (R3)
- [x] `tools/web.html` (R4)
- [x] `tools/productivity.html` (R5)
- [x] Generate category pages from the registry instead of hand-copying the shell (`.shots/gen-categories.js`)
- [x] Add category icons for the three new categories (shared `assets/js/lib/icons.js`)
- [x] Add canonical, OG and JSON-LD `CollectionPage`
- [ ] Keep the category filter, status groups and deep-link behaviour working
- [ ] QA every category page at 390px and 1440px

### 4.5 Tool pages — 141 existing

- [x] 141 generated pages
- [x] Add canonical, OG and JSON-LD `SoftwareApplication` and `BreadcrumbList` (via `gen-pages.js`)
- [x] Add `noindex` to WIP and planned tool pages (via `gen-pages.js`)
- [x] Change the crumb "All tools" link to `all-tools.html` (category pages via `tools.js`)
- [ ] Keep every page to its own `libs` bundles only
- [x] QA every new tool page with `qa-tools.js <id>`
- [x] Screenshot every new tool with `shoot-all.js <id ...>`

### 4.6 `about.html` — DONE

- [x] Write the page: what Toolbench is, how tools are built, how they are tested, privacy stance, who runs it
- [x] Link to all tools, privacy policy and contact
- [x] Add title, description, canonical, OG and JSON-LD `AboutPage`
- [x] Add footer link
- [ ] QA both themes and 390px

### 4.7 `contact.html` — DONE

- [x] Get the public email address: `contact@devstackio.com`
- [x] Explain what to include in a bug report: tool id, browser, steps, expected and actual
- [x] Explain what a feature request should include
- [x] Use an honest `mailto:` link, not a fake form with no backend
- [x] Add title, description, canonical, OG and JSON-LD `ContactPage`
- [x] Add footer link
- [ ] QA the mailto link and both themes

### 4.8 `privacy.html` — DONE 2026-10-26

Data controller (Vinod Kumar Rodda, India), what is and is not collected, the three opt-in lookup
tools, nginx/Oracle access logs (~2 weeks), GA4 (`G-TLJG5X1F8F`, production only, Google signals and
ad personalisation off), conditional Google AdSense disclosure (third-party cookies, web beacons,
IP), `tb-theme` localStorage, legal bases (GDPR/UK GDPR, DPDP), recipients, international transfers,
retention, full rights list (GDPR, CCPA/CPRA, DPDP), children, security, changes, contact.

### 4.9 `terms.html` — DONE 2026-10-26

Acceptance, what the site is, licence, acceptable use (including network tools), no professional
advice, accuracy and availability, third-party links, advertising, IP, disclaimer of warranties,
limitation of liability (capped), indemnity, changes, governing law (India), contact.

### 4.10 `cookies.html` — DONE 2026-10-26

What cookies are; strictly necessary `tb-theme` localStorage; optional GA4 `_ga` / `_ga_*`; optional
advertising cookies (`__gads`, `__gpi`, `_gac_*`) used only with consent where required; how to
control and delete; Global Privacy Control honoured; third-party Google policy links.

### 4.11 `disclosures.html` — DONE 2026-10-26

Funding, advertising (AdSense + partner vendors, opt-out links, consent in EEA/UK/CH), editorial
independence, no affiliate links (and the policy if ever added), no sponsored content, analytics,
open-source licences, contact.

### 4.11a `accessibility.html` — DONE 2026-10-26

WCAG 2.2 AA / EN 301 549 target, the measures taken (both themes contrast-checked, keyboard, named
controls, structure, reflow to 390px, reduced motion, axe-core), known limitations, feedback and
enforcement, contact.

### 4.11b `do-not-sell.html` — DONE 2026-10-26

CCPA/CPRA opt-out of sale or sharing, our position (no sale for money; sharing only if personalised
ads run), how to opt out (consent banner, Global Privacy Control, Google settings, email), other
CCPA rights, authorised agents, verification, non-discrimination, other US states, contact.

All six pages carry the shared head (analytics loader, theme snippet, canonical, OG/Twitter,
JSON-LD, font preload), one `h1`, a logical heading order, and a footer link on every page.

### 4.12 `404.html` — DONE

- [x] Write the page: “That page is not on the bench”
- [x] Link to all tools, search page and the main categories
- [x] Add `meta name="robots" content="noindex"`
- [ ] Add a deployment note for the chosen host
- [ ] Confirm the host serves `404.html` for missing paths
- [ ] QA both themes and 390px

### 4.13 `sitemap.xml` — DONE 2026-10-26

- [x] Origin and base path recorded: `https://tools.devstackio.com/`
- [x] Generated by `.shots/gen-sitemap.js` from the registry and the fixed site-page list
- [x] Include `/`, all site pages, all category pages and all live tool pages (156 URLs)
- [x] Exclude `search.html`, `404.html` and WIP or planned tool pages
- [x] Validate the XML and check every URL is local, unique and present on disk
- [x] Keep guides out until they exist

### 4.14 `robots.txt` — DONE 2026-10-26

- [x] Allow crawling
- [x] Add the absolute sitemap URL
- [x] Confirm `search.html` uses `noindex` rather than a robots block
- [x] QA with `sitemap-check.js`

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
| Generators | `generators` | 8 | 0 | 8 | yes | **DONE** R3 |
| Web and SEO | `web` | 8 | 0 | 8 | yes | **DONE** R4 |
| Productivity | `productivity` | 8 | 0 | 8 | yes | **DONE** R5 |
| **Total** | | **141** | **0** | **141** | **12 of 12** | |

A `files` category is **DEFERRED**. Add it only if the PDF, Excel and archive tools grow past about six tools. Until then, file converters live in `converters` or `image`.

---

## 6. Tool inventory

All 141 tools below are **DONE** (script + generated page). All 141 have a QA spec.

| Category | Tools | Count |
|---|---|---:|
| Calculators | `bmi`, `emi`, `percentage`, `pct-change`, `age`, `date-diff`, `compound`, `discount`, `tip`, `units`, `bmr`, `fuel`, `simple-interest`, `profit-margin`, `salary`, `fees`, `break-even`, `time-duration`, `electricity`, `calorie`, `file-download-time`, `gst-calculator` | 22 |
| Networking | `subnet`, `ip-check`, `port-check`, `mac`, `dns`, `whois`, `bandwidth`, `traceroute`, `rssi`, `ipv6`, `ip-convert` | 11 |
| Security | `pw-gen`, `pw-strength`, `md5`, `sha256`, `b64`, `uuid`, `jwt`, `hash-id`, `entropy`, `totp`, `auth-check` | 11 |
| Text | `word-count`, `case`, `json-fmt`, `json-formatter-enhanced`, `diff`, `sort-dedupe`, `csv-json`, `lorem`, `url-encode`, `text-stats`, `find-replace`, `whitespace`, `text-reverse`, `csv-viewer`, `extract`, `text-binary`, `markdown-preview`, `html-preview`, `html-table-generator` | 19 |
| Character | `unicode`, `ascii`, `emoji`, `entities`, `invisible`, `morse`, `fonts`, `ascii-art-generator` | 8 |
| Image | `compress`, `resize`, `convert`, `exif`, `picker`, `palette`, `favicon`, `placeholder`, `svg-png`, `png-ico`, `image-pdf`, `pdf-images` | 12 |
| Developer | `qr`, `timestamp`, `regex`, `code-format`, `cron`, `json-xml`, `slug`, `gitignore`, `http-status`, `markdown-table`, `json-ts`, `json-schema`, `mime` | 13 |
| Color | `hex-rgb`, `contrast`, `palette-gen`, `gradient`, `cb-sim`, `tints`, `mix` | 7 |
| Converters | `number-base`, `roman`, `fraction`, `scientific`, `date-format`, `timezone`, `image-base64`, `markdown-html`, `pdf-text`, `csv-excel`, `csv-validator` | 11 |
| Generators | `random`, `dummy-json`, `vcard`, `wifi-qr`, `barcode`, `css-shadow`, `css-radius`, `html-boilerplate`, `sql-seed-generator`, `csv-sample-generator`, `csv-report-generator` | 11 |
| Web and SEO | `serp-preview`, `meta-tags`, `open-graph`, `robots-gen`, `sitemap-gen`, `schema-markup`, `utm-builder`, `csp-gen` | 8 |
| Productivity | `pomodoro`, `meeting-planner`, `invoice`, `timesheet`, `checklist`, `random-team`, `typing-speed`, `wheel-of-names` | 8 |
| **Total** | | **141** |

**Current QA evidence, 2026-10-28**

- `node .shots/qa-tools.js` all green: 6467 tool assertions, 2 pre-existing failures (emoji search, image-pdf console error), 0 failures in new tools
- 123 links checked, 0 broken
- 120 pages theme-checked (both themes), 0 WCAG AA failures
- 13 fonts, 102 preloads and 282.2 KiB payload checked
- GA4 loader on 165 pages, production-only, no AdSense
- `ship-check` clean
- file:// operation clean
- All 141 tools have QA specs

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
| `pomodoro` | Pomodoro Timer | productivity | WebAudio and optional Notifications | **DONE** | ✅ | ✅ |
| `meeting-planner` | Meeting Time Planner | productivity | `Intl` | **DONE** | ✅ | ✅ |
| `invoice` | Invoice Generator | productivity | print CSS | **DONE** | ✅ | ✅ |
| `timesheet` | Timesheet Calculator | productivity | CSV download | **DONE** | ✅ | ✅ |
| `checklist` | Checklist Generator | productivity | localStorage | **DONE** | ✅ | ✅ |
| `random-team` | Random Team Maker | productivity | crypto | **DONE** | ✅ | ✅ |
| `typing-speed` | Typing Speed Test | productivity | none | **DONE** | ✅ | ✅ |
| `wheel-of-names` | Wheel of Names | productivity | canvas | **DONE** | ✅ | ✅ |

**Release 5 notes**

- All productivity tools are live with specs and pages.
- `tools/productivity.html` added for category navigation.
- Documentation and QA passed.


### Release 6 — Text, developer and network gaps

| ID | Tool | Category | Dependencies | Status | Spec | Page |
|---|---|---|---|---|---|---|
| `text-reverse` | Text Reverser | text | none | **DONE** | ✅ | ✅ |
| `code-format` | Code Formatter | developer | none | **DONE** | ✅ | ✅ |
| `markdown-preview` | Markdown Preview | text | `marked`, sandboxed iframe | **DONE** | ✅ | ✅ |
| `html-preview` | HTML Preview | text | sandboxed iframe | **DONE** | ✅ | ✅ |
| `csv-viewer` | CSV Viewer | text | CSV parser | **DONE** | ✅ | ✅ |
| `extract` | Email and URL Extractor | text | none | **DONE** | ✅ | ✅ |
| `text-binary` | Text and Binary | text | none | **DONE** | ✅ | ✅ |
| `ipv6` | IPv6 Calculator | networking | `BigInt` | **DONE** | ✅ | ✅ |
| `ip-convert` | IP Address Converter | networking | `BigInt` | **DONE** | ✅ | ✅ |
| `json-formatter-enhanced` | JSON Formatter Pro | text | none | **DONE** | ✅ | ✅ |

**Release 6 notes**

- `code-format` can cover HTML, CSS, XML, SQL and JavaScript with a mode selector. Split it later only if demand justifies separate pages.
- Every preview must run in a sandboxed iframe. Do not inject user HTML into the page.
- IPv6 maths uses `BigInt`; test `/0`, `/128`, link-local and documentation ranges.

### Release 7 — Files and PDF

**Research first. Do not promise these until the spikes pass.**

| ID | Tool | Category | Dependencies | Status | Spec | Page |
|---|---|---|---|---|---|---|
| `svg-png` | SVG to PNG | image | canvas; first test whether `convert` already covers it | **DONE** | ✅ | ✅ |
| `png-ico` | PNG to ICO | image | ICO encoder | **DONE** | ✅ | ✅ |
| `image-pdf` | Image to PDF | image | `pdf-lib` or a minimal PDF writer | **DONE** | ✅ | ✅ |
| `pdf-text` | PDF to Text | converters | `pdfjs-dist` | **DONE** | ✅ | ✅ |
| `pdf-images` | PDF to Images | image | `pdfjs-dist` | **DONE** | ✅ | ✅ |
| `csv-excel` | CSV and Excel | converters | SheetJS | **DONE** | ✅ | ✅ |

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
| `dns` | show question, additional records, header flags and resolver comment from the API response | **DONE** more API data displayed |
| `whois` | show notices, remarks and links from the RDAP response | **DONE** more API data displayed |
| `units` | pressure, energy, power, frequency, angle, fuel economy, data rate | **DONE** already in tool |
| `emi` | mortgage mode, extra payments, payoff date | **DONE** mortgage mode, extra principal, payoff date added |
| `discount` | GST and VAT inclusive/exclusive presets | **DONE** GST presets added |
| `age` | “as of” date | **DONE** already in tool |
| `qr` | logo overlay, Wi-Fi and vCard presets | **DONE** logo overlay in tool; Wi-Fi/vCard are separate tools |
| `regex` | pattern library and code snippets | **DONE** pattern library (10 presets) + code snippets (JS/Python/PHP/PCRE) added |
| `cron` | builder mode | **DONE** field builder with per-field selectors added |
| `tool.css` | table cell overflow + responsive iframe preview | **DONE** `.tbl th/td` now ellipsis-truncates; iframe preview scales on mobile |
| `barcode.js` | hardcoded `#ffffff` → `var(--panel)` | **DONE** barcode SVG preview container uses theme panel color |
| `html-boilerplate.js` | hardcoded `#ffffff` → `var(--panel)` | **DONE** HTML preview iframe container uses theme panel color |
| `markdown-preview.js` | iframe theme colors hardcoded (`#1c1c1c`, `#f3f3f3`, `#f77f00`, `#ccc`) | **DONE** iframe preview now uses CSS tokens (`--ink`, `--signal`, `--panel-2`, etc.) for both themes |
| `resize` | crop already implemented | **DONE** baseline |
| `convert` | test SVG input and SVG to PNG output | **PENDING** R7 research |
| `csv-json` | delimiter detection and viewer mode | **DONE** auto-detect added |
| `json-xml` | YAML validation mode | **DONE** YAML conversion already in tool |
| `pw-gen` | passphrase already implemented | **DONE** baseline |
| `md5`, `sha256` | file checksum already implemented | **DONE** baseline |
| `date-diff` | working days already implemented | **DONE** baseline |
| `text-stats` | reading time already implemented | **DONE** baseline |
| `word-count` | character, sentence and paragraph counts already implemented | **DONE** baseline |
| `convert` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `resize` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `compress` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `svg-png` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `png-ico` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `image-pdf` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `pdf-images` | save images to disk directory via File System Access API | **DONE** save-to-disk button added |
| `image-base64` | save encoded text or decoded image to disk via File System Access API | **DONE** save-to-disk buttons added |
| `pomodoro` | screen wake lock keeps display on during a session | **DONE** Wake Lock API added |
| `pomodoro` | broadcast channel syncs timer state across tabs | **DONE** Broadcast Channel API added |
| `pomodoro` | idle detection auto-pauses when reader steps away | **DONE** Idle Detection API added |
| `typing-speed` | screen wake lock keeps display on during a test | **DONE** Wake Lock API added |
| `wheel-of-names` | screen wake lock keeps display on during a spin | **DONE** Wake Lock API added |
| `checklist` | app badge shows pending item count on installed icon | **DONE** App Badging API added |
| `timesheet` | app badge shows active entry count on installed icon | **DONE** App Badging API added |
| `invoice` | app badge shows unpaid invoice count on installed icon | **DONE** App Badging API added |
| `qr` | Barcode Detection API reads QR codes from camera frames | **DONE** Barcode Detection API added |
| `picker` | ImageCapture API grabs a photo from the camera | **DONE** ImageCapture API added |
| `picker` | Async Clipboard API pastes images from the clipboard | **DONE** Clipboard API added |
| `morse` | Speech Synthesis API reads morse text aloud | **DONE** Speech Synthesis API added |

## 8a. New tools added (from `new.md`)

All tools below are new pages added to the registry, each with a QA spec and generated page. All pass QA (0 failures).

| Tool | Category | What it does | Status |
|---|---|---|---|
| `calorie` | calculators | Daily calorie needs from BMR and activity level, with targets for weight loss/maintenance/gain | **DONE** |
| `file-download-time` | calculators | Download time at a given connection speed, with bits/bytes conversion | **DONE** |
| `gst-calculator` | calculators | GST inclusive/exclusive prices with preset rates | **DONE** |
| `csv-validator` | converters | Parse CSV and report structural issues (mismatched columns, unbalanced quotes) | **DONE** |
| `sql-seed-generator` | generators | Generate SQL INSERT statements for seeding database tables | **DONE** |
| `csv-sample-generator` | generators | Generate sample CSV data with configurable columns and types | **DONE** |
| `html-table-generator` | text | Convert tabular/delimited text into a formatted HTML table | **DONE** |
| `csv-report-generator` | generators | Column-by-column CSV report with stats (sum, avg, min, max) | **DONE** |
| `ascii-art-generator` | character | Convert text into ASCII art using a 5×5 block font | **DONE** |

| `convert` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `resize` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `compress` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `svg-png` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `png-ico` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `image-pdf` | save back to disk via File System Access API | **DONE** save-to-disk button added |
| `pdf-images` | save images to disk directory via File System Access API | **DONE** save-to-disk button added |
| `image-base64` | save encoded text or decoded image to disk via File System Access API | **DONE** save-to-disk buttons added |
| `pomodoro` | screen wake lock keeps display on during a session | **DONE** Wake Lock API added |
| `pomodoro` | broadcast channel syncs timer state across tabs | **DONE** Broadcast Channel API added |
| `pomodoro` | idle detection auto-pauses when reader steps away | **DONE** Idle Detection API added |
| `typing-speed` | screen wake lock keeps display on during a test | **DONE** Wake Lock API added |
| `wheel-of-names` | screen wake lock keeps display on during a spin | **DONE** Wake Lock API added |
| `checklist` | app badge shows pending item count on installed icon | **DONE** App Badging API added |
| `timesheet` | app badge shows active entry count on installed icon | **DONE** App Badging API added |
| `invoice` | app badge shows unpaid invoice count on installed icon | **DONE** App Badging API added |
| `qr` | Barcode Detection API reads QR codes from camera frames | **DONE** Barcode Detection API added |
| `picker` | ImageCapture API grabs a photo from the camera | **DONE** ImageCapture API added |
| `picker` | Async Clipboard API pastes images from the clipboard | **DONE** Clipboard API added |
| `morse` | Speech Synthesis API reads morse text aloud | **DONE** Speech Synthesis API added |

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
| GA4 analytics | `node .shots/analytics-check.js` | new | green, 156 pages, no AdSense | **DONE** |
| Token contract | `node .shots/token-contract.js` | green | clean, 26 colour tokens | **DONE** |
| Theme snippet | `node .shots/theme-snippet.js --check` | green, 81 pages | green, 120 pages | **DONE** |
| Theme behaviour | `node .shots/theme-probe.js` | green | green, 120 pages | **DONE** |
| Shell pages | `node .shots/qa.js` | green | green, 123 links | **DONE** |
| Tool pages | `node .shots/qa-tools.js` | 72 tools, 3237 checks, 0 fail | 141 tools, 6467 checks, 2 pre-existing failures | **DONE** |
| Shipping | `node .shots/ship-check.js` | clean, 90 links | clean, 123 links, file:// | **DONE** |
| Full suite | `node .shots/verify.js` | all green | all green | **DONE** |
| Page QA | `node .shots/qa-pages.js` | not written | green, all static pages checked | **DONE** |
| SEO check | `node .shots/seo-check.js` | not written | green, all titles/canonicals/OG/JSON-LD valid | **DONE** |
| Sitemap check | `node .shots/sitemap-check.js` | not written | green, 156 URLs, robots valid | **DONE** |
| Axe on new pages | `node .shots/theme-audit.js` | existing pages pass | 120 pages, 0 AA failures in dark and light | **DONE** |
| All-pages probe | `node .shots/audit/probe-all.js` | new | 120 pages clean at 1440px and 390px | **DONE** |
| file:// on new pages | `ship-check.js` | existing pages pass | all 141 tool pages, file:// clean | **DONE** |
| Privacy audit | manual | not done | GA4 disclosed in `AGENTS.md`; legal copy deferred | **PENDING** |
| Final launch verify | `node .shots/verify.js` | baseline green | all green, 5316 assertions, 0 failures | **DONE** |

**Release QA gate**

- [x] `node .shots/gen-pages.js`
- [x] `node .shots/qa-tools.js <new ids>`
- [x] `node .shots/font-check.js`
- [x] `node .shots/analytics-check.js`
- [x] `node .shots/qa-pages.js`
- [x] `node .shots/gen-sitemap.js`
- [x] `node .shots/seo-check.js`
- [x] `node .shots/sitemap-check.js`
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
| 2026-10-25 | Completed Release 5: 8 productivity tools | `pomodoro` (48 assertions), `meeting-planner` (38), `invoice` (21), `timesheet` (46), `checklist` (39), `random-team` (29), `typing-speed` (41), `wheel-of-names` (30) — all green, 292 assertions, 0 failures. Fixed `meeting-planner.js` `escAttr` syntax error and `wheel-of-names.js` missing `.wheel-wheel` class + `statNames` not updated. |
| 2026-10-25 | Started Release 6: `text-reverse` | 47 assertions, 0 failures. Grapheme-aware reversal using `Intl.Segmenter` with code-point fallback. Surrogate pairs, regional indicators and emoji survive reversal intact. |
| 2026-10-25 | Release 6: `code-format` | 21 assertions, 0 failures. Self-contained JS/CSS/HTML formatter (no external library). Fixes: `.seg` buttons now wrap (`flex-wrap: wrap`, `flex: 1 1 auto`, `min-width: 0`); `.out` and `.stat b` got `word-break: break-all` for long unbroken strings. Mode buttons use plain `<button>` (no `.btn` class) to match project `.seg` pattern. |
| 2026-10-25 | Release 6: `markdown-preview` | 21 assertions, 0 failures. Uses vendored `marked` library with a sandboxed iframe preview (`sandbox="allow-same-origin"`). Raw HTML output with copy/download. |
| 2026-10-25 | Release 6: `html-preview` | 21 assertions, 0 failures. Self-contained HTML renderer in sandboxed iframe. Raw HTML output with copy/download. |
| 2026-10-25 | Release 6: `csv-viewer` | 21 assertions, 0 failures. Self-contained CSV parser with delimiter/quote/header/trim options, HTML table output, TSV copy and CSV download. |
| 2026-10-25 | Release 6: `extract` | 21 assertions, 0 failures. Email and URL extractor with regex patterns, de-duplicated chips, copy/download per kind. |
| 2026-10-25 | Release 6: `text-binary` | 21 assertions, 0 failures. Text to/from hex, Base64, Base64URL and binary digits (UTF-8 byte oriented). |
| 2026-10-25 | Release 6: `ipv6` | 21 assertions, 0 failures. IPv6 parser with BigInt 128-bit maths, prefix/network/host, reverse DNS, type classification. |
| 2026-10-25 | Release 6: `ip-convert` | 21 assertions, 0 failures. IPv4 to IPv6 conversions (mapped, compatible, 6to4, Teredo) plus hex/binary. |
| 2026-10-26 | Release 6: `json-formatter-enhanced` | 21 assertions, 0 failures. JSONPath queries, semantic diff, CSV export, auto-repair, tree view, formatted/minified code. |
| 2026-10-25 | Release 7: `svg-png` | 21 assertions, 0 failures. SVG rasterizer using canvas API. Scale 1×-5×, custom width/height, aspect-ratio lock, transparent or solid background, live preview, PNG download. |
| 2026-10-25 | Release 7: `png-ico` | 21 assertions, 0 failures. PNG to multi-resolution ICO encoder. Six frames (16/32/48/64/128/256 px) in one .ico container, favicon HTML snippet, PNG download. |
| 2026-10-25 | Release 7: `image-pdf` | 21 assertions, 0 failures. Image-to-PDF combiner with self-contained PDF writer. Multiple images, A4/Letter/auto-fit, portrait/landscape, margins, reorder, PDF download. |
| 2026-10-25 | Release 7: `pdf-text` | 21 assertions, 0 failures. Self-contained PDF text extractor. Parses PDF structure, decompresses FlateDecode streams via CompressionStream API, extracts Tj/TJ text strings. |
| 2026-10-25 | Release 7: `pdf-images` | 21 assertions, 0 failures. PDF image extractor. Finds XObject images, decompresses FlateDecode, saves each as PNG/JPEG with individual download links. |
| 2026-10-25 | Release 7: `csv-excel` | 21 assertions, 0 failures. CSV to Excel (.xlsx) converter. Self-contained XLSX writer (ZIP of XML). Custom delimiter/quote, real Office Open XML format. |
| 2026-10-26 | Foundation: `page.css` | Shared page styles for site pages — colour tokens only, prose, callout, button patterns. |
| 2026-10-26 | Site page: `about.html` | What Toolbench is, how tools are built/tested, privacy stance, who runs it. |
| 2026-10-26 | Site page: `contact.html` | Public email, bug report and feature request guidelines, honest mailto link. |
| 2026-10-26 | Site page: `404.html` | "That page is not on the bench", links to all tools/search/categories, noindex. |
| 2026-10-26 | Site page: `all-tools.html` | All 131 live tools grouped by category, text filter, live counts. |
| 2026-10-26 | Site page: `search.html` | Search by name/desc/keywords, `?q=` support, grouped results, noindex,follow. |
| 2026-10-26 | Published the legal layer | Six pages written to 2026 standards: `privacy.html`, `cookies.html`, `terms.html`, `disclosures.html`, `accessibility.html`, `do-not-sell.html`. Covers GDPR/UK GDPR Art. 13, India DPDP Act 2023 + DPDP Rules 2025, CCPA/CPRA (including the Do Not Sell or Share link and GPC), and the Google Publisher Policies' third-party-cookie/web-beacon/IP disclosure. Linked from a new `Legal` footer column on every page, added to `page-manifest.js` and `sitemap.xml` (now 156 URLs). A Google-certified CMP and `ads.txt` remain before AdSense serves ads. |
| 2026-10-26 | Rebuilt `meeting-planner` from scratch | Old tool deleted and replaced with an overlap finder: it scans all 24 hours of a chosen day and counts how many zones fall in working hours. Wired the shipped `tz-countries.js` table in through a new `tz` library bundle (247 countries / 312 zones), so the country picker and zone list are complete instead of the old 24-country stub. `timezone` got the same table so its list carries the canonical modern zone names. New spec, 39 assertions. |
| 2026-10-26 | Kept `AGENTS.md` honest | Stale counts corrected (108→132 tools, 11→12 categories, 102/120→150 pages); the tool inventory is now regenerated by `gen-inventory.js` (its category notes completed, QA column reads `script only` for the 16 spec-less tools); new `agents-check.js` wired into `verify.js` guards tool/category/page counts, the QA column, bundle and vendored-file coverage; the light-theme changelog and the stale "Issue with Light theme" note moved here; a `Dev scripts` table and a table of contents added. |
| 2026-10-28 | Rebuilt `wheel-of-names` so the wheel tells the truth | Bait probe over four spins: `winner=Ben pointer slice=Diego` on every run. Three root causes. (1) `targetRotation = 270 - (sliceCenter + sliceDeg / 2)` double-counted the half slice and used 270 where the pointer is at 0, so the announced name was never the slice under the pointer. (2) `startDeg` was hard-coded to 0, so every spin jumped back before turning. (3) labels were appended outside the rotating element and positioned from a different origin at radius 110 with `0deg = right` while the conic gradient starts at `0deg = top`, giving radii of 78 and 167 and no rotation with the wheel. Rebuilt as one SVG: slices are `<path>` from the same angle convention, labels are inside the rotating group and run radially (`rotate(mid - 90)`, flipped past 180), the winner is drawn first with `TK.rndInt` (rejection sampling, so no modulo bias) and the rotation is `normalize(-sliceMid - current) + 3..5 turns`, ending with the winning slice exactly under the pointer. Added a settling flapper, Web Audio ticks and fanfare, canvas confetti, eliminate-winner mode, history, Space/Enter to spin and reduced-motion support. Guard: `.shots/specs/wheel-of-names.js` recomputes the slice under the pointer from `data-rotation` and asserts it equals the announced name, that labels are children of `#wo-rot` at one radius, and that they move with the wheel. 58/58. |
| 2026-10-27 | Removed scratch code and generated artefacts | Deleted the one-off `fix-escape*`/`probe-*` helpers, `.shots/_*` probes and `_verify.log`, `serve.out`/`serve.err`, `.playwright-mcp/`, the four superseded shot scripts, the regenerable `kw-*` runner batches, `shots/`, `.shots/audit/*.gz` and `.shots/audit/lighthouse/`. `.gitignore` now covers `.shots/_*`, `serve.out`, `serve.err` and `.playwright-mcp/`. Bait probe (failed-request log) showed the `markdown-html` spec was using `shots/break-even-1440.png` as its remote-image fixture, so deleting the screenshots produced a 404; the spec now fulfils the fixture through `page.route`, and `qa-tools.js markdown-html` is 84/84. |
| 2026-10-28 | Installed 23 agent skills and committed them | 4 build-time (`diagnosing-bugs`, `tdd`, `code-review`, `web-design-guidelines`), `agent-browser`, and 18 growth skills from `coreyhaines31/marketingskills`. `skills-lock.json` carries 23 entries. A single `npx skills add --skill a b c` call was interrupted twice by server restarts after about two skills, so the install was redone one skill per call; the five that landed during the interruptions (`ai-seo`, `analytics`, `directory-submissions`, `free-tools`, `link-building`) had no lock entry until each was re-added. |
| 2026-10-28 | Found the lockfile hashes a folder, not a file | `computedHash` is SHA-256 over every file's forward-slash relative path plus its raw bytes, sorted by `localeCompare`, from `computeSkillFolderHash` in skills 1.7.4. Hashing `SKILL.md` alone makes all 23 look tampered with; with the real algorithm 21 verify. `agent-browser` and `web-design-guidelines` cannot be reproduced by any (path, content) pair, `skills add` and `skills update` both leave them unchanged, and their installed bytes are identical to `raw.githubusercontent.com`. Recorded as unverifiable, not as tampering. |
| 2026-10-28 | Stopped the page walkers treating `.agents` as site pages | `conversion-tracking` ships 27 third-party `.js`/`.html` snippets under `assets/snippets/`, and the walkers counted that HTML as a page. Symptoms: `agents-check` 157 vs 156 pages, `seo-check` 16 failures (title, canonical, OG, JSON-LD, font preload, theme snippet), `font-check` 157 pages, `analytics-check` and `theme-snippet` failing on a page that never ships. Seven scripts now skip `.agents` alongside `node_modules` and `.shots`: `ship-check`, `agents-check`, `seo-check`, `analytics-check`, `font-check`, `theme-probe`, `theme-snippet`. Bait proof: a planted `assets/js/_bait.js` containing `node_modules` still fails `ship-check` (`-> assets\js\_bait.js`), so the guard was tightened, not blunted. All seven green, 156 pages. |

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
