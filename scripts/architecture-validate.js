/* ==========================================================================
   DevstackIO Tools — Architecture validation script
   Machine-enforceable architecture rules for the codebase.

   Runs as a baseline + ratchet: reports ALL violations (existing and new)
   but only fails (exit code 1) on violations that are NOT in the baseline
   file. This prevents new violations without silently hiding existing ones.

   Usage:
     node scripts/architecture-validate.js           # check (baseline-aware)
     node scripts/architecture-validate.js --baseline # write/update baseline

   Output: violations listed with file paths, line numbers, and remediation
   guidance. Baseline stored in .architecture-baseline.json.
   ========================================================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const BASELINE_PATH = path.join(ROOT, ".architecture-baseline.json");

/* ------------------------------------------------------------------ rules */

const RULES = [
  {
    id: "no-secrets-in-client-bundles",
    title: "Secrets must never appear in client-side bundles",
    description:
      "API keys, secrets, tokens and passwords must not be hardcoded in " +
      "assets/js/. Use /api/* proxy routes instead so no key is shipped " +
      "to the browser.",
    remediation:
      "Move the secret to server.js as an /api/* route and call it from " +
      "the frontend via fetch(). Never write apiKey, secret, token or " +
      "password values into a client-side JS file.",
    check() {
      const violations = [];
      const jsFiles = findFiles(ROOT, "assets/js", [".js"]);
      const secretPattern = /(api[_-]?key|secret|token|password|apikey)\s*[:=]\s*["'][^"']{4,}["']/i;
      for (const file of jsFiles) {
        const rel = path.relative(ROOT, file);
        const content = fs.readFileSync(file, "utf8");
        const lines = content.split("\n");
        for (let i = 0; i < lines.length; i++) {
          if (secretPattern.test(lines[i])) {
            violations.push({
              file: rel,
              line: i + 1,
              rule: this.id,
              message: `Possible hardcoded secret on line ${i + 1}`,
              remediation: this.remediation,
            });
          }
        }
      }
      return violations;
    },
  },
  {
    id: "no-circular-dependencies",
    title: "Circular dependencies are prohibited",
    description:
      "No module may be part of a circular import relationship. Circular " +
      "dependencies break modularity and make independent maintenance impossible.",
    remediation:
      "Use dependency inversion or extract the shared code into a third " +
      "module that both depend on. Check the dependency graph with " +
      "'npm run dep-cruise'.",
    check() {
      const violations = [];
      const { execSync } = require("node:child_process");
      try {
        const result = execSync(
          `npx dependency-cruiser --config .dependency-cruiser.js assets/js server.js scripts tests`,
          { cwd: ROOT, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 }
        );
        /* dependency-cruiser exits 0 on success, non-zero on violations.
           Its output lists each violation with file and line. */
      } catch (err) {
        const output = err.stdout || err.stderr || String(err);
        const lines = output.split("\n");
        for (const line of lines) {
          const match = line.match(/^(.*?)\((\d+):(\d+)\)/);
          if (match) {
            violations.push({
              file: match[1],
              line: Number(match[2]),
              column: Number(match[3]),
              rule: this.id,
              message: line.trim(),
              remediation: this.remediation,
            });
          } else if (line.includes("circular") && line.trim()) {
            violations.push({
              file: "unknown",
              line: 0,
              rule: this.id,
              message: line.trim(),
              remediation: this.remediation,
            });
          }
        }
      }
      return violations;
    },
  },
  {
    id: "no-frontend-imports-server",
    title: "Frontend modules must not import server-only modules",
    description:
      "Code in assets/js/ must not import from server.js. Server-only code " +
      "stays on the server; the browser talks through /api/* proxy routes.",
    remediation:
      "Replace any direct server.js import with a call to an /api/* " +
      "endpoint exposed by server.js.",
    check() {
      const violations = [];
      const jsFiles = findFiles(ROOT, "assets/js", [".js"]);
      for (const file of jsFiles) {
        const rel = path.relative(ROOT, file);
        const content = fs.readFileSync(file, "utf8");
        const lines = content.split("\n");
        for (let i = 0; i < lines.length; i++) {
          if (
            /require\(["']\.\.\/.*\/server\.js["']\)/.test(lines[i]) ||
            /require\(["']\.\.\/\.\.\/server\.js["']\)/.test(lines[i]) ||
            /from ["']\.\.\/.*\/server\.js["']/.test(lines[i]) ||
            /import.*["']\.\.\/.*\/server\.js["']/.test(lines[i])
          ) {
            violations.push({
              file: rel,
              line: i + 1,
              rule: this.id,
              message: `Frontend file imports server-only module on line ${i + 1}`,
              remediation: this.remediation,
            });
          }
        }
      }
      return violations;
    },
  },
  {
    id: "no-tool-imports-another-tool",
    title: "Individual tools must remain independently maintainable",
    description:
      "A tool script in assets/js/tools/ must not import another tool " +
      "script. Each tool stands alone and can be removed or replaced " +
      "without affecting any other tool.",
    remediation:
      "Move shared code into assets/js/lib/ (a shared utility) and have " +
      "both tools import from there instead of from each other.",
    check() {
      const violations = [];
      const jsFiles = findFiles(ROOT, "assets/js/tools", [".js"]);
      for (const file of jsFiles) {
        const rel = path.relative(ROOT, file);
        const content = fs.readFileSync(file, "utf8");
        const lines = content.split("\n");
        for (let i = 0; i < lines.length; i++) {
          if (/from ["']\.\/[\w-]+\.js["']/.test(lines[i]) || /require\(["']\.\/[\w-]+\.js["']\)/.test(lines[i])) {
            violations.push({
              file: rel,
              line: i + 1,
              rule: this.id,
              message: `Tool imports another tool on line ${i + 1}`,
              remediation: this.remediation,
            });
          }
        }
      }
      return violations;
    },
  },
];

/* ------------------------------------------------------------------ helpers */

function findFiles(root, dir, exts) {
  const out = [];
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return out;
  function walk(d) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (exts.some((e) => entry.name.endsWith(e))) out.push(p);
    }
  }
  walk(full);
  return out;
}

function loadBaseline() {
  try {
    return JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8"));
  } catch (_e) {
    return null;
  }
}

function saveBaseline(violations) {
  fs.writeFileSync(
    BASELINE_PATH,
    JSON.stringify(
      { generatedAt: new Date().toISOString(), violations },
      null,
      2
    )
  );
}

function violationKey(v) {
  return `${v.file}:${v.line}:${v.rule}`;
}

/* ------------------------------------------------------------------ main */

function main() {
  const writeBaseline = process.argv.includes("--baseline");

  let allViolations = [];
  for (const rule of RULES) {
    try {
      const found = rule.check.call(rule);
      allViolations = allViolations.concat(found);
    } catch (err) {
      console.error(`Rule ${rule.id} failed: ${err.message}`);
    }
  }

  const baseline = loadBaseline();
  const baselineSet = baseline ? new Set(baseline.violations.map(violationKey)) : null;

  const newViolations = [];
  const existingViolations = [];

  for (const v of allViolations) {
    const key = violationKey(v);
    if (baselineSet && baselineSet.has(key)) {
      existingViolations.push(v);
    } else {
      newViolations.push(v);
    }
  }

  if (writeBaseline) {
    saveBaseline(allViolations);
    console.log(
      `Architecture baseline written: ${allViolations.length} violation(s) recorded to ${BASELINE_PATH}`
    );
    return 0;
  }

  /* Report */
  let exitCode = 0;

  if (existingViolations.length > 0) {
    console.log(
      `Existing violations (baseline, not blocking): ${existingViolations.length}`
    );
    for (const v of existingViolations) {
      console.log(
        `  [BASELINE] ${v.file}:${v.line} — ${v.message} (${v.rule})`
      );
    }
  }

  if (newViolations.length > 0) {
    exitCode = 1;
    console.log(
      `\nNEW architecture violations (blocking): ${newViolations.length}`
    );
    for (const v of newViolations) {
      console.log(
        `  ${v.file}:${v.line} — ${v.message}\n    Rule: ${v.rule}\n    Fix: ${v.remediation}`
      );
    }
  }

  if (allViolations.length === 0) {
    console.log("No architecture violations found.");
  } else if (newViolations.length === 0) {
    console.log(
      `\nAll ${allViolations.length} violation(s) are in the baseline. No new violations.`
    );
  }

  return exitCode;
}

process.exit(main());
