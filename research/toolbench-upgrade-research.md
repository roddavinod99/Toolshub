# Toolbench — site-wide upgrade research & plan

Date: 2026-10-30. Scope: the static site in this repository only.
Source method: `upgrade.md`. Deliverable: research and a prioritised plan, no
production code changed by this document.

`research/` is dev-only and is never deployed, like the rest of this folder.

**Evidence labels used throughout**

| Label | Meaning |
|---|---|
| **Measured** | Read from this repository or observed in a local browser run on 2026-10-30 |
| **Verified** | Read from the live competitor page, its public API, its repository, or an official standard on 2026-10-30 |
| **Unverified** | Could not be checked (blocked, login, or no public evidence); not used to justify a decision |
| **Recommendation** | My judgement, derived from the evidence; not a claim about the world |

---

## 1. Executive summary

Toolbench is not short of tools. It has 141 working tools, 12 categories, a QA
spec for every tool, a coherent design system and a genuine offline promise.
What it is short of is a **crawlable product surface**: 153 of its 181 pages
ship no static `<h1>`, and the 141 tool pages among them ship an empty
`<div id="tool-root"></div>` instead of a main element, so anything that does
not execute JavaScript sees a title, a description and almost nothing else.
That is the single largest gap between what the site is and what the site looks
like to search engines, AI answer engines, link previews and no-JS readers.

Three shipped defects also undercut the trust story the copy is built on:

1. **Every page except the homepage overflows horizontally by 107px at 390px**
   because `.masthead-in` stays `display:flex` while the mobile rules assume
   `display:grid`. The search box sits at x=255..497 in a 390px viewport.
2. **The share menu on all 15 articles can never open.** `page.css` sets
   `.share-list { display: none }` and no rule ever overrides it, while the
   script only toggles the `hidden` attribute.
3. **The newsletter form on all 15 articles posts to `action="#"` with no
   handler**, next to a contact page that says "there is no form with no
   backend behind it."

None of these is hard to fix. All three are visible to a first-time visitor or
a reviewer, and two of them contradict published copy, which is worse than a
plain bug.

The strategic recommendation is therefore sequence, not scope: **fix the shipped
trust defects, then make the static layer real, then add capability.** More
tools before that would multiply pages that render to nothing for a crawler.

### Top ten actions, in order

| # | Action | Why now | Effort |
|---|---|---|---|
| 1 | Fix the 390px masthead overflow | Every non-home page is broken on the most common phone width | S |
| 2 | Fix or remove the article share menu and `copyLink` | A control that cannot open is a dead button | S |
| 3 | Remove or wire the newsletter form | Contradicts the contact page and the privacy stance | S |
| 4 | Correct the tool JSON-LD (`breadcrumb`, not `breadcrumbs`) | Structured data currently names a property that does not exist | S |
| 5 | Apply the 24 suggested titles or record why not | The keyword research is already paid for and unused | S |
| 6 | Render real tool content into the HTML at build time | Crawlers, LLM fetchers, previews and no-JS readers currently get nothing | M |
| 7 | Replace the substring search scorer with tokenised matching | `formater`, `timestmp`, `resize image`, `compress photo`, `base 64` all return 0 hits today | M |
| 8 | Add a shared `aria-live` result announcer to `TK` | 140 of 141 tools never announce a result | S |
| 9 | Add URL state to tools that benefit | 0 of 141 tools have a shareable result link | M |
| 10 | Add manifest + service worker for true offline use | The offline claim is currently "no network", not "works with no network" | M |

---

## 2. What was measured, and how

All local measurements were taken on 2026-10-30 against the working tree, using
Playwright with headless Chromium over a temporary static server on
`127.0.0.1:8899`. The production build system, the CSS and the scripts in the
repository are the subject; the Next.js site that currently answers on
`tools.devstackio.com` was **not** audited and is out of scope.

Caveats, stated once and applying to every performance number below:

- **Lab, not field.** These are single-run headless Chromium measurements on a
  local server that does not compress responses. They are useful for comparing
  pages within this site and for finding structural problems. They are not
  Core Web Vitals field data, and no CrUX or Search Console data was available.
- **One run per page.** Variance is not characterised. Numbers are reported to
  the precision that a single run justifies: kilobytes, request counts, node
  counts, and layout widths.
- **Competitor snapshots.** Competitor pages were read on 2026-10-30. Counts on
  their homepages are their own claims, not independently audited inventories.
- **Blocked sources are labelled unverified.** Bankrate served a "Human
  Verification" interstitial; its behaviour is therefore unknown, not assumed.

### 2.1 Repository facts (measured)

| Fact | Value |
|---|---|
| Tools in `registry.js` | 141 |
| Categories | 12 |
| Tool scripts in `assets/js/tools/` | 141 |
| QA specs in `.shots/specs/` | 141 (average 5.3KB) |
| HTML files | 181 (28 at root, 153 under `tools/`) |
| Sitemap URLs | 180 |
| Long-form article pages | 15 (10 guides, 5 comparisons) |
| Tools with status `live` | 141 |
| Service worker / web manifest | none |
| Project `LICENSE` | none |
| Vendored licence files | 9 files; none for `qrcode.js`, `js-yaml` or `diff.min.js` |

The sitemap contains 153 tool and category pages, 26 root pages, and one
`feed.atom` entry. `404.html` and `search.html` are correctly excluded
(`search.html` is `noindex,follow`). Listing the Atom feed as a page URL is a
minor nit, not a bug.

`AGENTS.md` says "165 shipping pages". The disk says 181 HTML files and 180
sitemap URLs. The generated inventory section of `AGENTS.md` is authoritative
for tools, not for page counts; this is documentation drift to fix when the
inventory is next regenerated.

### 2.2 Page weight and DOM (measured, local, uncompressed)

Request counts below exclude the document itself; a run that counts it adds one
to each row.

| Page | Requests | Transferred | DOM nodes | Height at 1440 | Height at 390 | Long tasks |
|---|---:|---:|---:|---:|---:|---|
| Home | 9 | 184KB | 1,505 | 8,651px | 15,876px | 1 × 145ms |
| Tool page (`timestamp`) | 10 | 233KB | — | — | — | — |
| Category (`calculators`) | 9 | 177KB | 728 | 3,549px | — | 0 |
| Article (`cidr-subnet-masks`) | — | 176KB | — | — | — | — |
| All tools | 8 | — | 1,988 | 17,108px | — | 0 |

JavaScript is the bulk of every page: home loads 74KB of JS and 31KB of CSS;
a tool page loads 112KB of JS. The biggest single files are `registry.js`
(39.8KB), `toolkit.js` (24.4KB), `site.js` (20.9KB), `base.css` (26.2KB) and
`tool.css` (20.3KB). None of these is large by modern standards. The problem is
not file size; it is that essentially none of the content is in the HTML.

CLS on the homepage is **0.058 at 1440px**, attributed to `DIV.bench`, and
0.001 at 390px. That is inside the "good" threshold of 0.1, but it is not zero
and it is caused by the workbench block settling after fonts and scripts load.
It should be treated as headroom, not as a pass.

The `all-tools` page is 17,108px tall with 313 links and 1,988 nodes. This is
not a Core Web Vitals emergency, but it is a poor browsing experience on a
phone and it is the page most likely to grow as tools are added.

---

## 3. Defects found

Each defect below states where it was observed, the raw evidence, and the root
cause. Nothing here is inferred from appearance alone.

### D1. Horizontal overflow on every non-home page at 390px (P0)

**Measured.** On `/tools/timestamp.html`, `/tools/calculators.html`,
`/all-tools.html`, `/cidr-subnet-masks.html` and `/articles.html`:

```
clientWidth 390, scrollWidth 497, overflow 107px
offender: #head-search  left 255, width 242, right 497
          form#search   left 255, width 242, right 497
          input#q       left 289, width 169, right 458
```

The homepage is clean (`scrollWidth 390`) because it uses `data-search="hero"`
and does not mount the masthead search.

**Root cause.** `assets/css/base.css` sets `.masthead-in { display: flex }`.
The `max-width: 900px` block then sets `grid-template-columns`, `order` and
`grid-column` on the same element and on `#head-search`, but never sets
`display: grid`. Those grid properties are inert on a flex container, so the
search box keeps its 242px intrinsic width and pushes the row past the
viewport.

**Fix direction.** Set `display: grid` inside the mobile block (or give the
masthead a deliberate mobile flex-wrap layout). Add a permanent assertion to
the page checks that `scrollWidth === clientWidth` at 390px on a sample of
root, category, tool and article pages. This is exactly the kind of invariant
the suite should hold; the current suite does not catch it.

### D2. The article share menu cannot open (P0)

