# Devstackio Tools Traffic Plan — tools.devstackio.com

**Goal:** 1,000+ organic users per day (currently 5–10/day since June 2026)
**Domain:** www.devstackio.com (main) + tools.devstackio.com (subdomain, this site)
**Status:** 141 tools (this count is stale), 12 categories, QA suite has known failures, keyword research complete
**Owner:** Vinod Rodda
**Date:** 2026-10-31

> **Tooling note (2026-12-02):** the `.shots/*.js` dev scripts this plan referenced were deleted in commit `8439b1b` and replaced by the `tests/` suite. The commands and file paths below now point at the current tooling.

---

## Executive summary

The site is technically solid (offline-first, 141 tools, sitemap/robots/canonical/OG/JSON-LD, GA4 configured, dark theme by default). The gap is not the product — it's on-page SEO, content depth, new tool coverage, and link building. This plan runs in 7 phases over ~9 weeks, starting with zero-cost on-page fixes and ending with ongoing link building.

---

## Phase 1 — On-page SEO fixes (Week 1, zero dev cost)

### Title tag updates

Your `research/KEYWORD-RESEARCH.md` lists these title gaps (primary-query words missing from titles). Update `assets/js/registry.js`, then edit the matching `tools/<id>.html` — pages are hand-written, there is no page generator.

| Tool ID | Current title | New title |
|---|---|---|
| `salary` | Salary Converter — Devstackio Tools | Salary to Hourly Calculator — Devstackio Tools |
| `fees` | Payment Fee Calculator — Devstackio Tools | PayPal Fee Calculator — Devstackio Tools |
| `port-check` | Port Checker — Devstackio Tools | Open Port Checker — Devstackio Tools |
| `bandwidth` | Data Transfer Calculator — Devstackio Tools | Data Transfer Time Calculator — Devstackio Tools |
| `traceroute` | Traceroute Visualiser — Devstackio Tools | Visual Traceroute — Devstackio Tools |
| `rssi` | Signal Strength Guide — Devstackio Tools | Wi-Fi Signal Strength dBm — Devstackio Tools |
| `md5` | MD5 Hasher — Devstackio Tools | MD5 Hash Generator — Devstackio Tools |
| `sha256` | SHA-256 Hasher — Devstackio Tools | SHA-256 Hash Generator — Devstackio Tools |
| `json-formatter-enhanced` | JSON Formatter Pro — Devstackio Tools | JSON Tree Viewer — Devstackio Tools |
| `timestamp` | Timestamp Converter — Devstackio Tools | Unix Timestamp Converter — Devstackio Tools |
| `http-status` | HTTP Status Reference — Devstackio Tools | HTTP Status Codes — Devstackio Tools |
| `palette-gen` | Palette Generator — Devstackio Tools | Color Palette Generator — Devstackio Tools |
| `gradient` | Gradient Maker — Devstackio Tools | CSS Gradient Generator — Devstackio Tools |
| `random` | Random Generator — Devstackio Tools | Random Number Generator — Devstackio Tools |
| `csp-gen` | CSP Header Generator — Devstackio Tools | Content Security Policy Generator — Devstackio Tools |
| `meeting-planner` | Meeting Time Planner — Devstackio Tools | Meeting Planner across Time Zones — Devstackio Tools |

### Meta description fixes

- `discount` is flagged as under 50 chars in the keyword map. Extend it per the keyword map suggestion.
- Audit all other descriptions against the 50-char floor.

### Cannibalisation cleanup

Keep one primary query per page; cross-link instead of repeating phrases:

| Pair | Issue | Fix |
|---|---|---|
| `bmi` / `bmr` | Both could target "calorie calculator" | BMI page: body mass index only. BMR page: basal metabolic rate only. |
| `percentage` / `pct-change` | "percentage of" vs "change between" | Keep distinct; don't overlap. |
| `ip-check` / `ip-convert` | Validate vs convert | Keep distinct. |
| `pw-gen` / `pw-strength` / `auth-check` | Generate vs test vs policy | Keep distinct. |
| `md5` / `sha256` / `hash-id` | Named digest vs identify unknown | Keep distinct. |
| `qr` / `wifi-qr` | General QR vs Wi-Fi join payload | Keep distinct. |
| `compress` / `resize` / `convert` | Three image jobs | Keep each title specific. |
| `palette` / `palette-gen` | Extract from image vs generate from seed | Keep distinct. |
| `markdown-html` / `markdown-preview` | Convert vs preview | Keep distinct. |
| `html-preview` / `html-boilerplate` | Render existing vs start new | Keep distinct. |

