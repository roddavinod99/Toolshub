# Release repair Implementation Plan

**Goal:** Verify the four launch fixes locally.
**Architecture:** Static public files, private Node runtime, local-first converter.
**Tech Stack:** Node 24+, Sharp, Playwright, Caddy.
**Spec:** [Approved design](../specs/2026-12-14-release-repair-design.md)

## Global constraints
No production mutation. Preserve toolkit and API contracts for supported formats.

## Review focus
Recursive discovery, direct weather URLs, automatic uploads, stale downloads and exposed dependencies.

- [x] Compare Node 24 directory vs glob; update package.json and tests/run.js. Node 24 directory invocation failed; glob and `npm run test:unit` passed 222 tests.
- [x] Test 404s in tests/unit/tool-pages.test.js. Delete weather assets, route and sitemap entry; replace obsolete browser coverage. Check packaged output.
- [x] Test six downloads, HEIC rejection and upload counts. Chromium used local PNG, JPEG and WebP; GIF, AVIF and TIFF each used one confirmed POST. Checked widths 320, 768, 1024 and 1440 px.
- [x] Update deploy/README.md, Caddyfile and service to separate public files. A clean Windows install with `npm ci --omit=dev --ignore-scripts` served health and 202 nested sitemap pages. Private paths returned 404. Linux service permissions still require VM verification.
- [x] Build: 197 tools. Sitemap: 225 URLs. Package verified: 509 public files. Production audit: zero findings. `npm test -- --workers=2`: 222 unit and 471 Chromium tests passed.

The first browser run failed 20 tests in `api-tools-functional.test.js`.
Corrected stale selectors, mock timing, API response shapes and fixtures.
The coordinate checks exposed invalid degrees falling through to grid parsing,
missing EPSG values and an omitted southern hemisphere projection flag.
Checked [EPSG:32643](https://epsg.io/32643.proj4) and
[EPSG:32756](https://epsg.io/32756.proj4); all 28 tests in the file passed before the full rerun.
Rollback requires the previous matched release, Caddyfile and unit together.
