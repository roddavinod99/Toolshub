# Timestamp Converter — upgrade research & plan

Source: `upgrade.md` mission. Tool id `timestamp`, category `developer`,
page `tools/timestamp.html`, script `assets/js/tools/timestamp.js`,
spec `.shots/specs/timestamp.js`. Status: live. This note is dev-only
(`research/` is never deployed).

Constraint summary from the project:
- Offline-first, ES5 style (`var`/`function`, no `let`/`const`/`=>`/template
  literals), works from `file://`.
- No new vendor dependencies unless justified; implement inside the tool file.
- Do not edit `registry.js`, `toolkit.js`, `site.js`, `tools.js`, `home.js`,
  `assets/css/`, `assets/js/lib/`, `.shots/qa-tools.js`, `.shots/gen-pages.js`.
- Every element id prefixed with `ts-`; every output copyable; no horizontal
  overflow at 390px; labels on every input/select; `render.about` explains the
  model, no marketing fluff, no em dashes.

## 1. Competitor research (verified via live pages/search results)

| Competitor | What it does well | Notable gaps / complaints | Evidence |
|---|---|---|---|
| epochconverter.com | The long-standing default. Seconds, milliseconds, microseconds, nanoseconds; code snippets for ~15 languages; year/month/day boundary dates. | Reddit: page is "stuffed with ads" (banner, sidebar, inside tables), visual noise for a tool used multiple times a day. No batch conversion. | web search result; wildandfreetools.com 2026-03-09 |
| timecnv.com | Free, no limits, no signup, all processing in browser. Auto-detects seconds vs ms. UTC, local, ISO 8601, relative time, day of week, day of year, week number, DST flag. | No batch, no arithmetic, no shareable URL. | web search result |
| epoch.to | One input auto-detects any format; URL shortcut (drop a timestamp into the URL); Chrome extension; open-source CLI. | URL shortcut is the standout differentiator others lack. | web search result; Show HN 2020-06-21 |
| epochkit.app | Batch convert a list (one value per line, mix timestamps and dates, auto-detected, converted the other way). Code snippets. Timezones (default cities or any IANA zone). Countdowns. All in browser. | Batch is the standout feature; multi-zone display. | web search result |
| freetool.dev | Timestamp arithmetic (add/subtract days/hours/minutes/seconds — JWT expiry, cache TTL, session timeouts). Shareable URLs. 30+ timezones. Negative timestamps (pre-1970). | Arithmetic and shareable URLs are real, recurring workflows. | web search result |
| timestamp.is | Minimal, current epoch, live. | Too minimal; no arithmetic, no batch, no zones. | web search result |
| epoch.place (Show HN) | Natural-language parsing (Chrono), auto-detect with overrides, multiple output formats, click-to-copy, linkable results, realtime output, delta between input and now. Client side only. | Natural-language parsing needs an external parsing library (new dependency). | news.ycombinator.com item 23595962 |
| LiveParse | Exact integer arithmetic for microseconds/nanoseconds beyond JS `Number` precision; retains the original token. | Complexity high; browser `Date` is millisecond-bound anyway. | web search result |

