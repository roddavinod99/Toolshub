/* ==========================================================================
   Devstackio Tools — CSP Evaluator
   Analyze Content Security Policy headers for security gaps, unsafe directives,
   and best practices. Evaluate CSP headers for security compliance.
   ========================================================================== */

(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var DIRECTIVES = {
    "default-src": { desc: "Default fallback for other fetch directives", recommends: ["'self'"] },
    "script-src": { desc: "Valid sources for JavaScript", recommends: ["'self'"], unsafe: ["'unsafe-inline'", "'unsafe-eval'", "'unsafe-hashes'"] },
    "script-src-elem": { desc: "Valid sources for script elements", recommends: ["'self'"], unsafe: ["'unsafe-inline'", "'unsafe-hashes'"] },
    "script-src-attr": { desc: "Valid sources for event handlers", recommends: ["'none'"], unsafe: ["'unsafe-inline'", "'unsafe-hashes'"] },
    "style-src": { desc: "Valid sources for stylesheets", recommends: ["'self'"], unsafe: ["'unsafe-inline'"] },
    "style-src-elem": { desc: "Valid sources for style elements", recommends: ["'self'"], unsafe: ["'unsafe-inline'"] },
    "style-src-attr": { desc: "Valid sources for style attributes", recommends: ["'none'"], unsafe: ["'unsafe-inline'"] },
    "img-src": { desc: "Valid sources for images", recommends: ["'self'", "data:"] },
    "font-src": { desc: "Valid sources for fonts", recommends: ["'self'", "data:"] },
    "connect-src": { desc: "Valid sources for fetch/XHR/WebSocket", recommends: ["'self'"] },
    "media-src": { desc: "Valid sources for audio/video", recommends: ["'self'"] },
    "object-src": { desc: "Valid sources for plugins", recommends: ["'none'"] },
    "frame-src": { desc: "Valid sources for frames", recommends: ["'self'"] },
    "frame-ancestors": { desc: "Valid parents that can embed this page", recommends: ["'self'"] },
    "base-uri": { desc: "Valid base URLs", recommends: ["'self'"] },
    "form-action": { desc: "Valid form action URLs", recommends: ["'self'"] },
    "manifest-src": { desc: "Valid sources for manifests", recommends: ["'self'"] },
    "worker-src": { desc: "Valid sources for workers", recommends: ["'self'"] },
    "prefetch-src": { desc: "Valid sources for prefetch", recommends: ["'self'"] },
    "child-src": { desc: "Valid sources for child frames/workers (deprecated)", recommends: ["'self'"] },
    "report-uri": { desc: "Deprecated violation report endpoint" },
    "report-to": { desc: "Violation report endpoint (modern)" },
    "upgrade-insecure-requests": { desc: "Upgrade HTTP to HTTPS", type: "boolean" },
    "block-all-mixed-content": { desc: "Block mixed content (deprecated)", type: "boolean" },
    "require-trusted-types-for": { desc: "Require Trusted Types", values: ["'script'"] },
    "trusted-types": { desc: "Allowed Trusted Types policies" },
    "require-sri-for": { desc: "Require Subresource Integrity", values: ["script", "style", "script style"] }
  };

  var SOURCE_EXPRESSIONS = {
    "'none'": { safe: true, desc: "Nothing allowed" },
    "'self'": { safe: true, desc: "Same origin" },
    "'strict-dynamic'": { safe: true, desc: "Allow scripts from trusted scripts" },
    "'unsafe-inline'": { safe: false, severity: "high", desc: "Allows inline scripts/styles — major XSS risk" },
    "'unsafe-eval'": { safe: false, severity: "high", desc: "Allows eval() and similar — code injection risk" },
    "'unsafe-hashes'": { safe: false, severity: "medium", desc: "Allows inline scripts by hash — limited mitigation" },
    "https:": { safe: true, desc: "Any HTTPS origin" },
    "http:": { safe: false, severity: "medium", desc: "Any HTTP origin — mixed content risk" },
    "data:": { safe: false, severity: "low", desc: "Data URIs — can bypass restrictions" },
    "blob:": { safe: true, desc: "Blob URIs" },
    "filesystem:": { safe: true, desc: "Filesystem URIs" },
    "mediastream:": { safe: true, desc: "MediaStream URIs" }
  };

  var COMMON_HOSTS = {
    "google-analytics.com": "Google Analytics",
    "googletagmanager.com": "Google Tag Manager",
    "cdn.jsdelivr.net": "jsDelivr CDN",
    "unpkg.com": "unpkg CDN",
    "cdnjs.cloudflare.com": "Cloudflare CDN",
    "code.jquery.com": "jQuery CDN",
    "maxcdn.bootstrapcdn.com": "Bootstrap CDN",
    "ajax.googleapis.com": "Google Libraries API",
    "connect.facebook.net": "Facebook SDK",
    "platform.twitter.com": "Twitter SDK",
    "platform.linkedin.com": "LinkedIn SDK",
    "cdn.syndication.twimg.com": "Twitter Syndication",
    "www.google.com": "Google Services",
    "www.gstatic.com": "Google Static",
    "apis.google.com": "Google APIs",
    "maps.googleapis.com": "Google Maps API",
    "www.youtube.com": "YouTube Embed",
    "player.vimeo.com": "Vimeo Embed",
    "cdn.jsdelivr.net": "jsDelivr",
    "cdn.jsdelivr.net/npm": "jsDelivr npm"
  };

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function parseCSP(header) {
    var directives = {};
    var parts = header.split(";");

    parts.forEach(function(part) {
      part = part.trim();
      if (!part) return;

      var spaceIdx = part.indexOf(" ");
      var directive = spaceIdx >= 0 ? part.substring(0, spaceIdx).trim().toLowerCase() : part.toLowerCase();
      var value = spaceIdx >= 0 ? part.substring(spaceIdx + 1).trim() : "";

      if (!directives[directive]) directives[directive] = [];
      if (value) {
        value.split(/\s+/).forEach(function(source) {
          if (source) directives[directive].push(source.trim());
        });
      }
    });

    return directives;
  }

  function analyzeDirective(directive, sources) {
    var info = DIRECTIVES[directive] || { desc: "Unknown directive" };
    var issues = [];
    var hasUnsafe = false;
    var hasWildcard = false;
    var hasHttp = false;
    var hasData = false;
    var recognizedHosts = [];

    sources.forEach(function(source) {
      source = source.trim();

      // Check for unsafe keywords
      if (SOURCE_EXPRESSIONS[source]) {
        var expr = SOURCE_EXPRESSIONS[source];
        if (!expr.safe) {
          hasUnsafe = true;
          issues.push({
            severity: expr.severity || "medium",
            message: source + " — " + expr.desc,
            source: source
          });
        }
      }

      // Check for wildcards
      if (source === "*" || source.endsWith(":*") || source.startsWith("*.")) {
        hasWildcard = true;
        issues.push({
          severity: "medium",
          message: "Wildcard source: " + source + " — overly permissive",
          source: source
        });
      }

      // Check for HTTP
      if (source.startsWith("http:")) {
        hasHttp = true;
        issues.push({
          severity: "medium",
          message: "HTTP source (not HTTPS): " + source,
          source: source
        });
      }

      // Check for data:
      if (source === "data:") {
        hasData = true;
        issues.push({
          severity: "low",
          message: "Data URI allowed: " + source,
          source: source
        });
      }

      // Check known hosts
      Object.keys(COMMON_HOSTS).forEach(function(host) {
        if (source.includes(host)) {
          recognizedHosts.push({ source: source, host: host, name: COMMON_HOSTS[host] });
        }
      });
    });

    // Directive-specific checks
    if (directive === "script-src" || directive === "script-src-elem") {
      if (!sources.includes("'strict-dynamic'") && !sources.includes("'nonce-") && !sources.includes("'sha")) {
        issues.push({
          severity: "info",
          message: "Consider adding 'strict-dynamic' with nonces/hashes for better security",
          source: ""
        });
      }
    }

    if (directive === "frame-ancestors" && !sources.includes("'none'") && !sources.includes("'self'")) {
      issues.push({
        severity: "medium",
        message: "frame-ancestors should be 'none' or 'self' to prevent clickjacking",
        source: ""
      });
    }

    if (directive === "object-src" && !sources.includes("'none'")) {
      issues.push({
        severity: "medium",
        message: "object-src should be 'none' unless plugins are required",
        source: ""
      });
    }

    if (directive === "base-uri" && !sources.includes("'self'") && !sources.includes("'none'")) {
      issues.push({
        severity: "medium",
        message: "base-uri should be 'self' or 'none' to prevent base tag hijacking",
        source: ""
      });
    }

    return {
      directive: directive,
      description: info.desc,
      sources: sources,
      issues: issues,
      hasUnsafe: hasUnsafe,
      hasWildcard: hasWildcard,
      hasHttp: hasHttp,
      hasData: hasData,
      recognizedHosts: recognizedHosts
    };
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="csp-source"><span>input source</span></label>' +
      '<select class="sel" id="csp-source">' +
      '<option value="paste">Paste CSP header</option>' +
      '<option value="url">Fetch from URL</option>' +
      '</select>' +
      '</div>' +

      '<div class="field" id="csp-paste-wrapper">' +
      '<label class="lbl" for="csp-header"><span>CSP header value</span></label>' +
      '<textarea class="tinp" id="csp-header" rows="6" placeholder="default-src \'self\'; script-src \'self\' https://cdn.example.com; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data:;"></textarea>' +
      '<p class="hint">Paste the full CSP header value (without "Content-Security-Policy:").</p>' +
      '</div>' +

      '<div class="field" id="csp-url-wrapper" hidden>' +
      '<label class="lbl" for="csp-url"><span>URL to fetch CSP from</span></label>' +
      '<input class="inp" id="csp-url" type="url" placeholder="https://example.com">' +
      '<button class="btn btn--primary btn--sm" type="button" id="csp-fetch">Fetch CSP</button>' +
      '<p class="hint" id="csp-fetch-status"></p>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="csp-analyze">Analyze CSP</button>' +
      '<button class="btn" type="button" id="csp-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="csp-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Analysis is based on CSP Level 3 spec and common best practices. ' +
      'Does not guarantee protection against all attacks. Test thoroughly in staging.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
       '<div class="pane-h"><b>Analysis</b><button class="btn btn--sm" type="button" id="csp-copy">Copy analysis</button></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" id="csp-summary" hidden>' +
      '<div class="stat"><span>Directives</span><b id="csp-dir-count">0</b></div>' +
      '<div class="stat"><span>Errors</span><b id="csp-errors" class="bad">0</b></div>' +
      '<div class="stat"><span>Warnings</span><b id="csp-warnings" class="sig">0</b></div>' +
      '<div class="stat"><span>Info</span><b id="csp-info">0</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="bad" id="csp-errors-list" hidden>' +
      '<strong>Errors (High Risk)</strong>' +
      '<div id="csp-errors-content"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="csp-warnings-list" hidden>' +
      '<strong>Warnings (Medium Risk)</strong>' +
      '<div id="csp-warnings-content"></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="csp-info-list" hidden>' +
      '<strong>Info & Suggestions</strong>' +
      '<div id="csp-info-content"></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="csp-directives" hidden>' +
      '<strong>Directive Breakdown</strong>' +
      '<div id="csp-directives-content"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="csp-empty">' +
      'Paste a CSP header or fetch from a URL, then click Analyze.' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      source: root.querySelector("#csp-source"),
      pasteWrapper: root.querySelector("#csp-paste-wrapper"),
      header: root.querySelector("#csp-header"),
      urlWrapper: root.querySelector("#csp-url-wrapper"),
      url: root.querySelector("#csp-url"),
      fetch: root.querySelector("#csp-fetch"),
      fetchStatus: root.querySelector("#csp-fetch-status"),
      analyze: root.querySelector("#csp-analyze"),
      reset: root.querySelector("#csp-reset"),
      disclaimer: root.querySelector("#csp-disclaimer"),
      summary: root.querySelector("#csp-summary"),
      dirCount: root.querySelector("#csp-dir-count"),
      errors: root.querySelector("#csp-errors"),
      warnings: root.querySelector("#csp-warnings"),
      info: root.querySelector("#csp-info"),
      errorsList: root.querySelector("#csp-errors-list"),
      errorsContent: root.querySelector("#csp-errors-content"),
      warningsList: root.querySelector("#csp-warnings-list"),
      warningsContent: root.querySelector("#csp-warnings-content"),
      infoList: root.querySelector("#csp-info-list"),
      infoContent: root.querySelector("#csp-info-content"),
      directives: root.querySelector("#csp-directives"),
      directivesContent: root.querySelector("#csp-directives-content"),
      empty: root.querySelector("#csp-empty")
    };

    function fetchCSP() {
      var url = el.url.value.trim();
      if (!url) {
        TK.toast("Enter a URL");
        return;
      }

      el.fetchStatus.textContent = "Fetching…";
      el.fetch.disabled = true;

      fetch(url)
        .then(function(res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          var csp = res.headers.get("content-security-policy") || res.headers.get("content-security-policy-report-only");
          if (!csp) {
            throw new Error("No CSP header found");
          }
          el.header.value = csp;
          el.pasteWrapper.hidden = false;
          el.urlWrapper.hidden = true;
          el.source.value = "paste";
          TK.toast("CSP header fetched (" + csp.length + " chars)");
          analyze();
        })
        .catch(function(err) {
          TK.toast("Fetch failed: " + err.message);
          el.fetchStatus.textContent = "Error: " + err.message;
        })
        .finally(function() {
          el.fetch.disabled = false;
        });
    }

    function analyze() {
      var header = el.header.value.trim();
      if (!header) {
        TK.toast("Enter a CSP header");
        return;
      }

      var directives = parseCSP(header);
      var allIssues = [];
      var directiveAnalyses = {};

      Object.keys(directives).forEach(function(dir) {
        var analysis = analyzeDirective(dir, directives[dir]);
        directiveAnalyses[dir] = analysis;
        allIssues.push.apply(allIssues, analysis.issues.map(function(issue) {
          return { directive: dir, severity: issue.severity, message: issue.message, source: issue.source };
        }));
      });

      showResults(allIssues, directiveAnalyses, Object.keys(directives).length);
    }

    function showResults(issues, analyses, dirCount) {
      el.empty.hidden = true;
      el.summary.hidden = false;
      el.dirCount.textContent = dirCount;

      var errorCount = issues.filter(function(i) { return i.severity === "high"; }).length;
      var warningCount = issues.filter(function(i) { return i.severity === "medium"; }).length;
      var infoCount = issues.filter(function(i) { return i.severity === "low" || i.severity === "info"; }).length;

      el.errors.textContent = errorCount;
      el.warnings.textContent = issues.filter(function(i) { return i.severity === "medium" || i.severity === "low"; }).length;
      el.info.textContent = issues.filter(function(i) { return i.severity === "info"; }).length;

      if (issues.filter(function(i) { return i.severity === "high"; }).length > 0) {
        el.errorsList.hidden = false;
        var html = '<ul style="margin:0;padding-left:20px">';
        issues.filter(function(i) { return i.severity === "high"; }).forEach(function(issue) {
          var src = issue.source ? ' <code>' + esc(issue.source) + '</code>' : '';
          html += '<li style="margin:4px 0;color:var(--bad)"><strong>' + esc(issue.directive) + ':</strong> ' + esc(issue.message) + '<br><small>' + esc(issue.directive) + '</small></li>';
        });
        html += '</ul>';
        el.errorsContent.innerHTML = html;
      } else {
        el.errorsList.hidden = true;
      }

      if (issues.filter(function(i) { return i.severity === "medium" || i.severity === "low"; }).length > 0) {
        el.warningsList.hidden = false;
        var html = '<ul style="margin:0;padding-left:20px">';
        issues.filter(function(i) { return i.severity === "medium" || i.severity === "low"; }).forEach(function(issue) {
          html += '<li style="margin:4px 0;color:var(--signal)"><strong>' + esc(issue.directive) + ':</strong> ' + esc(issue.message) + (issue.source ? ' <code>' + esc(issue.source) + '</code>' : '') + '</li>';
        });
        html += '</ul>';
        el.warningsContent.innerHTML = html;
      } else {
        el.warningsList.hidden = true;
      }

      if (issues.filter(function(i) { return i.severity === "info"; }).length > 0) {
        el.infoList.hidden = false;
        var html = '<ul style="margin:0;padding-left:20px">';
        issues.filter(function(i) { return i.severity === "info"; }).forEach(function(issue) {
          html += '<li style="margin:4px 0;color:var(--ok)"><strong>' + esc(issue.directive) + ':</strong> ' + esc(issue.message) + '</li>';
        });
        html += '</ul>';
        el.infoContent.innerHTML = html;
      } else {
        el.infoList.hidden = true;
      }

      // Directive breakdown
      var dirHtml = '<table style="width:100%;border-collapse:collapse;font-size:var(--step--1)"><thead><tr style="border-bottom:var(--hairline);text-align:left"><th style="padding:8px">Directive</th><th style="padding:8px">Sources</th><th style="padding:8px">Issues</th></tr></thead><tbody>';
      Object.keys(directiveAnalyses).sort().forEach(function(dir) {
        var analysis = directiveAnalyses[dir];
        var issueCount = analysis.issues.length;
        var icon = analysis.issues.some(function(i) { return i.severity === "high"; }) ? "🔴" : (analysis.issues.some(function(i) { return i.severity === "medium"; }) ? "🟡" : (analysis.issues.length > 0 ? "🟢" : "✅"));
        var sources = analysis.sources.join(", ") || "—";
        if (sources.length > 80) sources = sources.substring(0, 80) + "…";
        var issueText = analysis.issues.map(function(i) { return i.message; }).join("; ");
        if (issueText.length > 100) issueText = issueText.substring(0, 100) + "…";
        directiveContent += '<tr style="border-bottom:var(--hairline)"><td style="padding:8px;font-family:var(--ff-mono)">' + esc(dir) + '</td><td style="padding:8px" title="' + esc(analysis.sources.join(", ")) + '">' + esc(sources) + '</td><td style="padding:8px">' + (analysis.issues.length > 0 ? '<span style="color:' + (analysis.issues.some(function(i) { return i.severity === "high"; }) ? "var(--bad)" : "var(--signal)") + '">' + esc(issueText) + '</span>' : '<span style="color:var(--ok)">OK</span>') + '</td></tr>';
      });
      directiveContent += '</tbody></table>';
      el.directivesContent.innerHTML = directiveContent;
      el.directives.hidden = false;

      el.disclaimer.hidden = false;
      el.disclaimer.hidden = false;
      TK.toast("Analyzed " + Object.keys(directiveAnalyses).length + " directives");
    }

    function reset() {
      el.header.value = "";
      el.url.value = "";
      el.pasteWrapper.hidden = false;
      el.urlWrapper.hidden = true;
      el.source.value = "paste";
      el.summary.hidden = true;
      el.errorsList.hidden = true;
      el.warningsList.hidden = true;
      el.infoList.hidden = true;
      el.directives.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
    }

    el.source.addEventListener("change", function() {
      el.pasteWrapper.hidden = (this.value === "url");
      el.urlWrapper.hidden = (this.value === "paste");
    });

    el.fetch.addEventListener("click", function() {
      var url = el.url.value.trim();
      if (!url) { TK.toast("Enter a URL"); return; }
      el.fetchStatus.textContent = "Fetching…";
      el.fetch.disabled = true;
      fetch(el.url.value)
        .then(function(res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          var csp = res.headers.get("content-security-policy") || res.headers.get("content-security-policy-report-only");
          if (!csp) throw new Error("No CSP header found");
          el.header.value = csp;
          el.pasteWrapper.hidden = false;
          el.urlWrapper.hidden = true;
          el.source.value = "paste";
          TK.toast("CSP header fetched");
          analyze();
        })
        .catch(function(err) {
          TK.toast("Fetch failed: " + err.message);
          el.fetchStatus.textContent = "Error: " + err.message;
        })
        .finally(function() { el.fetch.disabled = false; });
    });

    el.analyze.addEventListener("click", analyze);
    root.querySelector("#csp-copy").addEventListener("click", function () {
      if (!el.summary.hidden) TK.copyFrom(this, this.closest(".pane").querySelector(".pane-b").innerText.trim());
    });
    el.reset.addEventListener("click", reset);

    el.header.addEventListener("keydown", function(e) {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) analyze();
    });

    el.disclaimer.hidden = true;
  }

  TK.mount("csp-evaluator", render);
})();