**Measured.** `assets/css/page.css:300` declares `.share-list { display: none }`
and `.share-list[hidden] { display: none }`. `assets/js/site.js:517` toggles
only `list.hidden`. Removing the `hidden` attribute leaves `display: none` in
force, so the list never paints. A Playwright click on `.share-toggle` followed
by a click on `.share-copy` timed out with "element is not visible".

**Secondary defects in the same feature.**

- `.share-copy` is `<a href="#" target="_blank" onclick="copyLink(this)">`.
  It does not call `preventDefault`, so activating it also navigates the new
  tab to `#`.
- `copyLink` writes `location.href` including any query string or fragment.
- The menu has no focus management and does not close on Escape.

**Fix direction.** Decide whether share is wanted. If yes, implement it as a
`<details>`-style disclosure or a small popover with `display` controlled by
one state, `preventDefault` on the copy link, Escape to close, and focus
returned to the toggle. If no, delete the block from all 15 articles rather
than shipping a control that cannot work.

### D3. Dead newsletter form on all 15 articles (P0)

**Measured.** All 15 article pages contain
`<form class="newsletter-form" action="#" method="post" novalidate>`.
No script in `assets/js/` references `newsletter`. Submitting reloads the page
with a fragment and does nothing else.

**Why this is P0 rather than cosmetic.** `contact.html` states: "This is an
honest `mailto:` link — there is no form with no backend behind it." The site
therefore publishes a promise and breaks it 15 times. For a product whose
entire pitch is honesty about data handling, that is a trust defect, not a
missing feature.

**Fix direction.** Remove the form, or replace it with a `mailto:` link and a
sentence explaining that subscriptions are not offered. Do not add a
third-party newsletter embed; it would contradict the privacy page and add a
tracker.

### D4. Invalid structured-data property (P1)

**Measured.** Every one of the 141 tool pages emits:

```json
"@type": ["WebPage", "SoftwareApplication", "WebApplication"],
"breadcrumbs": { "@type": "BreadcrumbList", ... }
```

schema.org's property is `breadcrumb`, singular. `breadcrumbs` is not defined
for these types, so the breadcrumb list is ignored. The `@type` array also
mixes a page type with two application types, which makes the entity
ambiguous: a consumer has to guess whether the subject is the page or the app.

**Fix direction.** Emit a `@graph` with a `WebPage` node, a
`SoftwareApplication` node, and a `BreadcrumbList` linked by `breadcrumb` and
`mainEntity`. Keep `isAccessibleForFree`, `applicationCategory`,
`operatingSystem` and the free `Offer`. If the tool is a web app rather than a
downloadable application, `WebApplication` alone is cleaner than all three.

### D5. Search cannot find what users type (P1)

**Measured.** `score()` in `assets/js/site.js:238` lowercases the query and
calls `indexOf(q)` once per field against one contiguous haystack. It has no
tokenisation, no prefix matching, no stemming, no synonym table and no
transposition tolerance. Live results from the mounted search box:

| Query | Hits | Result |
|---|---:|---|
| `json` | 8 | correct |
| `ip` | 12 | includes "EXIF Viewer & Stripper" (substring "strip") |
| `hash` | 3 | correct but misses related tools |
| `pdf` | 4 | correct |
| `color` | 7 | correct |
| `colour` | 8 | correct |
| `formater` | 0 | no result for a common misspelling |
| `timestmp` | 0 | no result |
| `resize image` | 0 | word order defeats the single `indexOf` |
| `compress photo` | 0 | synonym + order defeat it |
| `base 64` | 0 | spaced form defeats it |
| `swap` | 0 | no tool name, key, category or description contains it |

This matters more than it looks. A 141-tool site is a search problem before it
is a browsing problem; the category pages are a fallback, but the search box is
the fastest path and it fails on the two most common human behaviours:
misspelling and multi-word intent.

**Fix direction.** Tokenise the query on whitespace, require every token to
match some field by prefix, and score by field weight. Add a small synonym map
(`photo` → `image`, `colour` → `color`, `base64` → `base 64`, `formatter` →
`format`). Add a fuzzy fallback (Damerau-Levenshtein distance ≤ 1 for tokens of
5+ characters) only when the exact pass returns nothing. Keep the whole thing
in `site.js`, offline, no dependency. Add a spec that asserts the failing
queries above return at least one result.

### D6. Tool pages have no static content (P1, strategic)

**Measured.** All 153 pages under `tools/`:

- 0 contain a static `<h1>`
- 0 contain more than 20 words of raw body text
- `<main>` is `<div id="tool-root"></div>` for all 141 tool pages

Rendered, a tool page has about 394–410 words in `<main>`, of which the tool
itself is 116–133 words; the rest is the breadcrumb, about text and the
"More in category" block. Articles, by contrast, have 301–730 words of prose
after the table of contents, related list and footer are removed.

**Consequences.**

- A crawler that does not render JavaScript sees an empty document with a
  title and a meta description.
- An LLM fetcher, a link-preview bot, a reader-mode parser or a text browser
  sees the same.
- Google renders JavaScript, so this is not an indexing emergency for Google.
  It is an answer-engine, preview and resilience problem, and it is entirely
  avoidable because most of the text already exists in `registry.js` and the
  `render.about` strings.
- It also means the site cannot honestly claim "works without JavaScript" for
  anything except the homepage and articles, and the `<noscript>` block admits
  it.

**Fix direction.** Move the shell content into the generated HTML in
`gen-pages.js`: `<h1>`, one-paragraph lede, a short "How it works" block, the
`render.about` text, 3–6 real FAQs where the tool can answer them, and links to
3 related tools. Keep the workbench as the client-rendered part. Use one source
of truth (registry + a per-tool content object) so the static HTML and the
runtime cannot drift.

This is the highest-leverage change on the site. It converts 153 blank shells
into 153 genuine pages without adding a single new tool.

### D7. Titles ignore the keyword research (P1)

**Measured.** All 141 tool pages use `<Name> — Toolbench`. The keyword report
suggests a different title for 24 tools; **none of the 24 is applied**. Examples:

| Tool | Current title | Suggested title |
|---|---|---|
| `salary` | Salary Converter — Toolbench | Salary to Hourly Calculator |
| `fees` | Payment Fee Calculator — Toolbench | PayPal Fee Calculator |
| `md5` | MD5 Hasher — Toolbench | MD5 Hash Generator |
| `sha256` | SHA-256 Hasher — Toolbench | SHA-256 Hash Generator |
| `timestamp` | Timestamp Converter — Toolbench | Unix Timestamp Converter |
| `resize` | Resize & Crop — Toolbench | Image Resizer |
| `palette-gen` | Palette Generator — Toolbench | Color Palette Generator |
| `random` | Random Generator — Toolbench | Random Number Generator |
| `meeting-planner` | Meeting Time Planner — Toolbench | Meeting Planner across Time Zones |

Two of these are not just missed keywords; they are intent mismatches.
"Salary Converter" does not promise "salary to hourly", and "Payment Fee
Calculator" does not say "PayPal", which is what people search. The research
already contains the evidence; applying it is a content decision, not a new
research project.

**Fix direction.** Apply the 24 suggestions where the tool genuinely does the
job, and record the rejected ones with a reason. Do not apply a suggestion that
would overpromise (for example, a PayPal-specific title on a generic fee
calculator is only honest if the calculator actually models PayPal's fee
schedule).

### D8. Nine tools have no keyword research (P2)

**Measured.** `research/keyword-map.json` covers 132 of 141 tools. Missing:
`calorie`, `file-download-time`, `gst-calculator`, `csv-validator`,
`html-table-generator`, `ascii-art-generator`, `sql-seed-generator`,
`csv-sample-generator`, `csv-report-generator`.

These cluster in the calculators, converters and generators categories, which
is consistent with a batch added after the keyword run. The gap is a process
gap, not a research failure. The cost is that these nine pages cannot benefit
from the title, FAQ and internal-link work in D6 and D7.

**Fix direction.** Extend the keyword run to the nine, then regenerate the
report and the CSV. Do not guess queries; the existing pipeline records raw
Google rows, and inventing them would break the method.

### D9. Accessibility: strong baseline, one systemic gap (P1)

**Measured.** axe-core 4.10.2 (`wcag2aa` tag) over `timestamp`, `json-fmt`,
`invoice`, `units`, `all-tools` and the homepage, each in both themes, returned
**0 violations** once animations settled. A run at 800ms produced 7
`color-contrast` hits on the light homepage, all caused by opacity mid-way
through an entrance animation (`#7a7b7a` on `#f1faee` at 3.97:1, and the live
tag at 4.21:1). At 3.5s the same run returned 0. That is a test-timing
artefact, not a real contrast defect, but it is a warning: any audit that runs
too early will produce false positives, and any user who sees the page
mid-animation briefly sees low-contrast text.

