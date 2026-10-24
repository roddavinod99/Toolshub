# Toolbench — build brief for tool scripts

Read this fully before writing anything. It is the contract every tool follows.

## Where things live

| Path | What it is |
|---|---|
| `assets/js/registry.js` | source of truth for tool id, name, category, status, libs |
| `assets/js/toolkit.js` | shared runtime, global `TK` |
| `assets/js/site.js` | masthead / footer / search, global `TB_esc` |
| `assets/js/tools/<id>.js` | **you write this** |
| `assets/js/lib/color.js` | global `TCL` — colour maths (needs the `color` lib) |
| `assets/js/lib/dates.js` | global `TDA` — date maths (needs the `dates` lib) |
| `assets/js/lib/hash.js` | global `THash` — digests (needs the `sha` lib) |
| `assets/js/vendor/*` | vendored MIT libraries, see below |
| `assets/js/data/*` | Unicode data (blocks, emoji, symbols) |
| `.shots/specs/<id>.js` | **you write this** — the tool's own QA assertions |

Do **not** edit: `registry.js`, `toolkit.js`, `site.js`, `tools.js`, `home.js`,
anything in `assets/css/`, `assets/js/lib/`, `assets/js/vendor/`, `assets/js/data/`,
`.shots/qa-tools.js`, `.shots/gen-pages.js`. If you need a capability that is
missing, implement it inside your own tool file.

## The file template

```js
(function () {
  "use strict";

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Title</b><button class="btn btn--quiet btn--sm" type="button" id="xx-thing">thing</button></div>' +
      '<div class="pane-b"> ...markup... </div>' +
      "</div>" +
      "</div>";
    // wire up events here
  }

  render.about =
    "<p><b>What it does.</b> Real explanation of the model or the maths.</p>" +
    "<p><b>Privacy.</b> Where the data goes (nowhere).</p>";

  TK.mount("<tool-id>", render);
})();
```

Rules:

* `render(root, tool)` writes **only** the workbench into `root`. The page head,
  the "About this tool" block and the "More in ..." block are built by
  `buildChrome` in `toolkit.js`. Do not add your own `<h1>`, `<title>` or
  about/more sections.
* `render.about` is a string of HTML. It becomes the "About this tool" section.
  Two or three short paragraphs. Explain the model, the maths, the edge cases
  and where the data goes. No marketing fluff, no em dashes in the copy.
* Every element you create needs a unique `id`, prefixed with the tool id
  (`bmi-`, `subnet-`, `qr-` …). The QA harness fails on duplicate ids and on
  inputs without ids.
* `TK.mount("<tool-id>", render)` — the id must match the registry id exactly.
* Plain ES5-ish JavaScript. No `let`/`const`/`=>`/template literals — the pages
  are plain scripts so they work from `file://`. `var` and `function` only.
  (`Array.prototype.forEach`, `map`, `filter`, `reduce` are fine.)

## The shared runtime (`TK`)

```js
TK.$ (sel, root)        // querySelector
TK.$$ (sel, root)       // querySelectorAll as array
TK.esc (s)              // HTML escape (use for every dynamic string)
TK.on (el, ev, fn)      // addEventListener
TK.debounce (fn, ms)    // trailing debounce, for live input
TK.clamp (n, lo, hi)
TK.num (v, fallback)    // parseFloat with fallback
TK.fmt (n, dp)          // thousands separators, fixed decimals
TK.bytes (n)            // 1536 -> "1.50 KB"
TK.duration (seconds)   // 3600 -> "1 hour"
TK.rndInt (max)         // crypto-grade random integer in [0, max)
TK.rndRange (lo, hi)
TK.pick (arr)
TK.shuffle (arr)
TK.utf8 (str) / TK.fromUtf8 (bytes) / TK.hex (bytes) / TK.unhex (hex)
TK.b64 (bytes) / TK.unb64 (str) / TK.b64url (bytes) / TK.unb64url (str)
TK.b64utf8 (str) / TK.unb64utf8 (str)
TK.md5 (data)           // hex digest
TK.sha256 (data)        // hex digest
TK.copy (text)          // Promise
TK.copyFrom (btn, text) // copy + "copied" label + toast
TK.download (name, data, mime)
TK.toast (msg)
TK.load (key, fallback) / TK.save (key, value)   // localStorage, prefixed "tb."
TK.readFile (file, "text" | "dataurl" | undefined) // Promise
TK.param (name)         // query string parameter
```

