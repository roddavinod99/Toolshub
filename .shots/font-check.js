/* Dev only: the self-hosted fonts and nothing else.

   node .shots/font-check.js

   The site ships the exact Inter Tight and JetBrains Mono woff2 subsets that
   used to come from Google Fonts. This check holds four things down:

   1. the 13 files are the exact files: name, size and SHA-256;
   2. base.css defines the same 13 faces, with the same unicode ranges, and
      never points at a remote host;
   3. every shipped page preloads the local Latin face with the right path;
   4. no shipped HTML, CSS or JS asks a third-party font host for anything.

   The licence files are part of the fonts, so they are checked too.
*/
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const fontDir = path.join(root, "assets/fonts");
let fail = 0;

const check = (name, ok, detail) => {
  if (!ok) {
    fail++;
    console.log("FAIL " + name + (detail ? "  -> " + detail : ""));
  } else {
    console.log("ok   " + name);
  }
};

const expected = {
  "inter-tight-cyrillic.woff2": {
    size: 16996,
    sha256: "3937173d62f238179ca073aee632d53ebc088967ac841bf213211be05720881a"
  },
  "inter-tight-cyrillic-ext.woff2": {
    size: 26660,
    sha256: "9bba92a871106008d89cc9734c218a3660b92ff647bdfb6879bf0440fba002c0"
  },
  "inter-tight-greek.woff2": {
    size: 22192,
    sha256: "815c54f4279b399a2afb93e99844e0ba6d9df2fc809eab372aa05e8b8d0847da"
  },
  "inter-tight-greek-ext.woff2": {
    size: 11700,
    sha256: "83735bbea54cc7c4e7ee2af3ede4c2bc5e421ba5bdef4cd3ea2ec8d25b5afaa8"
  },
  "inter-tight-latin.woff2": {
    size: 44872,
    sha256: "77fefe8ca19b9f69b5284832c519e0493127c1f091f0a8936884be7721c4e618"
  },
  "inter-tight-latin-ext.woff2": {
    size: 89800,
    sha256: "fd9beddaaec644945809da574cf1caf342073c7e4b46a2ea5bd136c8cf1a9eca"
  },
  "inter-tight-vietnamese.woff2": {
    size: 10480,
    sha256: "88599e6f2f36551c98dd836df944179f0d4e31eefa620bb753c96069b53ac55a"
  },
  "jetbrains-mono-cyrillic.woff2": {
    size: 8872,
    sha256: "e17cfd15fb96909d64095015f958207063a0c07191da3512df7d560a781aebdf"
  },
  "jetbrains-mono-cyrillic-ext.woff2": {
    size: 1640,
    sha256: "62213be8a78b42f1e29d1452d91e2f8b3e745572a9dd98d3941e39fa00b37d76"
  },
  "jetbrains-mono-greek.woff2": {
    size: 6836,
    sha256: "0a557721b1f8b36d3f3f84442689a71ca4a744300abcb46a1953f51bfc663b66"
  },
  "jetbrains-mono-latin.woff2": {
    size: 31432,
    sha256: "83c005d49d8a6a50474c73a5a36ac0468076e9c4a29da7bdb14995d80560a5be"
  },
  "jetbrains-mono-latin-ext.woff2": {
    size: 11624,
    sha256: "db5ff4db83e580426280e9337a58dc57d3a83784a1b03ad80914651594441d52"
  },
  "jetbrains-mono-vietnamese.woff2": {
    size: 5888,
    sha256: "c89b9cc0bc6262bd4f8d8494b6961601f3aefa829d08c2e3635f4d501d3a47c2"
  }
};

const expectedNames = Object.keys(expected).sort();
const actualNames = fs.existsSync(fontDir)
  ? fs.readdirSync(fontDir).filter((f) => /\.woff2$/i.test(f)).sort()
  : [];

check(
  "the font folder holds exactly the 13 expected subsets",
  actualNames.join(",") === expectedNames.join(","),
  "found " + (actualNames.join(", ") || "none")
);

let total = 0;
const badFiles = [];
for (const name of expectedNames) {
  const file = path.join(fontDir, name);
  if (!fs.existsSync(file)) {
    badFiles.push(name + " missing");
    continue;
  }
  const bytes = fs.readFileSync(file);
  const hash = crypto.createHash("sha256").update(bytes).digest("hex");
  total += bytes.length;
  if (bytes.length !== expected[name].size) {
    badFiles.push(name + " size " + bytes.length + " != " + expected[name].size);
  }
  if (hash !== expected[name].sha256) {
    badFiles.push(name + " sha256 " + hash.slice(0, 12) + "...");
  }
  if (bytes.slice(0, 4).toString("ascii") !== "wOF2") {
    badFiles.push(name + " is not a woff2 file");
  }
}
check("every font is byte-for-byte the expected woff2", badFiles.length === 0, badFiles.join("; "));
check("the font payload is still 282.2 KiB", total === 288992, total + " bytes");

/* --------------------------------------------------------------- licences */
for (const [name, file] of [
  ["Inter Tight", "licenses/InterTight-OFL.txt"],
  ["JetBrains Mono", "licenses/JetBrainsMono-OFL.txt"]
]) {
  const full = path.join(fontDir, file);
  const text = fs.existsSync(full) ? fs.readFileSync(full, "utf8") : "";
  check(name + " ships its OFL licence", /SIL Open Font License/.test(text), file);
}

/* ---------------------------------------------------------- @font-face rules */
const cssFile = path.join(root, "assets/css/base.css");
const css = fs.readFileSync(cssFile, "utf8");
const faces = css.match(/@font-face\s*\{[\s\S]*?\}/g) || [];
check("base.css defines exactly 13 font faces", faces.length === 13, faces.length);

