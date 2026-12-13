"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const config = require("../e2e/playwright.config.js");

test("the E2E test budget applies to the whole test, including teardown", () => {
  assert.equal(config.timeout, 60_000);
  assert.equal(Object.hasOwn(config.use, "timeout"), false);
});
