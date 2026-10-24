# Toolbench — working notes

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
- QA entry points:
  - `node .shots/qa.js` — the shell pages (home, categories, search, links).
  - `node .shots/qa-tools.js [id ...]` — every live tool page: generic battery plus
    that tool's own spec from `.shots/specs/<id>.js`. An explicit id list tests
    that tool whatever its registry status.
  - `node .shots/sync-status.js` — measure what is really built and write the
    result into the registry statuses, then `node .shots/gen-pages.js`.
  - `node .shots/build-state.js` — the same measurement without writing, for
    looking at the state.
  - `node .shots/ship-check.js` — every live tool has a script and a page, no
    broken internal links, and the site works from `file://`.
  - `node .shots/lib-test.js` — the shared libraries and the vendored libraries
    against known test vectors and Node's own crypto.
  - `node .shots/font-check.js` — the 13 self-hosted woff2 subsets are the exact
    files, every page preloads the local Latin face, and no shipped file asks a
    remote font host for anything.
  - `node .shots/analytics-check.js` — every page carries the local GA4 loader,
    the loader only activates on the production host, the approved measurement
    ID is the only analytics ID, and no AdSense tag is shipped.
  - `node .shots/color-oracle.js` — the colour library against `colord` (dev only).
  - `node .shots/light-theme-solve.js` — derive the theme tokens from the palette
    and print them. `--check` fails if `base.css` has drifted from the derivation,
    `--write` writes the derived values back into `base.css`.
  - `node .shots/original-check.js` — compare both themes in `base.css` against
    the recorded original token set, so any change to the theme says what moved.
  - `node .shots/token-contract.js` — the colour token contract, checked without
    a browser: both themes define the same tokens, every `var()` resolves, and
    the two blocks list the tokens in the same order.
  - `node .shots/theme-snippet.js --check` — every page carries the same theme
    snippet. The snippet has to be inline in the head, before the first paint,
    so it is copied into every page by hand and this checks that no copy has
    drifted.
  - `node .shots/theme-probe.js` — the theme behaviour on a device: dark is the
    default whatever the operating system asks for, the reader's choice wins
    and survives a reload, a junk value in storage cannot break the page, and
    a choice in one tab reaches the others.
  - `node .shots/audit/probe-all.js` — every shipped page at 1440px and 390px:
    landmarks, heading order, unlabelled controls, invalid label targets,
    duplicate ids, overflow, console, failed requests and HTTP status. Needs
    the dev server running.
  - `node .shots/verify.js` — runs the whole suite in order.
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
semantic tokens in `assets/css/base.css`.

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

`node .shots/light-theme-solve.js --check` compares the tokens in `base.css`
against the ones the solver derives and fails if they have drifted. Run it
after any change to the palette or the solver.

`node .shots/light-theme-solve.js --write` writes the derived values back into
`base.css`, token by token, so the comments in the stylesheet survive and no
value is ever hand edited. It refuses to write a file that has lost its shape:
the line count, the theme blocks and the brace nesting all have to come out
the same.

`node .shots/original-check.js` compares both themes in `base.css` against the
recorded original token set in `.shots/original-tokens.js`. It is the guard on
any change to the theme: if a token moved, it says which one and what it
became.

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
rings, primary buttons, hover states, the brand mark. `--accent` is the
secondary highlight: the `in build` state and anything that needs emphasis
without claiming to be interactive. The status green `--ok` is pulled well
away from the accent hue so a `live` pip and an `in build` pip never read as
the same colour.

### The theme audit

`node .shots/theme-audit.js` runs the axe-core engine over every page in both
themes and checks the token contract: every colour token defined in one theme
is defined in the other, every `var()` resolves, `color-scheme` matches the
mode, the toggle persists, and the two themes really paint different surfaces.
axe-core 4.10.2 is vendored under `.shots/vendor/axe-core/` with its MPL-2.0
licences, so the audit runs offline with no install and no temp path.

`node .shots/contrast-matrix.js` prints the contrast of every ink tier against
every surface in both themes.

`node .shots/verify-pairs.js` checks the shipping token pairs against WCAG 2.2
with the raw sRGB relative-luminance formula, written out longhand with no
colour library at all. It reads the tokens straight out of `base.css`, so it
always checks what is shipping, and it is a genuinely different engine from the
one that derived them.

### Accessibility

The palette clears WCAG 2.2 AA (SC 1.4.3, 4.5:1) everywhere. The solver
holds every text pairing to its target on the worst surface it can land on:

