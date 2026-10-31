/* Dev only: post-process article HTML files to add advanced blog features:
   reading time, table of contents, related posts, enhanced JSON-LD,
   hero section, author bio, callout boxes, reading progress bar,
   newsletter signup, social sharing, last updated date.

   Run: node .shots/gen-blog-features.js
   Idempotent (safe to re-run).
*/

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const WPM = 200;
const config = require("./blog-config.js");

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function wordCount(text) {
  return text.split(/\s+/).filter((w) => w.length > 0).length;
}

function readingTimeMinutes(words) {
  return Math.ceil(words / WPM);
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/&[a-z]+;/gi, "")
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function extractHeadings(html) {
  const headings = [];
  const mainMatch = html.match(/<article[^>]*id="main-content"[^>]*>([\s\S]*?)<\/article>/);
  if (!mainMatch) return headings;
  let main = mainMatch[1];

  /* Remove existing TOC nav so its "Contents" title isn't listed */
  main = main.replace(/<nav class="toc"[\s\S]*?<\/nav>\n*/, "");

  const headingRegex = /<(h[23])[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = headingRegex.exec(main)) !== null) {
    const text = stripTags(m[2]).replace(/\s+/g, " ").trim();
    if (!text) continue;
    headings.push({ level: m[1], text, id: "toc-" + slugify(text) });
  }
  return headings;
}

function buildToc(headings) {
  if (!headings.length) return "";
  let html = '<nav class="toc" aria-label="Table of contents">\n';
  html += '<h2 class="toc-title">Contents</h2>\n<ul class="toc-list">\n';

  let currentH2 = null;
  for (const h of headings) {
    if (h.level === "h2") {
      if (currentH2) {
        if (currentH2.hasH3) html += "</ul>\n";
        html += "</li>\n";
      }
      html += `<li class="toc-l1"><a href="#${h.id}">${esc(h.text)}</a>`;
      currentH2 = h;
    } else if (h.level === "h3" && currentH2) {
      if (!currentH2.hasH3) {
        html += "<ul class=\"toc-sublist\">\n";
        currentH2.hasH3 = true;
      }
      html += `<li class="toc-l2"><a href="#${h.id}">${esc(h.text)}</a></li>\n`;
    }
  }
  if (currentH2) {
    if (currentH2.hasH3) html += "</ul>\n";
    html += "</li>\n";
  }
  html += "</ul>\n</nav>\n";
  return html;
}

function relatedPosts(currentFile, category, all) {
  return all.filter((a) => a.category === category && a.file !== currentFile).slice(0, 4);
}

function buildRelated(related) {
  if (!related.length) return "";
  let html = '<section class="related-posts" aria-labelledby="related-heading">\n';
  html += '<h2 id="related-heading" class="related-heading">Related articles</h2>\n';
  html += '<ul class="related-list">\n';
  for (const r of related) {
    html += `<li class="related-item"><a href="${esc(r.file)}">${esc(r.title || r.file)}</a></li>\n`;
  }
  html += "</ul>\n</section>\n";
  return html;
}

function addIdsToHeadings(html) {
  return html.replace(/<(h[23])([^>]*)>([\s\S]*?)<\/\1>/gi, (match, level, attrs, inner) => {
    if (attrs.includes('id="')) return match;
    const text = stripTags(inner).replace(/\s+/g, " ").trim();
    if (!text) return match;
    const id = "toc-" + slugify(text);
    return `<${level}${attrs} id="${id}">${inner}</${level}>`;
  });
}

