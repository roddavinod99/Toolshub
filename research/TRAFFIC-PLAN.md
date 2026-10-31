# Toolbench Traffic Plan — tools.devstackio.com

**Goal:** 1,000+ organic users per day (currently 5–10/day since June 2026)
**Domain:** www.devstackio.com (main) + tools.devstackio.com (subdomain, this site)
**Status:** 141 tools, 12 categories, QA fully green, keyword research complete
**Owner:** Vinod Rodda
**Date:** 2026-10-31

---

## Executive summary

The site is technically solid (offline-first, 141 tools, sitemap/robots/canonical/OG/JSON-LD, GA4 configured, dark theme by default). The gap is not the product — it's on-page SEO, content depth, new tool coverage, and link building. This plan runs in 7 phases over ~9 weeks, starting with zero-cost on-page fixes and ending with ongoing link building.

---

## Phase 1 — On-page SEO fixes (Week 1, zero dev cost)

### Title tag updates

Your `research/KEYWORD-RESEARCH.md` lists these title gaps (primary-query words missing from titles). Update `assets/js/registry.js`, then run `node .shots/gen-pages.js`.

| Tool ID | Current title | New title |
|---|---|---|
| `salary` | Salary Converter — Toolbench | Salary to Hourly Calculator — Toolbench |
| `fees` | Payment Fee Calculator — Toolbench | PayPal Fee Calculator — Toolbench |
| `port-check` | Port Checker — Toolbench | Open Port Checker — Toolbench |
| `bandwidth` | Data Transfer Calculator — Toolbench | Data Transfer Time Calculator — Toolbench |
| `traceroute` | Traceroute Visualiser — Toolbench | Visual Traceroute — Toolbench |
| `rssi` | Signal Strength Guide — Toolbench | Wi-Fi Signal Strength dBm — Toolbench |
| `md5` | MD5 Hasher — Toolbench | MD5 Hash Generator — Toolbench |
| `sha256` | SHA-256 Hasher — Toolbench | SHA-256 Hash Generator — Toolbench |
| `json-formatter-enhanced` | JSON Formatter Pro — Toolbench | JSON Tree Viewer — Toolbench |
| `timestamp` | Timestamp Converter — Toolbench | Unix Timestamp Converter — Toolbench |
| `http-status` | HTTP Status Reference — Toolbench | HTTP Status Codes — Toolbench |
| `palette-gen` | Palette Generator — Toolbench | Color Palette Generator — Toolbench |
| `gradient` | Gradient Maker — Toolbench | CSS Gradient Generator — Toolbench |
| `random` | Random Generator — Toolbench | Random Number Generator — Toolbench |
| `csp-gen` | CSP Header Generator — Toolbench | Content Security Policy Generator — Toolbench |
| `meeting-planner` | Meeting Time Planner — Toolbench | Meeting Planner across Time Zones — Toolbench |

### Meta description fixes

- `discount` is flagged as under 50 chars in `seo-check.js`. Extend it per the keyword map suggestion.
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

Each tool needs: registry entry + `assets/js/tools/<id>.js` + `.shots/specs/<id>.js` + generated page + `node .shots/qa-tools.js <id>`.

A tool is DONE only when (from `TRACKER.md`):
1. Registry entry with `desc`, `keys`, `libs`.
2. `assets/js/tools/<id>.js` with `render(root, tool)` + `TK.mount("<id>", render)`.
3. `.shots/specs/<id>.js` with 8–20 assertions.
4. `tools/<id>.html` generated via `node .shots/gen-pages.js`.
5. `node .shots/qa-tools.js <id>` passes.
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

## Phase 3 — Guides & educational content (Weeks 4–6)

Your `TRACKER.md` shows **0 of 6–10 guides done**. `new.md` lists article topics. Your `articles/` folder already has markdown sources.

### Convert existing articles to HTML

From `articles/`:
- cidr-subnet-masks.md
- contrast-vs-webaim.md
- cron-syntax-explained.md
- csv-vs-json-when-to-use-each.md
- emi-vs-bankrate.md
- hash-lengths-explained.md
- how-loan-amortisation-works.md
- password-entropy-explained.md
- percentage-change-sign-errors.md
- qr-vs-qr-code-monkey.md
- rgb-vs-hex-vs-oklch.md
- subnet-vs-calculator-net.md
- time-zones-and-daylight-saving.md
- uuid-vs-uuidtools.md
- wcag-contrast-practice.md

Each article should:
- Target a long-tail "how to" / "what is" query
- Link to the relevant tool (natural conversion path)
- Be added to sitemap.xml
- Have unique title, meta description, H1

### New article ideas (from People Also Ask in keyword research)

- "What is a good BMI for my age and weight?" → link to `bmi`
- "How to calculate EMI manually" → link to `emi`
- "What is CIDR notation?" → link to `subnet`
- "RGB vs HEX vs OKLCH — which to use?" → link to `hex-rgb`
- "How to read Unix timestamps" → link to `timestamp`

---

## Phase 4 — Programmatic SEO (Weeks 6–10)

Generate pages at scale using `gen-pages.js` patterns. Each page: unique title, unique meta description, unique H1, embedded tool, internal links.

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
| `.shots/specs/<id>.js` | Create one per new tool (8–20 assertions) |
| `tools/<id>.html` | Generated by `node .shots/gen-pages.js` |
| `articles/*.md` → HTML | Convert each to a guide page |
| `sitemap.xml` | Regenerated by `node .shots/gen-sitemap.js` |
| `www.devstackio.com` | Add link to `tools.devstackio.com` |

---

## Commands to run

```bash
# After registry changes
node .shots/gen-pages.js

# QA a specific tool
node .shots/qa-tools.js <id>

# Full suite
node .shots/verify.js

# Sync status after batch
node .shots/sync-status.js

# Regenerate sitemap
node .shots/gen-sitemap.js
```

---

## Notes

- I am read-only and cannot create or modify files in your repo. You (or a write-capable agent) will need to implement the file edits and new tool creation.
- The keyword research in `research/KEYWORD-RESEARCH.md` is your source of truth for primary queries, People Also Ask questions, and autocomplete variants.
- `new.md` is your full wishlist — this plan schedules 59 of those ideas; prioritise by search volume and build feasibility.
- 1,000 users/day is achievable with 141+ tools, programmatic pages, guides, and links — but it takes consistent execution over 2–3 months.