| token | dark | light |
|---|---|---|
| `--ink-faint` | 4.60:1 | 4.62:1 |
| `--ink-dim` | 7.07:1 | 7.09:1 |
| `--ink-mid` | 10.05:1 | 10.01:1 |
| `--signal` on `--panel-3` | 6.00:1 | 5.25:1 |
| `--signal` on its own tint | 5.18:1 | 4.57:1 |
| `--signal` as its own label | 6.90:1 | 5.59:1 |
| `--accent` on `--panel-3` | 10.17:1 | 7.45:1 |
| `--ok` on `--panel-3` | 5.56:1 | 5.65:1 |
| `--bad` on `--panel-3` | 4.61:1 | 4.62:1 |

Below AAA (7:1) on the quiet tier is expected and is the same in both themes;
AAA is optional. If a token ever has to move, change it in
`.shots/palette.json` or in the solver and re-run
`node .shots/light-theme-solve.js` — never by hand in `base.css`.

The `contrast` tool's sample chips deliberately show unreadable colour pairs,
because that is what the tool is for. They are drawn as an SVG rather than as
text so the pixels stay the same while the chip counts as a picture of a
colour pair rather than body copy.

### Resolved: the light theme's signal on its own tint

`node .shots/theme-audit.js` used to report AA failures in the light theme on
the segmented controls: `.seg button[aria-pressed="true"]` paints `--signal` on
`--signal-soft`, and in the light theme the tint lands on the mint page
`#f1faee` or the raised strip `#eaf3e7`, not on the white card the solver
measured it against.

The fix is in the solver, not in the palette: the signal tint is now composited
over the worst surface instead of over the card, and the light primary walks
deeper along its own hue until it clears 4.5:1 everywhere. The dark theme is
untouched. Three light tokens moved:

| token | was | now |
|---|---|---|
| `--signal` | `#ac5300` | `#a24a00` |
| `--signal-soft` | `rgba(172, 83, 0, 0.1)` | `rgba(162, 74, 0, 0.1)` |
| `--signal-line` | `rgba(172, 83, 0, 0.34)` | `rgba(162, 74, 0, 0.34)` |

`node .shots/original-check.js` records those three as the only differences
from the original token set. `node .shots/verify-pairs.js` now composites each
translucent tint over the surfaces its component actually sits on, so the same
blind spot cannot come back.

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
hashes, the 13 `@font-face` rules, the unicode ranges, the preloads on all 102
pages and the absence of any remote font host. If a font is deliberately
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
License v3.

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
| `yaml` | js-yaml.min.js | `jsyaml` |
| `diff` | diff.min.js | `Diff` |
| `uni` | data/unicode-blocks.js | `TB_UNICODE_BLOCKS` |
| `emoji` | data/emoji.js, data/symbols.js | `TB_EMOJI`, `TB_SYMBOLS` |
| `mime` | data/mime.js | `TB_MIME` |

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
  loaded. The legal and consent pages are still deferred.

## Analytics

One GA4 property, measurement ID `G-TLJG5X1F8F`, loaded by
`assets/js/analytics.js`. It is the only analytics ID in the project.

The loader is in `<head>` before the stylesheets on all 102 pages, because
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

## Access internet

- Access internet and find code that is working. Copy it into a local file and run it. If it works, you can use it. If it doesn't work, you can debug it.
- make sure to check the license of any code you copy. If it is not compatible with our project, do not use it.
- Always test code in a safe environment before integrating it into your project.
- When in doubt, ask for help or consult the documentation.
- Make sure to keep your code up to date with the latest security patches and updates.
- All tools added to the project should be documented in the `AGENTS.md` file, including their purpose, usage, and any relevant notes or caveats.
- All tools should be tested and verified to work correctly before being added to the project.
- All tools should be regularly maintained and updated to ensure they continue to work correctly and securely.
- All tools should have features and functionality that are relevant to the project and its goals.
- All tools should have maximum number of features and functionality that are relevant to the project and its goals.
- Use internet to get the latest information and updates about tools and technologies that are relevant to the project.
- Use internet to get code snippets and examples that can help you solve problems and implement features in your project.
- Use internet to get help and support from online communities and forums when you encounter issues or challenges in your project.
- Use internet to get inspiration and ideas for new features and improvements to your project.
-

## Issue with Light theme

we have issue with light theme of our website, dark theme is good no need for any change in dark theme colours
[Take update from the user about the light theme colours and make changes accordingly]

**Resolved by reverting.** The light theme is back to the original tokens and
`node .shots/original-check.js` says so, token for token, in both themes. The
dark theme was never touched.

