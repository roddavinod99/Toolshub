/* Dev only: verify the vendored libraries against known test vectors. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const root = path.resolve(__dirname, "..");

const sandbox = {
  console, TextEncoder, TextDecoder, Uint8Array, Uint32Array, Int32Array, Uint16Array, Int16Array,
  Uint8ClampedArray, Int8Array, Float32Array, Float64Array, DataView, ArrayBuffer, Array, Object,
  Math, Date, JSON, Promise, Error, TypeError, RangeError, Symbol, Map, Set, WeakMap, RegExp, String, Number, Boolean,
  parseInt, parseFloat, isNaN, isFinite, setTimeout, clearTimeout, setInterval, clearInterval,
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
function eq(name, got, want) {
  if (got === want) { pass++; console.log("ok   " + name); }
  else { fail++; console.log("FAIL " + name + "\n  got  " + got + "\n  want " + want); }
}

load("assets/js/vendor/js-sha256.min.js");
load("assets/js/vendor/js-sha512.min.js");
load("assets/js/vendor/js-sha3.min.js");
load("assets/js/vendor/qrcode.js");
load("assets/js/vendor/js-yaml.min.js");
load("assets/js/vendor/diff.min.js");

console.log("globals:", Object.keys(sandbox).filter(k => /sha|qrcode|jsyaml|Diff|sha3/i.test(k)).join(", "));

/* ------------------------------------------------------------------ sha256 */
eq("sha256 abc", sandbox.sha256("abc"), crypto.createHash("sha256").update("abc").digest("hex"));
eq("sha256 empty", sandbox.sha256(""), crypto.createHash("sha256").update("").digest("hex"));
eq("sha256 unicode", sandbox.sha256("héllo — ✓"), crypto.createHash("sha256").update("héllo — ✓").digest("hex"));
if (sandbox.sha224) {
  eq("sha224 abc", sandbox.sha224("abc"), crypto.createHash("sha224").update("abc").digest("hex"));
} else {
  console.log("note: no global sha224");
}

/* ------------------------------------------------------------------ sha512 */
if (sandbox.sha512) {
  eq("sha512 abc", sandbox.sha512("abc"), crypto.createHash("sha512").update("abc").digest("hex"));
  eq("sha512 empty", sandbox.sha512(""), crypto.createHash("sha512").update("").digest("hex"));
  const s384 = sandbox.sha512.create384 ? sandbox.sha512.create384() : null;
  if (s384) eq("sha384 abc", s384.update("abc").hex(), crypto.createHash("sha384").update("abc").digest("hex"));
} else {
  console.log("note: no global sha512");
}

/* -------------------------------------------------------------------- sha3 */
["sha3_224", "sha3_256", "sha3_384", "sha3_512"].forEach(function (k) {
  if (!sandbox[k]) { console.log("note: no global " + k); return; }
  eq(k + " abc", sandbox[k]("abc"), crypto.createHash(k).update("abc").digest("hex"));
  eq(k + " empty", sandbox[k](""), crypto.createHash(k).update("").digest("hex"));
});

/* ------------------------------------------------------------------- qrcode */
if (sandbox.qrcode) {
  const qr = sandbox.qrcode(0, "M");
  qr.addData("https://example.com");
  qr.make();
  eq("qr module count", qr.getModuleCount() > 20, true);
  let dark = 0;
  for (let r = 0; r < qr.getModuleCount(); r++)
    for (let c = 0; c < qr.getModuleCount(); c++)
      if (qr.isDark(r, c)) dark++;
  console.log("ok   qr dark modules:", dark);
} else {
  console.log("note: no global qrcode");
}

/* --------------------------------------------------------------------- yaml */
if (sandbox.jsyaml) {
  const doc = sandbox.jsyaml.load("a: 1\nb:\n  - x\n  - y\n");
  eq("yaml parse", JSON.stringify(doc), JSON.stringify({ a: 1, b: ["x", "y"] }));
  eq("yaml dump", sandbox.jsyaml.dump({ a: 1, b: ["x", "y"] }).trim(), "a: 1\nb:\n  - x\n  - y");
} else {
  console.log("note: no global jsyaml");
}

/* --------------------------------------------------------------------- diff */
if (sandbox.Diff) {
  const parts = sandbox.Diff.diffChars("abc", "abd");
  eq("diff chars count", parts.length > 1, true);
  console.log("ok   diff parts:", JSON.stringify(parts));
} else {
  console.log("note: no global Diff");
}

console.log("\npass " + pass + "  fail " + fail);
process.exit(fail ? 1 : 0);
