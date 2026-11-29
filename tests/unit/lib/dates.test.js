/* ==========================================================================
   Devstackio Tools — Unit tests: dates library (TDA)
   Enterprise-grade: deterministic, dependency-free, runs under Node.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

/* Load dates.js into an isolated context with a minimal window shim.
   The script assigns window.TDA = TDA at the end; we strip that and
   capture TDA from the context instead. */
function loadDates() {
  const src = fs.readFileSync(
    path.resolve(__dirname, "..", "..", "..", "assets", "js", "lib", "dates.js"),
    "utf8"
  );
  const window = {};
  const context = vm.createContext({ window });
  vm.runInContext(src, context);
  return context.window.TDA;
}

const TDA = loadDates();

test("dates.TDA is exported with core functions", (t) => {
  assert.ok(TDA, "TDA should be defined");
  assert.strictEqual(typeof TDA.iso, "function", "TDA.iso should be a function");
  assert.strictEqual(typeof TDA.parse, "function", "TDA.parse should be a function");
  assert.strictEqual(typeof TDA.addDays, "function", "TDA.addDays should be a function");
  assert.strictEqual(typeof TDA.daysBetween, "function", "TDA.daysBetween should be a function");
});

test("dates.isLeap recognises leap years", (t) => {
  assert.strictEqual(TDA.isLeap(2024), true);
  assert.strictEqual(TDA.isLeap(2000), true);
  assert.strictEqual(TDA.isLeap(1900), false);
  assert.strictEqual(TDA.isLeap(2023), false);
});

test("dates.daysInMonth returns correct counts", (t) => {
  assert.strictEqual(TDA.daysInMonth(2024, 0), 31);  // January
  assert.strictEqual(TDA.daysInMonth(2024, 1), 29);  // February leap
  assert.strictEqual(TDA.daysInMonth(2023, 1), 28);  // February non-leap
  assert.strictEqual(TDA.daysInMonth(2024, 3), 30);  // April
  assert.strictEqual(TDA.daysInMonth(2024, 11), 31); // December
});

test("dates.iso formats YYYY-MM-DD", (t) => {
  const d = new Date(2024, 2, 9); // March 9, 2024
  assert.strictEqual(TDA.iso(d), "2024-03-09");
});

test("dates.us formats MM/DD/YYYY", (t) => {
  const d = new Date(2024, 2, 9);
  assert.strictEqual(TDA.us(d), "03/09/2024");
});

test("dates.long formats full date", (t) => {
  const d = new Date(2024, 2, 9); // Saturday
  assert.strictEqual(TDA.long(d), "Saturday, March 9, 2024");
});

function isDate(d) {
  return d !== null && typeof d === "object" && typeof d.getTime === "function";
}

test("dates.parse handles ISO date strings", (t) => {
  const d = TDA.parse("2024-03-09");
  assert.ok(isDate(d), "parse should return a Date");
  assert.strictEqual(TDA.iso(d), "2024-03-09");
});

test("dates.parse handles MM/DD/YYYY", (t) => {
  const d = TDA.parse("03/09/2024");
  assert.ok(isDate(d));
  assert.strictEqual(TDA.iso(d), "2024-03-09");
});

test("dates.parse handles 'now' and 'today'", (t) => {
  const now = TDA.parse("now");
  const today = TDA.parse("today");
  assert.ok(isDate(now));
  assert.ok(isDate(today));
  assert.strictEqual(TDA.iso(now), TDA.iso(today));
});

test("dates.parse returns null for invalid input", (t) => {
  assert.strictEqual(TDA.parse(null), null);
  assert.strictEqual(TDA.parse(""), null);
  assert.strictEqual(TDA.parse("not-a-date"), null);
});

test("dates.addDays shifts date forward", (t) => {
  const d = new Date(2024, 2, 9); // March 9
  const shifted = TDA.addDays(d, 7);
  assert.strictEqual(TDA.iso(shifted), "2024-03-16");
});

test("dates.addDays shifts date backward", (t) => {
  const d = new Date(2024, 2, 9);
  const shifted = TDA.addDays(d, -7);
  assert.strictEqual(TDA.iso(shifted), "2024-03-02");
});

test("dates.daysBetween returns whole days", (t) => {
  const a = new Date(2024, 2, 1);
  const b = new Date(2024, 2, 10);
  assert.strictEqual(TDA.daysBetween(a, b), 9);
  assert.strictEqual(TDA.daysBetween(b, a), -9);
});

test("dates.calendarDiff returns years months days", (t) => {
  const from = new Date(2023, 0, 15);
  const to = new Date(2024, 2, 10);
  const diff = TDA.calendarDiff(from, to);
  // Jan 15, 2023 + 1 year + 1 month + 24 days = Mar 10, 2024
  assert.strictEqual(diff.years, 1);
  assert.strictEqual(diff.months, 1);
  assert.strictEqual(diff.days, 24);
});

test("dates.businessDays excludes weekends", (t) => {
  const friday = new Date(2024, 2, 8); // Friday
  const monday = new Date(2024, 2, 11); // Monday
  // Counts both weekdays (Fri + Mon) = 2, skips Sat/Sun
  assert.strictEqual(TDA.businessDays(friday, monday), 2);
  // Friday to following Friday inclusive = 6 business days (Fri, Mon-Fri)
  const nextFriday = new Date(2024, 2, 15);
  assert.strictEqual(TDA.businessDays(friday, nextFriday), 6);
});

test("dates.isoWeek returns ISO week number", (t) => {
  const d = new Date(2024, 2, 9); // March 9, 2024 — week 10
  const week = TDA.isoWeek(d);
  assert.ok(typeof week.week === "number");
  assert.ok(typeof week.year === "number");
  assert.strictEqual(week.year, 2024);
});

test("dates.dayOfYear returns day number", (t) => {
  const jan1 = new Date(2024, 0, 1);
  assert.strictEqual(TDA.dayOfYear(jan1), 1);
  const dec31 = new Date(2024, 11, 31);
  assert.strictEqual(TDA.dayOfYear(dec31), 366); // leap year
});

test("dates.monthGrid returns correct cell count", (t) => {
  const grid = TDA.monthGrid(2024, 2); // March starts on Friday: 4 blanks + 31 days = 35
  assert.strictEqual(grid.length, 35);
  assert.ok(grid.every((cell) => cell === null || typeof cell.getTime === "function"));
  // January 2024 starts on Monday: 31 days + 4 trailing blanks = 35 (5 weeks exactly)
  const jan = TDA.monthGrid(2024, 0);
  assert.strictEqual(jan.length, 35);
});

test("dates.readingTime estimates words per minute", (t) => {
  const text = "word ".repeat(225); // ~225 words = 1 minute
  const rt = TDA.readingTime(text);
  assert.strictEqual(rt.words, 225);
  assert.ok(rt.minutes > 0);
  assert.ok(rt.seconds > 0);
});

test("dates.epochSeconds returns Unix seconds", (t) => {
  const d = new Date("2024-01-01T00:00:00Z");
  const secs = TDA.epochSeconds(d);
  assert.strictEqual(typeof secs, "number");
  assert.ok(secs > 1700000000);
});

test("dates.relative formats relative time", (t) => {
  const now = new Date();
  const future = new Date(now.getTime() + 3600 * 1000); // 1 hour
  const result = TDA.relative(future, now);
  assert.ok(result.includes("hour") || result.includes("minute"));
});

test("dates does not mutate input dates", (t) => {
  const d = new Date(2024, 2, 9);
  const before = d.getTime();
  TDA.addDays(d, 5);
  assert.strictEqual(d.getTime(), before, "input date must not be mutated");
});
