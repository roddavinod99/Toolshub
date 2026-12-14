/* ==========================================================================
   DevstackIO Tools — robots.txt Tester
   Test robots.txt rules against URLs to see if they would be allowed or
   disallowed for specific user-agents. Validate robots.txt syntax and
   simulate crawler behavior.
   ========================================================================== */

(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function parseRobotsTxt(content) {
    var lines = content.split(/\r?\n/);
    var rules = [];
    var currentUA = "*";
    var i, line, uaMatch, ruleMatch, sitemapMatch, hostMatch;

    for (i = 0; i < lines.length; i++) {
      line = lines[i].trim();

      // Skip empty lines and comments
      if (!line || line.startsWith("#")) continue;

      // User-agent
      uaMatch = line.match(/^user-agent:\s*(.+)$/i);
      if (uaMatch) {
        currentUA = uaMatch[1].trim().toLowerCase();
        continue;
      }

      // Allow/Disallow
      ruleMatch = line.match(/^(allow|disallow):\s*(.*)$/i);
      if (ruleMatch) {
        var directive = ruleMatch[1].toLowerCase();
        var path = ruleMatch[2].trim();
        rules.push({
          userAgent: currentUA,
          directive: directive,
          path: path
        });
        continue;
      }

      // Sitemap
      sitemapMatch = line.match(/^sitemap:\s*(.+)$/i);
      if (sitemapMatch) {
        rules.push({
          userAgent: currentUA,
          directive: "sitemap",
          path: sitemapMatch[1].trim()
        });
        continue;
      }

      // Host
      hostMatch = line.match(/^host:\s*(.+)$/i);
      if (hostMatch) {
        rules.push({
          userAgent: currentUA,
          directive: "host",
          path: hostMatch[1].trim()
        });
        continue;
      }

      // Crawl-delay
      var crawlDelayMatch = line.match(/^crawl-delay:\s*(.+)$/i);
      if (crawlDelayMatch) {
        rules.push({
          userAgent: currentUA,
          directive: "crawl-delay",
          path: crawlDelayMatch[1].trim()
        });
        continue;
      }
    }

    return rules;
  }

  function matchPath(rulePath, testPath) {
    if (!rulePath) return true; // Empty path matches everything

    // Convert robots.txt wildcards to regex
    var regexStr = "^" + rulePath
      .replace(/[.+?^${}()|[\]\\]/g, "\\$&") // Escape special chars
      .replace(/\*/g, ".*") // * matches anything
      .replace(/\$/g, "$"); // $ matches end of URL

    try {
      return new RegExp(regexStr).test(testPath);
    } catch (e) {
      return false;
    }
  }

  function testUrl(rules, userAgent, url) {
    var ua = userAgent.toLowerCase();
    var applicableRules = [];

    // Find applicable rules (specific UA first, then *)
    rules.forEach(function(rule) {
      if (rule.userAgent === "*" || rule.userAgent === ua ||
          (rule.userAgent && ua.includes(rule.userAgent))) {
        applicableRules.push(rule);
      }
    });

    // Sort by specificity (longer path first)
    applicableRules.sort(function(a, b) {
      return b.path.length - a.path.length;
    });

    // Apply rules in order
    for (var i = 0; i < applicableRules.length; i++) {
      var rule = applicableRules[i];
      if (rule.directive === "allow" || rule.directive === "disallow") {
        if (matchPath(rule.path, url)) {
          return rule.directive === "allow";
        }
      }
    }

    // Default: allowed
    return true;
  }

  function validateSyntax(content) {
    var lines = content.split(/\r?\n/);
    var errors = [];
    var warnings = [];
    var hasUserAgent = false;
    var lineNum = 0;

    lines.forEach(function(line, i) {
      lineNum = i + 1;
      var trimmed = line.trim();

      if (!trimmed || trimmed.startsWith("#")) return;

      var lower = trimmed.toLowerCase();

      if (lower.startsWith("user-agent:")) {
        hasUserAgent = true;
        var ua = trimmed.substring(11).trim();
        if (!ua) {
          warnings.push("Line " + lineNum + ": Empty user-agent value");
        }
      } else if (lower.startsWith("allow:") || lower.startsWith("disallow:")) {
        if (!hasUserAgent) {
          warnings.push("Line " + lineNum + ": Allow/Disallow before any User-agent");
        }
      } else if (lower.startsWith("sitemap:") || lower.startsWith("host:") || lower.startsWith("crawl-delay:")) {
        // Valid directives
      } else if (lower.includes(":")) {
        warnings.push("Line " + lineNum + ": Unknown directive '" + trimmed.split(":")[0] + "'");
      } else {
        warnings.push("Line " + lineNum + ": Malformed line (missing colon?)");
      }
    });

    if (!hasUserAgent) {
      warnings.push("No User-agent directive found");
    }

    return { errors: errors, warnings: warnings };
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="rtt-source"><span>robots.txt source</span></label>' +
      '<select class="sel" id="rtt-source">' +
      '<option value="paste">Paste content</option>' +
      '<option value="url">Fetch from URL</option>' +
      '</select>' +
      '</div>' +

      '<div class="field" id="rtt-paste-wrapper">' +
      '<label class="lbl" for="rtt-content"><span>robots.txt content</span></label>' +
      '<textarea class="tinp" id="rtt-content" rows="12" placeholder="User-agent: *&#10;Disallow: /private/&#10;Allow: /public/&#10;&#10;Sitemap: https://example.com/sitemap.xml"></textarea>' +
      '</div>' +

      '<div class="field" id="rtt-url-wrapper" hidden>' +
      '<label class="lbl" for="rtt-url"><span>robots.txt URL</span></label>' +
      '<input class="inp" id="rtt-url" type="url" placeholder="https://example.com/robots.txt">' +
      '<button class="btn btn--primary btn--sm" type="button" id="rtt-fetch">Fetch</button>' +
      '<p class="hint" id="rtt-fetch-status"></p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="rtt-ua"><span>user-agent to test</span></label>' +
      '<input class="inp" id="rtt-ua" type="text" placeholder="Googlebot" value="Googlebot">' +
      '<p class="hint">Enter the crawler user-agent string (e.g., Googlebot, Bingbot, *)</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="rtt-url-test"><span>URL to test</span></label>' +
      '<input class="inp" id="rtt-url-test" type="url" placeholder="https://example.com/page.html" value="https://example.com/private/page.html">' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="rtt-test">Test URL</button>' +
      '<button class="btn" type="button" id="rtt-validate">Validate Syntax</button>' +
      '<button class="btn" type="button" id="rtt-reset">Reset</button>' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="rtt-bulk"><span>bulk test URLs (one per line)</span></label>' +
      '<textarea class="tinp" id="rtt-bulk" rows="6" placeholder="https://example.com/page1&#10;https://example.com/page2&#10;https://example.com/private/page3"></textarea>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="rtt-bulk-test">Test All</button>' +
      '<button class="btn" type="button" id="rtt-bulk-copy">Copy Results</button>' +
      '</div>' +

      '<div class="out" id="rtt-bulk-out" hidden></div>' +

      '</div>' +
      '</div>' +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b></div>' +
      '<div class="pane-b">' +

      '<div class="callout" id="rtt-result" hidden>' +
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat stat--sig"><span>Decision</span><b id="rtt-decision">—</b></div>' +
      '<div class="stat"><span>User-Agent</span><b id="rtt-ua-out">—</b></div>' +
      '<div class="stat"><span>URL</span><b id="rtt-url-out">—</b></div>' +
      '</div>' +
      '<div class="callout" data-tone="ok" id="rtt-matched-rules" hidden>' +
      '<strong>Matching Rules</strong>' +
      '<div class="statgrid" id="rtt-rules-grid"></div>' +
      '</div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="rtt-syntax" hidden>' +
      '<strong>Syntax Validation</strong>' +
      '<div id="rtt-syntax-out"></div>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="rtt-empty">' +
      'Enter robots.txt content, a user-agent, and a URL to test.' +
      '</div>' +

       '</div>' +
       '</div>' +
       '</div>';

    var el = {
      source: root.querySelector("#rtt-source"),
      pasteWrapper: root.querySelector("#rtt-paste-wrapper"),
      content: root.querySelector("#rtt-content"),
      urlWrapper: root.querySelector("#rtt-url-wrapper"),
      url: root.querySelector("#rtt-url"),
      fetch: root.querySelector("#rtt-fetch"),
      fetchStatus: root.querySelector("#rtt-fetch-status"),
      ua: root.querySelector("#rtt-ua"),
      urlTest: root.querySelector("#rtt-url-test"),
      test: root.querySelector("#rtt-test"),
      validate: root.querySelector("#rtt-validate"),
      reset: root.querySelector("#rtt-reset"),
      result: root.querySelector("#rtt-result"),
      decision: root.querySelector("#rtt-decision"),
      uaOut: root.querySelector("#rtt-ua-out"),
      urlOut: root.querySelector("#rtt-url-out"),
      matchedRules: root.querySelector("#rtt-matched-rules"),
      rulesGrid: root.querySelector("#rtt-rules-grid"),
      syntax: root.querySelector("#rtt-syntax"),
      syntaxOut: root.querySelector("#rtt-syntax-out"),
      empty: root.querySelector("#rtt-empty"),
      bulk: root.querySelector("#rtt-bulk"),
      bulkTest: root.querySelector("#rtt-bulk-test"),
      bulkCopy: root.querySelector("#rtt-bulk-copy"),
      bulkOut: root.querySelector("#rtt-bulk-out")
    };

    var currentRules = [];

    function fetchRobotsTxt() {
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
          return res.text();
        })
        .then(function(text) {
          el.content.value = text;
          el.pasteWrapper.hidden = false;
          el.urlWrapper.hidden = true;
          el.source.value = "paste";
          TK.toast("Fetched robots.txt (" + text.length + " chars)");
          validateSyntax();
        })
        .catch(function(err) {
          TK.toast("Fetch failed: " + err.message);
          el.fetchStatus.textContent = "Error: " + err.message;
        })
        .finally(function() {
          el.fetch.disabled = false;
        });
    }

    function validateSyntax() {
      var content = el.content.value;
      var validation = validateSyntaxInternal(content);
      currentRules = parseRobotsTxt(content);

      var html = "";
      if (validation.errors.length > 0) {
        html += '<div class="callout" data-tone="bad"><strong>Errors:</strong><ul>';
        validation.errors.forEach(function(e) { html += "<li>" + esc(e) + "</li>"; });
        html += "</ul></div>";
      }
      if (validation.warnings.length > 0) {
        html += '<div class="callout" data-tone="warn"><strong>Warnings:</strong><ul>';
        validation.warnings.forEach(function(w) { html += "<li>" + esc(w) + "</li>"; });
        html += "</ul></div>";
      }
      if (validation.errors.length === 0 && validation.warnings.length === 0) {
        html += '<div class="callout" data-tone="ok"><strong>Syntax OK</strong> — No issues found.</div>';
      }

      // Show rules summary
      if (currentRules.length > 0) {
        html += '<div class="callout" data-tone="ok" style="margin-top:10px"><strong>Parsed Rules (' + currentRules.length + '):</strong>';
        html += '<div class="statgrid">';
        var uaGroups = {};
        currentRules.forEach(function(r) {
          if (!uaGroups[r.userAgent]) uaGroups[r.userAgent] = [];
          uaGroups[r.userAgent].push(r);
        });
        Object.keys(uaGroups).forEach(function(ua) {
          html += '<div class="stat"><span>User-agent: ' + esc(ua) + '</span><b>' + uaGroups[ua].length + ' rules</b></div>';
        });
        html += '</div></div>';
      }

      el.syntaxOut.innerHTML = html;
      el.syntax.hidden = false;
      TK.toast("Syntax validated");
    }

    function validateSyntaxInternal(content) {
      var lines = content.split(/\r?\n/);
      var errors = [];
      var warnings = [];
      var hasUserAgent = false;
      var lineNum = 0;

      lines.forEach(function(line, i) {
        lineNum = i + 1;
        var trimmed = line.trim();

        if (!trimmed || trimmed.startsWith("#")) return;

        var lower = trimmed.toLowerCase();

        if (lower.startsWith("user-agent:")) {
          hasUserAgent = true;
          var ua = trimmed.substring(11).trim();
          if (!ua) warnings.push("Line " + lineNum + ": Empty user-agent value");
        } else if (lower.startsWith("allow:") || lower.startsWith("disallow:")) {
          if (!hasUserAgent) warnings.push("Line " + lineNum + ": Allow/Disallow before any User-agent");
        } else if (lower.startsWith("sitemap:") || lower.startsWith("host:") || lower.startsWith("crawl-delay:")) {
          // Valid
        } else if (lower.includes(":")) {
          warnings.push("Line " + lineNum + ": Unknown directive '" + trimmed.split(":")[0] + "'");
        } else {
          warnings.push("Line " + lineNum + ": Malformed line (missing colon?)");
        }
      });

      if (!hasUserAgent) warnings.push("No User-agent directive found");

      return { errors: errors, warnings: warnings };
    }

    function testUrl() {
      var content = el.content.value;
      if (!content.trim()) {
        TK.toast("Enter robots.txt content");
        return;
      }

      var rules = parseRobotsTxt(content);
      var ua = el.ua.value.trim() || "*";
      var url = el.urlTest.value.trim();

      if (!url) {
        TK.toast("Enter a URL to test");
        return;
      }

      var allowed = testUrlInternal(rules, ua, url);
      showResult(allowed, ua, url, rules);
    }

    function testUrlInternal(rules, userAgent, url) {
      var ua = userAgent.toLowerCase();
      var applicableRules = [];

      rules.forEach(function(rule) {
        if (rule.userAgent === "*" || rule.userAgent === ua ||
            (rule.userAgent && ua.includes(rule.userAgent))) {
          applicableRules.push(rule);
        }
      });

      applicableRules.sort(function(a, b) {
        return b.path.length - a.path.length;
      });

      for (var i = 0; i < applicableRules.length; i++) {
        var rule = applicableRules[i];
        if (rule.directive === "allow" || rule.directive === "disallow") {
          if (matchPath(rule.path, url)) {
            return rule.directive === "allow";
          }
        }
      }

      return true;
    }

    function matchPath(rulePath, testPath) {
      if (!rulePath) return true;
      var regexStr = "^" + rulePath
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*")
        .replace(/\$/g, "$");
      try {
        return new RegExp(regexStr).test(testPath);
      } catch (e) {
        return false;
      }
    }

    function showResult(allowed, ua, url, rules) {
      el.empty.hidden = true;
      el.result.hidden = false;
      el.decision.textContent = allowed ? "ALLOWED" : "DISALLOWED";
      el.decision.style.color = allowed ? "var(--ok)" : "var(--bad)";
      el.uaOut.textContent = ua;
      el.urlOut.textContent = url;
      el.disclaimer.hidden = false;

      // Show matching rules
      var matched = [];
      var uaLower = ua.toLowerCase();
      rules.forEach(function(rule) {
        if (rule.userAgent === "*" || rule.userAgent === uaLower ||
            (rule.userAgent && uaLower.includes(rule.userAgent))) {
          if ((rule.directive === "allow" || rule.directive === "disallow") && matchPath(rule.path, url)) {
            matched.push(rule);
          }
        }
      });

      if (matched.length > 0) {
        var html = "";
        matched.forEach(function(r) {
          html += '<div class="stat"><span>' + esc(r.directive.toUpperCase()) + ' ' + esc(r.path || "/") + '</span><b>UA: ' + esc(r.userAgent) + '</b></div>';
        });
        el.rulesGrid.innerHTML = html;
        el.matchedRules.hidden = false;
      } else {
        el.matchedRules.hidden = true;
      }
    }

    function bulkTest() {
      var lines = el.bulk.value.trim().split(/\n+/);
      var urls = lines.map(function(l) { return l.trim(); }).filter(function(u) { return u; });
      if (!urls.length) {
        TK.toast("No URLs to test");
        return;
      }

      var rules = parseRobotsTxt(el.content.value);
      var ua = el.ua.value.trim() || "*";

      var header = "URL\tAllowed\tMatching Rule";
      var rows = [header];

      urls.forEach(function(url) {
        var allowed = testUrlInternal(rules, ua, url);
        var matched = "";
        rules.forEach(function(r) {
          if ((r.directive === "allow" || r.directive === "disallow") &&
              (r.userAgent === "*" || r.userAgent === ua.toLowerCase() || (r.userAgent && ua.toLowerCase().includes(r.userAgent))) &&
              matchPath(r.path, url)) {
            matched = r.directive + " " + (r.path || "/");
          }
        });
        rows.push(url + "\t" + (allowed ? "ALLOWED" : "DISALLOWED") + "\t" + matched);
      });

      el.bulkOut.textContent = rows.join("\n");
      el.bulkOut.hidden = false;
      TK.toast("Tested " + urls.length + " URLs");
    }

    function copyBulk() {
      if (el.bulkOut.textContent) TK.copyFrom(el.bulkCopy, el.bulkOut.textContent);
    }

    function reset() {
      el.content.value = "";
      el.url.value = "";
      el.ua.value = "Googlebot";
      el.urlTest.value = "";
      el.bulk.value = "";
      el.bulkOut.hidden = true;
      el.bulkOut.textContent = "";
      el.result.hidden = true;
      el.matchedRules.hidden = true;
      el.syntax.hidden = true;
      el.empty.hidden = false;
      el.pasteWrapper.hidden = false;
      el.urlWrapper.hidden = true;
      el.source.value = "paste";
      el.fetchStatus.textContent = "";
    }

    function parseRobotsTxt(content) {
      var lines = content.split(/\r?\n/);
      var rules = [];
      var currentUA = "*";

      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (!line || line.startsWith("#")) continue;

        var uaMatch = line.match(/^user-agent:\s*(.+)$/i);
        if (uaMatch) {
          currentUA = uaMatch[1].trim().toLowerCase();
          continue;
        }

        var ruleMatch = line.match(/^(allow|disallow):\s*(.*)$/i);
        if (ruleMatch) {
          rules.push({
            userAgent: currentUA,
            directive: ruleMatch[1].toLowerCase(),
            path: ruleMatch[2].trim()
          });
          continue;
        }
      }

      return rules;
    }

    el.source.addEventListener("change", function() {
      el.pasteWrapper.hidden = (this.value === "url");
      el.urlWrapper.hidden = (this.value === "paste");
    });

    el.fetch.addEventListener("click", fetchRobotsTxt);
    el.test.addEventListener("click", testUrl);
    el.validate.addEventListener("click", validateSyntax);
    el.reset.addEventListener("click", reset);
    el.bulkTest.addEventListener("click", bulkTest);
    el.bulkCopy.addEventListener("click", copyBulk);

    [el.content, el.ua, el.urlTest].forEach(function(input) {
      input.addEventListener("keydown", function(e) {
        if (e.key === "Enter") testUrl();
      });
    });

    el.content.addEventListener("input", function() {
      if (el.syntax.hidden === false) validateSyntax();
    });
  }

  TK.mount("robots-txt-tester", render);
})();
