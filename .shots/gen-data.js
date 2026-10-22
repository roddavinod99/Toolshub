/* Dev only: turn the Unicode data files into compact JS data modules. */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const tmp = "C:/Users/Vinod/AppData/Local/Temp/opencode/data";
const outDir = path.join(root, "assets/js/data");
fs.mkdirSync(outDir, { recursive: true });

/* --------------------------------------------------------------- blocks */
const blocks = [];
const lines = fs.readFileSync(path.join(tmp, "Blocks.txt"), "utf8").split(/\r?\n/);
for (const line of lines) {
  const m = line.match(/^([0-9A-F]+)\.\.([0-9A-F]+)\s*;\s*(.+?)\s*$/);
  if (!m) continue;
  blocks.push([parseInt(m[1], 16), parseInt(m[2], 16), m[3]]);
}
fs.writeFileSync(
  path.join(outDir, "unicode-blocks.js"),
  "/* Unicode block ranges: [first, last, name].\n" +
  "   Generated from the Unicode Character Database Blocks.txt\n" +
  "   (https://www.unicode.org/Public/UCD/latest/ucd/Blocks.txt).\n" +
  "   Unicode data files are under the Unicode License v3. */\n" +
  '(function () {\n  "use strict";\n  window.TB_UNICODE_BLOCKS = ' +
  JSON.stringify(blocks) +
  ";\n})();\n"
);
console.log("blocks:", blocks.length);

/* --------------------------------------------------------------- emoji */
const emoji = [];
let group = "";
const elines = fs.readFileSync(path.join(tmp, "emoji-test.txt"), "utf8").split(/\r?\n/);
for (const line of elines) {
  const g = line.match(/^# group: (.+)$/);
  if (g) {
    group = g[1];
    continue;
  }
  const m = line.match(
    /^([0-9A-F ]+)\s*;\s*(fully-qualified|minimally-qualified|component|unqualified)\s*#\s+(\S+)\s+(\S+)\s+(.+)$/
  );
  if (!m || m[2] !== "fully-qualified") continue;
  emoji.push([m[3], m[5].trim(), group, m[1].trim().replace(/\s+/g, " ")]);
}
fs.writeFileSync(
  path.join(outDir, "emoji.js"),
  "/* Emoji catalogue: [character, name, group, code points].\n" +
  "   Generated from the Unicode emoji-test.txt\n" +
  "   (https://unicode.org/Public/emoji/latest/emoji-test.txt).\n" +
  "   Unicode data files are under the Unicode License v3. */\n" +
  '(function () {\n  "use strict";\n  window.TB_EMOJI = ' +
  JSON.stringify(emoji) +
  ";\n})();\n"
);
console.log("emoji:", emoji.length);

/* ------------------------------------------------------------- symbols */
const SYMBOL_BLOCKS = [
  "Arrows",
  "Mathematical Operators",
  "Miscellaneous Technical",
  "Geometric Shapes",
  "Miscellaneous Symbols",
  "Dingbats",
  "Currency Symbols",
  "Letterlike Symbols",
  "Number Forms",
  "General Punctuation",
  "Supplemental Punctuation",
  "Paired Punctuation",
  "Miscellaneous Symbols and Arrows",
  "Alphabetic Presentation Forms",
  "Latin-1 Supplement"
];
const wanted = new Set(SYMBOL_BLOCKS);
const ranges = blocks.filter((b) => wanted.has(b[2]));
const names = new Map();
for (const line of fs.readFileSync(path.join(tmp, "UnicodeData.txt"), "utf8").split(/\r?\n/)) {
  if (!line) continue;
  const cp = parseInt(line.slice(0, 4), 16);
  /* fields are ';'-separated: codepoint, name, general category, ... */
  names.set(cp, line.slice(5, line.indexOf(";", 5)));
}
const symbols = [];
for (const r of ranges) {
  for (let cp = r[0]; cp <= r[1]; cp++) {
    const name = names.get(cp);
    if (!name || /[<>,]/.test(name)) continue;
    symbols.push([
      String.fromCodePoint(cp),
      name.replace(/_/g, " ").toLowerCase(),
      r[2],
      cp.toString(16).toUpperCase()
    ]);
  }
}
fs.writeFileSync(
  path.join(outDir, "symbols.js"),
  "/* Printable symbols: [character, name, block, code point].\n" +
  "   Generated from the Unicode Character Database UnicodeData.txt\n" +
  "   (https://www.unicode.org/Public/UCD/latest/ucd/UnicodeData.txt).\n" +
  "   Unicode data files are under the Unicode License v3. */\n" +
  '(function () {\n  "use strict";\n  window.TB_SYMBOLS = ' +
  JSON.stringify(symbols) +
  ";\n})();\n"
);
console.log("symbols:", symbols.length);
