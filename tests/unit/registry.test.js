/* ==========================================================================
   Devstackio Tools — Unit tests: tool registry
   Enterprise-grade: validates the single source of truth for all tools.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadRegistry() {
  const src = fs.readFileSync(
    path.resolve(__dirname, "..", "..", "assets", "js", "registry.js"),
    "utf8"
  );
  const window = {};
  const context = vm.createContext({ window });
  vm.runInContext(src, context);
  return window.TB;
}

const TB = loadRegistry();
const { tools, categories, catMap, byCat } = TB;

test("registry exports tools and categories", (t) => {
  assert.ok(Array.isArray(tools), "tools should be an array");
  assert.ok(Array.isArray(categories), "categories should be an array");
  assert.ok(tools.length > 0, "should have at least one tool");
  assert.ok(categories.length > 0, "should have at least one category");
});

test("every category has required fields", (t) => {
  for (const cat of categories) {
    assert.ok(cat.id, `category missing id: ${JSON.stringify(cat)}`);
    assert.ok(cat.code, `category ${cat.id} missing code`);
    assert.ok(cat.name, `category ${cat.id} missing name`);
    assert.ok(cat.blurb, `category ${cat.id} missing blurb`);
    assert.ok(cat.icon, `category ${cat.id} missing icon`);
    assert.match(cat.id, /^[a-z0-9-]+$/, `category id ${cat.id} is not kebab-case`);
  }
});

test("no duplicate category ids", (t) => {
  const ids = categories.map((c) => c.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.strictEqual(dupes.length, 0, `duplicate category ids: ${dupes.join(", ")}`);
});

test("every tool has required fields", (t) => {
  for (const tool of tools) {
    assert.ok(tool.id, `tool missing id: ${JSON.stringify(tool)}`);
    assert.ok(tool.cat, `tool ${tool.id} missing category`);
    assert.ok(tool.name, `tool ${tool.id} missing name`);
    assert.ok(tool.desc, `tool ${tool.id} missing description`);
    assert.ok(tool.status, `tool ${tool.id} missing status`);
    assert.ok(
      ["live", "wip", "planned"].includes(tool.status),
      `tool ${tool.id} has invalid status: ${tool.status}`
    );
    assert.match(tool.id, /^[a-z0-9-]+$/, `tool id ${tool.id} is not kebab-case`);
    assert.ok(Array.isArray(tool.keys || []), `tool ${tool.id} keys should be an array`);
  }
});

test("no duplicate tool ids", (t) => {
  const ids = tools.map((t) => t.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.strictEqual(dupes.length, 0, `duplicate tool ids: ${dupes.join(", ")}`);
});

test("every tool category exists in categories", (t) => {
  const catIds = new Set(categories.map((c) => c.id));
  for (const tool of tools) {
    assert.ok(
      catIds.has(tool.cat),
      `tool ${tool.id} references unknown category: ${tool.cat}`
    );
  }
});

test("catMap is keyed by category id", (t) => {
  for (const cat of categories) {
    assert.ok(catMap[cat.id], `catMap missing entry for ${cat.id}`);
    assert.strictEqual(catMap[cat.id].id, cat.id);
  }
});

test("every live tool has a script file on disk", (t) => {
  const missing = [];
  for (const tool of tools) {
    if (tool.status !== "live") continue;
    const script = path.resolve(
      __dirname, "..", "..", "assets", "js", "tools", tool.id + ".js"
    );
    if (!fs.existsSync(script)) missing.push(tool.id);
  }
  assert.strictEqual(missing.length, 0, `live tools missing scripts: ${missing.join(", ")}`);
});
