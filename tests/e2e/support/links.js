/* ==========================================================================
   Devstackio Tools — E2E link checking helpers
   A page can list 180+ links. Checking them one at a time with an await in a
   loop spends the 30s test budget on round-trip latency rather than on
   finding broken links, so the checks run a small pool of workers instead.
   ========================================================================== */

"use strict";

/** Read every non-empty href on the page matching a selector. */
async function collectHrefs(page, selector) {
  return page.locator(selector).evaluateAll((nodes) =>
    nodes.map((n) => n.getAttribute("href")).filter(Boolean)
  );
}

/** Resolve each href against the current page and return the non-200 ones. */
async function findBrokenLinks(page, hrefs, concurrency = 8) {
  const base = page.url();
  const unique = Array.from(new Set(hrefs));
  const broken = [];
  let next = 0;

  async function worker() {
    while (next < unique.length) {
      const href = unique[next++];
      const res = await page.request.get(new URL(href, base).href);
      if (res.status() !== 200) broken.push(`${href} (${res.status()})`);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, unique.length) }, () => worker())
  );
  return broken;
}

module.exports = { collectHrefs, findBrokenLinks };