`TK.duration` returns "effectively forever" for infinite and "under a second"
for small values. It is already used by the password tools.

## Vendored libraries and data

Load order is automatic — the registry lists the bundles each tool needs and
`gen-pages.js` writes the `<script>` tags.

**`sha` bundle** — `window.sha1`, `window.sha224`, `window.sha256`,
`window.sha512`, `window.sha384`, `window.sha3_224`, `window.sha3_256`,
`window.sha3_384`, `window.sha3_512`. Each is `fn(string) -> hex` and each has
`.create()` for streaming: `var h = sha256.create(); h.update(bytes); h.hex()`.
Also `window.THash`, a facade:

```js
THash.available()             // array of algorithm descriptors
THash.byId ("sha256")
THash.digest ("sha256", input)     // hex, works on a string or bytes
THash.digestChunks ("sha256", [bytes, bytes])
THash.crc32 (input)  THash.adler32 (input)
THash.fnv1a32 (input) THash.fnv1a64 (input)
THash.hmacSha1 (key, msg)  THash.hmacSha256 (key, msg)  THash.hmacSha512 (key, msg)
THash.identify (digest, input)     // ["SHA-256"] etc.
THash.identifyByShape (digest)      // candidates by digest length
```

**`color` bundle** — `window.Color` (colorjs.io, full CSS Color 4) plus
`window.TCL`, the convenience layer:

```js
TCL.parse (str)            // -> {r,g,b,a} with r/g/b 0..255 and a 0..1, or null
TCL.hex (c) / TCL.hex8 (c) / TCL.rgb (c) / TCL.hsl (c) / TCL.hsv (c)
TCL.cmyk (c) / TCL.oklab (c) / TCL.oklch (c) / TCL.lab (c)
TCL.rgbToHsl (r,g,b)  TCL.rgbToHsv (r,g,b)  TCL.rgbToCmyk (r,g,b)
TCL.rgbToOklab (r,g,b) TCL.rgbToOklch (r,g,b) TCL.rgbToLab (r,g,b)
TCL.hslToRgb (h,s,l)  TCL.hsvToRgb (h,s,v)  TCL.cmykToRgb (c,m,y,k)
TCL.luminance (c)      // WCAG relative luminance, 0..1
TCL.contrast (a, b)    // WCAG 2.1 contrast ratio
TCL.wcag (ratio)       // -> {tone:"ok"|"warn"|"bad", label:"AA"|"AAA"|..., aa, aaa}
TCL.bestText (bg)      // "#ffffff" or "#000000", whichever reads better
TCL.isDark (c)
TCL.deltaE (a, b)      // CIEDE2000 perceptual distance
TCL.mix (a,b,t) / TCL.mixPerceptual (a,b,t)   // sRGB and OKLab blends
TCL.shade (c, amt) / TCL.tint (c, amt) / TCL.ladder (c, count)
TCL.harmonies (c)      // complementary, analogous, triadic, splitComplementary, tetradic, monochromatic
TCL.rotate (c, degrees)
TCL.cvd (c, kind)      // "protanopia" | "deuteranopia" | "tritanopia" | "achromatopsia"
TCL.gamutMap (c)       // clamp into sRGB keeping the hue
TCL.name (c)           // CSS keyword or null
```

**`dates` bundle** — `window.TDA`:

```js
TDA.parse (str)         // "2024-03-15", "03/15/2024", "15 March 2024", "Mar 15, 2024",
                        // ISO timestamps, "today" -> Date or null
TDA.iso (d) TDA.isoTime (d) TDA.us (d) TDA.long (d) TDA.medium (d) TDA.short (d)
TDA.time (d) TDA.stamp (d) TDA.rfc (d)
TDA.isLeap (y) TDA.daysInMonth (y, monthIndex0) TDA.daysInYear (y)
TDA.startOfDay (d) TDA.endOfDay (d)
TDA.addDays (d,n) TDA.addMonths (d,n) TDA.addYears (d,n)
TDA.daysBetween (a,b)          // whole days
TDA.calendarDiff (from,to)     // {years, months, days}
TDA.businessDays (from,to,holidays)
TDA.weekday (d) TDA.weekdayName (d) TDA.monthName (d)
TDA.isoWeek (d) -> {week, year}
TDA.dayOfYear (d)
TDA.monthGrid (year, monthIndex0) -> array of Date or null, Monday first
TDA.range (from, to, limit)
TDA.readingTime (text, wpm)
TDA.epochSeconds (d) TDA.epochMillis (d) TDA.fromEpoch (ms)
TDA.relative (d, now)          // "3 days ago"
```