**The real gap is announcements.** Only `wheel-of-names` has `aria-live`
(`#wo-winner`). `toolkit.js` has none. So 140 tools update a result region that
a screen reader is never told about. A keyboard and screen-reader user can
type an input, press the button, and hear nothing.

**Fix direction.** Add one polite live region to the shared runtime, owned by
`TK`, and have tools push their primary result summary into it when the result
changes. Do not announce on every keystroke; debounce and announce the settled
value. Keep the visible result as the source of text, so the announcement and
the display cannot disagree.

Secondary items: there is no shared pattern for moving focus to the result
after an action (43 tool files call `.focus()`, mostly on inputs and controls);
error messages are in the DOM but no tool marks the input with `aria-invalid`
or links it with `aria-describedby`; and the tool-page skip link targets
`#tool-root`, a plain `<div>` with no `tabindex`, so it may scroll without
moving keyboard focus.

### D10. QA is single-engine (P2)

**Measured.** `.shots/qa.js`, `.shots/qa-tools.js` and `.shots/qa-pages.js`
import and launch `chromium` only. No Firefox, no WebKit.

This is a reasonable default for speed, but the site ships features with
engine-specific behaviour: `Intl` time zones (the `timezone` and
`meeting-planner` tools), `color()` / OKLCH parsing (the colour tools), File
System Access API (`TK.chromium.fileSystem`), clipboard binary
(`TK.chromium.clipboardBinary`), `showSaveFilePicker`, and canvas export.
A Chromium-only suite cannot tell you that Safari rejects a colour string or
that Firefox differs on `Intl.supportedValuesOf`.

**Fix direction.** Keep Chromium as the default full suite. Add a
cross-browser smoke pass over the shell plus the 20 most input-heavy tools, run
nightly or before release, not on every edit.

### D11. Dead controls and small correctness nits (P2)

| Item | Evidence | Fix |
|---|---|---|
| `copyLink` does not prevent default | `.share-copy` is `<a href="#" target="_blank">` with inline `onclick` | Remove `target`, call `preventDefault`, announce "Copied" |
| Heading order on tool pages | Static page has no `h1`; runtime injects `h1` after a `nav` | Covered by D6 |
| `feed.atom` in `sitemap.xml` | Sitemap lists a feed as a page URL | Remove from sitemap or mark as feed |
| Word counts in articles | Declared `wordCount` runs 20–27 below the measured body (e.g. 382 declared vs 405 measured for `cidr-subnet-masks`) | Recompute from the rendered text, or drop the claim |
| Comparison-page claims about Bankrate | "sends your inputs to their servers" is stated as fact; Bankrate returned a human-verification page and could not be checked | Verify or soften to what was actually observed |

The Bankrate item deserves emphasis. Two comparison pages make claims that were
verified for their subjects (Calculator.net's subnet form does a GET with the
IP in the query string; QR Code Monkey does POST to its API). The Bankrate
page makes a similar claim without the same evidence. A comparison page is a
trust asset only while every row is true; one unverified claim devalues the
verified ones beside it.

### D12. Licensing gaps (P2, legal)

**Measured.** No project `LICENSE`. `assets/js/vendor/licenses/` holds 9 files.
Three vendored libraries have no separate licence file: `qrcode.js` (MIT header
is in the file), `js-yaml` (MIT header is in the file) and `diff.min.js`
(BSD-3, no visible header in the minified file).

Also, `assets/js/vendor/` is served publicly, but the site itself has no
licence, so a reader cannot tell what they may reuse of the site's own code.
For a product whose differentiator is "you can check what it does", that is a
gap worth closing deliberately: either publish a licence for the site's own
code, or state clearly that it is all rights reserved while the vendored
libraries keep their own terms.

---

## 4. Competitor research

The competitor set is chosen to cover the four ways a reader arrives at a tool
like this: a calculator portal, a calculator content farm, a developer tool
collection, and a single-purpose utility. The matrix reports only what was
observed on 2026-10-30.

### 4.1 Verified competitor profiles

**Calculator.net** (verified). Homepage claims "200 calculators". About page:
launched as calculators.info in 2007, moved to calculator.net in 2008, "all of
the calculators were developed in-house", financial results reviewed by
advisors, and controversial formulas show multiple results. Measured homepage:
40KB, 11 requests, 1 third-party host (CloudFront for static assets). Its
subnet calculator is a plain GET form that reloads
`/ip-subnet-calculator.html?cclass=any&csubnet=30&cip=<ip>&ctype=ipv4`, so the
entered IP appears in the URL and in the request; the page loads Google
Publisher Tag and AdSense requests.

**Omni Calculator** (verified). H1: "Your life in 3938 free calculators"; the
14 category counts on the homepage sum to 3,938. Measured homepage: 863KB, 103
requests, 13 third-party hosts including Sentry, LinkedIn pixel, Google Tag
Manager and consentmanager. Its compound-interest page has 4,063 words in
`<main>`, deep H2s ("Compound interest formula", "Compounding frequency",
"Simple vs. compound interest") and an FAQ block.

**RapidTables** (verified). Measured: 12 third-party hosts, 19 requests, 350KB.
Its date calculator has 296 words in `<main>` and only two H2s ("See also",
"Write how to improve this page"). It wins on breadth and speed of access, not
on explanation.

