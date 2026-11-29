# Pre-launch Legal and Privacy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship accurate pre-launch legal pages and a tested analytics choice without enabling advertising.

**Architecture:** Repair the shared consent/analytics boundary first, then align the notices with observed behavior. Keep existing URLs and generator templates; make future advertising a separately reviewed launch gate.

**Tech Stack:** Static HTML, ES5-style browser JavaScript, Node.js scripts, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-prelaunch-legal-design.md`

## Global Constraints

- The site is not live; no ad network, production hosting configuration, access-log retention or transfer mechanism is confirmed.
- No ad SDK, ad seller record, or advertising consent checkbox before selecting and integrating an ad network.
- Do not claim worldwide compliance or Google-certified CMP status.
- Preserve all existing legal URLs; do not overwrite unrelated dirty working-tree changes.
- Research citations and unknown launch facts stay in the design and launch checklist, not as unsupported claims in public copy.

## Review Focus

- Registry replaces `window.TB` after head scripts: consent state and footer control remain usable after boot (Task 1).
- Stored malformed or expired consent: do not load analytics, show a real choice (Task 1).
- GPC with stored prior opt-in: honor the opt-out before any GA4 request (Task 1).
- Withdrawal after GA4 has loaded: stop subsequent measurement and document limitations of cookies already set (Task 1).
- Regenerated tool/category pages: preserve consent-before-analytics order and don't introduce duplicate tags (Task 2).

---

### Task 1: Stable analytics choice

**Files:**
- Modify: `assets/js/consent.js`, `assets/js/analytics.js`, `assets/js/site.js`, `assets/css/base.css`
- Test: `.shots/analytics-check.js` and, if necessary, new `.shots/consent-check.js`

**Interfaces:**
- Produce: stable `window.TB_PRIVACY` object exposing `analyticsAllowed(): boolean`, `showChoices(): void`, `withdrawAnalytics(): void`, and `subscribe(fn): void` (use a different name only if all callers/tests are changed together).
- Consume: `location.hostname === "tools.devstackio.com"` to permit production GA4; no ad script is added.

- [ ] **Step 1: Write failing browser tests** for no GA request before consent, accept -> exactly one request, reject -> none, reopen/withdraw -> no further GA measurement, GPC overriding a prior stored opt-in, malformed localStorage, footer control after `registry.js`, and nested tool page navigation.
- [ ] **Step 2: Run** `node .shots/consent-check.js` (start `.shots/serve.js` if the test does not start it). Expect failures specifically at the consent/GA boundaries.
- [ ] **Step 3: Implement** `window.TB_PRIVACY` without relying on `window.TB`, ensure head-time code does not touch `document.body`, validate stored state, remove ineffective advertising choice, and wire the footer to the stable interface. For withdrawal, disable subsequent GA hits and clear only first-party GA cookies the site can identify; do not claim third-party erasure.
- [ ] **Step 4: Run** `node .shots/consent-check.js` and `node .shots/analytics-check.js`; update old expectations that GA loads without consent. Expect all pass.
- [ ] **Step 5: Review** the scoped diff and commit only owned paths if the working tree permits a clean, deliberate commit.

### Task 2: Generated page integration

**Files:**
- Modify: `.shots/gen-pages.js`, `.shots/gen-categories.js`, `.shots/gen-programmatic.js`, generated `tools/*.html` only where needed
- Test: `.shots/analytics-check.js` or `.shots/consent-check.js`

**Interfaces:**
- Consume: Task 1's `assets/js/consent.js` and `assets/js/analytics.js`.
- Produce: exactly one consent tag before exactly one analytics tag in the head of each published HTML page, including rebuilt pages.

- [ ] **Step 1: Write failing generator/HTML test** asserting exactly one ordered pair on root and generated pages, including after re-running generators.
- [ ] **Step 2: Run** that test and confirm generator templates fail.
- [ ] **Step 3: Modify** the three generators and reconcile generated HTML without changing unrelated tool content; avoid broad regeneration if it would overwrite uncommitted user work.
- [ ] **Step 4: Re-run** the focused test and `npm test`; document any independent failures.
- [ ] **Step 5: Review and selectively commit** owned paths only.

### Task 3: Fact inventory and truthful public notices

**Files:**
- Modify: `privacy.html`, `cookies.html`, `disclosures.html`, `do-not-sell.html`, `terms.html`, `about.html`, `contact.html`, `accessibility.html`, `assets/js/site.js` (site-wide footer claims)
- Test: `.shots/seo-check.js` and a focused text/link assertion under `.shots/`

**Interfaces:**
- Consume: Task 1's actual consent and analytics behavior; Task 2's stable published pages.
- Produce: coherent pre-launch text at existing URLs; no new legal page by default.

- [ ] **Step 1: Write failing assertions** for contradictory current claims (`Oracle OCI/nginx`, fixed two-week logs, ads currently funding the site, three network tools only, ad choices transmitted to Google), internal legal links and footer control availability.
- [ ] **Step 2: Run** the text/link check and confirm the named contradictions fail.
- [ ] **Step 3: Inventory** actual `fetch`, third-party script, storage, mailto and navigation paths; rewrite only verified claims. Explain GA4 opt-in and withdrawal, conditional rights for India/EU/UK/US, no current advertising, and contact/data-subject request process. Do not add speculative provider, EU representative or DPO claim; keep dates current.
- [ ] **Step 4: Re-run** focused checks, SEO check and representative browser flows for each legal URL; verify no inaccessible or broken internal links.
- [ ] **Step 5: Review and selectively commit** owned paths only.

### Task 4: Ad-launch gate and final verification

**Files:**
- Create: `docs/ad-launch-checklist.md`
- Modify: `.shots/analytics-check.js` if the no-ad guard needs to cover generated outputs
- Test: existing `npm test`, `npm run ship`, focused consent test

**Interfaces:**
- Consume: Task 1–3 behavior and spec's open sign-off items.
- Produce: explicit hold point before **any** ad tag, ads.txt seller record, or provider-dependent public claim.

- [ ] **Step 1: Write/check no-ad assertions** for shipped HTML/JS/CSS, including tools generated after a build.
- [ ] **Step 2: Run** the assertion, expect an identified failure if an ad tag is present.
- [ ] **Step 3: Record** operator/host/log/GA4 confirmations, vendor/CMP/region disclosure and opt-out checks, ads.txt, child-directed suitability, counsel sign-off and accessibility review in `docs/ad-launch-checklist.md`. Do not claim each gate is satisfied.
- [ ] **Step 4: Run** focused checks, `npm test`, `npm run ship`, and browser scenarios (reject, accept, withdraw, GPC, keyboard/mobile). Report actual output and unresolved external sign-offs.
- [ ] **Step 5: Review scoped diff; selectively commit** only if no unrelated work would be included.

## Self-review

- All spec goals map to Tasks 1–4; final legal certification is explicitly excluded.
- Review-focus inputs map to named Task 1–2 tests.
- The only shared runtime interface is `window.TB_PRIVACY`; templates reuse existing asset paths.
- Unconfirmed hosting, transfer/retention, operator and ad-provider facts remain explicit launch blockers rather than invented copy.
