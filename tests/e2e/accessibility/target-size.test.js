/* ==========================================================================
   DevstackIO Tools — E2E: pointer target size

   WCAG 2.2 SC 2.5.8 (Target Size, Minimum) asks for targets of at least
   24 x 24 CSS pixels. A target that is smaller passes through the spacing
   exception: the 24 px circle centred on its bounding box must meet no
   other target and no other undersized target's circle.

   The test measures the way the criterion does, and it also asks for the
   size itself where the site can give it: the footer's link lists and the
   category filter. The Understanding document is explicit that the size
   requirement is the one authors are "encouraged to at least meet...
   regardless of spacing", and 16 px of text on its own is a poor touch
   target on a phone.
   ========================================================================== */

const { test, expect } = require("@playwright/test");
const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

const VIEWPORT = { width: 390, height: 844 };

/* Measured in the page: every target's box, then the criterion applied. */
const MEASURE = function (selectors) {
  function distanceToBox(px, py, b) {
    const dx = Math.max(b.x - px, 0, px - (b.x + b.w));
    const dy = Math.max(b.y - py, 0, py - (b.y + b.h));
    return Math.sqrt(dx * dx + dy * dy);
  }

  const seen = new Set();
  const all = [];
  selectors.forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (el) {
      if (seen.has(el)) return;
      seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") return;
      all.push({
        sel: sel,
        tag: el.tagName.toLowerCase(),
        id: el.id || "",
        text: (el.textContent || "").trim().slice(0, 24),
        x: r.x, y: r.y, w: r.width, h: r.height
      });
    });
  });

  const offenders = [];
  const undersized = [];
  all.forEach(function (t) {
    if (t.w >= 24 && t.h >= 24) return;
    undersized.push(t);
    const cx = t.x + t.w / 2;
    const cy = t.y + t.h / 2;
    let reason = "";
    let nearest = Infinity;
    all.forEach(function (o) {
      if (o === t) return;
      const d = distanceToBox(cx, cy, o);
      if (d < nearest) nearest = d;
      if (d < 12) reason = "the 24 px circle meets " + o.tag + (o.id ? "#" + o.id : "") + " ('" + o.text + "')";
    });
    if (!reason) {
      all.forEach(function (o) {
        if (o === t || (o.w >= 24 && o.h >= 24)) return;
        const d = Math.hypot(o.x + o.w / 2 - cx, o.y + o.h / 2 - cy);
        if (d < 24) reason = "the 24 px circle overlaps the undersized " + o.tag + (o.id ? "#" + o.id : "") + " ('" + o.text + "')";
      });
    }
    if (reason) {
      offenders.push(
        t.tag + (t.id ? "#" + t.id : "") + " '" + t.text + "' height=" + Math.round(t.h) +
        " nearest=" + (nearest === Infinity ? "-" : Math.round(nearest)) + " :: " + reason
      );
    }
  });

  return {
    count: all.length,
    offenders: offenders,
    undersized: undersized.map(function (t) {
      return {
        tag: t.tag + (t.id ? "#" + t.id : ""),
        text: t.text,
        w: Math.round(t.w),
        h: Math.round(t.h),
        sel: t.sel
      };
    })
  };
};

/* The shared masthead, sidebar, footer and filter need one rendered category. */
const TARGET_PAGES = ["/tools/text.html"];

for (const p of TARGET_PAGES) {
  test(`${p} every target meets SC 2.5.8`, async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto(BASE_URL + p);
    await page.waitForFunction(() => document.documentElement.getAttribute("data-tb-ready") === "true");

    const result = await page.evaluate(MEASURE, [
      "#footer a", "#footer button", "#masthead a", "#masthead button", "#masthead input"
    ]);
    expect(result.count).toBeGreaterThan(10);
    expect(result.offenders, result.offenders.join("\n")).toEqual([]);
  });

  test(`${p} the sidebar targets meet SC 2.5.8`, async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto(BASE_URL + p);
    await page.waitForFunction(() => document.documentElement.getAttribute("data-tb-ready") === "true");
    await page.click("#tb-sidebar-toggle");
    await page.waitForTimeout(400);

    const result = await page.evaluate(MEASURE, ["#tb-sidebar a", "#tb-sidebar button"]);
    expect(result.count).toBeGreaterThan(10);
    expect(result.offenders, result.offenders.join("\n")).toEqual([]);
  });

  test(`${p} the footer's link lists give every link a 24 px target`, async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto(BASE_URL + p);
    await page.waitForFunction(() => document.documentElement.getAttribute("data-tb-ready") === "true");

    /* The links in the footer's lists. The one link inside the sentence in
       the footer base line is left alone: SC 2.5.8 excepts targets that are
       in a sentence, because their size is set by the line height. */
    const links = await page.evaluate(function () {
      const out = [];
      document.querySelectorAll("#footer .footer-cols a, #footer nav a").forEach(function (a) {
        const r = a.getBoundingClientRect();
        out.push({ text: (a.textContent || "").trim().slice(0, 24), h: Math.round(r.height), w: Math.round(r.width) });
      });
      return out;
    });

    expect(links.length).toBeGreaterThan(20);
    const short = links.filter(function (l) { return l.h < 24; });
    expect(
      short.map(function (l) { return "'" + l.text + "' " + l.w + "x" + l.h; }).join(", "),
      "every footer list link needs a 24 px target"
    ).toBe("");
  });

  test(`${p} the category filter is a 24 px target`, async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto(BASE_URL + p);
    await page.waitForFunction(() => document.documentElement.getAttribute("data-tb-ready") === "true");

    const filter = page.locator("#filter");
    const box = await filter.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(24);

    const result = await page.evaluate(MEASURE, ["#filter"]);
    expect(result.offenders, result.offenders.join("\n")).toEqual([]);
  });
}
