/* Dev only: shared library bundle map.
   Every bundle a tool can ask for with a `libs: [...]` entry in the registry.
   gen-pages.js turns these into `<script>` tags, so no page carries a library
   it does not use. Defined once here so the map cannot drift between scripts. */
module.exports = {
  color: ["vendor/colorjs.global.min.js", "lib/color.js"],
  ramp: ["vendor/colorjs.global.min.js", "lib/color.js", "lib/ramp.js"],
  dates: ["lib/dates.js"],
  sha: [
    "lib/hash.js",
    "vendor/js-sha1.min.js",
    "vendor/js-sha256.min.js",
    "vendor/js-sha512.min.js",
    "vendor/js-sha3.min.js"
  ],
  qr: ["vendor/qrcode.js"],
  barcode: ["vendor/jsbarcode.all.min.js"],
  yaml: ["vendor/js-yaml.min.js"],
  diff: ["vendor/diff.min.js"],
  uni: ["data/unicode-blocks.js"],
  emoji: ["data/emoji.js", "data/symbols.js"],
  mime: ["data/mime.js"],
  tz: ["data/tz-countries.js"],
  markdown: ["vendor/marked.min.js", "vendor/turndown.browser.umd.js"]
};
