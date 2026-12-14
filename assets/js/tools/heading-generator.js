/* ==========================================================================
   DevstackIO Tools — Heading Tag Generator
   Semantic H1-H6 outline builder with accessibility checking and HTML/Markdown export.
   Build proper document structure.
   ========================================================================== */

(function () {
  "use strict";

  var HEADING_LEVELS = [
    { level: 1, tag: "h1", name: "H1 — Main Title", max: 1, required: true },
    { level: 2, tag: "h2", name: "H2 — Section", max: -1, required: false },
    { level: 3, tag: "h3", name: "H3 — Subsection", max: -1, required: false },
    { level: 4, tag: "h4", name: "H4 — Sub-subsection", max: -1, required: false },
    { level: 5, tag: "h5", name: "H5 — Detail", max: -1, required: false },
    { level: 6, tag: "h6", name: "H6 — Fine Detail", max: -1, required: false }
  ];

  var TEMPLATES = {
    "blank": { name: "Blank Document", headings: [] },
    "article": {
      name: "Blog Article",
      headings: [
        { level: 1, text: "Article Title" },
        { level: 2, text: "Introduction" },
        { level: 2, text: "Main Point 1" },
        { level: 3, text: "Supporting Detail" },
        { level: 2, text: "Main Point 2" },
        { level: 3, text: "Supporting Detail" },
        { level: 2, text: "Conclusion" }
      ]
    },
    "documentation": {
      name: "Technical Documentation",
      headings: [
        { level: 1, text: "Document Title" },
        { level: 2, text: "Overview" },
        { level: 2, text: "Getting Started" },
        { level: 3, text: "Prerequisites" },
        { level: 3, text: "Installation" },
        { level: 2, text: "Usage" },
        { level: 3, text: "Basic Example" },
        { level: 3, text: "Advanced Configuration" },
        { level: 2, text: "API Reference" },
        { level: 3, text: "Methods" },
        { level: 3, text: "Events" },
        { level: 2, text: "Troubleshooting" },
        { level: 2, text: "Contributing" }
      ]
    },
    "landing": {
      name: "Landing Page",
      headings: [
        { level: 1, text: "Product Name" },
        { level: 2, text: "Hero Section" },
        { level: 2, text: "Features" },
        { level: 3, text: "Feature 1" },
        { level: 3, text: "Feature 2" },
        { level: 3, text: "Feature 3" },
        { level: 2, text: "Pricing" },
        { level: 2, text: "Testimonials" },
        { level: 2, text: "FAQ" },
        { level: 2, text: "Call to Action" }
      ]
    },
    "legal": {
      name: "Legal Document",
      headings: [
        { level: 1, text: "Document Title" },
        { level: 2, text: "1. Definitions" },
        { level: 2, text: "2. Scope" },
        { level: 2, text: "3. Terms & Conditions" },
        { level: 3, text: "3.1 Term" },
        { level: 3, text: "3.2 Termination" },
        { level: 2, text: "4. Liability" },
        { level: 2, text: "5. Governing Law" },
        { level: 2, text: "6. Signatures" }
      ]
    }
  };

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function escAttr(s) {
    return String(s).replace(/"/g, "&quot;");
  }

  function generateId(text) {
    return text.toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .substring(0, 50);
  }

  function checkOutline(headings) {
    var issues = [];
    var h1Count = 0;
    var lastLevel = 0;
    var levelCounts = {};

    headings.forEach(function(h, i) {
      // Count H1s
      if (h.level === 1) h1Count++;

      // Check level skipping (e.g., H1 -> H3)
      if (i > 0 && h.level > lastLevel + 1) {
        issues.push({
          type: "skip",
          index: i,
          message: "Heading level jumps from H" + lastLevel + " to H" + h.level + " (should not skip levels)",
          severity: "error"
        });
      }

      // Count levels
      levelCounts[h.level] = (levelCounts[h.level] || 0) + 1;

      lastLevel = h.level;
    });

    // H1 count
    if (h1Count === 0 && headings.length > 0) {
      issues.push({
        type: "missing-h1",
        message: "Document should have exactly one H1 (main title)",
        severity: "error"
      });
    } else if (h1Count > 1) {
      issues.push({
        type: "multiple-h1",
        message: "Document has " + h1Count + " H1 headings (should have exactly one)",
        severity: "warning"
      });
    }

    // Empty headings
    headings.forEach(function(h, i) {
      if (!h.text.trim()) {
        issues.push({
          type: "empty",
          index: i,
          message: "Heading at position " + (i + 1) + " is empty",
          severity: "error"
        });
      }
    });

    // Duplicate IDs
    var ids = {};
    headings.forEach(function(h, i) {
      var id = generateId(h.text);
      if (ids[id]) {
        issues.push({
          type: "duplicate-id",
          index: i,
          message: "Heading generates duplicate ID: '" + id + "'",
          severity: "warning"
        });
      } else {
        ids[id] = true;
      }
    });

    return issues;
  }

  function renderOutline(headings, format) {
    var html = "";
    var md = "";

    headings.forEach(function(h, i) {
      var id = generateId(h.text);
      var indent = "  ".repeat(h.level - 1);

      // HTML
      html += indent + "<" + h.tag + ' id="' + escAttr(id) + '">' + esc(h.text) + "</" + h.tag + ">\n";

      // Markdown
      md += "#".repeat(h.level) + " " + h.text + "\n\n";
    });

    return { html: html, markdown: md };
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Build Outline</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="hg-template"><span>template</span></label>' +
      '<select class="sel" id="hg-template">' +
      Object.keys(TEMPLATES).map(function(k) {
        return '<option value="' + k + '">' + TEMPLATES[k].name + '</option>';
      }).join('') +
      '</select>' +
      '<p class="hint">Starting templates. Choose Blank to start fresh.</p>' +
      '</div>' +

      '<div id="hg-headings-list"></div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="hg-add-h1">Add H1</button>' +
      '<button class="btn" type="button" id="hg-add-h2">Add H2</button>' +
      '<button class="btn" type="button" id="hg-add-h3">Add H3</button>' +
      '<button class="btn" type="button" id="hg-add-h4">Add H4</button>' +
      '<button class="btn" type="button" id="hg-add-h5">Add H5</button>' +
      '<button class="btn" type="button" id="hg-add-h6">Add H6</button>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn" type="button" id="hg-validate">Validate Outline</button>' +
      '<button class="btn" type="button" id="hg-clear">Clear All</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="hg-issues" hidden></div>' +

      '<div class="callout" data-tone="ok" id="hg-valid" hidden>' +
      '<strong>✓ Outline is valid</strong> — No accessibility issues found.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Preview & Export</b></div>' +
      '<div class="pane-b">' +

      '<div class="field" style="margin-bottom:14px">' +
      '<label class="lbl" for="hg-doc-title"><span>document title (for export)</span></label>' +
      '<input class="inp" id="hg-doc-title" type="text" placeholder="My Document">' +
      '</div>' +

      '<div style="display:grid;gap:14px;margin-bottom:14px">' +
      '<div class="stat"><span>Headings</span><b id="hg-count">0</b></div>' +
      '<div class="stat"><span>H1 count</span><b id="hg-h1-count">0</b></div>' +
      '<div class="stat"><span>Max depth</span><b id="hg-max-depth">0</b></div>' +
      '<div class="stat"><span>Issues</span><b id="hg-issue-count" class="bad">0</b></div>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl"><span>HTML preview</span></label>' +
      '<div class="preview-fit" id="hg-preview" style="min-height:200px;background:var(--panel);border:var(--hairline);border-radius:var(--radius);overflow:auto;padding:20px"></div>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="hg-copy-html">Copy HTML</button>' +
      '<button class="btn" type="button" id="hg-copy-md">Copy Markdown</button>' +
      '<button class="btn" type="button" id="hg-download-html">Download .html</button>' +
      '<button class="btn" type="button" id="hg-download-md">Download .md</button>' +
      '</div>' +

      '<div class="out" id="hg-output" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var state = { headings: [] };
    var el = {
      template: root.querySelector("#hg-template"),
      list: root.querySelector("#hg-headings-list"),
      issues: root.querySelector("#hg-issues"),
      valid: root.querySelector("#hg-valid"),
      preview: root.querySelector("#hg-preview"),
      count: root.querySelector("#hg-count"),
      h1Count: root.querySelector("#hg-h1-count"),
      maxDepth: root.querySelector("#hg-max-depth"),
      issueCount: root.querySelector("#hg-issue-count"),
      docTitle: root.querySelector("#hg-doc-title"),
      output: root.querySelector("#hg-output")
    };

    function renderList() {
      var html = "";
      if (state.headings.length === 0) {
        html = '<p class="hint" style="text-align:center;padding:20px">No headings yet. Add one above or choose a template.</p>';
      } else {
        state.headings.forEach(function(h, i) {
          var levelClass = "h" + h.level;
          var badgeColor = "";
          if (h.level === 1) badgeColor = "var(--signal)";
          else if (h.level === 2) badgeColor = "var(--ok)";
          else if (h.level <= 3) badgeColor = "var(--accent)";
          else badgeColor = "var(--ink-dim)";

          html +=
            '<div class="heading-item" style="display:flex;align-items:center;gap:8px;padding:8px;border:var(--hairline);border-radius:var(--radius);margin-bottom:6px;background:var(--panel)">' +
            '<span style="background:' + badgeColor + ';color:var(--on-signal);padding:2px 8px;border-radius:var(--radius);font-family:var(--ff-mono);font-size:var(--step--2);font-weight:600;min-width:36px;text-align:center">H' + h.level + '</span>' +
            '<input type="text" class="inp" data-index="' + i + '" value="' + escAttr(h.text) + '" style="flex:1" placeholder="Heading text...">' +
            '<select class="sel" data-index="' + i + '" style="width:auto">' +
            HEADING_LEVELS.map(function(l) {
              return '<option value="' + l.level + '"' + (l.level === h.level ? " selected" : "") + '>H' + l.level + '</option>';
            }).join('') +
            '</select>' +
            '<button class="btn btn--quiet btn--sm" type="button" data-action="up" data-index="' + i + '"' + (i === 0 ? " disabled" : "") + '>↑</button>' +
            '<button class="btn btn--quiet btn--sm" type="button" data-action="down" data-index="' + i + '"' + (i === state.headings.length - 1 ? " disabled" : "") + '>↓</button>' +
            '<button class="btn btn--quiet btn--sm" type="button" data-action="delete" data-index="' + i + '" style="color:var(--bad)">✕</button>' +
            '</div>';
        });
      }
      el.list.innerHTML = html;

      // Bind events
      root.querySelectorAll(".heading-item input").forEach(function(input) {
        input.addEventListener("input", function() {
          var idx = parseInt(this.dataset.index);
          state.headings[idx].text = this.value;
          state.headings[idx].tag = "h" + state.headings[idx].level;
          refresh();
        });
      });
      root.querySelectorAll(".heading-item select").forEach(function(select) {
        select.addEventListener("change", function() {
          var idx = parseInt(this.dataset.index);
          var newLevel = parseInt(this.value);
          state.headings[idx].level = newLevel;
          state.headings[idx].tag = "h" + newLevel;
          refresh();
        });
      });
      root.querySelectorAll(".heading-item button[data-action]").forEach(function(btn) {
        btn.addEventListener("click", function() {
          var idx = parseInt(this.dataset.index);
          var action = this.dataset.action;
          if (action === "up" && idx > 0) {
            var temp = state.headings[idx];
            state.headings[idx] = state.headings[idx - 1];
            state.headings[idx - 1] = temp;
          } else if (action === "down" && idx < state.headings.length - 1) {
            var temp = state.headings[idx];
            state.headings[idx] = state.headings[idx + 1];
            state.headings[idx + 1] = temp;
          } else if (action === "delete") {
            state.headings.splice(idx, 1);
          }
          refresh();
        });
      });
    }

    function refresh() {
      renderList();
      updateStats();
      validate();
      updatePreview();
    }

    function addHeading(level) {
      var text = "New H" + level + " Heading";
      state.headings.push({ level: level, text: text, tag: "h" + level });
      refresh();
    }

    function updateStats() {
      var h1Count = state.headings.filter(function(h) { return h.level === 1; }).length;
      var maxDepth = 0;
      for (var hi = 0; hi < state.headings.length; hi++) {
        if (state.headings[hi].level > maxDepth) maxDepth = state.headings[hi].level;
      }
      var issues = validate(true);

      el.count.textContent = state.headings.length;
      el.h1Count.textContent = h1Count;
      el.maxDepth.textContent = maxDepth;
      el.issueCount.textContent = issues.length;
      el.issueCount.className = issues.length > 0 ? "bad" : "ok";
    }

    function validate(silent) {
      var issues = checkOutline(state.headings);

      if (!silent) {
        if (issues.length === 0) {
          el.issues.hidden = true;
          el.valid.hidden = false;
        } else {
          el.valid.hidden = true;
          el.issues.hidden = false;
          el.issues.innerHTML =
            '<strong>Accessibility Issues:</strong>' +
            '<ul style="margin:8px 0 0 20px">' +
            issues.map(function(issue) {
              var color = issue.severity === "error" ? "var(--bad)" : "var(--signal)";
              return '<li style="color:' + color + ';margin:4px 0">' + issue.message + (issue.index !== undefined ? ' (position ' + (issue.index + 1) + ')' : '') + '</li>';
            }).join('') +
            '</ul>';
        }
      }
      return issues;
    }

    function updatePreview() {
      var html = "";
      if (state.headings.length === 0) {
        html = '<p style="color:var(--ink-dim);text-align:center;padding:40px">No headings to preview</p>';
      } else {
        var docTitle = el.docTitle.value || "Document";
        html = '<article style="font-family:system-ui,sans-serif;line-height:1.7;color:var(--ink)">' +
          '<h1 style="margin-bottom:1rem">' + esc(docTitle) + '</h1>' +
          state.headings.map(function(h) {
            return '<' + h.tag + ' style="margin:' + (h.level <= 2 ? "1.5rem 0 0.5rem" : "1rem 0 0.25rem") + ';font-size:' + (2.5 - h.level * 0.3) + 'rem;color:var(--ink)">' + esc(h.text) + '</' + h.tag + '>';
          }).join('\n') +
          '</article>';
      }
      el.preview.innerHTML = html;
    }

    function loadTemplate(name) {
      var tpl = TEMPLATES[name];
      state.headings = tpl.headings.map(function(h) {
        return { level: h.level, text: h.text, tag: "h" + h.level };
      });
      refresh();
    }

    function clearAll() {
      state.headings = [];
      refresh();
    }

    function exportHtml() {
      var docTitle = el.docTitle.value || "Document";
      var out = renderOutline(state.headings, "html");
      var fullHtml = '<!DOCTYPE html>\n<html lang="en">\n<head>\n' +
        '<meta charset="utf-8">\n' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<title>' + esc(docTitle) + '</title>\n' +
        '<style>\n' +
        'body { font-family: system-ui, sans-serif; line-height: 1.7; max-width: 800px; margin: 0 auto; padding: 2rem; color: #111; }\n' +
        'h1, h2, h3, h4, h5, h6 { color: #111; margin-top: 2rem; margin-bottom: 0.5rem; }\n' +
        'h1 { font-size: 2.5rem; } h2 { font-size: 2rem; } h3 { font-size: 1.5rem; }\n' +
        'h4 { font-size: 1.25rem; } h5 { font-size: 1rem; } h6 { font-size: 0.875rem; }\n' +
        'p { margin: 1rem 0; }\n' +
        '</style>\n' +
        '</head>\n<body>\n' +
        '<h1>' + esc(el.docTitle.value || "Document") + '</h1>\n' +
        out.html +
        '</body>\n</html>';
      el.output.textContent = fullHtml;
      el.output.hidden = false;
      TK.toast("HTML generated in output panel");
    }

    function exportMarkdown() {
      var docTitle = el.docTitle.value || "Document";
      var out = renderOutline(state.headings, "markdown");
      var fullMd = "# " + docTitle + "\n\n" + out.markdown;
      el.output.textContent = fullMd;
      el.output.hidden = false;
      TK.toast("Markdown generated in output panel");
    }

    function downloadHtml() {
      var docTitle = el.docTitle.value || "Document";
      var out = renderOutline(state.headings, "html");
      var fullHtml = '<!DOCTYPE html>\n<html lang="en">\n<head>\n' +
        '<meta charset="utf-8">\n' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<title>' + esc(docTitle) + '</title>\n' +
        '<style>\n' +
        'body { font-family: system-ui, sans-serif; line-height: 1.7; max-width: 800px; margin: 0 auto; padding: 2rem; color: #111; }\n' +
        'h1, h2, h3, h4, h5, h6 { color: #111; margin-top: 2rem; margin-bottom: 0.5rem; }\n' +
        'h1 { font-size: 2.5rem; } h2 { font-size: 2rem; } h3 { font-size: 1.5rem; }\n' +
        'h4 { font-size: 1.25rem; } h5 { font-size: 1rem; } h6 { font-size: 0.875rem; }\n' +
        'p { margin: 1rem 0; }\n' +
        '</style>\n' +
        '</head>\n<body>\n' +
        '<h1>' + esc(el.docTitle.value || "Document") + '</h1>\n' +
        out.html +
        '</body>\n</html>';
      var blob = new Blob([fullHtml], { type: "text/html" });
      TK.download("outline.html", blob, "text/html");
    }

    function downloadMarkdown() {
      var docTitle = el.docTitle.value || "Document";
      var out = renderOutline(state.headings, "markdown");
      var fullMd = "# " + docTitle + "\n\n" + out.markdown;
      var blob = new Blob([fullMd], { type: "text/markdown" });
      TK.download("outline.md", blob, "text/markdown");
    }

    function copyHtml() {
      var docTitle = el.docTitle.value || "Document";
      var out = renderOutline(state.headings, "html");
      var fullHtml = '<!DOCTYPE html>\n<html lang="en">\n<head>\n' +
        '<meta charset="utf-8">\n' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<title>' + esc(docTitle) + '</title>\n' +
        '</head>\n<body>\n' +
        '<h1>' + esc(el.docTitle.value || "Document") + '</h1>\n' +
        out.html +
        '</body>\n</html>';
      TK.copyFrom(el.copyHtml || document.querySelector("#hg-copy-html"), fullHtml);
    }

    function copyMarkdown() {
      var docTitle = el.docTitle.value || "Document";
      var out = renderOutline(state.headings, "markdown");
      var fullMd = "# " + docTitle + "\n\n" + out.markdown;
      TK.copyFrom(el.copyMd || document.querySelector("#hg-copy-md"), fullMd);
    }

    function clearAll() {
      state.headings = [];
      refresh();
    }

    // Event listeners
    el.template.addEventListener("change", function() {
      loadTemplate(this.value);
    });

    root.querySelector("#hg-add-h1").addEventListener("click", function() { addHeading(1); });
    root.querySelector("#hg-add-h2").addEventListener("click", function() { addHeading(2); });
    root.querySelector("#hg-add-h3").addEventListener("click", function() { addHeading(3); });
    root.querySelector("#hg-add-h4").addEventListener("click", function() { addHeading(4); });
    root.querySelector("#hg-add-h5").addEventListener("click", function() { addHeading(5); });
    root.querySelector("#hg-add-h6").addEventListener("click", function() { addHeading(6); });

    root.querySelector("#hg-validate").addEventListener("click", function() { validate(false); });
    root.querySelector("#hg-clear").addEventListener("click", clearAll);

    root.querySelector("#hg-copy-html").addEventListener("click", exportHtml);
    root.querySelector("#hg-copy-md").addEventListener("click", exportMarkdown);
    root.querySelector("#hg-download-html").addEventListener("click", downloadHtml);
    root.querySelector("#hg-download-md").addEventListener("click", downloadMarkdown);
    root.querySelector("#hg-copy-html").addEventListener("click", copyHtml);
    root.querySelector("#hg-copy-md").addEventListener("click", copyMarkdown);

    el.docTitle.addEventListener("input", updatePreview);

    // Initialize
    loadTemplate("blank");
    el.docTitle.value = "My Document";
    refresh();
  }

  TK.mount("heading-generator", render);
})();