### Cross-domain linking (Week 1)

- Add a prominent link from `www.devstackio.com` → `tools.devstackio.com` (header/footer/tools section).
- Add reverse links from tool pages back to `www.devstackio.com` where relevant.
- If the main domain has traffic, use it to bootstrap the subdomain.

### GA4 verification

- GA4 ID `G-TLJG5X1F8F` is in `assets/js/analytics.js`, production-only on `tools.devstackio.com`.
- Verify it fires in GA4 Realtime while browsing.
- Set up key events: tool usage, copy button clicks, downloads.
- Target math: ~1,600 sessions/day at 60% bounce rate ≈ 1,000 users/day.

---

## Phase 2 — Build new high-demand tools (Weeks 2–8)

Each tool needs: registry entry + `assets/js/tools/<id>.js` + `tools/<id>.html` + an e2e spec in `tests/e2e/tools/<id>.test.js`.

A tool is DONE only when:
1. Registry entry with `desc`, `keys`, `libs`.
2. `assets/js/tools/<id>.js` with `render(root, tool)` + `TK.mount("<id>", render)`.
3. `tests/e2e/tools/<id>.test.js` with 8–20 assertions.
4. `tools/<id>.html` written by hand, following the existing tool page pattern.
5. `npm run test:e2e` passes for that tool.
6. Empty/zero/negative/malformed cases, mobile, accessibility covered.
7. Privacy review if it reads a file or makes a network request.

### Batch 1 — Calculators (Week 2)

| Tool ID | Name | Primary query | Why |
|---|---|---|---|
| `vat-calculator` | VAT Calculator | vat calculator | High-volume head term, small business audience |
| `sales-tax-calculator` | Sales Tax Calculator | sales tax calculator | US state tax, high intent |
| `stripe-fee-calculator` | Stripe Fee Calculator | stripe fee calculator | Developer audience, linkable |
| `shopify-fee-calculator` | Shopify Fee Calculator | shopify fee calculator | E-commerce audience |

### Batch 2 — Calculators (Week 3)

| Tool ID | Name | Primary query | Why |
|---|---|---|---|
| `income-tax-calculator` | Income Tax Calculator | income tax calculator | Seasonal spike (tax season) |
| `hourly-to-annual` | Hourly to Annual Salary | hourly to annual salary calculator | Complements existing `salary` |
| `loan-calculator` | Loan Calculator | loan calculator | Broad head term |
| `carbon-footprint` | Carbon Footprint Calculator | carbon footprint calculator | Eco niche, linkable |

### Batch 3 — Converters & Generators (Week 5)

| Tool ID | Name | Primary query | Why |
|---|---|---|---|
| `currency-converter` | Currency Converter | currency converter | Very high volume (needs rates or static + disclaimer) |
| `privacy-policy-generator` | Privacy Policy Generator | privacy policy generator | Small business, high link potential |
| `terms-conditions-generator` | Terms & Conditions Generator | terms and conditions generator | Small business, high link potential |
| `heading-generator` | Heading Tag Generator | heading tag generator | Web/SEO adjacent |

### Batch 4 — Web & SEO (Week 6)

| Tool ID | Name | Primary query | Why |
|---|---|---|---|
| `favicon-generator` | Favicon Generator | favicon generator | You have `favicon`; expand coverage |
| `website-speed-estimator` | Website Speed Estimator | website speed calculator | Web performance audience |

---

## Phase 3 — Guides & educational content (REMOVED)

The guides and comparisons feature was removed from the project. All 15 article/comparison HTML pages, 15 markdown source files, and the Atom feed have been deleted. The related dev scripts (`gen-blog-features.js`, `gen-rss-feed.js`) were removed with them. Site navigation, sitemap, and llms.txt updated accordingly.

---

## Phase 4 — Programmatic SEO (Weeks 6–10)

Generate pages at scale by templating the `tools/<id>.html` pattern. Each page: unique title, unique meta description, unique H1, embedded tool, internal links.

