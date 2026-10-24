() => {
  const q = (s) => Array.from(document.querySelectorAll(s));
  const txt = (el) => (el.textContent || "").replace(/\s+/g, " ").trim();
  const attr = (el, n) => el.getAttribute(n) || "";
  const accName = (el) => (attr(el, "aria-label") || txt(el) || attr(el, "title") || (el.querySelector("img[alt]") ? el.querySelector("img[alt]").alt : "")).trim();
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
  };
  const ids = q("[id]").map((e) => e.id);
  const dupIds = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  const headings = q("h1,h2,h3,h4,h5,h6").map((h) => +h.tagName[1]);
  const skips = [];
  for (let i = 1; i < headings.length; i++) {
    if (headings[i] - headings[i - 1] > 1) skips.push(headings[i - 1] + "->" + headings[i]);
  }
  const imgs = q("img");
  const anchors = q("a[href]");
  const buttons = q("button");
  const inputs = q("input,select,textarea");
  const labelled = (el) => {
    if (el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]')) return true;
    if (el.closest("label")) return true;
    return !!(attr(el, "aria-label") || attr(el, "aria-labelledby") || attr(el, "title"));
  };
  const internal = [];
  anchors.forEach((a) => {
    const h = a.getAttribute("href") || "";
    if (!h || h.startsWith("#") || /^(mailto:|tel:|javascript:)/i.test(h)) return;
    try {
      const u = new URL(h, location.href);
      if (u.origin === location.origin) internal.push(u.pathname + u.search);
    } catch (e) {}
  });
  const smallTargets = [];
  q("a[href],button,input:not([type=hidden]),select,textarea,[role=button]").forEach((el) => {
    if (!visible(el) || (el.closest("p,li,span") && el.matches("a"))) return;
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) {
      smallTargets.push({ tag: el.tagName.toLowerCase(), text: accName(el).slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) });
    }
  });
  const overflowing = [];
  q("body *").forEach((el) => {
    if (overflowing.length >= 8 || !visible(el)) return;
    const r = el.getBoundingClientRect();
    if (r.right > innerWidth + 1 || r.left < -1) {
      overflowing.push({ tag: el.tagName.toLowerCase(), cls: el.className && String(el.className).slice(0, 40), id: el.id || "", text: txt(el).slice(0, 30), left: Math.round(r.left), right: Math.round(r.right) });
    }
  });
  const meta = (n) => {
    const el = document.querySelector('meta[name="' + n + '"]');
    return el ? el.content : null;
  };
  const prop = (p) => {
    const el = document.querySelector('meta[property="' + p + '"]');
    return el ? el.content : null;
  };
  const ld = q('script[type="application/ld+json"]').map((s) => {
    try {
      const j = JSON.parse(s.textContent);
      return j["@type"] || (Array.isArray(j) ? j.map((x) => x["@type"]).join(",") : "?");
    } catch (e) {
      return "INVALID";
    }
  });
  const focusableHidden = q('[aria-hidden="true"]').reduce(
    (n, el) => n + el.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])').length,
    0
  );
  const tables = q("table");
  return {
    url: location.pathname + location.search,
    vw: innerWidth,
    title: document.title,
    titleLen: document.title.length,
    desc: meta("description"),
    descLen: (meta("description") || "").length,
    robots: meta("robots"),
    canonical: (document.querySelector('link[rel="canonical"]') || {}).href || null,
    og: {
      title: prop("og:title"),
      desc: prop("og:description"),
      image: prop("og:image"),
      url: prop("og:url"),
      type: prop("og:type"),
      site: prop("og:site_name")
    },
    twitter: (document.querySelector('meta[name="twitter:card"]') || {}).content || null,
    jsonLd: ld,
    lang: document.documentElement.lang,
    theme: document.documentElement.getAttribute("data-theme"),
    charset: !!document.querySelector("meta[charset]"),
    viewport: meta("viewport"),
    favicon: !!document.querySelector('link[rel~="icon"]'),
    themeColor: meta("theme-color"),
    metaRefresh: !!document.querySelector('meta[http-equiv="refresh" i]'),
    h1: q("h1").map(txt).slice(0, 3),
    headingCount: headings.length,
    headingSkips: [...new Set(skips)],
    landmarks: { header: q("header").length, nav: q("nav").length, main: q("main").length, footer: q("footer").length, skip: q("a.skip-link").length },
    imgs: imgs.length,
    imgNoAlt: imgs.filter((i) => !i.hasAttribute("alt")).length,
    imgEmptyAlt: imgs.filter((i) => i.getAttribute("alt") === "").length,
    iframes: q("iframe").length,
    iframeNoTitle: q("iframe").filter((f) => !f.hasAttribute("title")).length,
    tables: tables.length,
    tablesNoTh: tables.filter((t) => !t.querySelector("th")).length,
    links: anchors.length,
    linkNoName: anchors.filter((a) => !accName(a)).length,
    linkHash: anchors.filter((a) => (a.getAttribute("href") || "") === "#").length,
    linkJs: anchors.filter((a) => /^javascript:/i.test(a.getAttribute("href") || "")).length,
    targetBlankNoRel: anchors.filter((a) => a.target === "_blank" && !/noopener|noreferrer/.test(a.rel)).length,
    httpLinks: anchors.filter((a) => /^http:\/\//i.test(a.getAttribute("href") || "")).length,
    externalLinks: anchors
      .filter((a) => {
        try {
          const u = new URL(a.getAttribute("href"), location.href);
          return u.origin !== location.origin;
        } catch (e) {
          return false;
        }
      })
      .map((a) => a.href)
      .slice(0, 10),
    internalLinks: [...new Set(internal)],
    buttons: buttons.length,
    buttonNoName: buttons.filter((b) => !accName(b)).length,
    inputs: inputs.length,
    inputUnlabelled: inputs.filter((i) => !labelled(i) && i.type !== "hidden").length,
    badLabels: q("label[for]")
      .map((l) => attr(l, "for"))
      .filter((id) => {
        const t = document.getElementById(id);
        return !t || !/^(INPUT|SELECT|TEXTAREA|BUTTON|METER|OUTPUT|PROGRESS)$/.test(t.tagName);
      }),
    navNames: q("nav").map((n) => {
      const by = attr(n, "aria-labelledby");
      const named =
        attr(n, "aria-label") ||
        (by && document.getElementById(by) ? txt(document.getElementById(by)) : "");
      return named || "(unnamed)";
    }),
    dupIds,
    domNodes: q("*").length,
    scripts: q("script[src]").length,
    stylesheets: q('link[rel="stylesheet"]').length,
    inlineHandlers: q("*").filter((el) => Array.from(el.attributes).some((a) => /^on/.test(a.name))).length,
    positiveTabindex: q("[tabindex]").filter((el) => +el.getAttribute("tabindex") > 0).length,
    focusableHidden,
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    overflowing,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    bodyColor: getComputedStyle(document.body).color,
    smallTargets: smallTargets.slice(0, 10),
    smallTargetCount: smallTargets.length,
    textWords: (document.body.innerText || "").trim().split(/\s+/).filter(Boolean).length,
    resourceCount: performance.getEntriesByType("resource").length,
    resourceBytes: performance.getEntriesByType("resource").reduce((s, e) => s + (e.transferSize || 0), 0)
  };
}