const ARTICLES = [
  { file: "contrast-vs-webaim.html", category: "color", type: "comparison", title: "Contrast Checker vs WebAIM", tags: ["contrast", "accessibility", "webaim", "design"], heroBadge: "Comparison" },
  { file: "emi-vs-bankrate.html", category: "calculators", type: "comparison", title: "EMI Calculator vs Bankrate", tags: ["emi", "loan", "amortisation", "bankrate", "comparison", "privacy"], heroBadge: "Comparison" },
  { file: "qr-vs-qr-code-monkey.html", category: "developer", type: "comparison", title: "QR Generator vs QR Code Monkey", tags: ["qr", "qr-code", "generator", "privacy", "comparison"], heroBadge: "Comparison" },
  { file: "subnet-vs-calculator-net.html", category: "networking", type: "comparison", title: "Subnet Calculator vs Calculator.net", tags: ["subnet", "cidr", "networking", "calculator", "comparison", "privacy"], heroBadge: "Comparison" },
  { file: "uuid-vs-uuidtools.html", category: "security", type: "comparison", title: "UUID Generator vs uuid.tools", tags: ["uuid", "ulid", "nanoid", "generator", "security", "comparison"], heroBadge: "Comparison" },
  { file: "cidr-subnet-masks.html", category: "networking", type: "article", title: "CIDR and Subnet Masks Explained", tags: ["cidr", "subnet", "networking", "ip", "ipv4", "guide"], heroBadge: "Guide" },
  { file: "cron-syntax-explained.html", category: "developer", type: "article", title: "Cron Syntax Explained", tags: ["cron", "scheduler", "automation", "guide", "developer"], heroBadge: "Guide" },
  { file: "csv-vs-json-when-to-use-each.html", category: "text", type: "article", title: "CSV vs JSON: When to Use Each", tags: ["csv", "json", "data", "formats", "conversion", "guide"], heroBadge: "Guide" },
  { file: "hash-lengths-explained.html", category: "security", type: "article", title: "Hash Lengths and What They Tell You", tags: ["hash", "md5", "sha", "cryptography", "security", "guide"], heroBadge: "Guide" },
  { file: "how-loan-amortisation-works.html", category: "calculators", type: "article", title: "How Loan Amortisation Actually Works", tags: ["loan", "amortisation", "mortgage", "interest", "finance", "guide"], heroBadge: "Guide" },
  { file: "percentage-change-sign-errors.html", category: "calculators", type: "article", title: "Percentage Change Without Sign Errors", tags: ["percentage", "change", "math", "calculation", "guide"], heroBadge: "Guide" },
  { file: "password-entropy-explained.html", category: "security", type: "article", title: "Password Entropy Explained", tags: ["password", "entropy", "security", "authentication", "guide"], heroBadge: "Guide" },
  { file: "rgb-vs-hex-vs-oklch.html", category: "color", type: "article", title: "RGB vs HEX vs OKLCH: Which Colour Format to Use", tags: ["color", "rgb", "hex", "oklch", "css", "design", "guide"], heroBadge: "Guide" },
  { file: "time-zones-and-daylight-saving.html", category: "converters", type: "article", title: "Time Zones and Daylight Saving Explained", tags: ["timezone", "utc", "daylight-saving", "time", "guide"], heroBadge: "Guide" },
  { file: "wcag-contrast-practice.html", category: "color", type: "article", title: "WCAG Contrast in Practice", tags: ["wcag", "contrast", "accessibility", "a11y", "design", "guide"], heroBadge: "Guide" },
];

function buildHero(article) {
  const badge = article.heroBadge || "Article";
  const typeLabel = article.type === "comparison" ? "Head-to-head comparison" : "Guide";
  return `
  <section class="article-hero" aria-labelledby="article-title">
    <span class="hero-badge">${esc(badge)}</span>
    <p class="hero-dek">${esc(typeLabel)} &middot; ${article.readingTime} min read</p>
  </section>
`;
}