**`qr` bundle** — `window.qrcode(typeNumber, errorCorrectionLevel)` from
qrcode-generator. Error levels `L`, `M`, `Q`, `H`. Type number 0 means auto.

```js
var qr = qrcode(0, "M");
qr.addData ("https://example.com");
qr.make ();
qr.getModuleCount ()     // width in modules
qr.isDark (row, col)     // true = dark module
```

**`yaml` bundle** — `window.jsyaml` from js-yaml: `jsyaml.load(str)` and
`jsyaml.dump(obj)`.

**`diff` bundle** — `window.Diff` from jsdiff: `Diff.diffChars(a, b)`,
`Diff.diffLines(a, b)`, `Diff.diffWords(a, b)`, `Diff.diffWordsWithSpace(a, b)`.
Each returns an array of `{value, added, removed, count}`.

**`uni` bundle** — `window.TB_UNICODE_BLOCKS`, an array of
`[firstCodePoint, lastCodePoint, blockName]`.

**`emoji` bundle** — `window.TB_EMOJI`, an array of
`[character, name, group, "code points"]`, and `window.TB_SYMBOLS`, an array of
`[character, name, block, "HEX"]`.

## CSS you can use

Everything in `assets/css/tool.css` is available. The vocabulary:

* `.wb` — the workbench grid. `.wb--split` is a 352px sidebar plus a wide
  column (single column under 900px). `.wb--even` is two equal columns.
* `.pane` — a card. Inside: `.pane-h` (header row, `<b>` is the title) and
  `.pane-b` (body). `.pane-b--flush` removes the padding, for tables.
* `.field` — a block of form fields. `.lbl` is the label row (`<span>` label,
  `<b>` value on the right). `.hint` is the small help text under a control.
* `.inp` — text input. `.tinp` — textarea. `.sel` — select. `.inp--sm` — small.
* `.rng` — range input. `.chk` — a checkbox row (`<label class="chk"><input
  type="checkbox"> text</label>`), `.chk--block` puts a border round it.
* `.seg` — a segmented control: `<div class="seg"><button aria-pressed="true">A</button></div>`.
* `.btn` — button. `.btn--primary`, `.btn--quiet`, `.btn--sm`.
* `.btn-row` — a row of buttons.
* `.out` — a monospace output block. `.out--big`, `.out--muted`, `.out--well`.
* `.out-line` — a row with a label and a value, `justify-content: space-between`.
* `.copy` — a small copy button that sits at the end of an `.out-line`.
* `.statgrid` / `.stat` — a grid of stats. A `.stat` holds `<b>value</b>` and
  `<span>label</span>`. `.stat--sig` makes the value the accent colour.
* `.meter` — a progress bar: `<div class="meter" data-tone="ok"><i></i></div>`.
  Set the width of the inner `<i>` yourself. Tones: `ok`, `warn`, `bad`.
* `.tbl-wrap` / `.tbl` — a table. `<th class="num">` right-aligns a column.
* `.note` — a highlighted note block. `.callout` — a message box,
  `data-tone="bad"` for errors, `data-tone="ok"` for success.
* `.fb` / `.fb li` — a feedback list, `data-tone="bad"|"warn"|"ok"` per item.
* `.chip` — a small pill. `.chip--dead` is the muted variant.
* `.chips` — a wrapping row of chips.
* `.drop` — a file drop target (a `<label>` with a hidden `<input type="file">`).
* `.samples` — a row of small sample buttons.
* `.tool-about` / `.tool-more` — built for you, do not touch.
* `.mono` `.dim` `.faint` `.sig` `.ok` `.bad` `.sr-only` — utility classes.

