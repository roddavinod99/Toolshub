# GitHub-to-Oracle Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Do not use subagents in this repository.

**Goal:** Make a checked push to `main` produce an approved, rollback-capable release on the Oracle VM.

**Architecture:** CI builds and tests `dist/`, then creates production `node_modules` from the same lockfile. The deploy job transfers one artifact to an unprivileged account, stages a versioned release with `public/` and private `server.js`, `package.json`, and `node_modules/`, atomically switches `current`, and restarts/verifies the API. Caddy serves only `current/public`; GitHub's production environment gates the deploy job.

**Tech Stack:** GitHub Actions, Node 26/npm, OpenSSH, Bash, Caddy, systemd.

**Spec:** `docs/superpowers/specs/2026-12-11-github-oracle-deploy-design.md`

## Global Constraints

- `package.json` declares Node >=24; use Node 26 on CI and the VM.
- No keys or checkout beneath `/srv/devstackio/current/public`.
- Private API files and `node_modules/` are readable by the API service but not by Caddy, including during configuration transition.
- No direct public access to port 9876.
- Only an approved `main` push deploys; serialize production deploys.
- Never mutate an active release in place; retain the previous target.
- No production deployment or remote changes without the owner's explicit approval.

## Review Focus

- Missing/incorrect GitHub secrets: fail before modifying `current`.
- Wrong SSH host key: reject the connection rather than disabling verification.
- First deployment without `current`: stage, switch, and verify without assuming a prior target.
- Duplicate or concurrent deploys: do not overwrite an existing SHA release or let an older run replace a newer one, including after a delayed approval.
- Service restart or health-check failure: restore the previous symlink and restart the previous API; keep diagnostic logs.

---

### Task 1: Correct the CI baseline and package contract

**Files:**
- Modify: `.github/workflows/ci.yml`
- Test: `tests/unit/` (add a focused release-workflow contract test)

**Interfaces:**
- Produces: one checked `dist/` and production dependency artifact tied to the checkout SHA.

- [ ] Add a test asserting the CI workflow uses Node 26, audits production dependencies, runs unit and E2E tests, then `npm run package` and `npm run package:check`.
- [ ] Run the focused unit test; observe the current Node 20 and manual file-count check fail it.
- [ ] Update the workflow to use Node 26 and the package checker. Preserve PR validation, and construct the deployment artifact only from the checked `main` push; install production dependencies with `npm ci --omit=dev` after checks. Keep browser-facing files and private runtime files in separate archive paths.
- [ ] Run the focused test and the existing unit suite; check archive contents do not include repository secrets, docs, or `package-lock.json` inside `public/`.

### Task 2: Add a safe versioned release activation procedure

**Files:**
- Create: `deploy/activate.sh`
- Create: `tests/build/activate.test.js` (Linux/Bash integration test)
- Modify: `deploy/Caddyfile`
- Modify: `deploy/devstackio-api.service`

**Interfaces:**
- Consumes: a validated full SHA release ID and an already staged release at `/srv/devstackio/releases/<sha>/` with `public/` and private `server.js`, `package.json`, and `node_modules/`. GitHub transfers this script to a private staging directory, not the public root.
- Produces: atomic `current` switch, API restart/health verification, automatic restoration of the previous target on failure; nonzero exit if deployment did not succeed.

- [ ] Write tests with a temporary release tree and stubbed service/health commands for initial release, existing release, invalid SHA, missing files, repeat invocation, and restart/health failure rollback.
- [ ] Run the tests and confirm the missing script and old Caddy/systemd roots fail as expected.
- [ ] Implement activation with strict shell options, validated SHA/path, immutable target, captured previous symlink, atomic replacement, and rollback trap. Keep all server operations on localhost; permit only a narrowly scoped systemd restart privilege for the deploy account.
- [ ] Point Caddy to `current/public`, keep `/api/*` proxy unchanged, and update the service working directory to `current` with `STATIC_ROOT=current/public`. Verify Node resolves modules from its release directory.
- [ ] Confirm the private dependency directory remains inaccessible to Caddy even if the previous Caddyfile is still active. Provision the new config before switching the first release.
- [ ] Run the integration and unit tests, validate shell syntax and Caddy config where the tools are available.

### Task 3: Wire gated deployment and document operator setup

**Files:**
- Modify: `.github/workflows/ci.yml`
- Modify: `deploy/README.md`
- Test: `tests/unit/` release-workflow test

**Interfaces:**
- Consumes: checked artifact from Task 1 and activation contract from Task 2; `production` environment secrets for the restricted SSH key, host, user, and pinned host key.
- Produces: an environment-gated deployment on `main` only, with visible verification and a documented manual rollback.

- [ ] Add tests that reject deployments from pull requests, stale SHA approvals, unpinned SSH host verification, unconstrained concurrent deploys, non-versioned transfers, and missing post-deploy checks.
- [ ] Run the tests to establish failure without the deploy job.
- [ ] Add a job dependent on successful CI, restricted to push `main`, with `environment: production` and production concurrency. After approval, verify that `main` still points at this SHA. Transfer the checked artifact and activation script to private staging, stage it without overwriting an active release, activate it, then check HTTPS homepage, a representative page, `/api/health`, and `/package-lock.json` returning 404.
- [ ] Rewrite the VM runbook for the private-dependency layout, least-privilege deploy account and narrow restart permission, environment secret names, SSH host-key enrollment, initial provisioning, release approval, failure recovery, and rollback. Explain that Caddy/systemd config changes still require a separate approved operator step.
- [ ] Run workflow-contract tests, `npm run test:unit`, `npm run package && npm run package:check`, and the E2E suite. Inspect the archive paths and confirm the workflow cannot deploy until GitHub/VM setup is performed by the owner.

## Self-review

The test plan covers the five Review Focus cases in Tasks 1-3. The only production actions are explicitly gated by the GitHub environment and not run during local validation. No application tool pages or public API behavior need modification.
