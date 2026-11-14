# Toolbench — working notes

## Contents

- [Bait debugging](#bait-debugging-default-method-for-every-bug) — the method for every bug
- [Project facts](#project-facts) — stack, registry, entry points, dev server
- [Build status](#build-status) — what `live` / `wip` / `planned` mean
- [Theme and colour](#theme-and-colour) — palette, tokens, the solver, accessibility
- [The theme](#the-theme) · [High contrast](#high-contrast) · [The theme audit](#the-theme-audit)
- [Layout](#layout) · [Self-hosted fonts](#self-hosted-fonts)
- [Vendored libraries](#vendored-libraries) · [Library bundles](#library-bundles)
- [Building a tool](#building-a-tool) · [Privacy rule](#privacy-rule) · [Analytics](#analytics)
- [Internet use](#internet-use) · [Chromium APIs](#chromium-apis) · [Agent skills](#agent-skills)
- [Dev scripts](#dev-scripts) — every `.shots` script and what it does
- [Work state](#work-state) — releases and the generated tool inventory

## Bait debugging (default method for every bug)

**Bait debugging** is the default way to investigate any bug here. It means
deliberately planting a diagnostic probe or controlled experiment at the point
where the failure happens, so the evidence identifies the root cause. The goal
is not to make the symptom disappear. It is to learn what is actually broken,
where it originates and why. A change made without that evidence is a guess,
and a guess that hides the symptom will let the bug return.

The cause is often not in the file where the symptom appeared. A formatter can
be fed the wrong value, a stylesheet can inherit the wrong token, a build step
can emit the wrong markup, a vendored library can behave differently from its
documentation, or a test can be exercising the wrong branch. Do not keep reading
the same folder. Move the probe one step up the chain until the evidence
changes.

1. **Bait the failure.** Plant the smallest probe that exposes the broken state
   at the exact boundary: the value actually passed, the branch actually taken,
   the computed style and box metrics, the response actually received, the row
   actually rendered. One probe, one question.
2. **Make it fail loudly.** Print `PASS`/`FAIL` plus the raw evidence (the text,
   widths, computed values, line count, actual argument). If the bug does not
   reproduce under the probe, the bait is wrong — move the probe one step up the
   chain. Do not guess and do not edit yet.
3. **Bisect with the bait.** Flip one variable per run: the class, the token,
   the formatter, the input, the library, the data. The flip that changes the
   evidence is the root cause. Two flips at once tell you nothing.
4. **Fix the cause, not the bait.** Change the code that produced the wrong
   value. Never change the assertion to match the bug, and never special-case
   the probe input.
5. **Keep the guard, remove the scaffolding.** If the probe guards a real
   invariant, promote it into `.shots/specs/<id>.js` or the relevant checker so
   the bug cannot return. Delete throwaway probes and temporary files. Record
   the root cause and the guard in `TRACKER.md`.

**Where the bait goes in this project**

| Symptom | Bait at the boundary |
|---|---|
| A tool shows the wrong number | The value passed into the formatter and the value returned, not the final label |
| A layout breaks at one width | `getBoundingClientRect`, `scrollWidth` and the computed style on the element that overflows |
| A date or zone is wrong | The parsed instant, the `Intl` offset and the DST boundary itself |
| A page is missing a tag or script | The raw file on disk and the generated page, before the browser |
| A library disagrees | A local Node probe against the vendored file and the reference vector |
| QA fails only in the suite | The same step in isolation, with the raw DOM value printed |

**Rules**

- Evidence before edits. No fix without a probe that reproduces the failure.
- One hypothesis per run. If two runs disagree, suspect the probe first.
- A passing test that never exercised the broken path is not evidence.
- The spec's evidence argument shows the raw value, not just `true`/`false`.
- A bug is not closed until the cause is named and a permanent assertion guards
  it. "It works now" is not a diagnosis.
- Any new debugging guide, runbook or agent instruction links back to this
  section, so the method is not re-invented in every file.

**Worked example.** `1 mile per US gallon` rendered as `1 miles per US gallon`
in `units`. The bait printed the raw conversion result next to the formatted
one: the reciprocal was `0.9999999999999999`, which the formatter displayed as
`1`, but the singular check used the raw float. The mismatch was the root
cause. The fix reads the value as displayed, and `.shots/specs/units.js` now
asserts the singular label.

## Project facts

- Static multi-page site, no framework, no CDN, no build step. Scripts are plain globals
  (`TB`, `TK`, `TCL`, `TDA`, `THash`) written in ES5 style so `file://` works.
- Registry (`assets/js/registry.js`) is the single source of truth for tool status,
  category, description, search keys and the library bundles a tool needs.
- Tool pages: `tools/<id>.html` (generated); tool logic: `assets/js/tools/<id>.js`;
  shared runtime: `assets/js/toolkit.js` (`TK`).
- Dev-only: Playwright + `.shots/*` scripts. Never ship `node_modules` or `.shots`.
- QA entry points: `node .shots/verify.js` runs the whole suite in order;
  `node .shots/qa-tools.js [id ...]` tests one tool page plus its spec from
  `.shots/specs/<id>.js`, whatever its registry status; `node .shots/build-state.js`
  reports the true build state from disk. The [Dev scripts](#dev-scripts) section
  lists every script and what it does.
- Dev server: `node .shots/serve.js` then `http://127.0.0.1:8817/`.

## Build status

The registry status is the one place the site's progress lives. It is measured,
not guessed:

- `live` — the tool has a script, the page renders, and there is a QA spec in
  `.shots/specs/<id>.js`.
- `wip` — the script exists but is not finished yet, or has no spec yet.
- `planned` — no script yet.

`node .shots/sync-status.js` measures the real state and writes the statuses.
Run it after a batch of tools lands, then `node .shots/gen-pages.js`.

The site shows this in four places: the hero stat line and its progress bar on
the homepage, a per-category progress bar with a live/build/queued legend in
the category index, the three-way grouped list on each category page, and the
`live` / `in build` / `queued` tag on every tool row and tool page.

## Theme and colour

Two colour modes, `data-theme="dark"` and `data-theme="light"`, driven by the
semantic tokens in `assets/css/base.css`, and a separate high-contrast state on
top of either one (`data-contrast="high"`). The state is not a third theme: it
re-points the contrast-carrying tokens of the theme in force.

**The shipping palette is the "Poster and Siren" palette**, from
`https://getcolors.so/generate/111111-394e6c-f77f00-fcc85b-f1faee`:

| colour | what it is |
|---|---|
| `#111111` | the ink of the light theme and the page of the dark one |
| `#394E6C` | the navy, the light theme's accent |
| `#F77F00` | the orange, the brand colour in the dark theme |
| `#FCC85B` | the yellow, the dark theme's accent |
| `#F1FAEE` | the pale mint, the page of the light theme and the ink of the dark one |

`.shots/palette.json` holds the six roles per theme, and it is the single source
of truth. **There is no network call anywhere in the build** and no second
implementation of the colour maths: the roles are read from that file, and
every other token in `base.css` is derived from them by
`node .shots/light-theme-solve.js`.

**The derivation runs on the site's own colour code.** The solver loads
`assets/js/vendor/colorjs.global.min.js`, `assets/js/lib/color.js` and
`assets/js/lib/ramp.js` into Node, exactly as `.shots/lib-test.js` loads them,
and derives the tokens with them. `lib/ramp.js` is the OKLCH ramp the Palette
Generator tool is built on, pulled out of that tool so the two are the same
ramp. The theme and the tool cannot drift apart, because there is only one
implementation. The solver itself lives in `.shots/theme-tokens.js`, so the CLI
and anything else that wants the tokens use one derivation.

Two roles cannot be used verbatim, and the solver says so out loud:

- the light primary. The palette's `#F77F00` carries the mint label `#F1FAEE`
  at only 2.5:1, so the light primary is deepened along its own hue to
  `#a24a00`, where the label, the page and the primary's own tint on the worst
  surface all clear 4.5:1.
- the dark surface. `#111111` lifted toward the navy gives `#171a1e`.

The primary has two jobs, so it has two tokens. `--signal` is the fill: buttons,
borders, focus rings, the brand mark, exactly the palette orange in the dark
theme. `--signal-text` is the same hue as a **label**, where a 13 px glyph has to
carry more than a filled block does: `#ffa040` in the dark theme, 7.77:1 on the
raised surface. The dark theme names it as the optional `primary-text` role in
`palette.json`; the light theme does not, because its deepened primary already
reads as text, so there `--signal-text` equals `--signal`. Every `color:
var(--signal)` at text size points at `--signal-text`; `--signal` keeps the
non-text jobs.

`node .shots/light-theme-solve.js --check` compares the tokens in `base.css`
against the ones the solver derives and fails if they have drifted. Run it
after any change to the palette or the solver.

`node .shots/light-theme-solve.js --write` writes the derived values back into
`base.css`, token by token, so the comments in the stylesheet survive and no
value is ever hand edited. It refuses to write a file that has lost its shape:
the line count, the theme blocks and the brace nesting all have to come out
the same.

`node .shots/original-check.js` compares both themes in `base.css` against the
recorded original token set in `.shots/original-tokens.js`, which is history and
is never rewritten. Every intentional departure is listed in the check's
`APPROVED` map with its reason: the D10 light-primary deepening (three tokens)
and the D14 dark quiet tier. A token that moved without an entry fails, and so
does an approved change that has quietly disappeared.

**Do not restyle the palette without being asked.**

### The theme

**Dark is the default, on every device.** The reader can choose light or
dark, and that choice is remembered.

The operating system's own preference is deliberately not consulted, and
there is no `prefers-color-scheme` rule anywhere in the CSS. A site that
follows the system can never be dark for everyone, and this one is dark
unless the reader says otherwise.

The rule is carried in three places, and each one has a job:

- **the markup.** Every page ships with `<html lang="en" data-theme="dark">`.
  The first paint is decided by the markup, before any script runs, so a
  reader with no stored choice gets the dark theme with no flash.
- **the head snippet.** A small inline script reads `tb-theme` from
  `localStorage` and applies it, but only if the stored value is exactly
  `"light"` or `"dark"`. Anything else leaves the markup's dark alone, so
  a stale or hand-edited value can never put the page in a state it has no
  rules for. It has to be inline: an external file would be another
  request and the wrong theme would be painted first. It is copied into
  every page by hand, and `node .shots/theme-snippet.js --check` says if
  any copy has drifted.
- **`assets/js/site.js`.** The button in the masthead flips the theme,
  stores it, and labels itself with what it will do next, so it is never
  just an icon with no name. A `storage` listener applies a choice made in
  another tab of the same browser.

`node .shots/theme-probe.js` holds all of that down. It probes the
boundaries rather than the outcome: the raw HTML off disk for the default,
and a patched `setAttribute` for a stored choice, which records the value
that was passed, whether `document.body` had been parsed yet, and what the
browser already thought the colour scheme was. A theme applied while the
body is still null cannot flash.

Every colour lives in a token. The one exception is the error red, which is
now `--bad` rather than a hex repeated in twenty tool files. The rendered
value is unchanged.

Two accents, with fixed jobs. `--signal` is the brand colour: links, focus
rings, primary buttons, hover states, the brand mark. Its text step is
`--signal-text`, so a link is not asked to read at the same weight as a filled
button. `--accent` is the secondary highlight: the `in build` state and anything
that needs emphasis without claiming to be interactive. The status green `--ok`
is pulled well away from the accent hue so a `live` pip and an `in build` pip
never read as the same colour.

### High contrast

A state on top of either theme, not a third theme. `html[data-contrast="high"]`
re-points 21 tokens per theme — the ink tiers, rules, brand, accent and status
steps — and leaves every other token to the theme in force. It is hand-authored
rather than solver-derived: a raised target is a design decision, not a walk
along a hue.

Targets are AAA for text (7:1) and 3:1 for the rules that draw a control's edge.
Tint alphas drop to 0.08 (0.1 for the dark signal) so text on its own tint still
clears 7:1, and `:focus-visible` thickens to 3 px.

It is reached two ways, and the reader is in charge of both:

- **`@media (prefers-contrast: more)`** applies it when the reader has not
  chosen. Using the attribute alone would ignore the OS; using the query alone
  would give the reader no way to turn it off.
- **the masthead's half-disc button** stores `high` or `normal` in `tb-contrast`,
  and the head snippet applies it before first paint. `normal` is a real,
  persisted value, so a reader on a high-contrast OS who turns the state off
  keeps that choice. The button is a real toggle: `aria-pressed`, and a label
  that says what the next click will do.

CSS cannot share a declaration list across a media boundary, so the media copy
of each block is a second copy. `verify-pairs.js` compares the attribute copy
with the media copy token by token and fails on any drift; that is the only
thing standing between the two paths and a silent divergence.

The masthead had to make room for the second button: the nav hides at ≤1000 px
(the footer carries the same links and the sidebar toggle covers tool browsing),
and the search drops to its own row at ≤1180 px. Measured from 1440 down to 390:
no overflow, no wrapping.

The research, the measurements and the rejected alternatives are in
`research/THEME-RESEARCH.md`; the decision is D14 in `TRACKER.md`.

Measured with axe-core over 154 pages in all four states: 0 WCAG AA contrast
failures. The high-contrast states leave 7 elements per state below AAA, and
every one of them is a user-supplied colour inside the colour tools rather
than a theme token.

### The theme audit

`node .shots/theme-audit.js` runs the axe-core engine over every page in all
four states — dark, light, dark high, light high — and checks the token
contract: every colour token defined in one theme is defined in the other, every
`var()` resolves, both high-contrast blocks override the same tokens and only
tokens the themes already define, `color-scheme` matches the mode, both toggles
persist, and the states really paint different surfaces. axe-core 4.10.2 is
vendored under `.shots/vendor/axe-core/` with its MPL-2.0 licences, so the audit
runs offline with no install and no temp path.

`node .shots/contrast-matrix.js` prints the contrast of every ink tier against
every surface in both themes, including the `--signal-text` step.

`node .shots/verify-pairs.js` checks the shipping token pairs against WCAG 2.2
with the raw sRGB relative-luminance formula, written out longhand with no
colour library at all. It reads the tokens straight out of `base.css`, so it
always checks what is shipping, and it is a genuinely different engine from the
one that derived them. It holds the two normal themes to 4.5:1 and both high
contrast states to 7:1 text / 3:1 rules, and it compares each high-contrast
attribute block with its media-query copy token by token.

### Accessibility

The palette clears WCAG 2.2 AA (SC 1.4.3, 4.5:1) everywhere. The solver
holds every text pairing to its target on the worst surface it can land on:

| token | dark | light |
|---|---|---|
| `--ink-faint` | 5.50:1 | 4.62:1 |
| `--ink-dim` | 7.07:1 | 7.09:1 |
| `--ink-mid` | 10.05:1 | 10.01:1 |
| `--signal` on `--panel-3` (fill) | 6.00:1 | 5.25:1 |
| `--signal-text` on `--panel-3` (label) | 7.77:1 | 5.25:1 |
| `--signal-text` on its own tint | 6.71:1 | 4.57:1 |
| `--signal` on its own tint (fill) | 5.18:1 | 4.57:1 |
| `--on-signal` on `--signal` | 6.90:1 | 5.59:1 |
| `--accent` on `--panel-3` | 10.17:1 | 7.45:1 |
| `--ok` on `--panel-3` | 5.56:1 | 5.65:1 |
| `--bad` on `--panel-3` | 4.61:1 | 4.62:1 |

The dark quiet tier was the one place below AAA in both the smallest text and
the smallest measured ratio, so it alone was lifted. The light theme's 4.6:1 is
deliberate: on a light ground a stronger faint would flatten the hierarchy, and
AA is the requirement. AAA is optional, and the high-contrast state is where a
reader who needs it gets 7:1.

If a token ever has to move, change it in `.shots/palette.json` or in the solver
and re-run `node .shots/light-theme-solve.js` — never by hand in `base.css`. The
exception is the high-contrast blocks, which are state overrides rather than
derived theme tokens; they are hand-authored and `verify-pairs.js` measures
them.

The high-contrast state is held to AAA on the same pairs, measured in
`verify-pairs.js`:

| token | dark high | light high |
|---|---|---|
| `--ink-faint` on `--panel-3` | 7.07:1 (`#a8b0a5`) | 7.09:1 (`#505050`) |
| `--ink-dim` on `--panel-3` | 10.05:1 | 10.01:1 |
| `--signal-text` on `--panel-3` | 8.75:1 (`#ffb066`) | 8.66:1 (`#6f3200`) |
| `--signal-text` on its own tint | 7.25:1 | 7.59:1 |
| `--rule` on `--panel-3` | 3.11:1 (`#6a6f75`) | 3.04:1 (`#8a8a8a`) |
| `--rule-strong` on `--panel-3` | 4.65:1 | 6.16:1 |

The `contrast` tool's sample chips deliberately show unreadable colour pairs,
because that is what the tool is for. They are drawn as an SVG rather than as
text so the pixels stay the same while the chip counts as a picture of a
colour pair rather than body copy.

### The light theme's signal on its own tint

`.seg button[aria-pressed="true"]` paints `--signal` on `--signal-soft`. In the
light theme that tint lands on the mint page `#f1faee`, not on the white card,
so the solver composites the tint over the worst surface the control can sit on
and deepens the light primary along its own hue until it clears 4.5:1
everywhere. That is why light `--signal` is `#a24a00`, not the palette's
`#F77F00`. The dark theme's primary is untouched; the later readability pass
moved only its quiet ink tier. `node .shots/verify-pairs.js` composites every
translucent tint the same way so the blind spot cannot return.

The full investigation, including the rejected restyles, is recorded in
`TRACKER.md` under decision D10; the readability and high-contrast work is D14.

## Layout

```
TRACKER.md                  build tracker: done, pending, blocked and decisions
index.html                  homepage
tools/<category>.html       category index (hand written)
tools/<id>.html             generated tool page (gen-pages.js)
assets/css/                 base.css tokens + primitives, tool.css tool pages,
                            home.css, tools.css
assets/fonts/               13 self-hosted woff2 subsets + OFL licences
assets/js/registry.js       the registry
assets/js/analytics.js      production-only GA4 loader
assets/js/site.js           masthead, footer, theme, search
assets/js/home.js           homepage
assets/js/tools.js          category page
assets/js/toolkit.js        TK: shared runtime
assets/js/lib/              shared helpers: color.js (TCL), ramp.js (TR), dates.js (TDA),
                            hash.js (THash)
assets/js/vendor/           vendored MIT libraries
assets/js/data/             generated Unicode data: blocks, emoji, symbols;
                            generated time-zone data: tz-countries.js;
                            vendored mime-db data: mime.js
assets/js/tools/<id>.js     one file per tool
.shots/                     dev scripts, QA specs, screenshots
```

## Self-hosted fonts

Both families are served from `assets/fonts/`, never from Google Fonts. There
are 13 woff2 subsets, 282.2 KiB in total, with the original unicode ranges and
`font-display: swap`:

| Family | Weights | Subsets |
|---|---|---|
| Inter Tight | `400 700` | cyrillic, cyrillic-ext, greek, greek-ext, latin, latin-ext, vietnamese |
| JetBrains Mono | `400 500` | cyrillic, cyrillic-ext, greek, latin, latin-ext, vietnamese |

Every page preloads `inter-tight-latin.woff2`; the rest are fetched only when a
character needs them. The OFL licences are in `assets/fonts/licenses/`.
`node .shots/font-check.js` holds the exact file names, sizes and SHA-256
hashes, the 13 `@font-face` rules, the unicode ranges, the preloads on every
shipping page and the absence of any remote font host. If a font is deliberately
updated, update the hashes in that check; do not point the site back at a font
CDN.

## Vendored libraries

Everything third party is vendored under `assets/js/vendor/` so the site works
from the file system with no network. Licences are in `assets/js/vendor/licenses/`.

| File | Licence | Provides |
|---|---|---|
| `js-sha1.min.js` | MIT | `sha1` |
| `js-sha256.min.js` | MIT | `sha256`, `sha224` |
| `js-sha512.min.js` | MIT | `sha512`, `sha384` |
| `js-sha3.min.js` | MIT | `sha3_224`, `sha3_256`, `sha3_384`, `sha3_512`, shake |
| `qrcode.js` | MIT | `qrcode` (qrcode-generator, Kazuhiko Arase) |
| `js-yaml.min.js` | MIT | `jsyaml` |
| `diff.min.js` | BSD-3-Clause | `Diff` (jsdiff) |
| `jsbarcode.all.min.js` | MIT | `JsBarcode` |
| `marked.min.js` | MIT | `marked` (Markdown to HTML) |
| `turndown.browser.umd.js` | MIT | `TurndownService` (HTML to Markdown) |
| `colorjs.global.min.js` | MIT | `Color` (colorjs.io, full CSS Color 4) |

`assets/js/lib/hash.js` is the facade over the digest libraries (`THash`).
`assets/js/lib/color.js` is the facade over colorjs.io (`TCL`).
`assets/js/lib/ramp.js` is the OKLCH tonal ramp (`TR`) the Palette Generator tool
is built on. The site theme is solved with it too, so the ramp a user gets from
the tool and the ramp the site uses are the same ramp.
`assets/js/lib/dates.js` is the date helper library (`TDA`), written for this project.
`assets/js/data/mime.js` is mime-db 1.54.0 (MIT), vendored so the MIME lookup is
local and instant.

Dev only, never shipped: axe-core 4.10.2 (MPL-2.0) is vendored under
`.shots/vendor/axe-core/` for `node .shots/theme-audit.js`. No page loads it,
and `.shots` is dev-only and never deployed.

Regenerating the Unicode data: `node .shots/gen-data.js` reads
`Blocks.txt`, `emoji-test.txt` and `UnicodeData.txt` from the Unicode site and
writes `assets/js/data/*.js`. The Unicode data files are under the Unicode
License v3. `node .shots/gen-tz-data.js` builds `assets/js/data/tz-countries.js`
from the public-domain IANA `zone1970.tab`.

## Library bundles

A registry entry lists the bundles it needs with `libs: [...]`. `gen-pages.js`
turns them into `<script>` tags, so no page carries a library it does not use.

| Bundle | Files | Globals |
|---|---|---|
| `color` | colorjs + lib/color.js | `Color`, `TCL` |
| `ramp` | colorjs + lib/color.js + lib/ramp.js | `Color`, `TCL`, `TR` |
| `dates` | lib/dates.js | `TDA` |
| `sha` | lib/hash.js + the four digest libraries | `THash`, `sha256`, `sha512`, `sha3_256`, … |
| `qr` | qrcode.js | `qrcode` |
| `barcode` | jsbarcode.all.min.js | `JsBarcode` |
| `yaml` | js-yaml.min.js | `jsyaml` |
| `diff` | diff.min.js | `Diff` |
| `uni` | data/unicode-blocks.js | `TB_UNICODE_BLOCKS` |
| `emoji` | data/emoji.js, data/symbols.js | `TB_EMOJI`, `TB_SYMBOLS` |
| `mime` | data/mime.js | `TB_MIME` |
| `tz` | data/tz-countries.js | `TB_TZ_COUNTRIES`, `TB_TZ_ZONE_COUNTRY` |
| `markdown` | marked.min.js + turndown.browser.umd.js | `marked`, `TurndownService` |

## Building a tool

Full contract in `.shots/BUILD-BRIEF.md`. In short:

1. Write `assets/js/tools/<id>.js`: an IIFE with `render(root, tool)` that writes
   only the workbench into `root`, plus `render.about` and `TK.mount("<id>", render)`.
2. Give every element an id prefixed with the tool id.
3. Reuse the `tool.css` vocabulary: `.wb wb--split`, `.pane`, `.pane-h`, `.pane-b`,
   `.field`, `.lbl`, `.hint`, `.inp`, `.tinp`, `.sel`, `.rng`, `.chk`, `.seg`, `.btn`,
   `.btn-row`, `.out`, `.out-line`, `.copy`, `.statgrid`, `.stat`, `.meter[data-tone]`,
   `.tbl-wrap/.tbl`, `.note`, `.callout`, `.fb`, `.chips`, `.chip`, `.drop`, `.samples`.
4. Write `.shots/specs/<id>.js` with assertions that would fail if the tool broke.
5. `node .shots/gen-pages.js` then `node .shots/qa-tools.js <id>`.
6. `node .shots/shoot-tool.js <id>` for the screenshots.

The maths must be real. Handle the empty, zero, negative and malformed cases.
Every output the user might want gets a copy button. No placeholder text, no dead
buttons, no links to nowhere.

## Privacy rule

Every tool runs in the browser. Nothing you paste, drop or type is uploaded,
logged or stored on a server. The only network exceptions are:

- `dns`, `whois` and `port-check`, whose whole job is a network lookup. They
  make the request opt-in, say so in the interface, and say so again in the
  about text. They never send the user's pasted content anywhere.
- GA4 page analytics on the production host only. It records the page URL and
  standard page-view metadata, never tool input. The loader returns immediately
  on localhost and `file://`, so development and QA make no Google request.
  Google signals and ad personalisation are switched off, and AdSense is not
  loaded. The legal pages (privacy, cookies, terms, disclosures, accessibility
  and do-not-sell) are published and linked from every footer. A Google-certified
  CMP and the `ads.txt` file are still needed before ads are served.

## Analytics

One GA4 property, measurement ID `G-TLJG5X1F8F`, loaded by
`assets/js/analytics.js`. It is the only analytics ID in the project.

The loader is in `<head>` before the stylesheets on every shipping page, because
Google's gtag.js guide says to put the tag as high as possible in the head on
every page. It appends the async `gtag.js` script and queues `js` and `config`
in `dataLayer`. It is skipped unless `location.hostname` is exactly
`tools.devstackio.com`.

The configuration follows the GA4 reference, not the retired Universal
Analytics one:

- `allow_google_signals: false`
- `allow_ad_personalization_signals: false`
- no `anonymize_ip`. GA4 does not log or store individual IP addresses, and
  `anonymize_ip` is a Universal Analytics option.

`node .shots/analytics-check.js` verifies the loader on every page, the
production-only guard, the measurement ID, the privacy flags and the absence of
AdSense. It simulates the production host with a host-resolver rule and fulfils
the Google request locally, so the check itself never uses the network.

Reference pages:

- [Set up the Google tag with gtag.js](https://developers.google.com/tag-platform/gtagjs/install)
- [GA4 configuration reference](https://developers.google.com/analytics/devguides/collection/ga4/reference/config)
- [IP masking in Universal Analytics (GA4 note)](https://support.google.com/analytics/answer/2763052)

## Chromium APIs

`assets/js/toolkit.js` exposes `TK.chromium`, a set of Chromium-origin browser
capabilities that are safe to use offline — every feature reads or writes only
within the current tab and nothing here makes a network request. Each feature is
probed once at startup and cached, so tools gate a Chromium-only upgrade behind
`TK.chromium.<feature>`:

| Flag | What it detects |
|---|---|
| `fileSystem` | File System Access API — `showOpenFilePicker`, `showSaveFilePicker`, `showDirectoryPicker`. Lets tools open and save files back to disk. |
| `clipboardBinary` | Clipboard API with binary read/write (`navigator.clipboard.read`, `.write`). Used for pasting images. |
| `wakeLock` | Wake Lock API — `navigator.wakeLock.request("screen")`. Keeps the screen on while a timer or spin runs. `TK.wakeLock()` wraps it with a release function / no-op fallback. |
| `appBadge` | Badging API — `navigator.setAppBadge` / `navigator.clearAppBadge`. Sets a number or dot on the installed app icon. |
| `barcodeDetector` | Barcode Detection API — `window.BarcodeDetector`. Reads QR codes / barcodes from an image frame. |
| `imageCapture` | ImageCapture API — `window.ImageCapture`. Grabs a photo from a camera. |
| `broadcastChannel` | Broadcast Channel API — `window.BroadcastChannel`. Syncs state across open tabs of this site. |
| `pageVisibility` | Page Visibility API — `document.hidden`. Already widely supported; probed for completeness. |
| `idleDetector` | Idle Detection API — `navigator.idle.requestPermission`. Knows when the reader steps away. |
| `speechSynthesis` | Speech Synthesis API — `window.speechSynthesis`. Reads text aloud. |
| `screenCapture` | Screen Capture API — `navigator.mediaDevices.getDisplayMedia`. Captures a tab, window or screen. |
| `webCodecs` | WebCodecs API — `window.VideoEncoder` / `AudioEncoder` / `ImageEncoder` / `ImageDecoder`. Hardware-accelerated encode/decode. |
| `storageBuckets` | Storage Buckets API — `navigator.storage.estimate`. Separate storage quotas for app data. |

Helper wrappers built on top:

- `TK.wakeLock()` — acquires a screen wake lock and returns a release function, or a no-op release when unavailable.
- `TK.saveToDisk(blob, suggestedName, mime)` — saves a blob back to disk via the File System Access API, falling back to a regular download otherwise.
- `TK.pasteImage(onImage, onError)` — pastes an image from the clipboard, calling `onImage` with an `Image` element or `onError` with a message.

**When to use it.** Only gate a genuine Chromium-only upgrade behind `TK.chromium.<feature>`; every feature that does not need it must keep working in any browser (the tools all have fallback paths). Never use any `TK.chromium` feature to make a network request — the offline-first rule still applies.

## Keyword research

`research/KEYWORD-RESEARCH.md` is the per-tool keyword map: one primary query,
the People also ask questions, the People also search for phrases, autocomplete
variants and a suggested title where the current one misses a distinctive word.
`research/keyword-map.csv` is the same data for a spreadsheet, and
`research/keyword-map.json` is the structured source.

The data is live Google output, not a static list. `research/raw/` holds the
search rows and `research/autocomplete/` holds the suggestion rows. The queries
come from `research/queries.json`; `node .shots/gen-keyword-report.js` rebuilds
the three deliverables without touching the network. The runners are dev-only:
`gen-kw-queries.js`, `gen-kw-batches.js`, `gen-kw-suggest.js` and
`gen-kw-retry.js`. Google did not return a People also ask block for every
query; the report states the coverage and keeps the gaps visible. Captcha rows
stay in the raw files as evidence and are excluded from the map.

`research/` is dev-only. Do not deploy it with the site.

## Internet use

The site is offline-first: it must work from `file://` with no network. Use the
internet while building, not while shipping.

- **Find working code, then prove it here.** Copy a snippet to a local file and
  run it before integrating it. If it works, use it; if it does not, debug it.
  Do not guess a library's behaviour from a blog post.
- **Check the licence first.** Anything incompatible with this project does not
  go in. Vendored licences are in `assets/js/vendor/licenses/`, and the axe-core
  MPL-2.0 notices are under `.shots/vendor/axe-core/`.
- **Vendor, never link.** A new dependency goes under `assets/js/vendor/` with
  its licence and a row in the two tables above; no page may request a CDN.
- **Test in isolation before integrating.** Borrowed code gets the same
  [bait debugging](#bait-debugging-default-method-for-every-bug) treatment: one
  probe, one variable, evidence before the edit.
- **Document it.** A new tool gets a registry entry, a generated page, a spec and
  a row in the generated inventory. Read the docs before guessing at an API.

Use the internet for current information, snippets, support and inspiration —
then verify what you find against the vendored file and the reference vector.

## Agent skills

Committed in `.agents/skills/`, which OpenCode discovers as a project source.
They are dev tooling, never served: every file walker in `.shots` skips
`.agents`, exactly as it skips `.shots`, so a third-party snippet pack inside a
skill can be neither mistaken for a page nor allowed to decide whether the site
ships. `skills-lock.json` pins each skill's source path and hash.

There are 23, in three groups:

- **Build-time** (`mattpocock/skills`): `diagnosing-bugs`, `tdd`, `code-review`.
  **Writing UI** (`vercel-labs/agent-skills`): `web-design-guidelines`.
- **Browser work**: `agent-browser`. This one is a 12-line stub — the workflow
  content is served by the CLI (`agent-browser skills get core`), so the
  committed file cannot go stale. It needs `npm i -g agent-browser` and
  `agent-browser install` (a ~199 MB Chrome build in `~/.agent-browser`), which
  are machine-level and deliberately not in `package.json`.
- **Growth and marketing** (`coreyhaines31/marketingskills`, 18): `product-marketing`,
  `seo-audit`, `programmatic-seo`, `ai-seo`, `free-tools`, `site-architecture`,
  `schema`, `link-building`, `directory-submissions`, `analytics`,
  `conversion-tracking`, `cro`, `pricing`, `competitors`, `copywriting`,
  `copy-editing`, `content-strategy`, `marketing-loops`.

**The .shots scripts stay the QA gate.** The `agent-browser` description says to
prefer it over built-in browser automation; that instruction is about ad-hoc
work. Anything that must keep passing — accessibility, overflow, console errors,
link integrity — belongs in `.shots/*.js`, where it runs with the suite. Use
`agent-browser` for exploration, screenshots and one-off checks.

Install one skill per `npx` call. A single `npx skills add … --skill a b c …`
call was interrupted twice here after about two skills; one call per skill is
resumable and each process is short. Re-running it is cheap and safe.

### The lockfile hashes a folder, not a file

`computedHash` is SHA-256 over the skill's **whole directory**: every file's
forward-slash relative path followed by its raw bytes, paths sorted by
`localeCompare`, with `.git` and `node_modules` skipped. Hashing `SKILL.md`
alone will appear to disagree with every entry.

Run that algorithm over the 23 installed skills and 21 match. Two do not:
`agent-browser` and `web-design-guidelines`, both single-file, both from
`vercel-labs`. Neither their bytes nor their upstream blobs reproduce the
recorded hash, and neither `skills add` nor `skills update` rewrites them. The
installed copies were compared byte-for-byte against `raw.githubusercontent.com`
and are identical, so the recorded hash describes something the CLI hashed but
did not install. Treat those two entries as unverifiable rather than as evidence
of tampering, and do not hand-edit the lock. The practical effect is small:
`skills update` sees a permanent mismatch and reinstalls those two.

## Dev scripts

Everything under `.shots/` is dev-only and never shipped. Run
`node .shots/verify.js` for the whole suite; it starts and stops the dev server
itself. The entry points:

| Script | What it does |
|---|---|
| `verify.js` | runs the suite below in order, one command |
| `serve.js` | the dev server on `http://127.0.0.1:8817` |
| `qa.js` | QA for the shell pages (home, categories, search, links) |
| `qa-pages.js` | QA for every static site page via Playwright |
| `qa-tools.js [id …]` | each tool page plus its spec from `.shots/specs/<id>.js` |
| `lib-test.js` / `vendor-test.js` | the shared and vendored libraries against known vectors |
| `font-check.js` | the 13 self-hosted subsets, the `@font-face` rules and the preloads |
| `analytics-check.js` | the production-only GA4 loader and the absence of AdSense |
| `axe-runner.js` | helper: runs axe-core on a page through Playwright |
| `theme-audit.js` | axe-core over every page in all four theme/contrast states, plus the token contract |
| `token-contract.js` | both themes define the same tokens, every `var()` resolves |
| `theme-snippet.js --check` | every page carries the same inline theme and contrast snippet |
| `theme-probe.js` | the theme default, the stored choices, the OS contrast query and cross-tab behaviour |
| `contrast-matrix.js` | the contrast of every ink tier on every surface |
| `verify-pairs.js` | the shipping token pairs against WCAG 2.2, longhand, in both themes and both high-contrast paths |
| `light-theme-solve.js` | derives the tokens from `palette.json` (`--check` / `--write`) |
| `theme-tokens.js` | the one shared token derivation the CLI and checks call |
| `original-check.js` / `original-tokens.js` | both themes against the recorded original set, plus the approved changes |
| `color-oracle.js` | the colour library against `colord` (dev only) |
| `build-state.js` | the true build state of every tool, without writing |
| `sync-status.js` | measures the build state and writes the registry statuses |
| `gen-pages.js` | emits `tools/<id>.html` for every built tool |
| `gen-inventory.js` | regenerates the tool inventory in `AGENTS.md` |
| `gen-keyword-report.js` / `gen-kw-*.js` | builds the keyword map from recorded Google rows; the runners collect them in throwaway `kw-*.js` batches, generated on demand and not committed |
| `gen-sitemap.js` | writes `sitemap.xml` from the registry |
| `page-manifest.js` | the static list of pages the checks and sitemap share |
| `sitemap-check.js` / `seo-check.js` | sitemap, robots and per-page SEO metadata |
| `gen-data.js` / `gen-tz-data.js` | regenerate the Unicode and time-zone data modules |
| `ship-check.js` | shipping invariants: files, links and `file://` |
| `shoot-tool.js` / `shoot-all.js` / `shoot-theme.js` | screenshots for review |
| `audit/probe-all.js` | every page at 1440px and 390px, needs the dev server |

Temporary probe and one-off fix scripts are not kept in the repository. Plant
them, record the evidence in `TRACKER.md`, promote anything worth keeping into
`.shots/specs/<id>.js` or a checker, then delete them. `.gitignore` ignores
`.shots/_*`, `serve.out`, `serve.err` and `.playwright-mcp/` so a scratch file
cannot be committed by accident.

## Work state

Progress, decisions and pending work are tracked in `TRACKER.md`.

Release 4 added the Web and SEO category; a fifth release added Productivity. The
registry now holds 141 tools across 12 categories, all with generated pages and a
place in the inventory below. 141 have a QA spec and 0 are script-only. Run
`node .shots/sync-status.js` to reconcile the registry with what is really built,
then `node .shots/gen-pages.js`. The 13 fonts are self-hosted and the
production-only GA4 loader covers all 165 shipping pages.

The suite is green except for three pre-existing failures that are recorded in
`TRACKER.md` under "Known failures". They were reproduced on a clean checkout of
`HEAD` before the theme work, so they are not caused by it: the sidebar's
`<h2>All tools</h2>` comes before each page's `<h1>` (165 `seo-check` failures),
and seven tool specs fail (`emi`, `percentage`, `pct-change`, `pw-gen`,
`pw-strength`, `image-pdf`, `timestamp`).

Everything from the marker below is generated by `node .shots/gen-inventory.js`
from `registry.js` and the files on disk. Do not hand-edit it; run the generator,
and `node .shots/agents-check.js` will fail if it has drifted.

<!-- TOOL INVENTORY -->

### Calculators (calculators) — everyday arithmetic and finance

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `bmi` | Body mass index in metric or imperial, with the healthy range for your height. | — | spec |
| `emi` | Monthly payment, total interest and full amortisation schedule. | — | spec |
| `percentage` | What is 15% of a number, what percentage is A of B, and the rest. | — | spec |
| `pct-change` | Growth or drop between two values, in either direction. | — | spec |
| `age` | Exact age in years, months and days, plus the next birthday. | dates | spec |
| `date-diff` | Days, weeks and working days between any two dates. | dates | spec |
| `compound` | Projected balance with monthly or annual compounding. | — | spec |
| `discount` | Stacked discounts and sales tax on a price, with the final price and the saving shown. | — | spec |
| `tip` | Split a bill by head count with a tip percentage, rounding and the per-person total. | — | spec |
| `units` | Length, mass, temperature, area, volume, speed and data size. | — | spec |
| `bmr` | Basal metabolic rate, activity multiplier and daily macro targets. | — | spec |
| `fuel` | Cost per trip across several vehicles against real-world economy. | — | spec |
| `simple-interest` | Interest and total from principal, annual rate and time, with a year-by-year breakdown. | — | spec |
| `profit-margin` | Margin, markup, profit and the price that hits a target margin. | — | spec |
| `salary` | Annual, monthly, weekly, daily and hourly pay in one view. | — | spec |
| `fees` | Work out the fee on a payment, the net amount, or the gross needed to net a target. | — | spec |
| `break-even` | Units and revenue needed to cover fixed costs, with profit at any volume. | — | spec |
| `time-duration` | Hours and minutes between two times, across midnight, with a break deducted. | — | spec |
| `electricity` | Daily, monthly and yearly kWh and cost for any appliance. | — | spec |
| `calorie` | Daily calorie needs from BMR and activity level, with targets for weight loss, maintenance and gain. | — | spec |
| `file-download-time` | Work out how long a download takes at a given connection speed, with bits/bytes conversion. | — | spec |
| `gst-calculator` | Goods and Services Tax inclusive and exclusive prices, with presets for common GST rates. | — | spec |

### Networking (networking) — addressing, reachability and radio

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `subnet` | Network, broadcast, host range and usable count from any prefix. | — | spec |
| `ip-check` | IPv4 and IPv6 syntax check, class, scope and reserved range. | — | spec |
| `port-check` | Test whether a TCP port on a host is reachable from your browser. | — | spec |
| `mac` | Vendor lookup, OUI split and oui.link for any hardware address. | — | spec |
| `dns` | A, AAAA, MX, TXT and NS records for any hostname, with the resolver answer shown. | — | spec |
| `whois` | Registrar, creation date and contacts for any domain. | — | spec |
| `bandwidth` | Time to move a given volume at a given throughput. | — | spec |
| `traceroute` | Hop-by-hop path to a host, drawn as an ascending ladder of hops. | — | spec |
| `rssi` | Convert dBm and RSSI to a quality score and expected throughput. | — | spec |
| `ipv6` | Parse and manipulate IPv6 addresses with exact 128-bit BigInt maths. | — | spec |
| `ip-convert` | Convert between IPv4 and IPv6 representations, including mapped, compatible and 6to4 forms. | — | spec |

### Security (security) — digests, tokens and credential hygiene

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `pw-gen` | Random passwords with rules you control and entropy shown per character. | — | spec |
| `pw-strength` | Crack-time estimate from a real strength model, not a rule-of-thumb score. | — | spec |
| `md5` | MD5 digest of text or a file. Unsuitable for new systems. | sha | spec |
| `sha256` | SHA-256 and SHA-512 digests for text and files, with a copy-ready hex output. | sha | spec |
| `b64` | Base64 and Base64URL in both directions, with URL-safe output. | — | spec |
| `uuid` | Random UUIDs, ULIDs and nanoid-style identifiers in bulk. | — | spec |
| `jwt` | Read header and payload of a token, check expiry, and spot alg:none. | sha | spec |
| `hash-id` | Name the algorithm behind an unknown-looking digest. | sha | spec |
| `entropy` | Shannon entropy and charset analysis of any string. | — | spec |
| `totp` | Six-digit codes from your own secret. The secret never leaves this tab. | sha | spec |
| `auth-check` | Turn a policy into something you can paste into your user-facing copy. | — | spec |

### Text (text) — counting, cleaning and reshaping text

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `word-count` | Words, characters, sentences, paragraphs and reading time. | — | spec |
| `case` | Upper, lower, title, camel, snake, kebab and sentence case. | — | spec |
| `json-fmt` | Pretty-print, minify and validate JSON with the error line number. | — | spec |
| `json-formatter-enhanced` | Tree view, JSONPath, diff, repair, schema validation, CSV export. | — | spec |
| `diff` | Line-by-line difference between two blocks of text. | diff | spec |
| `sort-dedupe` | Clean up a list: sort, trim, drop blanks and remove duplicates. | — | spec |
| `csv-json` | Convert both ways with delimiter and quoting controls. | — | spec |
| `lorem` | Placeholder paragraphs by sentence, word or paragraph count. | — | spec |
| `url-encode` | Percent-encoding plus query-string parsing into readable pairs. | — | spec |
| `text-stats` | Longest and shortest lines, average length and slowest-reading words. | — | spec |
| `find-replace` | Replace text with literal or regex matches, case and whole-word controls. | — | spec |
| `whitespace` | Trim lines, collapse spaces, remove blank lines and strip invisible whitespace. | — | spec |
| `text-reverse` | Reverse text by grapheme, word order, line order, or per word. | — | spec |
| `csv-viewer` | Parse CSV into a table with delimiter and quoting controls. | — | spec |
| `extract` | Extract email addresses and URLs from pasted text. | — | spec |
| `text-binary` | Encode/decode text as hex, Base64, Base64URL or binary digits. | — | spec |
| `html-table-generator` | Convert tabular or delimited text into a formatted HTML table, with optional header row. | — | spec |
| `markdown-preview` | Markdown to HTML with a sandboxed iframe preview, live as you type. | markdown | spec |
| `html-preview` | Render HTML in a sandboxed iframe preview, with the source and output side by side. | — | spec |

### Character (character) — code points, glyphs and invisible marks

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `unicode` | Code point, block, decimal and UTF-16 pair for any character. | uni | spec |
| `ascii` | Printable and control characters, decimal, hex and octal. | — | spec |
| `emoji` | Search by name across emoji, punctuation, arrows and symbols. | emoji | spec |
| `entities` | Escape text for HTML, XML, JS or a URL and back again. | — | spec |
| `invisible` | Find zero-width and direction marks hiding in pasted text. | — | spec |
| `morse` | Encode and decode Morse, with sound playback on each symbol. | — | spec |
| `fonts` | Preview a string across installed fonts and check glyph coverage. | — | spec |
| `ascii-art-generator` | Convert text into ASCII art using a built-in block font. | — | spec |

### Image (image) — resize, compress, inspect and convert

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `compress` | Shrink a photo with a visible size and quality trade-off. | — | spec |
| `resize` | Set exact dimensions, lock the aspect ratio or crop to a shape. | — | spec |
| `convert` | Convert between PNG, JPEG, WebP, AVIF and GIF, with quality and transparency controls. | — | spec |
| `exif` | Read camera, GPS and timestamp data, then remove it from a file. | — | spec |
| `picker` | Click any pixel to read its exact hex, RGB and HSL value. | — | spec |
| `palette` | Pull a dominant palette from a photo and export it as CSS. | — | spec |
| `favicon` | Every icon size plus the manifest snippet to paste in. | — | spec |
| `placeholder` | Sized SVG or base64 placeholders with your own text and colour. | — | spec |
| `svg-png` | Rasterize an SVG file to PNG at any scale, with background colour. | — | spec |
| `png-ico` | Convert a PNG to a multi-resolution Windows icon (.ico). | — | spec |
| `image-pdf` | Combine images into one PDF with page size, orientation and margins. | — | spec |
| `pdf-images` | Extract embedded images from a PDF file, one per image. | — | spec |

### Developer (developer) — formats, schedules and references

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `qr` | Build a QR from text or a URL, or decode one from an image. | qr | spec |
| `timestamp` | Unix epoch, milliseconds and ISO 8601 in both directions, live by default and fixed when you type a value. | dates | spec |
| `regex` | Test a pattern with capture groups and named groups explained. | — | spec |
| `code-format` | Format JavaScript, CSS and HTML with consistent indentation. | — | spec |
| `cron` | Plain-English reading of a cron string plus the next ten run times. | — | spec |
| `json-xml` | Convert between structured formats without losing the key order. | yaml | spec |
| `slug` | Clean URL slugs, permalinks and title-case headings. | — | spec |
| `gitignore` | A sane ignore file for the language and stack you pick. | — | spec |
| `http-status` | Every status code with what to actually do about it. | — | spec |
| `markdown-table` | Turn tab-separated data into a formatted Markdown table. | — | spec |
| `json-ts` | Turn a JSON sample into TypeScript interfaces, with optional and readonly fields. | — | spec |
| `json-schema` | Generate a draft 2020-12 schema from a JSON sample. | — | spec |
| `mime` | Find the MIME type for an extension, or the extensions for a MIME type. | mime | spec |

### Color (color) — conversions, contrast and palette work

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `hex-rgb` | Convert between HEX, RGB, HSL, HSV and OKLCH in either direction. | color | spec |
| `contrast` | Contrast ratio and AA/AAA pass marks for text on any background. | color | spec |
| `palette-gen` | Build a balanced palette from one seed colour, export as CSS. | ramp | spec |
| `gradient` | Linear, radial and conic gradients with the CSS to copy. | color | spec |
| `cb-sim` | Preview a design through protanopia, deuteranopia and tritanopia. | color | spec |
| `tints` | A ladder of lighter and darker steps from one colour. | color | spec |
| `mix` | Blend two colours and read the result in every notation. | color | spec |

### Converters (converters) — numbers, dates, units and formats

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `csv-validator` | Parse CSV and report structural issues: mismatched columns, unbalanced quotes, empty rows. | — | spec |
| `number-base` | Convert integers and fractions between binary, octal, decimal, hex and any base from 2 to 36. | — | spec |
| `roman` | Read and write Roman numerals from 1 to 3999, with the symbol breakdown. | — | spec |
| `fraction` | Turn decimals into exact fractions and fractions into decimals, including repeating cycles. | — | spec |
| `scientific` | Scientific, engineering and plain notation with significant figures and SI prefixes. | — | spec |
| `date-format` | Parse a date or the live clock as ISO, RFC, US, long, custom tokens and Unix time. | dates | spec |
| `timezone` | Compare one moment across time zones, with live clocks, offsets, abbreviations and day changes. | tz | spec |
| `image-base64` | Turn an image into a data URL or decode Base64 back into a downloadable image. | — | spec |
| `markdown-html` | Convert Markdown to HTML and back, with a live preview and a sanitised output. | markdown | spec |
| `pdf-text` | Extract text from a PDF file, one page at a time, and copy or download the result. | — | spec |
| `csv-excel` | Convert CSV text to an Excel (.xlsx) spreadsheet with correct columns and types. | — | spec |

### Generators (generators) — random data, fake records, vCards, QR codes and CSS

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `sql-seed-generator` | Generate INSERT statements for seeding a database table, with configurable columns, rows and types. | — | spec |
| `csv-sample-generator` | Generate sample CSV data with configurable columns, rows and data types. | — | spec |
| `csv-report-generator` | Summarize CSV data with column statistics: count, sum, average, min, max. | — | spec |
| `random` | Cryptographic random numbers, strings and bytes, with exact ranges and unbiased sampling. | — | spec |
| `dummy-json` | Realistic fake records as JSON, CSV or NDJSON, repeatable from a seed. | — | spec |
| `vcard` | A vCard 4.0 or 3.0 contact card with correct escaping, folding and a .vcf download. | — | spec |
| `wifi-qr` | A QR code that joins a Wi-Fi network, with the escaped payload shown. | qr | spec |
| `barcode` | EAN, UPC, Code 128, Code 39, ITF-14, MSI and Pharmacode, as SVG or PNG. | barcode | spec |
| `css-shadow` | Stack box shadows, tune every layer and copy the CSS. | — | spec |
| `css-radius` | Round any corner, with elliptical radii and the CSS to copy. | — | spec |
| `html-boilerplate` | A complete HTML5 starting page with meta, Open Graph, landmarks and starter styles. | — | spec |

### Web and SEO (web) — search snippets, meta tags and SEO headers

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `serp-preview` | See how a page title, URL and description will appear in search results. | — | spec |
| `meta-tags` | Build standard HTML meta tags: charset, viewport, robots, description, author and more. | — | spec |
| `open-graph` | Generate Open Graph and Twitter card tags, with a preview of the shared link card. | — | spec |
| `robots-gen` | Write a robots.txt file: allow or disallow paths, set crawl delay and add sitemap links. | — | spec |
| `sitemap-gen` | Build an XML sitemap from a list of URLs, with change frequency and priority. | — | spec |
| `schema-markup` | Generate JSON-LD structured data: organisation, person, product, article and breadcrumb. | — | spec |
| `utm-builder` | Build campaign tracking URLs with source, medium, campaign, term and content parameters. | — | spec |
| `csp-gen` | Build a Content Security Policy header with script, style, image and connect sources. | — | spec |

### Productivity (productivity) — timers, planning and focus

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `pomodoro` | Work and break timer with configurable intervals, session tracking and optional audio. | — | spec |
| `meeting-planner` | Find the hours that work for a team across every time zone, with the full country list. | tz | spec |
| `invoice` | Build invoices, quotes and receipts with per-line tax, multi-currency totals and a print-ready page. | qr | spec |
| `timesheet` | Track hours worked across days and projects, with totals and overtime. | — | spec |
| `checklist` | Build checklists with items, status tracking and progress percentage. | — | spec |
| `random-team` | Split a list of names into random teams of a chosen size. | — | spec |
| `typing-speed` | Measure your typing speed in words per minute with accuracy tracking. | — | spec |
| `wheel-of-names` | Spin a wheel to pick a random name from a list. Great for giveaways and decisions. | — | spec |

Total tools in the registry: 141, across 12 categories.
