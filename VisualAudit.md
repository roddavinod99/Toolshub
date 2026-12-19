# DevstackIO visual UI/UX audit

Perform a screenshot-based review of [www.devstackio.com](https://www.devstackio.com/). Start with one question: **Can a first-time visitor find a tool, understand what happens to their data, and get a usable result on their device?**

The initial audit is read-only. Return findings and evidence before editing code, changing settings or deploying. Follow [AGENTS.md](AGENTS.md) and [ai-resources.yaml](ai-resources.yaml). Use [WebsiteUpgrade.md](WebsiteUpgrade.md) for growth and advertising context.

## 1. Verify visual access first

1. Open the public homepage in an isolated browser at **390 × 844 CSS pixels**. Verify the final URL and page title. If a challenge or error page appears, report it rather than reviewing it as the homepage.
2. Capture the visible viewport as a PNG. Pass the image to a vision-capable chat model directly or open the saved PNG with OpenCode's `read` tool. A path, encoded string, DOM snapshot or Lighthouse score is not visual evidence.
3. Describe the first visible heading, the position of the search control relative to it, and what is cut off at the bottom edge. Check these observations against the actual screenshot. Record the screenshot reference and whether image inspection succeeded.
4. If the image cannot be viewed, **report “Visual inspection unavailable”** and identify whether capture, delivery or image interpretation failed. Label any remaining DOM, accessibility or performance results separately. Never infer a visual pass from source code.

Keep captures inside this repository, for example `test-results/visual-audit/<run-id>/`. Check the resolved output path first. Use synthetic data, exclude personal details and credentials, and keep evidence out of `dist/`. Example filename: `csv-json_390x844_dark_error_before.png`.

## 2. Skills and tools

Use the relevant skills for each step. Check the current [OpenCode skills](https://opencode.ai/docs/skills) and [MCP connections](https://opencode.ai/docs/mcp-servers) at run time; a listed tool does not prove that its browser or image output works.

### OpenCode skills

| Skill | When to use it |
|---|---|
| `agent-browser` | Open pages, reproduce visitor actions and capture real browser states. |
| `uiux-designer` | Assess visual hierarchy, typography, alignment, spacing, colour and consistency. |
| `web-design-guidelines` | Compare interface code and interactions against [Web Interface Guidelines](https://vercel.com/design/guidelines). |
| `web-quality-audit` | Combine browser observations, source evidence and automated checks. |
| `accessibility` | Check keyboard use, focus, labels, zoom, contrast and [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). |
| `cro` | Investigate friction from discovery to successful tool use, including trust and repeat visits. |
| `performance` | Diagnose slow rendering, images, fonts and unnecessary work. |
| `core-web-vitals` | Investigate layout shifts, loading and interaction delays; distinguish lab and field evidence. |
| `diagnosing-bugs`, `systematic-debugging` | Reproduce defects, test competing explanations and isolate their causes. |
| `frontend-ui-engineering` | Map approved changes to the shared design system and responsive controls. |
| `e2e-testing` | Add focused checks for reproducible viewport, state and interaction regressions. |
| `verification-before-completion` | Repeat the original scenario and report only checks actually completed. |

### MCP servers and actions

Use one browser for each reproducible journey. Start with Playwright for isolated checks. Use DevTools when you need rendering or network evidence. Look up current tool signatures before use.

| Server | Relevant actions | Purpose |
|---|---|---|
| [Playwright MCP](https://github.com/microsoft/playwright-mcp) | `browser_navigate`, `browser_resize`, `browser_emulate_media`, `browser_snapshot`, `browser_take_screenshot`, `browser_evaluate`, `browser_console_messages`, `browser_network_requests` | Capture viewports, full pages and individual elements; verify interactions and computed geometry. |
| [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) | `navigate_page`, `resize_page`, `emulate`, `take_screenshot`, `take_snapshot`, `evaluate_script`, `list_console_messages`, `list_network_requests` | Inspect computed styles, overflow, font loading and browser failures. |
| Chrome DevTools diagnostics | `performance_start_trace`, `performance_stop_trace`, `performance_analyze_insight`, `lighthouse_audit` | Record loading and interaction traces; use [Lighthouse](https://developer.chrome.com/docs/lighthouse/) for complementary automated checks. |
| `browse` | `status`, `navigate`, `snapshot`, `emulate`, `screenshot`, `screenshot_diff` | Only for a user-authorized real browser session. Use designated tabs, verify actions and close tabs opened for the audit. |
| [PageSpeed Insights](https://pagespeed.web.dev/) | `pagespeed_analyze_page`, `pagespeed_get_field_data` | Compare public URL lab runs and available [CrUX](https://developer.chrome.com/docs/crux/) data. Report unavailable field data explicitly. |
| [MDN](https://developer.mozilla.org/en-US/docs/Web) | `search`, `get-doc`, `get-compat` | Check CSS behavior, browser support and HTML semantics. |
| [Context7](https://context7.com/) | `resolve-library-id`, `query-docs` | Check library and framework documentation for the project's version. |
| CodeGraph | `codegraph_codegraph_explore` | Trace the affected component, shared toolkit, source locations and callers before proposing a fix. |
| Filesystem | `list_allowed_directories`, `search_files` | Confirm the repository boundary and locate permitted evidence. Use native `read` for image inspection. |

### Supporting tools and optional integrations

- **Existing project:** [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots) can compare approved baselines. The [Chromium configuration](tests/e2e/playwright.config.js) captures failures only; explicitly capture successful states during an audit.
- **Accessibility:** use [axe-core](https://github.com/dequelabs/axe-core) if available, plus manual keyboard and zoom checks. An automated pass does not establish WCAG conformance.
- **Optional:** [BackstopJS](https://github.com/garris/BackstopJS) for a dedicated responsive comparison suite, [Figma MCP](https://developers.figma.com/docs/figma-mcp-server/) for approved design references, or [Percy](https://percy.io/) for hosted comparisons of approved public material. These are not prerequisites. Do not upload private project files or install dependencies as part of the audit.

## 3. Capture matrix

| Viewport (CSS px) | Check especially |
|---|---|
| 320 × 568 | Reflow, clipped labels and horizontal scrolling |
| 360 × 800 | Search suggestions, touch targets and wrapping actions |
| 390 × 844 | First impression, navigation and main workflow |
| 430 × 932 | Wide-phone spacing and stacked panels |
| 768 × 1024 | Tablet navigation, grid changes and tables |
| 1366 × 768 | Laptop height, visible actions and sticky elements |
| 1440 × 900 | Desktop alignment, readable line lengths and result panes |
| 1920 × 1080 | Maximum content widths and excessive whitespace |

Run the homepage, a category, search and each distinct tool layout at all eight sizes. Cover every category page and at least one live tool per category at 390, 768 and 1440 px. Include both light and dark themes where supported. Expand any failing layout to nearby breakpoint widths. State which combinations were actually inspected; viewport emulation is not physical-device testing.

1. Record browser version, OS, viewport, device scale, zoom, theme, consent state and page URL. Capture the first visit, then wait for fonts and content to settle for comparison captures.
2. Take viewport images for first impressions, full-page images for structure and close-ups for defects. Inspect the actual images at a readable scale. Name each capture by page, size, theme and state.
3. Check the header, search, breadcrumbs, category links, related tools and footer. Try matching and unmatched queries, keyboard selection, Escape and browser Back.
4. Exercise forms from empty to valid input, loading, populated results, invalid input, recovery, copy, download and reset as applicable. Use local fixtures for uploads and controlled failures. Include a calculator, a long text conversion, an image preview and an API-backed tool.
5. Repeat key actions by keyboard, at 200% zoom and with reduced motion. Check focus visibility, focus order, error announcements, touch targets and contrast. Measure contrast rather than estimating it from a screenshot.

## 4. Inspect, diagnose and prioritize

- **Hierarchy and appearance:** Is the page purpose obvious? Does the primary action stand out? Look for competing colours, irregular spacing, inconsistent icons, misaligned fields, excessive gaps and text that is hard to scan.
- **Responsive behavior:** Check long values, code, tables, image previews and translated browser UI. Distinguish intentional scrolling inside a result pane from unintended page-wide overflow. Check sticky bars, popovers and consent banners for covered controls.
- **Trust and repeat use:** Compare the visible processing notice with actual network behavior. Verify visitors can tell whether files leave their device and can recover from errors without losing input.
- **Advertising readiness:** Assess possible space after useful content, away from upload, copy, download and navigation controls. For an approved local simulation, test delayed and empty slots for shifts. Do not enable advertising or click live ads during the audit. See [AdSense placement policies](https://support.google.com/adsense/answer/1346295).
- **Root cause:** Reproduce at the failing width and one working width. Compare computed styles, bounding boxes, loaded assets and console messages. Trace shared rules in `assets/css/base.css`, `assets/css/tool.css`, `assets/js/site.js` and `assets/js/toolkit.js` before attributing a defect to an individual tool. Mark unverified causes as hypotheses.

## 5. Report findings

Start with coverage, any blocked checks and the three most consequential findings. Separate **confirmed defects**, **design suggestions** and **unverified hypotheses**. Group recurring issues by shared cause and list affected URLs.

| Severity | Decision rule |
|---|---|
| Critical | A primary task is blocked with no practical workaround. |
| High | A core control is obscured, inaccessible or misleading for a tested audience. |
| Medium | The task works but requires avoidable effort or error recovery. |
| Low | Cosmetic inconsistency or optional polish with limited task impact. |

Use this record for each finding:

```text
ID / title / classification / severity:
URL, viewport, theme, zoom and interaction state:
Steps to reproduce:
Expected behavior / observed behavior:
Screenshot reference and affected region:
Supporting measurement or accessibility evidence:
Confirmed cause or hypothesis; source file:line if verified:
Recommended change and expected user benefit:
Retest criteria and other affected pages:
```

## 6. After approval: fix and verify

1. Follow [upgrade.md](upgrade.md) before modifying any tool or tool page. Fix shared causes in small batches. Preserve existing tool behavior and design tokens.
2. Use the local HTTP server at `http://127.0.0.1:9876` for changes. Repeat the exact failing case, nearby widths and another page using the same component. Keep browser, fonts, theme, input and environment consistent across before/after captures.
3. Inspect before, after and difference images. Explain intentional changes. Never replace a baseline solely to make a comparison pass.
4. Run relevant Chromium tests with `npm run test:e2e` and CSS checks with `npm run lint:css` and `npm run format:css` for stylesheet changes. Recheck affected flows under the production CSP from `deploy/Caddyfile` where applicable.
5. Report fixed, remaining and untested findings with screenshot references and actual check results. Keep production deployment separate from the audit.