function buildSocialShare(article) {
  const url = encodeURIComponent("https://tools.devstackio.com/" + article.file);
  const text = encodeURIComponent(article.title);
  const shares = [
    { name: "twitter", label: "Twitter", href: `https://twitter.com/intent/tweet?text=${text}&url=${url}` },
    { name: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${url}` },
    { name: "hackernews", label: "Hacker News", href: `https://news.ycombinator.com/submitlink?u=${url}&t=${text}` },
    { name: "email", label: "Email", href: `mailto:?subject=${text}&body=${url}` },
    { name: "copy", label: "Copy link", href: "#", onclick: "copyLink(this)" }
  ];

  let html = '<div class="article-share" aria-label="Share this article">\n';
  html += '<button class="share-toggle" aria-expanded="false" aria-controls="share-list">Share</button>\n';
  html += '<ul class="share-list" id="share-list" hidden>\n';
  for (const s of shares) {
    const onclick = s.onclick ? ` onclick="${s.onclick}"` : "";
    html += `<li class="share-item"><a class="share-link share-${s.name}" href="${esc(s.href)}"${onclick} target="_blank" rel="noopener">${esc(s.label)}</a></li>\n`;
  }
  html += "</ul>\n</div>\n";
  return html;
}

function buildAuthorBio() {
  const a = config.author;
  return `
  <section class="author-bio" aria-labelledby="author-heading">
    <h2 id="author-heading" class="author-heading">Written by</h2>
    <div class="author-content">
      <img class="author-avatar" src="${esc(a.avatar)}" alt="${esc(a.name)}" width="48" height="48" loading="lazy" onerror="this.style.display='none'">
      <div class="author-info">
        <h3 class="author-name">${esc(a.name)}</h3>
        <p class="author-bio">${esc(a.bio)}</p>
        <a class="author-link" href="${esc(a.url)}">About the author &rarr;</a>
      </div>
    </div>
  </section>
`;
}

function buildNewsletter() {
  const n = config.newsletter;
  return `
  <section class="newsletter-signup" aria-labelledby="newsletter-heading">
    <h2 id="newsletter-heading" class="newsletter-heading">${esc(n.title)}</h2>
    <p class="newsletter-dek">${esc(n.description)}</p>
    <form class="newsletter-form" action="#" method="post" novalidate>
      <label class="newsletter-label" for="newsletter-email">${esc(n.label)}</label>
      <input class="newsletter-input" id="newsletter-email" type="email" placeholder="${esc(n.inputPlaceholder)}" required>
      <button class="newsletter-btn btn btn--primary" type="submit">${esc(n.button)}</button>
      <p class="newsletter-note">No spam. Unsubscribe anytime.</p>
    </form>
  </section>
`;
}

function buildProgressBar() {
  return `
  <div class="reading-progress" aria-hidden="true">
    <div class="reading-progress-bar"></div>
  </div>
`;
}

function processArticle(article) {
  const filePath = path.join(root, article.file);
  let html = fs.readFileSync(filePath, "utf8");
  let changed = false;

  /* ---- 1. Reading time from #main-content text ---- */
  const mainMatch = html.match(/<article[^>]*id="main-content"[^>]*>([\s\S]*?)<\/article>/);
  let rtMinutes = 0;
  let wc = 0;
  if (mainMatch) {
    wc = wordCount(stripTags(mainMatch[1]));
    rtMinutes = readingTimeMinutes(wc);
  }
  article.readingTime = rtMinutes;
  article.wordCount = wc;

  /* ---- 2. Headings + TOC ---- */
  const headings = extractHeadings(html);
  const hasToc = headings.length > 0;

  if (hasToc) {
    const newHtml = addIdsToHeadings(html);
    if (newHtml !== html) { html = newHtml; changed = true; }

    const tocHtml = buildToc(headings);
    html = html.replace(/<nav class="toc"[\s\S]*?<\/nav>\n*/, "");
    if (tocHtml) {
      html = html.replace(/(<article[^>]*id="main-content"[^>]*>)/, "$1\n" + tocHtml + "\n");
      changed = true;
    }
  }

  /* ---- 3. Reading time in page-head ---- */
  if (rtMinutes > 0 && !html.includes('class="reading-time"')) {
    const rtHtml = `<p class="reading-time">${rtMinutes} min read &middot; ${wc} words</p>`;
    const pRegex = /(<p[^>]*>The direct answer:[\s\S]*?<\/p>)/;
    if (html.match(pRegex)) {
      html = html.replace(pRegex, "$1\n        " + rtHtml);
      changed = true;
    }
  }

  /* ---- 4. Hero section (badge + dek) after page-head close ---- */
  if (!html.includes('class="article-hero"')) {
    const heroHtml = buildHero(article);
    const pageHeadClose = /(<\/div>\s*<\/div>\s*<\/div>\s*)/;
    if (html.match(pageHeadClose)) {
      html = html.replace(pageHeadClose, "$1\n" + heroHtml + "\n");
      changed = true;
    }
  }

  /* ---- 5. Social share buttons after the intro paragraph ---- */
  if (!html.includes('class="article-share"')) {
    const shareHtml = buildSocialShare(article);
    const introEnd = /(<p class="reading-time">[\s\S]*?<\/p>\s*<\/div>\s*<\/div>\s*<\/div>\s*)/;
    if (html.match(introEnd)) {
      html = html.replace(introEnd, "$1" + shareHtml);
      changed = true;
    }
  }

  /* ---- 6. Related posts before article footer ---- */
  const related = relatedPosts(article.file, article.category, ARTICLES);
  const relatedHtml = buildRelated(related);
  if (relatedHtml && !html.includes('class="related-posts"')) {
    const articleFooterRegex = /(<\/section>\s*\n*)(<footer>)/;
    if (html.match(articleFooterRegex)) {
      html = html.replace(articleFooterRegex, "$1\n" + relatedHtml + "$2");
      changed = true;
    } else {
      const fbRegex = /(\s*)<footer>(\s*<address>)/;
      if (html.match(fbRegex)) {
        html = html.replace(fbRegex, relatedHtml + "$1<footer>$2");
        changed = true;
      }
    }
  }

  /* ---- 7. Author bio card after related posts (or before footer if no related) ---- */
  if (!html.includes('class="author-bio"')) {
    const authorHtml = buildAuthorBio();
    if (relatedHtml) {
      /* Insert author bio right before the article's inner <footer> */
      const fbRegex = /(\s*)<footer>(\s*<address>)/;
      if (html.match(fbRegex)) {
        html = html.replace(fbRegex, authorHtml + "$1<footer>$2");
        changed = true;
      } else {
        html = html.replace(/<\/article>/, authorHtml + "</article>");
        changed = true;
      }
    } else {
      const fbRegex = /(\s*)<footer>(\s*<address>)/;
      if (html.match(fbRegex)) {
        html = html.replace(fbRegex, authorHtml + "$1<footer>$2");
        changed = true;
      } else {
        html = html.replace(/<\/article>/, authorHtml + "</article>");
        changed = true;
      }
    }
  }

  /* ---- 8. Newsletter signup after author bio ---- */
  if (config.newsletter && !html.includes('class="newsletter-signup"')) {
    const newsletterHtml = buildNewsletter();
    html = html.replace(/<\/article>/, newsletterHtml + "</article>");
    changed = true;
  }

  /* ---- 9. Reading progress bar before article tag ---- */
  if (!html.includes('class="reading-progress"')) {
    const progressHtml = buildProgressBar();
    html = html.replace(/(<article[^>]*id="main-content"[^>]*>)/, progressHtml + "$1");
    changed = true;
  }

  /* ---- 10. Enhance JSON-LD Article ---- */
  const jsonLdRegex = /<script type="application\/ld\+json">\s*(\{[\s\S]*?\})\s*<\/script>/g;
  html = html.replace(jsonLdRegex, (match, jsonStr) => {
    try {
      const obj = JSON.parse(jsonStr);
      if (obj["@type"] === "Article") {
        let modified = false;
        if (wc > 0 && obj.wordCount === undefined) { obj.wordCount = wc; modified = true; }
        if (article.tags && obj.keywords === undefined) { obj.keywords = article.tags; modified = true; }
        if (obj.isPartOf === undefined) {
          obj.isPartOf = {
            "@type": "Blog",
            "@id": "https://tools.devstackio.com/articles.html",
            "name": "Toolbench Articles",
            "publisher": {
              "@type": "Organization",
              "@id": "https://tools.devstackio.com/",
              "name": "Toolbench"
            }
          };
          modified = true;
        }
        if (obj.datePublished && !obj.dateModified) {
          obj.dateModified = obj.datePublished;
          modified = true;
        }
        if (config.author && obj.author && !obj.author.image) {
          obj.author.image = config.author.avatar;
          modified = true;
        }
        if (modified) {
          return `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2)}\n</script>`;
        }
      }
    } catch (e) {}
    return match;
  });

  fs.writeFileSync(filePath, html);
  console.log(`updated ${article.file} (${wc} words, ${rtMinutes} min, ${headings.length} headings, ${related.length} related)`);
}

function main() {
  console.log(`Processing ${ARTICLES.length} articles...\n`);
  for (const article of ARTICLES) {
    processArticle(article);
  }
  console.log("\nDone.");
}

if (require.main === module) {
  main();
}

module.exports = { ARTICLES, processArticle, extractHeadings, buildToc, slugify };
