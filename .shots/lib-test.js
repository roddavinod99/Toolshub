/* Dev only: verify the vendored libraries and the shared libs against
   known test vectors and Node's own crypto implementation. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const root = path.resolve(__dirname, "..");

const sandbox = {
  console, TextEncoder, TextDecoder, Uint8Array, Uint32Array, Int32Array, Uint16Array, Int16Array,
  Uint8ClampedArray, Int8Array, Float32Array, Float64Array, DataView, ArrayBuffer, Array, Object,
  Math, Date, JSON, Promise, Error, TypeError, RangeError, Symbol, Map, Set, WeakMap, RegExp, String, Number, Boolean,
  parseInt, parseFloat, isNaN, isFinite, setTimeout, clearTimeout, setInterval, clearInterval, BigInt,
  btoa: (s) => Buffer.from(s, "binary").toString("base64"),
  atob: (s) => Buffer.from(s, "base64").toString("binary")
};
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.globalThis = sandbox;
sandbox.document = {
  documentElement: { getAttribute: () => "true", setAttribute: () => {} },
  body: { getAttribute: () => null, addEventListener: () => {}, dispatchEvent: () => {} },
  readyState: "complete", addEventListener: () => {},
  createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {}, removeChild: () => {}, select: () => {} }),
  querySelector: () => null, querySelectorAll: () => [], getElementById: () => null
};
sandbox.location = { search: "" };
sandbox.navigator = { clipboard: null };
vm.createContext(sandbox);

function load(rel) {
  vm.runInContext(fs.readFileSync(path.join(root, rel), "utf8"), sandbox, { filename: rel });
}

let pass = 0, fail = 0;
const failures = [];
function eq(name, got, want) {
  if (got === want) { pass++; }
  else { fail++; failures.push(name); console.log("FAIL " + name + "\n  got  " + got + "\n  want " + want); }
}

load("assets/js/vendor/js-sha1.min.js");
load("assets/js/vendor/js-sha256.min.js");
load("assets/js/vendor/js-sha512.min.js");
load("assets/js/vendor/js-sha3.min.js");
load("assets/js/vendor/qrcode.js");
load("assets/js/vendor/js-yaml.min.js");
load("assets/js/vendor/diff.min.js");
load("assets/js/vendor/colorjs.global.min.js");
load("assets/js/toolkit.js");
load("assets/js/lib/color.js");
load("assets/js/lib/dates.js");
load("assets/js/lib/hash.js");

const TK = sandbox.window.TK;
const TCL = sandbox.window.TCL;
const TDA = sandbox.window.TDA;
const THash = sandbox.window.THash;

const SAMPLES = ["", "abc", "The quick brown fox jumps over the lazy dog", "héllo — ✓ 漢字 🚀"];
function nodeHash(algo, s) {
  return crypto.createHash(algo).update(s, "utf8").digest("hex");
}

/* ------------------------------------------------------------- vendored sha */
const MAP = [
  ["sha1", "sha1"],
  ["sha224", "sha224"],
  ["sha256", "sha256"],
  ["sha384", "sha384"],
  ["sha512", "sha512"],
  ["sha3_256", "sha3-256"],
  ["sha3_512", "sha3-512"]
];
MAP.forEach(function (row) {
  const [g, nodeAlgo] = row;
  if (typeof sandbox[g] !== "function") {
    fail++; failures.push("missing " + g);
    console.log("FAIL missing global " + g);
    return;
  }
  SAMPLES.forEach(function (s) {
    eq(g + " :: " + JSON.stringify(s.slice(0, 12)), sandbox[g](s), nodeHash(nodeAlgo, s));
  });
});

/* SHA3-224 / SHA3-384 have published vectors for "abc" and "". */
eq("sha3_224 abc", sandbox.sha3_224("abc"),
  "e642824c3f8cf24ad09234ee7d3c766fc9a3a5168d0c94ad73b46fdf");
eq("sha3_224 empty", sandbox.sha3_224(""),
  "6b4e03423667dbb73b6e15454f0eb1abd4597f9a1b078e3f5b5a6bc7");