What was looked at along the way, so it does not have to be looked at again:

- The two themes read as one product when a role keeps its hue across them.
  The light primary was already good on that count (the orange, 2° of hue
  shift). The light accent was not: the dark accent is the yellow `#FCC85B`
  and the light accent was the navy `#394E6C`, 174° apart.
- The light ground was a saturated mint (`#F1FAEE`, oklch chroma 0.018)
  while the dark ground is neutral (`#111111`, chroma 0), so the two pages
  looked like different products.
- The design systems that pair light and dark all keep the hue and invert the
  ramp: Material 3's tonal palettes, Primer's inverted light and dark scales,
  the DTCG three-layer model.
- rapidtables.com, the reference a tools site of this kind is built like, was
  read off the rendered site rather than guessed at. Its light theme: a plain
  white page, a warm sand `#eee8d5` workbench with white inputs punched into
  it, pure greys for the chrome (`#f0f0f0`, `#cccccc`, `#888`), a four step
  near-black text ramp (`#222`, `#333`, `#444`, `#666`), deep navy links and
  Bootstrap's green `#198754` for the primary action.
- Candidates were rendered side by side against the dark theme and the
  original: a cool near-white ground with the accent keeping the dark's gold
  hue, a warm paper ground, the mint tamed down, and a full RapidTables
  rebuild with a white page and a sand workbench.

None of it shipped. The original is what the site has.

## Work state

Progress, decisions and pending work are tracked in `TRACKER.md`.

Release 4 is complete: 108 live tools across 11 categories (100 from Release 3
plus 8 new Web and SEO tools), all with generated pages and QA specs. The 13 fonts
are self-hosted and the production-only GA4 loader covers all 120 pages. The full
suite is green.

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
| `discount` | Stacked discounts and sales tax on a price. | — | spec |
| `tip` | Split a bill by head count with a tip percentage. | — | spec |
| `units` | Length, mass, temperature, area, volume, speed, data size, pressure, energy, power, frequency, angle, fuel economy and data rate. | — | spec |
| `bmr` | Basal metabolic rate, activity multiplier and daily macro targets. | — | spec |
| `fuel` | Cost per trip across several vehicles against real-world economy. | — | spec |
| `simple-interest` | Interest and total from principal, annual rate and time, with a year-by-year breakdown. | — | spec |
| `profit-margin` | Margin, markup, profit and the price that hits a target margin. | — | spec |
| `salary` | Annual, monthly, weekly, daily and hourly pay in one view. | — | spec |
| `fees` | Work out the fee on a payment, the net amount, or the gross needed to net a target. | — | spec |
| `break-even` | Units and revenue needed to cover fixed costs, with profit at any volume. | — | spec |
| `time-duration` | Hours and minutes between two times, across midnight, with a break deducted. | — | spec |
| `electricity` | Daily, monthly and yearly kWh and cost for any appliance. | — | spec |

### Networking (networking) — addressing, reachability and radio

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `subnet` | Network, broadcast, host range and usable count from any prefix. | — | spec |
| `ip-check` | IPv4 and IPv6 syntax check, class, scope and reserved range. | — | spec |
| `port-check` | Test whether a TCP port on a host is reachable from your browser. | — | spec |
| `mac` | Vendor lookup, OUI split and oui.link for any hardware address. | — | spec |
| `dns` | A, AAAA, MX, TXT and NS records for any hostname. | — | spec |
| `whois` | Registrar, creation date and contacts for any domain. | — | spec |
| `bandwidth` | Time to move a given volume at a given throughput. | — | spec |
| `traceroute` | Hop-by-hop path to a host, drawn as an ascending ladder of hops. | — | spec |
| `rssi` | Convert dBm and RSSI to a quality score and expected throughput. | — | spec |

### Security (security) — digests, tokens and credential hygiene

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `pw-gen` | Random passwords with rules you control and entropy shown per character. | — | spec |
| `pw-strength` | Crack-time estimate from a real strength model, not a rule-of-thumb score. | — | spec |
| `md5` | MD5 digest of text or a file. Unsuitable for new systems. | sha | spec |
| `sha256` | SHA-256 and SHA-512 digests for text and files. | sha | spec |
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
| `diff` | Line-by-line difference between two blocks of text. | diff | spec |
| `sort-dedupe` | Clean up a list: sort, trim, drop blanks and remove duplicates. | — | spec |
| `csv-json` | Convert both ways with delimiter and quoting controls. | — | spec |
| `lorem` | Placeholder paragraphs by sentence, word or paragraph count. | — | spec |
| `url-encode` | Percent-encoding plus query-string parsing into readable pairs. | — | spec |
| `text-stats` | Longest and shortest lines, average length and slowest-reading words. | — | spec |
| `find-replace` | Replace text with literal or regex matches, case and whole-word controls. | — | spec |
| `whitespace` | Trim lines, collapse spaces, remove blank lines and strip invisible whitespace. | — | spec |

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