| Programmatic set | Pages | Example URLs |
|---|---|---|
| Unit conversion pairs | Every from/to combination (length, mass, temperature, area, volume, speed, data) | `/tools/units.html?from=m&to=ft` or dedicated pages |
| Hash algorithms | MD5, SHA-1, SHA-256, SHA-512, SHA-3, etc. | `/tools/md5.html`, `/tools/sha1.html` |
| HTTP status codes | One page per code (100–599) | `/tools/http-status/404.html` |
| Color conversions | HEX→RGB, HEX→HSL, RGB→OKLCH, etc. | `/tools/hex-rgb.html` |
| Cron examples | Common cron patterns | `/tools/cron/every-hour.html` |

---

## Phase 5 — Link building (Ongoing, starts Week 2)

Free tools attract links naturally. Best linkable assets:

1. **New calculators** (VAT, Stripe fee, Shopify fee, income tax) — outreach to small business blogs, accounting sites, e-commerce forums
2. **Carbon footprint calculator** — eco/sustainability blogs, green business directories
3. **Color tools** (palette, contrast, gradient) — design blogs, CSS resources, developer newsletters
4. **Networking tools** (subnet, port-check, traceroute) — IT/sysadmin forums, DevOps blogs
5. **Security tools** (hash, password, UUID) — security blogs, developer resources

### Outreach targets

- Sites linking to Calculator.net, Calculator Soup, RapidTables
- Webmaster tools directories
- Developer resource pages (awesome lists)
- Small business and accounting blogs

### Directory submissions

Submit to free tool directories, SaaS directories, developer resource lists.

---

## Phase 6 — Measurement & iteration (Ongoing)

### GA4 dashboard metrics

- Users per day (target: 1,000+)
- Sessions per day
- Top pages by traffic
- Tool conversion rate (tool page → copy/download)
- Bounce rate
- Average session duration

### Review cadence

- Weekly: GA4 check, top pages, new tool performance
- Monthly: keyword ranking check, link building results, content gap analysis
- Quarterly: full SEO audit, cannibalisation review, new tool prioritisation

---

## Suggested execution order

| Week | Focus | Key actions |
|---|---|---|
| 1 | On-page SEO + GA4 | Fix titles/meta descriptions, fix cannibalisation, verify GA4, cross-link domains |
| 2 | New tools batch 1 | VAT, Sales Tax, Stripe Fee, Shopify Fee calculators |
| 3 | New tools batch 2 | Income Tax, Hourly→Annual, Loan, Carbon Footprint |
| 4 | Guides | Convert `articles/*.md` to HTML, interlink from tools |
| 5 | New tools batch 3 | Privacy Policy, Terms, Heading Generator, Currency Converter |
| 6 | Programmatic SEO | Unit pairs, hash algorithms, HTTP status codes, color conversions |
| 7–8 | Link building | Outreach, directory submissions, social sharing |
| 9+ | Iterate | Monitor GA4, double down on what's working, add more tools |

---

## Files to touch

| File | Action |
|---|---|
| `assets/js/registry.js` | Update titles/descriptions; add new tool entries |
| `assets/js/tools/<id>.js` | Create one per new tool |
| `tests/e2e/tools/<id>.test.js` | Create one per new tool (8–20 assertions) |
| `tools/<id>.html` | Hand-written from the existing tool page pattern |
| `sitemap.xml` | Updated by hand (no generator) |
| `www.devstackio.com` | Add link to `tools.devstackio.com` |

---

## Commands to run

```bash
# Unit suite
npm run test:unit

# E2E suite (Chromium, Firefox, WebKit)
npm run test:e2e

# Both
npm test

# One tool's E2E spec
npx playwright test tests/e2e/tools/<id>.test.js --config tests/e2e/playwright.config.js
```

---

## Notes

- I am read-only and cannot create or modify files in your repo. You (or a write-capable agent) will need to implement the file edits and new tool creation.
- The keyword research in `research/KEYWORD-RESEARCH.md` is your source of truth for primary queries, People Also Ask questions, and autocomplete variants.
- The original wishlist (`new.md`) is not in the repository; `research/RAPIDTABLES_ANALYSIS.md` holds the later competitor gap analysis for the same coverage goal. This plan schedules 59 of those ideas; prioritise by search volume and build feasibility.
- 1,000 users/day is achievable with 141+ tools, programmatic pages, and links — but it takes consistent execution over 2–3 months.