**IT-Tools** (verified). Open source, GPL-3.0. GitHub API on 2026-10-30:
41,057 stars, 5,540 forks, 860 open issues, 86 tool directories under
`src/tools/`. Uses `fuse.js` for search and `vite-plugin-pwa` for an installable
offline build. Top issues by reactions include a regex evaluator request (#308,
33 reactions), favourites ordering (#316, 8), Docker persistence (#602, 14),
Chinese i18n (#743, 11 and #569, 7), SSH keygen (#281, 8), byte conversion
(#1160, 7) and "Is this project dead?" (#1635, 8).

**10015.io** (verified). Started 2020 as a side project; 10 categories; Chrome
and Firefox extensions; a "Product Finder" beta. Measured homepage: 1,347KB,
172 requests, 15 third-party hosts including AdSense and Yandex Metrica; the
homepage is 46,822px tall. Its JSON formatter page has about 10 words in
`<main>`: the tool is the page, with no explanation.

**QR Code Monkey** (verified, single purpose). Generating a code issues a POST
to `api.qrcode-monkey.com/qr/custom` and returns a temporary SVG hosted at
`api.qrcode-monkey.com/tmp/...`. The payload leaves the browser. Also loads a
Snowplow analytics POST.

**Bankrate** (unverified). Served a "Human Verification" interstitial. No claim
about its client-side or server-side behaviour is made in this report.

### 4.2 Comparison matrix

Legend: ✅ verified present, ❌ verified absent, ? not verified in this research,
— not applicable. "Sampled tool" means the one page per site that was opened
and exercised, not the whole site.

| Dimension | Calculator.net | Omni | RapidTables | IT-Tools | 10015.io | QR Monkey | Toolbench |
|---|---|---|---|---|---|---|---|
| Breadth | 200 (site claim) | 3,938 (site claim; category counts sum) | broad reference | 86 tool dirs (repo) | 10 categories (site) | 1 job | 141 (registry) |
| Installable offline app | ❌ | ❌ | ❌ | ✅ PWA | ❌ (extensions) | ❌ | ❌ |
| Server round trip seen for the sampled tool | ✅ subnet GET with the IP | ? | ? | ❌ (client-side tool page) | ? | ✅ API POST | ❌ |
| Account required for the sampled tool | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Ad or ad-adjacent tags seen | ✅ GPT/AdSense | ? (GTM + consentmanager only) | ? | ❌ | ✅ AdSense | ? (Snowplow only) | ❌ |
| Third-party hosts on the measured page | 1 | 13 | 12 | — | 15 | 2+ | 0 dev; GA4 prod only |
| Measured page transfer | 40KB | 863KB | 350KB | — | 1,347KB | — | 184KB home / 233KB tool |
| Words in `<main>` on the sampled page | 1,588 (compound) | 4,063 (compound) | 296 (date) | ? | 10 (JSON) | ? | 394–410 rendered |
| Static HTML content for the tool | ✅ | ✅ | ✅ | ? | ✅ | ? | ❌ 153 pages |
| Shareable result URL | ✅ query string | ? | ? | ? | ? | ? | ❌ |
| Dark theme | ? | ? | ? | ? | ? | ? | ✅ both |
| Public source repository found | ❌ | ❌ | ❌ | ✅ GPL-3.0 | ❌ | ❌ | ❌ (no licence) |

### 4.3 What the matrix says

1. **Toolbench and IT-Tools are the only two that combine breadth with
   client-side processing.** Toolbench is broader (141 tools against 86) and
   IT-Tools is installable and open source. That pair is the position to
   defend, and Toolbench currently states it in copy but does not demonstrate
   it in the HTML.
2. **The content-depth leader is Omni, by an order of magnitude.** Its compound
   page has 4,063 words; Toolbench's rendered tool page has about 400 in
   `<main>`. Toolbench does not need 4,000 words per tool, but 116–133 words of
   tool content is not enough to answer "how does this work" or "why is my
   result different".
3. **The speed leader is Calculator.net at 40KB**, and it achieves that by
   having almost no client-side machinery. Toolbench at 184–233KB is not slow,
   but it is 4–6× heavier for a page whose useful content is a form and a
   result.
4. **IT-Tools is the closest structural competitor** (open source, privacy,
   developer tools) and it is installable offline. Toolbench has no manifest and
   no service worker, so "offline" currently means "no network calls", not
   "works on a plane".
5. **10015.io demonstrates the failure mode to avoid**: 172 requests, 1.3MB,
   a 46,822px homepage and pages with 10 words of content. Breadth without
   structure becomes a directory, not a product.

---

## 5. User pain points, with sources

Only public, dated sources are used. Quotes are verbatim from the linked page.
Where a complaint appeared once, confidence is marked medium or low; where it
recurs across independent threads, it is marked high.

| # | Problem | Source | Quote / summary | Confidence | Who fails today |
|---|---|---|---|---|---|
| P1 | Calculator sites are ugly and ad-choked; compounding frequency and year-by-year breakdown are missing | Hacker News 46679982, 2026-01-19 | "Every compound interest calculator online is terrible. Ugly interfaces, ads covering half the screen, can't customize compounding frequency properly, no year-by-year breakdowns." | High (detailed and specific; the ad and SEO-farm themes recur in P2 and P6) | Calculator.net, most ad-supported portals |
| P2 | Calculator sites are SEO farms; basic maths is gated behind email | Hacker News 46686252, 2026-01-19 | "Most calculator sites are SEO farms with one useful tool buried under ads, or they want your email before you can do basic math." | High | Ad-supported portals |
| P3 | Tool-hopping between ad-heavy, tracker-heavy sites | Hacker News 44559443, 2025-07-14 | "tired of jumping between random online tools filled with ads, trackers, or outdated interfaces." | High | All multi-purpose portals |
| P4 | PDF and document tools upload sensitive files | Hacker News 50238740, 2026-10-26 | PDF tools send "tax forms, legal contracts, medical paperwork" to third-party servers. | High | Smallpdf-style online converters |
| P5 | "No upload" claims are not verifiable without source | Hacker News 48734121, 2026-06-30 | "Would you consider open-sourcing the client-side code? For privacy-focused PDF tools, that seems to be the easiest way to make the 'no upload' claim more trustworthy." | Medium-high | Any closed-source privacy claim |
| P6 | The absence of ads is itself a reason to use a calculator | Hacker News 44495209, 2025-07-07 | "nice lack of ads that calculator sites love to paint everywhere." | Medium | Ad-supported portals |
| P7 | Regex testing is a highly reacted feature request in IT-Tools | GitHub `CorentinTh/it-tools` issue #308 | Feature request for a regex evaluator, 33 reactions. | High (for developer-tool collections) | IT-Tools |
| P8 | Favourites / ordering is wanted in tool collections | GitHub #316 (8 reactions) | Users want to reorder or pin tools. | Medium | IT-Tools |
| P9 | Persistence across restarts (Docker) | GitHub #602 (14 reactions) | Self-hosted users lose data on restart. | Medium (self-host specific) | IT-Tools |
| P10 | Localisation is wanted | GitHub #743 (11), #569 (7) | Chinese interface requests. | Medium | IT-Tools, most English-only tools |
| P11 | "Is this project dead?" | GitHub #1635 (8 reactions) | Users cannot tell whether a tool collection is maintained. | Medium | Many small tool sites |

### 5.1 What these sources do not prove

- They do **not** establish market size, traffic, conversion or revenue.
- They are **not** a representative sample of Toolbench's actual readers; there
  is no analytics or survey data in this repository to compare against.
- They do **not** prove that every listed feature is wanted by Toolbench users.
  They establish that the problems are real and recurring in adjacent
  communities, which is enough to justify the direction, not the exact scope.

### 5.2 What Toolbench already answers

Worth stating plainly, because it narrows the work:

- No ads, no account, no upload (P1–P4, P6): already true, and verified by
  reading the code. The gap is evidence, not behaviour.
- Compounding frequency and a year-by-year table (P1): `compound.js` supports
  monthly, quarterly, annual and continuous compounding and builds an annual
  grid. This is a real, shipped answer to a directly quoted complaint. It is
  under-marketed, not missing.
- Offline (P3, P4): true at the network level, but not installable (no manifest,
  no service worker).
- Source transparency (P5): the site is closed source with no licence. This is
  the one privacy claim the site cannot currently support, and it is a
  deliberate decision to make, not an accident to fix.

---

## 6. Feature inventory

The inventory below is the full set of capabilities that could reasonably
belong to a privacy-first, offline tool bench. "Coverage" is measured across
the 141 tool scripts by grepping for the capability, not by testing every tool.

### 6.1 Current coverage (measured)

| Capability | Tools with it | Notes |
|---|---:|---|
| Copy result | 135 / 141 | The strongest shared behaviour |
| Download / export | 56 / 141 | Mostly image, PDF, CSV tools |
| File input | 18 / 141 | Image, PDF, CSV and key tools |
| Batch operation | 52 / 141 | Text, CSV and generator tools |
| Built-in examples / samples | 102 / 141 | Strong onboarding signal |
| Debounced input | 113 / 141 | Live recalculation is the default |
| Canvas rendering | 20 / 141 | Image and QR tools |
| `crypto` use | 9 / 141 | Password, UUID, random, TOTP |
| Network request | 5 / 141 | 3 real (`dns`, `whois`, `port-check`), 2 local data URLs |
| Web Worker | 0 / 141 | No off-main-thread processing anywhere |
| `localStorage` | 2 / 141 | `checklist`, `invoice` only |
| URL / shareable state | 0 / 141 | No tool can be linked with its inputs |
| `aria-live` announcement | 1 / 141 | `wheel-of-names` only |
| Keyboard shortcuts | 3 / 141 | Mostly not applicable, but see shell shortcuts |

### 6.2 A. Core functionality

Already present and should be preserved: input validation with human messages,
empty/zero/negative handling, unit and format coverage, per-tool copy buttons,
and a real calculation model in every tool (no placeholder maths).

Gaps worth considering, in evidence order:

1. **Result provenance.** The result area does not carry the formula or standard
   behind the number. `render.about` sometimes does, but it sits below the fold
   and reads as secondary. Omni's strongest asset is that it explains the
   formula next to the number.
2. **Sensitivity / what-if.** Only a few tools (loan, compound) show a schedule.
   A "what changes if X changes" view is a genuine differentiator and is
   offline-friendly.
3. **Assumption disclosure.** BMI, BMR, calorie and body-fat style tools carry
   model assumptions that are not visible at the result. This is a correctness
   and trust issue, not a feature request.

### 6.3 B. Advanced functionality

Present in pockets: compounding frequency, salary period conversion, subnet
prefixes, unit categories, colour spaces, time zones.

Missing across the board:

- Side-by-side comparison of two inputs or two methods in one view.
- Presets that a user can name and keep (only 2 tools persist anything).
- A results table the user can sort or export in more than one format.
- "Explain this number" expansion at the result, not in the about block.

### 6.4 C. Productivity

| Feature | State | Recommendation |
|---|---|---|
| Copy | strong (135) | Keep; standardise the toast wording |
| Download | good (56) | Add CSV/JSON export where a table exists |
| Import | good where relevant | Add paste-a-file fallback where only a picker exists |
| Batch | good (52) | Extend to the CSV and text cluster first |
| Undo / reset | partial | Add a visible Reset beside Copy on every tool |
| History | almost none | Add a local, opt-in "recent results" list to the shell, not per tool |
| Templates | partial (samples) | Promote samples to named presets where the tool has many fields |
| Shareable result | none | Add `?` state to the 20 highest-traffic tools first |
| Keyboard | 3 tools | Add shell-level shortcuts (`/`, `Ctrl/Cmd+K` exist; add `Esc` and `?`) |
| Drag and drop | present in file tools | Keep; ensure the drop target is keyboard-reachable |

### 6.5 D. User experience

Strong: consistent `tool.css` vocabulary, clear empty states, examples, live
recalculation, both themes, responsive split panes (once D1 is fixed).

Weak: no static content before hydration, no announcement of results, no shared
focus pattern after an action, errors not tied to inputs, and no "beginner /
advanced" separation on the most complex tools (subnet, regex, cron, colour).
The last one is the most likely place a first-time user bounces.

### 6.6 E. Integration and compatibility

Strong: offline by construction, `file://` support, vendored libraries, no CDN,
clipboard integration, correct MIME handling.

Missing: installable PWA, a documented browser support matrix, a public
machine-readable index (a JSON feed of tools with descriptions and URLs), and
markdown alternates for the pages an LLM would want to read.

### 6.7 F. Privacy and security

Strong: no tool uploads pasted content; the 3 tools that contact a public
service (`dns`, `whois`, `port-check`) are opt-in and say so; no accounts; no
third-party scripts except production-only GA4; no advertising tag; no cookies
for tool state.

Gaps:

- The privacy claim is not independently checkable because the site is not open
  source and has no licence (P5).
- `innerHTML` is used widely for rendering, including with user input.
  `TK.esc` exists and is used in the places reviewed, but the pattern is
  fragile: one missed escape in 141 files is an XSS. A shared render helper or
  a lint rule that flags `innerHTML` with a non-constant argument would reduce
  that surface.
- The `dns` and `whois` tools send the queried name to `dns.google` and
  `rdap.org`. That is disclosed, but the interface should also show the exact
  URL before the request (the code already writes it into `el.url`; make that
  visible before the click, not only during the call).

### 6.8 G. Potential differentiators

Ranked by evidence strength, not novelty:

1. **Installable offline bench** (P3, P4). IT-Tools already does it; Toolbench
   is a better fit because every tool is already client-side. A manifest and a
   cache-first service worker would make "works on a plane" literally true.
2. **Shareable, reproducible results** (no direct competitor evidence, but a
   clear job-to-be-done and 0/141 coverage). A URL that reproduces a result is
   also a natural link-acquisition asset.
3. **Formula provenance at the result** (P1). "Where does this number come
   from" is the repeated complaint about calculator sites in disguise.
4. **A public, machine-readable tool index** for agents and integrations.
   Follows the `llms.txt` proposal without depending on it.
5. **Open-sourcing the client-side code** (P5). The strongest possible proof of
   the privacy claim. It is a business decision, not a technical one; the
   report recommends deciding it explicitly either way.

---

## 7. Prioritisation method

Each candidate is scored 1–5 on four dimensions, then placed in a tier. The
scoring is deliberately simple so it can be argued with.

| Dimension | Weight | 5 means |
|---|---:|---|
| Evidence | 0.30 | Multiple independent public sources, or a directly measured defect |
| Reach | 0.25 | Affects most pages or most visitors |
| Differentiation | 0.25 | A competitor cannot copy it cheaply, or it repairs the core promise |
| SEO / discovery | 0.20 | Improves crawlability, answer-engine inclusion or click-through |

Impact = 0.30·E + 0.25·R + 0.25·D + 0.20·S. Effort is S (≤1 day), M (≤1 week),
L (>1 week). Tier is assigned by impact and effort together; a high-impact,
high-effort item can still be Tier 2 if it is not urgent.

### 7.1 Roadmap

**Tier 1 — essential (fix now, no new capability)**

| Item | E | R | D | S | Impact | Effort |
|---|---:|---:|---:|---:|---:|---|
| D1 mobile masthead overflow | 5 | 5 | 3 | 3 | 4.1 | S |
| D2 share menu + `copyLink` | 5 | 3 | 3 | 2 | 3.4 | S |
| D3 dead newsletter form | 5 | 3 | 4 | 2 | 3.7 | S |
| D4 breadcrumb schema | 4 | 5 | 2 | 4 | 3.8 | S |
| D5 search matching | 5 | 4 | 3 | 3 | 3.9 | M |
| D6 static content in generated pages | 5 | 5 | 5 | 5 | 5.0 | M |
| D7 apply suggested titles | 4 | 3 | 2 | 5 | 3.5 | S |
| D9 shared `aria-live` announcer | 4 | 5 | 4 | 2 | 3.9 | S |

**Tier 2 — high-value improvements (next 4–8 weeks)**

| Item | E | R | D | S | Impact | Effort |
|---|---:|---:|---:|---:|---:|---|
| URL state for the top 20 tools | 4 | 4 | 4 | 4 | 4.0 | M |
| FAQ blocks sourced from PAA, where accurate | 4 | 5 | 3 | 4 | 4.0 | M |
| Formula provenance at the result | 4 | 4 | 5 | 3 | 4.1 | M |
| Installable PWA (manifest + SW) | 4 | 4 | 5 | 3 | 4.1 | M |
| Related-tool links on every tool page | 3 | 5 | 3 | 4 | 3.7 | S |
| `/tools/index.json` public index | 3 | 3 | 4 | 3 | 3.3 | S |
| Cross-browser smoke suite | 3 | 3 | 3 | 2 | 2.8 | M |
| Licensing cleanup + project licence decision | 3 | 2 | 4 | 1 | 2.6 | S |

**Tier 3 — evidence-backed differentiators (quarter horizon)**

- Side-by-side comparison mode on the loan, compound, unit and colour tools.
- Named local presets and a recent-results list, stored only in the browser.
- A batch mode for the text/CSV cluster with per-row results and export.
- Markdown alternates for articles and tool explainers (`rel="alternate"`),
  as suggested by the `llms.txt` proposal.

**Tier 4 — experimental**

- Open-sourcing the client-side code (decide, then either do it or explain the
  decision on the about page).
- An agent-facing API that computes locally via WebAssembly (high complexity,
  unclear demand).
- Localisation. Evidence exists in IT-Tools issues, but no evidence for this
  site's audience and no translation infrastructure.

**Tier 5 — defer or reject**

| Idea | Why not now |
|---|---|
| More tools before fixing D6 | Multiplies empty shells; fixes the count, not the product |
| Ads | The site's differentiator is no ads; AdSense would trade the only moat for uncertain revenue |
| Accounts / sync | Contradicts "nothing leaves the browser"; large surface for little demand |
| Server-side processing for heavy files | Breaks the privacy promise; Workers would be the offline-safe answer first |
| AI chat assistant | No evidence of demand, would require a network call and a data policy |
| Rewriting all 141 tools from scratch | High risk, no evidence of user-visible benefit; see section 9.6 |

### 7.2 Why these, and not the obvious alternatives

- **Static content over new tools.** The site already has more tools than most
  competitors. The marginal tool adds one more page that a crawler cannot read.
  The marginal static page adds one page that everything can read.
- **Search over navigation.** 141 tools do not fit in a nav. Search is the
  primary interface, and it currently fails on misspellings.
- **PWA over a native app.** The code is already client-side; a manifest and a
  service worker are a small change with a large, verifiable claim ("install
  it, turn off Wi-Fi, it still works").
- **Provenance over more output formats.** Output formats are already broad.
  Trust in the number is the repeated complaint.

---

## 8. Correctness and reliability plan

The existing QA is better than most sites of this size: 141 specs, average
5.3KB, with hardcoded expected values. But it has two structural weaknesses:
it tests the rendered DOM only in Chromium, and the assertions mostly check
hardcoded values that can encode the implementation's own output rather than an
external reference.

### 8.1 Per-domain reference sources

| Domain | Authoritative reference | What to check |
|---|---|---|
| Length, mass, temperature, area, volume, speed, data | SI Brochure (BIPM), NIST SP 811 | Exact conversion factors, especially US customary and data (1000 vs 1024) |
| Currency-like and percentage maths | No standard; define rounding explicitly | Rounding mode, sign handling, `-0` |
| BMI, BMR, calories | WHO / NIH formulas; Mifflin-St Jeor for BMR | Which formula, which units, which rounding; state the model |
| Loans, EMI, compound interest | Standard amortisation identity; ISO 80000-2 for notation | Payment rounding, day-count convention, compounding frequency |
| Dates, time zones, DST | IANA tz database, ECMA-402 `Intl` | DST boundaries, skipped and repeated local times, zone abbreviations |
| Subnetting, IPv6 | RFC 4632 (CIDR), RFC 4291 (IPv6), RFC 5952 (text form) | Prefix maths, network/broadcast, IPv4-mapped forms |
| Hashes, HMAC, TOTP | FIPS 180-4, FIPS 202, RFC 2104, RFC 6238 | Test vectors from the RFCs, not from the implementation |
| Base64, percent-encoding | RFC 4648, RFC 3986 | Padding, URL-safe alphabet, `+` vs space in query strings |
| UUID, ULID | RFC 9562, ULID spec | Version/variant bits, monotonicity, sort order |
| JSON, YAML, XML, CSV | RFC 8259, YAML 1.2, RFC 4180 | Round-trip fidelity, quoting, duplicate keys, big integers |
| Contrast, colour | WCAG 2.2 SC 1.4.3, CSS Color 4, sRGB IEC 61966-2-1 | Ratio formula, alpha compositing, gamut mapping |
| Regex | ECMA-262 | Dialect differences, catastrophic backtracking |
| Cron | POSIX crontab, Vixie cron extensions | Day-of-week/day-of-month OR semantics |
| PDF, images | ISO 32000, PNG/JPEG/WebP specs | Page count, DPI, colour profile, EXIF orientation |

### 8.2 What to add

1. **Independent reference vectors.** For every hash, encoding, TOTP, subnet and
   date tool, add at least one vector taken from the RFC or standard, not from
   the tool's own output. The current specs mostly assert against values the
   author computed.
2. **Property tests where exact values are unwieldy.** Round-trip properties
   (`decode(encode(x)) === x`), monotonicity (a larger input never produces a
   smaller result), and unit invariants (1 mile = 1.609344 km exactly).
3. **Boundary suite.** Empty, whitespace, zero, negative, very large, very
   small, NaN, Infinity, malformed UTF-8, 1-character and 1MB inputs, and
   inputs at DST transitions.
4. **Layout invariants.** `scrollWidth === clientWidth` at 390px for every
   page type; no element wider than its container; tables scroll inside their
   wrapper rather than the page.
5. **Cross-browser smoke.** Shell, search, theme toggle, and the 20 most
   input-heavy tools in Firefox and WebKit.
6. **A "no dead control" check.** Every `button` and `a[href="#"]` on a page
   must either have a handler or be removed. This would have caught D2 and D3.

### 8.3 Honesty rules for results

- If a tool cannot guarantee exactness (floating point, time zones, file
  parsing), say so in the result area, not only in the about text.
- Do not display more significant figures than the input supports.
- When a model is contested (BMI, ideal weight, calorie needs), show the
  chosen model and, where practical, the alternative.
- Keep the "not financial/medical advice" line, but do not use it to avoid
  stating assumptions.

---

## 9. Proposed architecture

The constraint is real: static files, no framework, no bundler, works from
`file://`. The recommendation is not to abandon that. It is to extend the one
generator that already exists (`gen-pages.js`) and make it responsible for the
content that is currently missing.

### 9.1 Build-time rendering (the central change)

```
registry.js  ──┐
tool content ──┼──> gen-pages.js ──> tools/<id>.html
(content/)   ──┘                         ├─ static <h1>, lede, how-it-works
                                         ├─ static about + FAQ
                                         ├─ static related-tool links
                                         ├─ JSON-LD @graph (WebPage, app, breadcrumb)
                                         └─ <div id="tool-root"> (client workbench)
```

- **One source of truth.** Add a `content/<id>.js` (or a single
  `content/tools.js`) holding `lede`, `how`, `faq[]` and `related[]`. The
  runtime reads the same object for `render.about`, so the static text and the
  rendered text cannot diverge.
- **No duplicate copy.** The about text moves out of the tool script and into
  the content file. The tool script keeps only the workbench.
- **Graceful no-JS.** The static content is readable without JavaScript; the
  workbench remains client-rendered and the `<noscript>` explains why.
- **Idempotent generation.** `gen-pages.js` must be deterministic and the
  output must be checked in, as it is today.

This is a build-time change to a script that already exists, not a new
framework. It preserves every URL.

### 9.2 Shared runtime

Add to `toolkit.js`:

- `TK.announce(text)` — one polite live region, debounced.
- `TK.state` — a tiny `URLSearchParams` wrapper with `file://` fallback, so
  tools can opt into shareable state without each writing its own parser.
- `TK.focusResult(el)` — moves focus after an explicit action (not after live
  typing).
- `TK.renderTable(rows, cols)` — a single escaping renderer for tabular
  output, to reduce the `innerHTML` surface.

Each is small, testable and shared. None changes a tool's maths.

### 9.3 Search

Replace `score()` with:

1. Normalise: lowercase, trim, collapse whitespace, strip punctuation.
2. Tokenise on whitespace.
3. Match every token against `name`, `keys`, `catName`, `desc` by prefix.
4. Score by field weight and token coverage.
5. If no exact pass, retry with a synonym map and edit distance ≤1 for tokens
   of 5+ characters.
6. Rank, cap at 12, highlight the matched substring.

No dependency. The `fuse.js` alternative used by IT-Tools is MIT and would
work, but it adds a library to a 141-item corpus; a 60-line scorer is enough
and keeps the dependency count at zero.

### 9.4 Offline install

- `manifest.webmanifest`: name, short name, icons (192, 512, maskable), theme
  colour, background colour, `display: standalone`, `start_url`.
- `sw.js`: cache-first for the shell, registry, CSS, fonts and the requested
  tool's script; stale-while-revalidate for articles; explicit version bump on
  release; a "new version available, reload" prompt rather than a silent swap.
- Do not precache all 141 tool scripts. Cache the shell plus the tools the
  reader visits. Precacheing everything would be several megabytes.
- The 3 network tools must fail gracefully offline and say so.

### 9.5 What must not change

- URLs. `/tools/<id>.html` and the 26 root pages stay as they are.
- The design tokens in `base.css` and the solver pipeline.
- The registry as the single source of truth.
- The `file://` guarantee.
- The no-CDN, no-framework, ES5-compatible runtime.

### 9.6 On `upgrade.md` section 11 (rebuild from scratch)

`upgrade.md` mandates a from-scratch rebuild of the selected tool and forbids
reusing its implementation. Applied literally to this repository, that would
mean rewriting 141 tool scripts, 12 category pages, the shared runtime, the
design system and the QA suite. That is not justified by any evidence in this
report, and it would destroy the one asset the site has: 141 working tools with
141 passing specs.

The defensible reading is the one in section 11.4: the prohibition applies to
the old tool's implementation, while shared infrastructure may be retained. The
recommendation is therefore:

- **Rebuild the page layer** (D6): new static markup, new content model, new
  JSON-LD, new render path. This is a genuine rewrite of what a crawler sees.
- **Rebuild the discovery layer** (D5, D9): new search scorer, new announcer,
  new URL state.
- **Preserve the tool maths.** Each tool is independently tested against
  expected values; rewriting 141 formulas would add risk without adding
  capability. Where a tool's model is wrong or undocumented, fix that tool's
  model and add a reference vector (section 8).

This is a documented deviation from the literal instruction, with a reason and
a scope boundary. It should be confirmed by the owner before work starts.

---

## 10. SEO and AEO plan

### 10.1 What is already right

- Unique titles and descriptions on all 153 tool and category pages (153
  unique descriptions, 50–106 characters, average 68).
- Canonicals on all 28 root pages and all generated pages.
- `robots.txt` points at the sitemap; `search.html` is `noindex,follow`.
- Clean, stable URLs.
- Real content on 15 article pages, with `Article` and `BreadcrumbList` JSON-LD,
  `datePublished` and an author.
- `llms.txt` exists and lists the guides and comparisons.
- No keyword stuffing, no doorway pages, no scaled content.

### 10.2 What is missing

1. **Content in the HTML** (D6). This is the whole ballgame for non-Google
   consumers. Google renders JS; most other consumers do not.
2. **Titles that match intent** (D7). 24 suggestions unapplied.
3. **FAQs that answer real questions.** `research/KEYWORD-RESEARCH.md` holds
   249 real People-also-ask questions across 62 tools. Only a fraction are
   answered anywhere on the site.
4. **Internal links with descriptive anchors.** Tool pages link to the category,
   not to sibling tools. Articles link to 2–4 tools. A related-tools block per
   tool would create a real internal link graph.
5. **A machine-readable index.** `llms.txt` lists 15 articles and no tools.
   A tool index (JSON and a linked list in `llms.txt`) is cheap and useful.
6. **Markdown alternates.** The `llms.txt` proposal suggests serving a markdown
   version and advertising it with `rel="alternate" type="text/markdown"`.
   This is a proposal, not a Google requirement; treat it as an experiment.

### 10.3 What not to do

- **No FAQ schema spam.** Google's August 2023 change limits FAQ rich results
  to well-known government and health sites; HowTo rich results are
  desktop-only. FAQ blocks are still useful to readers and to answer engines,
  but do not expect a rich result, and do not add a FAQ to a page that cannot
  answer the question.
- **No mass near-duplicate pages.** Google's spam policies name scaled content
  abuse: generating many pages that are similar or repetitive to manipulate
  rankings rather than help readers. Any programmatic expansion (for example
  "subnet calculator for /24, /25, /26...") would cross that line. The site
  already has breadth; it needs depth per page, not more pages.
- **No misleading tool pages.** The deceptive-functionality policy covers pages
  that present a tool but lead to something else. Keep the workbench first;
  do not wrap it in interstitials.
- **No claim that AI features need special optimisation.** Google states there
  are no additional requirements to appear in AI Overviews or AI Mode. The
  work is fundamentals: crawlable content, clear answers, real usefulness.

### 10.4 AEO specifics that follow from the evidence

- **Answer first.** Each tool page should open with one sentence that answers
  the query ("A /24 subnet has 254 usable host addresses"), then the workbench,
  then the explanation. That is the shape an answer engine extracts.
- **One question per H2.** Mirror the PAA wording where the tool genuinely
  answers it. Do not paraphrase a question into something the tool cannot
  answer.
- **Tables and definitions.** Answer engines extract structured facts well.
  Conversion tables, status-code tables and formula definitions are assets.
- **Stable facts, visible dates.** State when a rate table or standard was last
  reviewed. Do not imply live data where there is none.

### 10.5 Measurement

No ranking or traffic promise is made. The measurable proxies are: pages with
static content (0 → 153), pages with a valid breadcrumb property (0 → 153),
tools with an applied intent title (0 → 24), tools with a FAQ block (unknown →
N), and impressions/clicks in Search Console once the domain is live. Search
Console data is not in this repository and was not available.

---

## 11. Performance plan

The measured numbers are good enough that the plan is about headroom and
mobile experience, not rescue.

1. **Keep the total JS flat as content is added.** Static content adds HTML,
   not JavaScript. That is the point of D6.
2. **Split `registry.js`.** 39.8KB is loaded on every page and parsed before
   anything renders. Split into a small index (id, name, category, status, URL)
   for the shell and search, plus a detail chunk loaded only where needed.
   Estimated saving: 20–25KB on article and category pages.
3. **Load libraries per page, not per site.** The bundle system already does
   this; verify no page loads `color`, `sha`, `markdown` or `dates` without
   using them. A build-time assertion would keep it true.
4. **Fix the homepage CLS.** Reserve the bench's height (or animate transform
   only) so `DIV.bench` does not shift. Target 0.
5. **Shorten `all-tools`.** 17,108px and 1,988 nodes. Group each category
   under a `<details>` (first one open by default) so the page is short while
   the full list stays in the HTML and remains reachable without JavaScript.
6. **Consider a Worker for the heavy file tools.** There is no Worker anywhere
   today. Image compression, PDF text extraction and CSV parsing can block the
   main thread on large files. `compress`, `pdf-text`, `csv-json` and
   `image-pdf` are the candidates; measure first, do not add Workers
   speculatively.
7. **Compress and cache at the edge.** The local server does not compress.
   Production should serve Brotli/gzip with long cache headers for assets and
   a short cache for HTML. This is a hosting decision, not a code change.

Targets to hold, not promises: LCP ≤2.5s, CLS ≤0.1, INP ≤200ms on a mid-range
phone over 4G. The current lab numbers suggest the site is close; field data
would be needed to confirm.

---

## 12. Accessibility plan

The baseline is genuinely strong: 0 axe violations across the sampled pages in
both themes after animations settle, a documented contrast contract, a
`prefers-reduced-motion` block, visible focus styles, labelled inputs and a
theme toggle that names its next action.

The plan is therefore narrow:

1. **Announce results** (D9). One live region in `TK`, debounced, text taken
   from the visible result.
2. **Manage focus after explicit actions.** After "Calculate"/"Copy"/"Download",
   move focus to the result or the toast, then let the user continue with Tab.
   Do not steal focus during live typing.
3. **Tie errors to inputs.** `aria-describedby` from the input to its error
   message, and `aria-invalid` on the input.
4. **Make the skip link land on the workbench.** Tool pages point it at
   `#tool-root`, a plain `<div>` with no `tabindex`. Add `tabindex="-1"` and
   verify that focus, not just scroll, moves to the first control.
5. **Test with reduced motion on.** The 800ms false contrast hits show that
   entrance animations change perceived contrast. With reduced motion the
   animation is 0.001ms, so the issue disappears; confirm the same is true for
   every page, not just the homepage.
6. **Keyboard-only pass on the 20 most complex tools**, for example subnet,
   regex, cron, colour, JSON tree, CSV, invoice, timezone, meeting planner and
   the image tools.
7. **Do not regress the contrast contract.** Any new static content uses the
   existing tokens. `node .shots/verify-pairs.js` and
   `node .shots/theme-audit.js` stay the gate.

---

## 13. Privacy and trust

The privacy position is the site's best asset and its least proven claim.

**What is true today (verified by reading the code):**

- 136 of 141 tools make no external network request.
- The 3 real network tools (`dns`, `whois`, `port-check`) are opt-in and show
  the service they call.
- No accounts, no cookies for tool state, no third-party scripts in
  development or on `file://`.
- GA4 is loaded only when `location.hostname === "tools.devstackio.com"`, with
  Google signals and ad personalisation off, and AdSense is not loaded.
- `ads.txt` authorises no seller.

**What weakens the claim:**

- The site is not open source and has no licence (P5). A sceptical reader
  cannot verify "nothing is uploaded" except by trusting the copy. The
  strongest available answers are: publish the source, publish a reproducible
  network-log test, or both.
- The newsletter form (D3) implies data collection that does not exist.
- The comparison pages claim Bankrate sends inputs to its servers without
  evidence (D11). One unverified claim in a privacy comparison is worse than no
  comparison.
- The share menu (D2) invites sharing a page whose share control is broken.

**Recommendations, in order of effort:**

1. Remove the dead form and fix the share menu (Tier 1).
2. Publish a short "how to verify this yourself" section on the privacy page:
   open DevTools, filter Network, run a tool, see zero requests. That is a
   check any reader can perform in 30 seconds, and it is more convincing than
   a paragraph.
3. Add a build-time test that fails if any tool script contains `fetch(`,
   `XMLHttpRequest`, `sendBeacon` or `WebSocket` outside an allowlist of the
   three network tools. That turns the privacy claim into an invariant.
4. Decide the source-licence question explicitly (section 14).
5. If ads are ever considered, revisit this section first: ads are the one
   change that would invalidate the differentiator.

---

## 14. Licensing and source-code research

| Library | Licence | Vendor file | Licence file present | Notes |
|---|---|---|---|---|
| colorjs.io | MIT | `colorjs.global.min.js` | ✅ | Full CSS Color 4 |
| js-sha1/256/512/3 | MIT | four files | ✅ | FIPS vectors should be in specs |
| jsbarcode | MIT | `jsbarcode.all.min.js` | ✅ | |
| marked | MIT | `marked.min.js` | ✅ | |
| turndown | MIT | `turndown.browser.umd.js` | ✅ | |
| mime-db | MIT | `data/mime.js` | ✅ | Data, not code |
| qrcode-generator | MIT | `qrcode.js` | ❌ missing file (header in source) | Add the licence file |
| js-yaml | MIT | `js-yaml.min.js` | ❌ missing file (header in source) | Add the licence file |
| jsdiff | BSD-3-Clause | `diff.min.js` | ❌ missing, no header in minified file | Add the licence file; BSD-3 requires retaining the notice |
| axe-core (dev only) | MPL-2.0 | `.shots/vendor/axe-core/` | ✅ | Not shipped |

**Project licence.** There is no `LICENSE`. The site's own code has no stated
terms. For a privacy-first product this is a gap, not a neutral default. The
two coherent options are:

1. **Publish an open-source licence** (MIT or Apache-2.0 for the site's own
   code, keeping the vendored licences intact). This directly answers P5 and
   costs nothing but the decision.
2. **State "all rights reserved" explicitly** and explain why the source is not
   published, while offering the DevTools verification path in section 13.

Either is defensible. The current silence is the only option that is not.

---

## 15. Monetisation

There is no advertising tag today, `ads.txt` authorises no seller, and the
disclosures page already describes the intended funding model. The research
does not support turning ads on now.

| Option | Evidence | Fit with the promise | Recommendation |
|---|---|---|---|
| Display ads (AdSense/GPT) | Calculator.net loads GPT/AdSense and 10015.io loads AdSense; P1, P2, P6 are complaints about ads | Direct conflict | Defer until traffic is large enough to justify the trade; if used, keep them out of the workbench and disclose |
| Affiliate links on finance tools | Used by some finance sites; not measured here | Medium: must be disclosed, must not change results | Consider later, with a strict "results are independent of commission" rule |
| Sponsorship of a category | No direct evidence | Good if clearly labelled | Experimental |
| Paid API / white-label | No evidence of demand | Neutral | Reject for now |
| Donations | No evidence | Good | Low effort, optional |
| Premium features | Contradicts "free tools" positioning and the privacy model | Poor | Reject |

The honest sequence is: fix trust, build organic visibility, then decide
whether money is needed. Ads before traffic would trade the only durable
advantage for a small, uncertain revenue stream.

---

## 16. Growth and distribution

1. **Fix the comparison pages first.** Five comparison pages exist. Two of
   their subjects were verified in this research (Calculator.net's subnet form
   does a GET with the IP; QR Code Monkey POSTs to its API). One subject
   (Bankrate) blocked automated checks, and two subjects (WebAIM, UUIDTools)
   were not checked here. A comparison page is a link asset only while every
   row is true: verify or remove each unverified row.
2. **Make each tool page linkable at the result.** Shareable URLs (Tier 2) turn
   a useful answer into something a person can paste into a forum. That is the
   most natural distribution loop for a tool site.
3. **Related-tool blocks** create crawl paths and keep a reader on the site
   after finishing a task.
4. **A public tool index** (`/tools/index.json`, and a linked list in
   `llms.txt`) makes the site easy to cite and integrate.
5. **Directory submissions** are a reasonable one-off, already covered by the
   `directory-submissions` skill. Do not pay for links; paid placements that
   pass ranking credit must be `rel="sponsored"` or `nofollow`.
6. **Publish the verification recipe** ("open DevTools, see zero requests").
   That is a shareable, checkable claim, which is rarer than another listicle.

No traffic or ranking outcome is promised. The measurable leading indicators
are pages with static content, valid structured data, applied titles, internal
links per page, and Search Console impressions once the domain is live.

---

## 17. Risks, assumptions and unresolved questions

### 17.1 Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Old Next.js URLs are still linked in the wild and would 404 after cutover | High | High | Build a redirect map from old slugs (`/tools/json-formatter`) to new (`/tools/json-fmt.html`) before cutover; test with a crawler |
| Uncommitted working-tree changes are overwritten during implementation | Medium | High | Commit or stash before any implementation; this report changes nothing |
| Static content drifts from runtime `render.about` | High if two sources | Medium | One content object consumed by both generator and runtime |
| Build-time HTML increases page size and generation time | Medium | Low | Measure; content is text, not JS |
| Adding FAQ blocks looks like scaled content | Low if unique | High | Only add a question the tool answers; no templated near-duplicates |
| PWA cache serves a stale tool after a fix | Medium | Medium | Versioned cache, "reload to update" prompt, `skipWaiting` on user action |
| Cross-browser bugs in `Intl`, colour or file APIs | Medium | Medium | Firefox/WebKit smoke suite |
| Ads would invalidate the privacy positioning | Low if deferred | High | Keep the decision explicit and documented |
| A single missed `innerHTML` escape becomes XSS | Low | High | Shared escaping renderer, CSP, review of user-input paths |
| Comparison claims damage trust if wrong | Medium | High | Verify or soften every row; cite what was observed |

### 17.2 Assumptions

- The static repository is the product that will be deployed. Confirmed by the
  owner and consistent with `AGENTS.md`.
- The Next.js site at `tools.devstackio.com` is stopped and out of scope. Its
  slugs differ, so a redirect map is a deployment concern, not a research one.
- The no-bundler, no-framework, `file://` constraint is a product requirement,
  not an accident. The plan preserves it.
- GA4 stays production-only and no advertising tag is added in this phase.
- The owner is willing to make a licensing decision.

### 17.3 Open questions for the owner

1. **Licence.** Open-source the client code, or state all rights reserved with a
   verification recipe?
2. **Monetisation.** Is advertising intended at all, and if so, is it worth
   invalidating the no-ads differentiator? `ads.txt` is prepared but empty.
3. **Hosting.** Static host with Brotli and long cache headers? The performance
   plan depends on it.
4. **Redirects.** Which old Next.js URLs must survive? A list is needed before
   cutover.
5. **Content ownership.** Who writes the per-tool lede, how-it-works and FAQ
   text? D6 needs 141 small content blocks; that is the real cost of the plan.
6. **Comparison policy.** Verify Bankrate (and any future subject) with a
   method that is repeatable, or remove the claims?
7. **Rebuild scope.** Confirm the section 9.6 interpretation: rebuild the page
   and discovery layers, preserve the tool maths.
8. **Analytics consent.** GA4 is loaded with signals off, but is a consent
   banner required in the target markets? This report did not audit that.

---

## 18. Sources

All URLs accessed 2026-10-30 unless stated.

**Standards and platform guidance**

- Google Search Central, AI features and your website:
  https://developers.google.com/search/docs/appearance/ai-features
- Google Search spam policies:
  https://developers.google.com/search/docs/essentials/spam-policies
- Google, changes to HowTo and FAQ rich results (August 2023):
  https://developers.google.com/search/blog/2023/08/howto-faq-changes
- web.dev, Interaction to Next Paint:
  https://web.dev/articles/inp
- W3C, Web Content Accessibility Guidelines 2.2:
  https://www.w3.org/TR/WCAG22/
- schema.org, BreadcrumbList:
  https://schema.org/BreadcrumbList
- llms.txt proposal (modified 2026-08-10): https://llmstxt.org/
- RFC 4632 (CIDR), RFC 4291 and RFC 5952 (IPv6), RFC 4648 (Base64),
  RFC 6238 (TOTP), RFC 9562 (UUID), RFC 8259 (JSON), RFC 4180 (CSV):
  https://www.rfc-editor.org/
- FIPS 180-4 and FIPS 202: https://csrc.nist.gov/
- IANA time zone database: https://www.iana.org/time-zones

**Competitors**

- Calculator.net: https://www.calculator.net/ and
  https://www.calculator.net/about-us.html
- Calculator.net subnet calculator:
  https://www.calculator.net/ip-subnet-calculator.html
- Omni Calculator: https://www.omnicalculator.com/ and
  https://www.omnicalculator.com/finance/compound-interest
- RapidTables: https://www.rapidtables.com/ and
  https://www.rapidtables.com/calc/time/date-calculator.html
- IT-Tools repository: https://github.com/CorentinTh/it-tools
- IT-Tools issues: https://github.com/CorentinTh/it-tools/issues/308,
  https://github.com/CorentinTh/it-tools/issues/316,
  https://github.com/CorentinTh/it-tools/issues/602,
  https://github.com/CorentinTh/it-tools/issues/743,
  https://github.com/CorentinTh/it-tools/issues/569,
  https://github.com/CorentinTh/it-tools/issues/281,
  https://github.com/CorentinTh/it-tools/issues/1160,
  https://github.com/CorentinTh/it-tools/issues/1635
- 10015.io: https://10015.io/
- QR Code Monkey: https://www.qrcode-monkey.com/
- Bankrate auto loan calculator (blocked by human verification):
  https://www.bankrate.com/loans/auto-loans/auto-loan-calculator/

**User pain points**

- HN 46679982 (2026-01-19): https://news.ycombinator.com/item?id=46679982
- HN 46686252 (2026-01-19): https://news.ycombinator.com/item?id=46686252
- HN 44559443 (2025-07-14): https://news.ycombinator.com/item?id=44559443
- HN 50238740 (2026-10-26): https://news.ycombinator.com/item?id=50238740
- HN 48734121 (2026-06-30): https://news.ycombinator.com/item?id=48734121
- HN 44495209 (2025-07-07): https://news.ycombinator.com/item?id=44495209

**Internal evidence**

- `research/KEYWORD-RESEARCH.md` and `research/keyword-map.json`
- `research/timestamp-upgrade.md` (house report style)
- `assets/js/registry.js`, `assets/js/site.js`, `assets/js/toolkit.js`
- `assets/css/base.css`, `assets/css/page.css`
- `.shots/gen-pages.js`, `.shots/qa.js`, `.shots/qa-tools.js`,
  `.shots/qa-pages.js`, `.shots/axe-runner.js`
- `.shots/specs/` (141 specs)
- `sitemap.xml`, `robots.txt`, `llms.txt`, `ads.txt`, `feed.atom`
- `TRACKER.md`, `AGENTS.md`, `upgrade.md`

---

## 19. Closing note on confidence

The defects in section 3 are measured and reproducible on this working tree.
The competitor facts in section 4 are verified from live pages or public APIs on
one date and can change. The user pain points in section 5 are real quotations
from real people, but they are not a survey of this site's audience. The
roadmap in section 7 is a judgement built on those three inputs, and it is
deliberately conservative: fix what is broken, make what exists visible, then
add what the evidence supports.

The site's strongest asset is not the tool count. It is that 141 tools genuinely
run in the browser, nothing you paste is uploaded, and there is no account and
no ad. That claim is already true. The work ahead is to make it **verifiable,
crawlable and complete**, so the product matches the promise a reader can check
for themselves.
