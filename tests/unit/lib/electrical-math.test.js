/* ==========================================================================
   Devstackio Tools — Unit tests: electrical maths library (TEM)
   Ohm's law and the power law: any two of V, I, R, P determine the other
   two. Also SI prefix formatting and the decibel conversions.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadElectrical() {
  const src = fs.readFileSync(
    path.resolve(__dirname, "..", "..", "..", "assets", "js", "lib", "electrical-math.js"),
    "utf8"
  );
  const window = {};
  const context = vm.createContext({ window });
  vm.runInContext(src, context);
  return context.window.TEM;
}

const TEM = loadElectrical();

/* The library runs in its own VM context, so its objects have a different
   Object.prototype and deepStrictEqual would fail on the prototype alone.
   Compare the two fields that carry the contract instead. */
function refusal(result) {
  assert.strictEqual(result.ok, false, "expected a refusal");
  return result.reason;
}

function close(actual, expected, eps) {
  assert.ok(
    Math.abs(actual - expected) <= (eps == null ? 1e-9 : eps),
    `expected ${expected}, got ${actual}`
  );
}

/* ------------------------------------------------------------ Ohm's law */

test("voltage and current give resistance and power", () => {
  const r = TEM.solve({ v: 12, i: 2 });
  assert.strictEqual(r.ok, true);
  close(r.values.r, 6);
  close(r.values.p, 24);
  assert.strictEqual(r.via, "v,i");
});

test("voltage and resistance give current and power", () => {
  const r = TEM.solve({ v: 12, r: 6 });
  close(r.values.i, 2);
  close(r.values.p, 24);
});

test("voltage and power give current and resistance", () => {
  const r = TEM.solve({ v: 12, p: 24 });
  close(r.values.i, 2);
  close(r.values.r, 6);
});

test("current and resistance give voltage and power", () => {
  const r = TEM.solve({ i: 2, r: 6 });
  close(r.values.v, 12);
  close(r.values.p, 24);
});

test("current and power give voltage and resistance", () => {
  const r = TEM.solve({ i: 2, p: 24 });
  close(r.values.v, 12);
  close(r.values.r, 6);
});

test("resistance and power give voltage and current", () => {
  const r = TEM.solve({ r: 6, p: 24 });
  close(r.values.v, 12);
  close(r.values.i, 2);
});

test("mains example keeps its precision", () => {
  const r = TEM.solve({ v: 230, r: 1000 });
  close(r.values.i, 0.23);
  close(r.values.p, 52.9);
});

test("every pair is internally consistent", () => {
  const pairs = [
    { v: 9, i: 0.5 },
    { v: 9, r: 18 },
    { v: 9, p: 4.5 },
    { i: 0.5, r: 18 },
    { i: 0.5, p: 4.5 },
    { r: 18, p: 4.5 }
  ];
  for (const pair of pairs) {
    const out = TEM.solve(pair);
    assert.strictEqual(out.ok, true, JSON.stringify(pair));
    close(out.values.v, 9, 1e-9);
    close(out.values.i, 0.5, 1e-9);
    close(out.values.r, 18, 1e-9);
    close(out.values.p, 4.5, 1e-9);
  }
});

test("one value is not enough", () => {
  assert.strictEqual(refusal(TEM.solve({ v: 12 })), "need_two");
});

test("three values are ambiguous", () => {
  assert.strictEqual(refusal(TEM.solve({ v: 12, i: 2, r: 6 })), "too_many");
});

test("zero and negative values are rejected with a named reason", () => {
  assert.strictEqual(refusal(TEM.solve({ v: 0, i: 0 })), "non_positive");
  assert.strictEqual(refusal(TEM.solve({ v: -12, i: 2 })), "non_positive");
});

test("non-numeric input is rejected", () => {
  assert.strictEqual(refusal(TEM.solve({ v: "12", i: 2 })), "not_finite");
  assert.strictEqual(refusal(TEM.solve({ v: NaN, i: 2 })), "not_finite");
});

/* -------------------------------------------------------- SI prefixes */

test("engineering format picks a prefix a reader can use", () => {
  assert.strictEqual(TEM.eng(0.012, "A"), "12 mA");
  assert.strictEqual(TEM.eng(1e-9, "F"), "1 nF");
  assert.strictEqual(TEM.eng(1234567, "W"), "1.235 MW");
  assert.strictEqual(TEM.eng(0, "Ω"), "0 Ω");
  assert.strictEqual(TEM.eng(6, "Ω"), "6 Ω");
  assert.strictEqual(TEM.eng(0.0000001, "V"), "100 nV");
});

test("engineering format keeps four significant digits at most", () => {
  assert.strictEqual(TEM.eng(1.23456789, "A"), "1.235 A");
  assert.strictEqual(TEM.eng(99.99999, "W"), "100 W");
});

/* ------------------------------------------------------------ decibels */

test("dBm and watts convert both ways", () => {
  close(TEM.wattsFromDbm(0), 0.001);
  close(TEM.wattsFromDbm(30), 1);
  close(TEM.dbmFromWatts(1), 30);
  close(TEM.dbmFromWatts(0.001), 0);
});

test("power and voltage ratios convert to decibels", () => {
  close(TEM.dbFromRatio(100), 20);
  close(TEM.ratioFromDb(20), 100);
  close(TEM.dbVoltageFromRatio(2), 6.020599913, 1e-6);
});

test("decibel helpers reject values outside their domain", () => {
  assert.strictEqual(TEM.wattsFromDbm(-Infinity), 0);
  assert.strictEqual(TEM.dbFromRatio(0), null);
  assert.strictEqual(TEM.dbVoltageFromRatio(-1), null);
});