eq("sha3_384 abc", sandbox.sha3_384("abc"),
  "ec01498288516fc926459f58e2c6ad8df9b473cb0fc08c2596da7cf0e49be4b298d88cea927ac7f539f1edf228376d25");
eq("sha3_384 empty", sandbox.sha3_384(""),
  "0c63a75b845e4f7d01107d852e4c2485c51a50aaaa94fc61995e71bbee983a2ac3713831264adb47fb6bd1e058d5f004");

/* --------------------------------------------------------------- THash API */
eq("THash md5 abc", THash.digest("md5", "abc"), nodeHash("md5", "abc"));
eq("THash sha256 abc", THash.digest("sha256", "abc"), nodeHash("sha256", "abc"));
eq("THash sha512 abc", THash.digest("sha512", "abc"), nodeHash("sha512", "abc"));
eq("THash sha3-256 abc", THash.digest("sha3-256", "abc"), nodeHash("sha3-256", "abc"));
eq("THash crc32 abc", THash.crc32("abc"), "352441c2");
eq("THash adler32 abc", THash.adler32("abc"), "024d0127");
eq("THash fnv1a32 abc", THash.fnv1a32("abc"), "1a47e90b");
eq("THash fnv1a64 abc", THash.fnv1a64("abc"), "e71fa2190541574b");
eq("THash hmac-sha256", THash.hmacSha256("key", "The quick brown fox jumps over the lazy dog"),
  crypto.createHmac("sha256", "key").update("The quick brown fox jumps over the lazy dog").digest("hex"));
eq("THash hmac-sha1", THash.hmacSha1("key", "The quick brown fox jumps over the lazy dog"),
  crypto.createHmac("sha1", "key").update("The quick brown fox jumps over the lazy dog").digest("hex"));
eq("THash hmac-sha512", THash.hmacSha512("key", "The quick brown fox jumps over the lazy dog"),
  crypto.createHmac("sha512", "key").update("The quick brown fox jumps over the lazy dog").digest("hex"));
eq("THash hmac long key", THash.hmacSha256("x".repeat(200), "msg"),
  crypto.createHmac("sha256", "x".repeat(200)).update("msg").digest("hex"));
eq("THash identify sha256", THash.identify(nodeHash("sha256", "abc"), "abc").join(","), "SHA-256");
eq("THash identify md5", THash.identify(nodeHash("md5", "abc"), "abc").join(","), "MD5");
eq("THash digestChunks", THash.digestChunks("sha256", [
  new TextEncoder().encode("The quick "),
  new TextEncoder().encode("brown fox")
]), nodeHash("sha256", "The quick brown fox"));

/* ------------------------------------------------------------------ colour */
eq("parse hex", TCL.hex(TCL.parse("#ff8800")), "#ff8800");
eq("parse short hex", TCL.hex(TCL.parse("#f80")), "#ff8800");
eq("parse hex8", TCL.hex8(TCL.parse("#ff880080")), "#ff880080");
eq("parse rgb", TCL.hex(TCL.parse("rgb(255, 136, 0)")), "#ff8800");
eq("parse rgba", TCL.rgb(TCL.parse("rgba(255,136,0,0.5)")), "rgba(255, 136, 0, 0.5)");
eq("parse hsl", TCL.hex(TCL.parse("hsl(30, 100%, 50%)")), "#ff8000");
eq("parse hsl space", TCL.hex(TCL.parse("hsl(30 100% 50%)")), "#ff8000");
eq("parse named", TCL.hex(TCL.parse("rebeccapurple")), "#663399");
eq("parse oklch", TCL.hex(TCL.parse("oklch(70% 0.1 200)")), "#40b1b7");
eq("luminance white", TCL.luminance({ r: 255, g: 255, b: 255 }).toFixed(4), "1.0000");
eq("luminance black", TCL.luminance({ r: 0, g: 0, b: 0 }).toFixed(4), "0.0000");
eq("contrast black/white", TCL.contrast({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }).toFixed(2), "21.00");
eq("contrast #767676 on white", TCL.contrast({ r: 0x76, g: 0x76, b: 0x76 }, { r: 255, g: 255, b: 255 }).toFixed(2), "4.54");
eq("hsl round trip", TCL.hex(TCL.hslToRgb(210, 50, 40)), "#336699");
eq("cmyk c=100 -> cyan", TCL.hex(TCL.cmykToRgb(100, 0, 0, 0)), "#00ffff");
eq("cmyk m=y=100 -> red", TCL.hex(TCL.cmykToRgb(0, 100, 100, 0)), "#ff0000");
eq("toSpace takes a plain colour", TCL.toSpace({ r: 52, g: 152, b: 219, a: 1 }, "oklch")[0].toFixed(4), "0.6531");
eq("toSpace takes a Color instance", TCL.toSpace(TCL.toColor({ r: 52, g: 152, b: 219, a: 1 }), "oklch")[0].toFixed(4), "0.6531");
eq("toSpace takes a hex string", TCL.toSpace("#3498db", "hsl")[0].toFixed(2), "204.07");