Colours you can use in inline styles: `var(--signal)`, `var(--accent)`,
`var(--ok)`, `var(--bad)`, `var(--ink)`, `var(--ink-mid)`, `var(--ink-dim)`,
`var(--ink-faint)`, `var(--panel)`, `var(--panel-2)`, `var(--panel-3)`,
`var(--rule)`, `var(--rule-strong)`, `var(--signal-soft)`, `var(--signal-line)`,
`var(--accent-soft)`, `var(--accent-line)`, `var(--ok-soft)`, `var(--bad-soft)`.
The error red is `var(--bad)`. Use `var(--radius)` and `var(--radius-lg)`.
Never hard-code a hex for anything the theme paints.

## What "working" means

A tool is not done when it renders. It is done when:

1. **The maths is real.** Implement the actual algorithm, with the actual
   constants. A loan tool really amortises. A subnet tool really masks the
   address. A Morse tool really encodes. Do not fake a number, do not
   approximate with a placeholder, and do not leave a "TODO".
2. **Edge cases are handled.** Empty input, zero, negative numbers, invalid
   dates, malformed input, division by zero, very large numbers, leap years,
   time zones. Show a clear message instead of `NaN` or `Infinity`.
3. **Every output is copyable.** A copy button next to anything the user might
   want to take away. Use `data-copy="..."` attributes with one delegated
   listener, or `TK.copyFrom(btn, text)`.
4. **It reacts to input.** Typing in a field updates the results live. No
   "calculate" button unless the work is genuinely expensive.
5. **Nothing is fake.** No placeholder text, no "Lorem ipsum" standing in for
   real output, no dead buttons, no links to nowhere. Every button does
   something.
6. **It respects the promise on the page.** Everything runs in the browser.
   Nothing is uploaded. The only exception is a tool whose whole job is a
   network lookup (`dns`, `whois`, `port-check`): for those, make the lookup
   **opt-in** with a visible disclosure that the request goes to a public
   service, and say so again in the about text. Never send the user's pasted
   content anywhere.
7. **It works on a phone.** No horizontal scroll at 390px wide. Stat values
   must stay on at most two lines.
8. **It is accessible.** `label` elements point at their inputs, buttons have
   text, the colour swatches are not the only way to read a value. Every input,
   select and textarea needs a programmatic name: a `label for`, a wrapping
   `label`, or `aria-label`/`aria-labelledby`. That includes read-only output
   boxes, which still need a name the screen reader can announce.

## Debugging a failing tool

Use bait debugging (see `AGENTS.md`, "Bait debugging"). Do not patch the spec to
match the output and do not "fix" a value you have not seen. Plant a probe at the
boundary: print the input the handler received, the value the formatter returned,
the computed style on the overflowing element. Run it with
`node .shots/qa-tools.js <id>` and read the raw evidence.

If the bug is in the tool, fix the tool and keep the assertion that caught it. If
the bug is in the spec, say why the spec was wrong and fix the spec. If the bug
does not reproduce under the probe, move the probe one step up the chain; do not
guess.

## Verifying your work

A dev server is already running on `http://127.0.0.1:8817/`.

```
node .shots/gen-pages.js            # writes tools/<id>.html for every live tool
node .shots/qa-tools.js <id> [<id>] # runs the generic battery + your spec
```

`gen-pages.js` only writes a page for a tool that is `status: "live"` in the
registry **and** has a file at `assets/js/tools/<id>.js`. All tools are already
marked live in the registry, so creating the file is enough.

The generic battery checks: no console errors, no duplicate ids, every control
has an id, no toolkit error callout, the page has content, no horizontal
overflow at 1440px or 390px, stat values fit on two lines, the about section
exists. It cannot check that your maths is right. That is your job.

Write your own assertions in `.shots/specs/<id>.js`:

```js
module.exports = async function (page, check) {
  await page.locator("#xx-in").fill ("hello");
  await page.waitForTimeout (200);
  const value = await page.locator("#xx-out").innerText ();
  check ("counts words", value === "1", value);

  const clip = await page.evaluate (() => navigator.clipboard.readText ());
  check ("copy works", clip === "hello", clip);
};
```

`check(name, ok, detail)` records a pass or a failure. Aim for 8 to 20
assertions per tool that would actually fail if the tool were broken. Do not
write assertions that only restate that the page rendered.

If the browser does not offer `navigator.clipboard.readText`, wrap it in
`.catch(() => "")`.

## Copy tone

The site's voice: plain, precise, a little dry. Short sentences. Explain the
model in the about text. Do not use marketing language, emoji in the copy, or
long lists of features. Prefer "21.00:1" to "an excellent contrast ratio".