Consistent, repeated themes across sources:
- Auto-detect seconds vs milliseconds matters (tools that don't do it show "January 20, 1970" for JS timestamps) — we already do this.
- Ad-free, no-signup, client-side processing is a deciding factor — we already satisfy this.
- Mobile usability is repeatedly called out — our responsive split pane must be kept clean.
- Ambiguous date formats (MM/DD vs DD/MM) cause real errors — structured date input helps.

## 2. User pain points (with sources)

| Problem | Source | Quote / summary | Confidence |
|---|---|---|---|
| epochconverter.com degraded by ads | wildandfreetools.com, 2026-03-09, summarising r/sysadmin, r/devops, r/learnprogramming | "The actual converter is a small box surrounded by display advertising. For a tool you use multiple times a day, the visual noise adds up." | High (repeat across communities) |
| Tools require signup for basic conversion | same article | "asking for an email is offensive" for a 5-line JS calculation | High |
| Tools upload timestamps to a server | same article | "The conversion does not need a server... Privacy-conscious developers reject these." | High |
| No millisecond handling | same article | Tools that don't auto-detect seconds vs ms force manual division by 1000 | Medium |
| Non-live "current timestamp" box | Reddit r/webdev, 2013-11-27 | "Current UNIX Timestamp box ... isn't clocking ahead. I opened this in a new tab ... by the time I saw it, the Current UNIX Timestamp was decidedly not current." | Medium (old but specific) |
| Ambiguous localized date formats | Reddit r/webdev, 2013-11-27 | "01.01.1970 00:20:34 ... I didn't know for sure whether that was Month-Day-Year or Day-Month-Year" | Medium |
| Copying one integer column value at a time to an external converter | TablePlus GitHub issue #3052, 2023-07-20 (👍15, updated 2025-08) | "not having to copy that value to another tool to see just what time and date it is, would help with a lot of frustration" | High (recurring request, +15) |
| Milliseconds vs seconds gotcha | TablePlus issue #3052 comment | "Timestamps are in milliseconds (this is the native behavior in Javascript for example)... showing them in UTC is the only way that makes sense" | High |
| Dynamic timestamps (Discord) | Reddit r/discordapp, 2024-02-26 | Users go to third-party sites (hammertime.cyou, r.3v.fi/discord-timestamps) for dynamic timestamps | Medium |

## 3. Feature comparison matrix (relevant capabilities)

Capability | epochconverter | timecnv | epoch.to | epochkit | freetool | Toolbench (current) | Toolbench (planned)
---|---|---|---|---|---|---|---
Seconds ↔ date | yes | yes | yes | yes | yes | yes | yes
Milliseconds ↔ date | yes | yes | yes | yes | yes | yes | yes
Micro/nanosecond | yes | — | yes | — | — | — | deferred
Auto-detect unit | yes | yes | yes | yes | yes | yes | yes
Date → timestamp | yes | yes | yes | yes | yes | yes | yes
Multiple output formats | yes | yes | yes | yes | yes | yes | yes
Copy buttons | yes | yes | yes | yes | yes | yes | yes
Live clock | partial (Reddit: not live) | — | — | — | — | yes | yes
Negative / pre-1970 | yes | yes | yes | yes | yes | yes | yes
Past 2038 | yes | yes | yes | yes | yes | yes | yes
Batch list conversion | — | — | — | yes | — | — | **add**
Multiple time zones side by side | — | — | — | yes | yes | local only | **add** (UTC + local + 2 pickable)
Timestamp arithmetic (add/subtract) | — | — | — | — | yes | — | **add**
Shareable / linkable URL | — | — | yes (path) | — | yes | — | **add** (?ts= query)
Structured date input | — | dropdowns | — | — | dropdowns | text only | **add** (date + time inputs)
Code snippets per language | yes | yes | yes | yes | — | about text only | deferred (about text)
Natural language parsing | — | — | — | — | — | — | deferred (new dep)
Countdown | — | — | — | yes | — | — | deferred
Client-side only | yes | yes | yes | yes | yes | yes | yes
No signup / no ads | no (ads) | yes | yes | yes | yes | yes | yes

## 4. Feature inventory (categorized)

Core (preserve): seconds/ms auto-detect, date parsing, ISO/RFC/local outputs, day of week, ISO week, day of year, offset, leap year, days in month, live clock, use now / epoch now, epoch millis box, copy buttons, negative timestamps, past 2038, zone awareness.

High-value (implement):
1. Batch conversion — one value per line; each line auto-detected as timestamp or date and converted the other way; results table with copy per row.
2. Multi-zone display — same instant shown in UTC, local, and two user-pickable IANA zones (Intl, offline).
3. Timestamp arithmetic — add/subtract days, hours, minutes, seconds from the current instant; show the resulting instant in all formats.
4. Shareable URL — `?ts=<value>&unit=<s|ms>` fills the input on load so results are linkable (epoch.to-style, offline).
5. Structured date input — `<input type="date">` + time fields beside the free-text input to remove MM/DD ambiguity.

Experimental (defer, not enough evidence / new dependency / out of scope): natural-language parsing, micro/nanosecond exact arithmetic, countdown timer, per-language code snippets (keep concise about text in `render.about` instead).

Features to reject: anything needing a server, signup, upload, or a new vendored library.

## 5. Prioritized roadmap

Tier 1 — essential, no behavior change to the existing single-input path (keep all 28 existing spec assertions green):
- Keep the current converter exactly as it is; it already handles empty/zero/negative/malformed/live/past-2038/two time zones.

Tier 2 — high-value, evidence-backed, offline, no new deps (implement now):
1. Shareable URL (`?ts=`) — lowest risk, links to epoch.to differentiator.
2. Structured date input — addresses the MM/DD ambiguity complaint.
3. Batch conversion — addresses the TablePlus job-to-be-done (+15, recurring).
4. Multi-zone display — addresses "timezones across major exchanges" and freetool's 30+ zones; demonstrated demand in timezone tool itself.
5. Timestamp arithmetic — JWT expiry / cache TTL / session windows (freetool); concrete, common developer task.

Tier 3 — experimental, deferred: natural-language parsing, exact micro/nanosecond arithmetic, countdown. Revisit only if demand appears in contact/feedback.

Rationale per upgrade.md: prefer a small set of useful features over a long list of redundant ones; each Tier 2 feature maps to a repeated user problem or a capability a strong competitor has that we lack.

## 6. Technical correctness & validation plan

- Unix epoch: seconds since 1970-01-01T00:00:00 UTC, no leap seconds; negative = pre-1970; no upper bound. JavaScript `Date` is millisecond-based and holds years ~-271821 to ~275760, so pre-1970 and past-2038 work natively.
- Auto-detect threshold stays at 1e11 (seconds = year 5138, ms = 1973) as today.
- Batch: each line trimmed; blank lines skipped; invalid lines shown as an error row (not NaN); each valid line converted the other direction (number → date, non-number → timestamp).
- Arithmetic: integer addition on milliseconds; results rounded to whole seconds for display where the input is seconds.
- Zones: `Intl.DateTimeFormat` with `timeZone` for the two pickable zones; IANA names from `Intl.supportedValuesOf("timeZone")` (offline, no data file).
- Shareable URL: read `ts` and `unit` from `location.search` via `TK.param` on load; writing to the URL uses `history.replaceState` (wrapped in try/catch for `file://`, as site.js already does).
- Validation: empty input → live clock; whitespace-only → live; rubbish → plain error message, all outputs `—`, no NaN/Infinity.

Verification: extend `.shots/specs/timestamp.js` with assertions for batch rows, zone labels, arithmetic result, and URL round-trip; run `node .shots/qa-tools.js timestamp` and `node .shots/verify.js`.

## 7. Proposed implementation architecture

One file: `assets/js/tools/timestamp.js`. Add to the existing `render()`:
- Left pane gains: a "pick a date" block (date + time inputs) next to the free-text input; a batch textarea + convert control.
- Right pane gains: a "zones" block (UTC, local, zone A, zone B, each copyable); an "arithmetic" block (add/subtract units + result instant); the batch results table renders below the existing outputs when batch input is present.
- On load: if `?ts=` present, fill the input and pin the result; persist nothing new (existing localStorage use is untouched).
- Keep the single snapshot-per-tick live clock and the debounced input handler.
- `render.about` extended to document batch, zones, arithmetic, the epoch definition, and the privacy stance (all client-side).

## 8. SEO (phase eight)

The page already has title, description, canonical, OG/Twitter, JSON-LD `SoftwareApplication` + `BreadcrumbList`, `isAccessibleForFree: true`. Add:
- FAQ block in `render.about` answering actual user questions (seconds vs ms, pre-1970 negatives, why UTC, 2038). This is on-page content, not a new page — no cannibalization risk.
- Keep the existing description; it already matches the primary query "Unix timestamp converter".

## 9. Risks, assumptions, unresolved questions

- Risk: adding panes could cause horizontal overflow at 390px. Mitigation: use `.tbl-wrap` (ellipsis truncation already exists in tool.css) and QA at 390px with `probe-all`-style check.
- Assumption: `Intl.supportedValuesOf("timeZone")` is available in target browsers (it is in all modern browsers; the page already requires modern JS for other tools).
- Unresolved: whether to persist the last input in localStorage (privacy-neutral, the tool already stores `tb-theme` only). Deferred — not requested by evidence.
- No change to the registry entry, description, or status; the tool stays `live` with `libs: ["dates"]`.

## 10. Rollback

Revert `assets/js/tools/timestamp.js` and `.shots/specs/timestamp.js` to the pre-change versions (git), then `node .shots/gen-pages.js` and re-run `node .shots/qa-tools.js timestamp`. No shared files are touched, so no other tool is affected.