["#3498db", "#123456", "#e8a33d", "#ffffff", "#000000", "#7fffd4"].forEach(function (hex) {
  const c = TCL.parse(hex);
  eq("oklch round trip " + hex, TCL.hex(TCL.parse(TCL.oklch(c))), hex);
  eq("oklab round trip " + hex, TCL.hex(TCL.parse(TCL.oklab(c))), hex);
  eq("hsl round trip " + hex, TCL.hex(TCL.parse(TCL.hsl(c))), hex);
  eq("hsv round trip " + hex, TCL.hex(TCL.parse(TCL.hsv(c))), hex);
  eq("rgb round trip " + hex, TCL.hex(TCL.parse(TCL.rgb(c))), hex);
});

/* ------------------------------------------------------------------- dates */
eq("parse iso", TDA.iso(TDA.parse("2024-03-15")), "2024-03-15");
eq("parse us", TDA.iso(TDA.parse("03/15/2024")), "2024-03-15");
eq("parse text", TDA.iso(TDA.parse("Mar 15, 2024")), "2024-03-15");
eq("parse text2", TDA.iso(TDA.parse("15 March 2024")), "2024-03-15");
eq("leap 2024", TDA.isLeap(2024), true);
eq("leap 2023", TDA.isLeap(2023), false);
eq("days in feb 2024", TDA.daysInMonth(2024, 1), 29);
eq("days between", TDA.daysBetween(TDA.parse("2024-03-01"), TDA.parse("2024-03-15")), 14);
eq("calendar diff", JSON.stringify(TDA.calendarDiff(TDA.parse("2000-01-15"), TDA.parse("2024-03-15"))),
  JSON.stringify({ years: 24, months: 2, days: 0 }));
eq("business days", TDA.businessDays(TDA.parse("2024-03-01"), TDA.parse("2024-03-15")), 11);
eq("iso week", TDA.isoWeek(TDA.parse("2024-01-04")).week, 1);
eq("day of year", TDA.dayOfYear(TDA.parse("2024-03-15")), 75);
eq("month grid cells", TDA.monthGrid(2024, 2).length % 7, 0);

/* -------------------------------------------------------------------- yaml */
eq("yaml parse", JSON.stringify(sandbox.jsyaml.load("a: 1\nb:\n  - x\n  - y\n")),
  JSON.stringify({ a: 1, b: ["x", "y"] }));
eq("yaml dump", sandbox.jsyaml.dump({ a: 1, b: ["x", "z"] }).trim(), "a: 1\nb:\n  - x\n  - z");

/* -------------------------------------------------------------------- diff */
eq("diff parts", sandbox.Diff.diffChars("abc", "abd").length > 1, true);

/* ------------------------------------------------------------------ qrcode */
const qr = sandbox.qrcode(0, "M");
qr.addData("https://example.com");
qr.make();
eq("qr module count", qr.getModuleCount() > 20, true);

console.log("pass " + pass + "  fail " + fail);
if (failures.length) console.log("failed: " + failures.join(", "));
process.exit(fail ? 1 : 0);
