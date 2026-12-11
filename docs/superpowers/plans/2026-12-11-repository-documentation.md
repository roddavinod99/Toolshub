# Repository Documentation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the GitHub-facing documentation and contribution templates this project can support without inventing policies.

**Architecture:** Place discoverable community files in the repository root, templates in `.github/`, and link back to existing operational and website policies. The release allow-list excludes all new Markdown and `.github/` entries.

**Tech Stack:** Markdown, GitHub issue/PR templates, Node.js project commands.

**Spec:** `docs/superpowers/specs/2026-12-11-repository-documentation-design.md`

## Global Constraints

- Private repository; don't promise public access, confidential GitHub reporting, sponsor accounts, or response deadlines.
- Use `contact@devstackio.com` as the already-published contact, but never solicit secrets in issues.
- Do not alter site pages, application code, or the release allow-list.

## Review Focus

- A newcomer should distinguish browser-only tools from API-backed ones.
- A vulnerability reporter should not be instructed to open an ordinary issue.
- A contributor should know whether E2E runs and when to avoid it.
- Template front matter must be discoverable by GitHub.
- Newly added files must not be served from `dist/`.

---

### Task 1: Project entry point

**Files:** Create `README.md`.

- [x] Explain project structure, `npm ci`, `npm run dev`, unit/E2E/package commands and the existing deployment runbook.
- [x] Include license and cross-links to the other community files; avoid unverifiable production-status claims.
- [x] Check every command against `package.json` and every local link against disk.

### Task 2: Participation and reporting

**Files:** Create `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`, `ACCESSIBILITY.md`.

- [x] Document issue/PR workflow, accessibility expectations and troubleshooting.
- [x] Route security and conduct concerns to the existing contact without disclosing them in an issue.
- [x] Check wording against existing `contact.html`, `accessibility.html`, `LICENSE` and `AGENTS.md`.

### Task 3: GitHub templates and validation

**Files:** Create `.github/ISSUE_TEMPLATE/bug_report.md`, `.github/ISSUE_TEMPLATE/feature_request.md`, `.github/PULL_REQUEST_TEMPLATE.md`.

- [x] Add GitHub-required issue-template front matter and prompts with no unsupported labels.
- [x] Validate local links, front matter, `git diff --check`, unit tests, packaging, and absence of new files from `dist/`.
