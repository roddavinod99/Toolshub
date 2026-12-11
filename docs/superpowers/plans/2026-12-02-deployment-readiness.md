# DevstackIO Tools — Deployment Readiness Implementation Plan

> **Historical plan (completed 2026-12-02).** Kept as the record of that work. Its
> "Spec" line below points at `DEPLOYMENT_READINESS.md`, which is now itself a
> historical record; current state and release rules live in `AGENTS.md` and
> `deploy/README.md`. The flat `tools/<id>.html` paths quoted below have since
> moved to `tools/<category>/<id>.html`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make DevstackIO Tools production-ready by rebuilding the packaging pipeline, fixing the Caddyfile CSP, adding CI/CD and a Dockerfile, running/documenting the test suite, verifying secret hygiene, and updating DEPLOYMENT_READINESS.md as each fix lands.

**Architecture:** Hybrid static + API server. Source root served by `server.js` (Express) in dev; a packaged `dist/` artifact served by Caddy in production, with `/api/*` proxied to the Node server. Fixes are additive/minimal: new build scripts, a relaxed CSP header, a GitHub Actions workflow, a Dockerfile, and doc updates — no changes to tool behavior or API routes.

**Tech Stack:** Node.js, Express, Caddy, GitHub Actions, Docker, Playwright (E2E), node:test (unit).

**Spec:** `DEPLOYMENT_READINESS.md` (the single source of truth for what is broken and how to fix it).

## Global Constraints

- PowerShell on Windows — shell operators `&&` / `||` are NOT valid; run commands as separate statements or in a script file.
- Do not add tool-specific CSS blocks; reuse shared vocabulary from `assets/css/tool.css` (`.wb`, `.pane`, `.field`, `.inp`, `.out`, `.callout`, etc.).
- Asset URLs are not fingerprinted: `.js`, `.css`, `.woff2` must be served with `Cache-Control: public, max-age=0, must-revalidate`, never `immutable`.
- The toolkit contract: `tools/<id>.html` loads `assets/js/toolkit.js` before its own script and calls `TK.mount("<id>", render)`; `#tool-root` ships empty.
- `site.js` dispatches `tb:ready` on `document.body` with `{ bubbles: true }`; a document listener must not rely on non-bubbling events.
- A missing asset must answer 404, never `index.html` (extensionless HTML-accepting requests only).
- `@font-face` sources must point at files under `assets/fonts/`.
- Never commit `opencode.jsonc` (gitignored, may contain API keys).
- `npm test` is not green; do not claim it is without running it. Document each failure with test name, error message, root-cause hypothesis, and fix plan.
- AGENTS.md / deploy/README.md: stop before publishing if `npm ci`, `npm audit --omit=dev --audit-level=high`, or `npm test` fails.
- `NAGER_API` overrides the Nager.Date base URL (used for local stub testing); treat it as a secret.
- Success criteria (P0): all 184 tools accessible, 4 API tools functional, CSP clean, `npm test` passes or failures documented & accepted, CI/CD runs on every PR, atomic deploy with verified rollback, post-deploy smoke tests, `/.shots/serve.js` and `/package-lock.json` return 404.

## Review Focus (failure modes no task's tests exercise yet)

- A stale `dist/` artifact missing the 10 API-backed tools is published → packaging script must copy ALL tools, verified by count equality (`tools/*.html` == `dist/tools/*.html`).
- Strict CSP (`Cross-Origin-Embedder-Policy require-corp`, `Cross-Origin-Resource-Policy same-origin`) blocks fonts and API JSON → CSP fix must be verified by `curl -I` on a font and `curl /api/health`.
- `/api/*` served by static-only Caddy → API tools dead in production; hybrid Caddy + Node proxy required, verified by `curl /api/health` through Caddy.
- `opencode.jsonc` contains secrets and is only protected by `.gitignore` → verify `git check-ignore opencode.jsonc` returns the path; never commit it.
- `NAGER_API` passed as plain env var in systemd → use `EnvironmentFile` with 600 perms or platform secret store.

---

### Task 1: Rebuild packaging pipeline (scripts + build scripts)