### Image (image) — resize, compress, inspect and convert

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `compress` | Shrink a photo with a visible size and quality trade-off. | — | spec |
| `resize` | Set exact dimensions, lock the aspect ratio or crop to a shape. | — | spec |
| `convert` | Convert between PNG, JPEG, WebP, AVIF and GIF. | — | spec |
| `exif` | Read camera, GPS and timestamp data, then remove it from a file. | — | spec |
| `picker` | Click any pixel to read its exact hex, RGB and HSL value. | — | spec |
| `palette` | Pull a dominant palette from a photo and export it as CSS. | — | spec |
| `favicon` | Every icon size plus the manifest snippet to paste in. | — | spec |
| `placeholder` | Sized SVG or base64 placeholders with your own text and colour. | — | spec |

### Developer (developer) — formats, schedules and references

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `qr` | Build a QR from text or a URL, or decode one from an image. | qr | spec |
| `timestamp` | Unix epoch, milliseconds and ISO 8601 in both directions, live by default and fixed when you type a value. | dates | spec |
| `regex` | Test a pattern with capture groups and named groups explained. | — | spec |
| `cron` | Plain-English reading of a cron string plus the next ten run times, refreshed as the clock moves. | — | spec |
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
| `number-base` | Convert integers and fractions between binary, octal, decimal, hex and any base from 2 to 36. | — | spec |
| `roman` | Read and write Roman numerals from 1 to 3999, with the symbol breakdown. | — | spec |
| `fraction` | Turn decimals into exact fractions and fractions into decimals, including repeating cycles. | — | spec |
| `scientific` | Scientific, engineering and plain notation with significant figures and SI prefixes. | — | spec |
| `date-format` | Parse a date or the live clock as ISO, RFC, US, long, custom tokens and Unix time. | dates | spec |
| `timezone` | Compare one moment across time zones, with live clocks, offsets, abbreviations and day changes. | — | spec |
| `image-base64` | Turn an image into a data URL or decode Base64 back into a downloadable image. | — | spec |
| `markdown-html` | Convert Markdown to HTML and back, with a live preview and a sanitised output. | markdown | spec |

### Generators (generators) — random data, fake records, vCards, QR codes and CSS

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `random` | Cryptographically random numbers, strings and bytes with rejection sampling. | — | spec |
| `dummy-json` | Repeatable fake records from local word lists, as JSON, CSV or NDJSON. | — | spec |
| `vcard` | vCard 4.0 or 3.0 contact cards with CRLF, escaping and 75-octet folding. | — | spec |
| `wifi-qr` | Wi-Fi QR codes in the WIFI: payload format phones understand. | qr | spec |
| `barcode` | Barcode symbols (EAN, UPC, ITF-14, Code 39/128, MSI, pharmacode) with JsBarcode. | barcode | spec |
| `css-shadow` | Stacked CSS box-shadow layers, presets and a live preview. | — | spec |
| `css-radius` | Uniform, per-corner and elliptical border-radius, px or % units. | — | spec |
| `html-boilerplate` | Complete HTML5 document with meta, Open Graph, landmarks and a sandboxed preview. | — | spec |

### Web and SEO (web) — search snippets, meta tags and SEO headers

| Tool | What it does | Libs | QA |
|---|---|---|---|
| `serp-preview` | SERP snippet preview with character and pixel-width warnings. | — | spec |
| `meta-tags` | Standard HTML meta tags: title, description, robots, theme color. | — | spec |
| `open-graph` | Open Graph and Twitter card tags with a link-card preview. | — | spec |
| `robots-gen` | robots.txt rules: allow/disallow paths, crawl delay, sitemap links. | — | spec |
| `sitemap-gen` | XML sitemap from a list of URLs with change frequency and priority. | — | spec |
| `schema-markup` | JSON-LD structured data: organisation, person, product, article, breadcrumb. | — | spec |
| `utm-builder` | Campaign tracking URLs with source, medium, campaign, term and content. | — | spec |
| `csp-gen` | Content Security Policy header with script, style, image and connect sources. | — | spec |

Total tools in the registry: 108.