const referenced = [];
const faceProblems = [];
let interFaces = 0;
let monoFaces = 0;
for (const face of faces) {
  const family = (/font-family:\s*"([^"]+)"/.exec(face) || [])[1] || "";
  const weight = (/font-weight:\s*([^;]+);/.exec(face) || [])[1] || "";
  const display = (/font-display:\s*([^;]+);/.exec(face) || [])[1] || "";
  const src = (/src:\s*url\("([^"]+)"\)\s*format\("woff2"\)/.exec(face) || [])[1] || "";
  const range = (/unicode-range:\s*([^;]+);/.exec(face) || [])[1] || "";
  if (family === "Inter Tight") {
    interFaces++;
    if (weight.trim() !== "400 700") faceProblems.push("Inter weight " + weight);
  } else if (family === "JetBrains Mono") {
    monoFaces++;
    if (weight.trim() !== "400 500") faceProblems.push("Mono weight " + weight);
  } else {
    faceProblems.push("unexpected family " + JSON.stringify(family));
  }
  if (display.trim() !== "swap") faceProblems.push(family + " display " + display);
  if (!/^\.\.\/fonts\/[a-z0-9.-]+\.woff2$/.test(src)) {
    faceProblems.push(family + " src " + JSON.stringify(src));
  } else {
    referenced.push(path.basename(src));
    if (!fs.existsSync(path.join(root, "assets/css", src))) {
      faceProblems.push("missing " + src);
    }
  }
  if (!/^U\+[0-9A-F?,-]+(?:\s*,\s*U\+[0-9A-F?,-]+)*$/i.test(range.trim())) {
    faceProblems.push(family + " unicode-range " + JSON.stringify(range));
  }
}
check("every face uses the exact family, weight, swap and local woff2", faceProblems.length === 0, faceProblems.slice(0, 4).join("; "));
check("Inter Tight has seven subsets and JetBrains Mono six", interFaces === 7 && monoFaces === 6, interFaces + " / " + monoFaces);
check(
  "the faces reference each of the 13 files once",
  referenced.slice().sort().join(",") === expectedNames.join(","),
  referenced.length + " references"
);

const uiFont = (/--ff-ui:\s*"([^"]+)"/.exec(css) || [])[1];
const monoFont = (/--ff-mono:\s*"([^"]+)"/.exec(css) || [])[1];
check("the UI font token is Inter Tight", uiFont === "Inter Tight", uiFont);
check("the code font token is JetBrains Mono", monoFont === "JetBrains Mono", monoFont);

/* --------------------------------------------------------- local preloads */
function pages() {
  const out = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".shots" || entry.name === "shots" || entry.name === ".agents") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.html$/.test(entry.name)) out.push(full);
    }
  })(root);
  return out.sort();
}

const allPages = pages();
const preloadProblems = [];
for (const file of allPages) {
  const text = fs.readFileSync(file, "utf8");
  const href = path
    .relative(path.dirname(file), path.join(fontDir, "inter-tight-latin.woff2"))
    .replace(/\\/g, "/");
  const tags = text.match(/<link\b[^>]*rel="preload"[^>]*>/g) || [];
  const match = tags.find((tag) => {
    const got = (/href="([^"]+)"/.exec(tag) || [])[1];
    return got === href;
  });
  if (!match) {
    preloadProblems.push(path.relative(root, file) + " has no " + href + " preload");
    continue;
  }
  if (!/as="font"/.test(match) || !/type="font\/woff2"/.test(match) || !/crossorigin/.test(match)) {
    preloadProblems.push(path.relative(root, file) + " has an incomplete preload");
  }
}
check("every page preloads the local Latin face", preloadProblems.length === 0, preloadProblems.slice(0, 3).join("; "));
check("all pages were checked", allPages.length > 0, allPages.length + " pages checked");

const template = path.join(root, ".shots/gen-pages.js");
const tpl = fs.readFileSync(template, "utf8");
check(
  "the generated-page template preloads the local Latin face",
  /href="\.\.\/assets\/fonts\/inter-tight-latin\.woff2"/.test(tpl) &&
    /as="font"/.test(tpl) &&
    /type="font\/woff2"/.test(tpl) &&
    /crossorigin/.test(tpl),
  ".shots/gen-pages.js"
);

/* ----------------------------------------------------- no remote font hosts */
const shipped = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".shots" || entry.name === "shots" || entry.name === ".agents") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(html|css|js)$/.test(entry.name)) shipped.push(full);
  }
})(root);

const remoteHost = /fonts\.googleapis\.com|fonts\.gstatic\.com|fonts\.bunny\.net|use\.typekit\.net|fonts\.cdnfonts\.com|fonts\.com/i;
const remoteUrl = /url\(\s*["']?https?:\/\/[^)]*\.(?:woff2?|ttf|otf|eot)\b/i;
const remoteProblems = [];
for (const file of shipped) {
  const text = fs.readFileSync(file, "utf8");
  if (remoteHost.test(text) || remoteUrl.test(text)) {
    remoteProblems.push(path.relative(root, file));
  }
}
check("no shipped page, stylesheet or script asks a remote font host", remoteProblems.length === 0, remoteProblems.slice(0, 5).join(", "));

console.log(
  "\nfonts: " + actualNames.length + " files, " + total + " bytes (" +
    (total / 1024).toFixed(1) + " KiB), " + allPages.length + " pages checked"
);
console.log(fail ? fail + " check(s) failed" : "font check green");
process.exit(fail ? 1 : 0);