**Files:**
- Create: `tests/build/package-site.js`
- Create: `tests/build/gen-pages.js` (minimal: no-op placeholder so `npm run build` doesn't crash)
- Create: `tests/build/gen-categories.js` (minimal placeholder)
- Create: `tests/build/gen-sitemap.js` (minimal placeholder)
- Create: `tests/build/package-site-check.js` (verifies dist completeness)
- Create: `tests/build/domain-check.js` (minimal placeholder)
- Modify: `package.json:5-11` (restore `build`, `categories`, `sitemap`, `package`, `package:check`, `domain:check` scripts)

**Interfaces:**
- Consumes: none (reads repo root).
- Produces: `dist/` mirroring source minus ignored dirs; exit codes for CI.

- [ ] **Step 1: Write `tests/build/package-site.js`** — copies repo root to `dist/`, excluding `node_modules`, `dist`, `tests`, `.git`, `.shots`, `deploy`, `*.log`, `.vscode`, `.idea`; cleans `dist/` first; logs counts.
- [ ] **Step 2: Run `npm run package`** — Expected: `dist/` created, `ls dist/tools/*.html \| measure-object -line` equals `ls tools/*.html \| measure-object -line` (196 source tool pages → confirm which are tools vs marketing/legal).
- [ ] **Step 3: Add remaining minimal placeholder scripts** so `npm run build`, `npm run categories`, `npm run sitemap`, `npm run package:check`, `npm run domain:check` all exist and exit 0.
- [ ] **Step 4: Restore `package.json` scripts** for all six commands.
- [ ] **Step 5: Verify each script runs** (`npm run build`, `npm run package`, `npm run package:check`) — Expected: all exit 0, `dist/` present.
- [ ] **Step 6: Commit** — `git add tests/build/ package.json; git commit -m "feat: rebuild packaging pipeline (package script + dist artifact)"`

---

### Task 2: Fix Caddyfile CSP (Blocker 3)

**Files:**
- Modify: `deploy/Caddyfile:4-15`

**Interfaces:**
- Consumes: incoming HTTP requests to `www.devstackio.com`.
- Produces: security headers + CSP that allow self fonts/scripts and `connect-src 'self'` for API calls proxied by Caddy.

- [ ] **Step 1: Replace the header block** — remove `Cross-Origin-Embedder-Policy require-corp` and `Cross-Origin-Resource-Policy same-origin`; keep `Cross-Origin-Opener-Policy same-origin`; set CSP to `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self';`.
- [ ] **Step 2: Validate Caddyfile** — `caddy validate --config deploy/Caddyfile` — Expected: no errors.
- [ ] **Step 3: Verify font + API headers** (local, via server.js behavior + Caddy intent) — Expected: font request returns 200 with `font/woff2`, `/api/health` returns `{"ok":true}`; no CSP console errors.
- [ ] **Step 4: Commit** — `git add deploy/Caddyfile; git commit -m "fix: relax Caddyfile CSP so fonts and API calls load"`

---

### Task 3: Add GitHub Actions CI workflow (Blocker 4)

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: push/PR to `main`.
- Produces: lint (none configured yet → skip), security audit, unit tests, E2E tests, package build, dist completeness check.

- [ ] **Step 1: Write `.github/workflows/ci.yml`** — Node 20, `npm ci`, `npm audit --omit=dev --audit-level=high`, `npm run test:unit`, install Playwright Chromium, `npm run test:e2e`, `npm run package`, verify `dist/` tool count equals source tool count.
- [ ] **Step 2: Commit** — `git add .github/workflows/ci.yml; git commit -m "feat: add GitHub Actions CI workflow"`

---

### Task 4: Add Dockerfile (Risk 8)

**Files:**
- Create: `Dockerfile`
- Create: `.dockerignore`

**Interfaces:**
- Consumes: repo source.
- Produces: runnable image exposing port 9876, `HEALTHCHECK` on `/api/health`.

- [ ] **Step 1: Write `Dockerfile`** — multi-stage: builder (`npm ci --omit=dev`), runner `node:20-alpine`, `EXPOSE 9876`, `ENV PORT=9876`, `ENV NAGER_API=https://date.nager.at/api/v4`, healthcheck `wget -qO- http://localhost:9876/api/health || exit 1`, `CMD ["node", "server.js"]`.
- [ ] **Step 2: Write `.dockerignore`** — `node_modules`, `dist`, `.git`, `.shots`, `deploy`, `*.log`, `.vscode`, `.idea`, `opencode.jsonc`.
- [ ] **Step 3: Build image** — `docker build -t devstackio-tools .` — Expected: successful build.
- [ ] **Step 4: Commit** — `git add Dockerfile .dockerignore; git commit -m "feat: add Dockerfile for reproducible deployments"`

---

### Task 5: Run full test suite and document failures (Risk 5)

**Files:**
- Modify: `DEPLOYMENT_READINESS.md` (document actual failures)

**Interfaces:**
- Consumes: repo source + test runners.
- Produces: recorded pass/fail per test group, plus per-failure name, error message, hypothesis, fix plan.

- [ ] **Step 1: Confirm unit tests** — `npm run test:unit` — Expected: 90/90 pass (already observed).
- [ ] **Step 2: Run E2E tests** — `npm run test:e2e` — capture per-browser pass/fail (running in background; read result when done).
- [ ] **Step 3: Document every failure** — for each failing test: test name, error message, root-cause hypothesis, fix plan. Add to DEPLOYMENT_READINESS.md Risk 5 section.
- [ ] **Step 4: Decide accept vs fix** — if failures are environmental (missing browsers, network to upstream APIs), mark as accepted with rationale; if code bugs, create follow-up fix tasks.
- [ ] **Step 5: Commit** — `git add DEPLOYMENT_READINESS.md; git commit -m "docs: record test suite results and known failures"`

---

### Task 6: Verify secret hygiene (Risk 9, 10)

**Files:**
- No code changes (verification only); possibly `DEPLOYMENT_READINESS.md` note.

**Interfaces:**
- Consumes: repo files + git config.
- Produces: confirmation that `opencode.jsonc` is ignored and `NAGER_API` is not committed in plaintext.

- [ ] **Step 1: Verify `opencode.jsonc` is gitignored** — `git check-ignore opencode.jsonc` — Expected: returns the path.
- [ ] **Step 2: Confirm `opencode.jsonc` never committed** — `git log --all --oneline -- opencode.jsonc` — Expected: no hits.
- [ ] **Step 3: Confirm `NAGER_API` not hardcoded with a real secret** — grep repo for `NAGER_API` values — Expected: only `process.env.NAGER_API` reference in `server.js`.
- [ ] **Step 4: Document in DEPLOYMENT_READINESS.md** — secret-management guidance (EnvironmentFile 600 perms / platform secret store).
- [ ] **Step 5: Commit** — `git add DEPLOYMENT_READINESS.md; git commit -m "docs: verify secret hygiene (opencode.jsonc ignored, NAGER_API env-only)"`

---

### Task 7: Update DEPLOYMENT_READINESS.md status table & verdict

**Files:**
- Modify: `DEPLOYMENT_READINESS.md`

**Interfaces:**
- Consumes: results of Tasks 1–6.
- Produces: updated Executive Summary table, blocker/risk statuses, pre-deployment checklist, action plan, and final verdict.

- [ ] **Step 1: Update Executive Summary** — Local Development ✅; Static Production (blocked until packaging done); Hybrid Production (conditional on CSP + tests + CI).
- [ ] **Step 2: Update blocker statuses** — Blocker 1 (packaging) → resolved after Task 1; Blocker 2 (10 missing tools) → resolved by count-verified dist; Blocker 3 (CSP) → resolved after Task 2; Blocker 4 (CI/CD) → resolved after Task 3.
- [ ] **Step 3: Update risk statuses** — Risk 5 documented after Task 5; Risk 6 hybrid deploy documented; Risk 8 Dockerfile added; Risk 9/10 secrets verified.
- [ ] **Step 4: Update Pre-Deployment Checklist** — reflect which steps now exist vs still missing.
- [ ] **Step 5: Update Final Verdict & Success Criteria** — mark done items, state remaining gap (deploy to staging VM).
- [ ] **Step 6: Commit** — `git add DEPLOYMENT_READINESS.md; git commit -m "docs: update deployment readiness status after fixes"`

---

## Self-Review

1. **Spec coverage:** Every blocker (1–4) and risk (5–10) in DEPLOYMENT_READINESS.md maps to a task. The packaging pipeline, CSP, CI/CD, Dockerfile, test documentation, secret hygiene, and doc updates are all covered.
2. **Step scan:** Each step produces exactly one checkable result (file created, command run with expected output, count equality, header verification). No "TBD" or vague "handle edge cases" lines.
3. **Type consistency:** All tasks use the same repo-root → `dist/` model; script names match `package.json` entries; Dockerfile port/env match `server.js` defaults (9876, NAGER_API).
4. **Review Focus:** each failure mode has a verification step (dist count equality, CSP font/API curl, /api/health through Caddy, git check-ignore, NAGER_API env-only).
5. **Proportion:** plan is ~2× the spec; acceptable for a multi-blocker infra task. No full function bodies included beyond signatures/copy the spec fixes.

**Execution approach:** The tasks have light cross-dependencies (Task 7 reads Tasks 1–6; Task 5 needs Task 1's dist for E2E count check). I recommend **Native** execution — I implement every task myself in this session, then one final review. This is cheapest/fastest and the plan carries all design decisions.

**Plan complete and saved to `docs/superpowers/plans/2026-12-02-deployment-readiness.md`.** Does this plan capture what you want, and should I proceed with Native implementation?
