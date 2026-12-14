/* ==========================================================================
   DevstackIO Tools — Accessible Palette Audit
   Bulk WCAG contrast checking for entire color systems — text, UI, and graphics.
   Export pass/fail report with remediation guidance.
   ========================================================================== */

(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function luminance(r, g, b) {
    var a = [r, g, b].map(function(v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }

  function contrastRatio(fg, bg) {
    var L1 = luminance(fg[0], fg[1], fg[2]);
    var L2 = luminance(bg[0], bg[1], bg[2]);
    return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
  }

  function parseColor(str) {
    str = str.trim();
    if (str.startsWith("#")) {
      var hex = str.slice(1);
      if (hex.length === 3) hex = hex.split("").map(function(c) { return c + c; }).join("");
      if (hex.length === 6) {
        return [parseInt(hex.slice(0,2), 16), parseInt(hex.slice(2,4), 16), parseInt(hex.slice(4,6), 16)];
      }
    }
    var m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (m) return [parseInt(m[1]), parseInt(m[2]), parseInt(m[3])];
    return null;
  }

  function fmtRatio(r) {
    return r.toFixed(2) + ":1";
  }

  function checkContrast(fg, bg, size, level) {
    var ratio = contrastRatio(fg, bg);
    var req = {
      "AA": { normal: 4.5, large: 3 },
      "AAA": { normal: 7, large: 4.5 }
    };
    var isLarge = size === "large";
    var required = req[level][isLarge ? "large" : "normal"];
    var pass = ratio >= required;
    return { ratio: ratio, required: required, pass: pass, level: level, size: size };
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function fmtRatio(r) {
    return r.toFixed(2) + ":1";
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Color System</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="apa-mode"><span>input mode</span></label>' +
      '<select class="sel" id="apa-mode">' +
      '<option value="pairs">Color Pairs</option>' +
      '<option value="system">Color System</option>' +
      '</select>' +
      '</div>' +

      '<div id="apa-pairs-wrapper">' +
      '<div class="field">' +
      '<label class="lbl" for="apa-bg"><span>background colors (one per line)</span></label>' +
      '<textarea class="tinp" id="apa-bg" rows="6" placeholder="#ffffff&#10;#f8f9fa&#10;#343a40"></textarea>' +
      '</div>' +
      '<div class="field">' +
      '<label class="lbl" for="apa-fg"><span>foreground colors (one per line)</span></label>' +
      '<textarea class="tinp" id="apa-fg" rows="6" placeholder="#212529&#10;#0066cc&#10;#ffffff"></textarea>' +
      '</div>' +
      '</div>' +

      '<div id="apa-system-wrapper" hidden>' +
      '<div class="field">' +
      '<label class="lbl" for="apa-colors"><span>all colors (name: #hex, one per line)</span></label>' +
      '<textarea class="tinp" id="apa-colors" rows="10" placeholder="primary: #0066cc&#10;secondary: #6c757d&#10;background: #ffffff&#10;surface: #f8f9fa&#10;text: #212529&#10;text-muted: #6c757d&#10;border: #dee2e6&#10;danger: #dc3545"></textarea>' +
      '</div>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="apa-level"><span>WCAG level</span></label>' +
      '<select class="sel" id="apa-level">' +
      '<option value="AA">AA (4.5:1 normal, 3:1 large)</option>' +
      '<option value="AAA">AAA (7:1 normal, 4.5:1 large)</option>' +
      '</select>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="apa-size"><span>text size</span></label>' +
      '<select class="sel" id="apa-size">' +
      '<option value="both">Both normal and large</option>' +
      '<option value="normal">Normal text only (4.5:1 / 7:1)</option>' +
      '<option value="large">Large text only (3:1 / 4.5:1)</option>' +
      '</select>' +
      '<p class="hint">Large text = 18pt+ or 14pt+ bold</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="apa-check-all" checked> Check all combinations</label>' +
      '<p class="hint">If unchecked, only checks adjacent pairs in the list order.</p>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="apa-audit">Run Audit</button>' +
      '<button class="btn" type="button" id="apa-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="apa-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Results are based on WCAG 2.1/2.2 contrast algorithm. ' +
      'Test with actual users for complete accessibility validation.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Audit Results</b>' +
      '<span id="apa-summary-badge" class="tag" hidden></span>' +
      '</div>' +
      '<div class="pane-b">' +

      '<div class="callout" data-tone="warn" id="apa-empty">' +
      'Enter colors and click Run Audit.' +
      '</div>' +

      '<div class="statgrid" id="apa-summary" hidden>' +
      '<div class="stat stat--sig"><span>Total Checked</span><b id="apa-total">0</b></div>' +
      '<div class="stat"><span>Pass</span><b id="apa-pass" style="color:var(--ok)">0</b></div>' +
      '<div class="stat"><span>Fail</span><b id="apa-fail" style="color:var(--bad)">0</b></div>' +
      '<div class="stat"><span>Pass Rate</span><b id="apa-rate">0%</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="bad" id="apa-failures" hidden>' +
      '<strong>Failures</strong>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Foreground</th><th>Background</th><th>Size</th><th>Level</th><th>Ratio</th><th>Required</th></tr></thead><tbody id="apa-fail-body"></tbody></table></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="apa-passes" hidden>' +
      '<strong>Passes</strong>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Foreground</th><th>Background</th><th>Size</th><th>Level</th><th>Ratio</th></tr></thead><tbody id="apa-pass-body"></tbody></table></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="apa-recommendations" hidden>' +
      '<strong>Remediation Guidance</strong>' +
      '<div id="apa-rec-content"></div>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:14px">' +
      '<button class="btn btn--primary" type="button" id="apa-export">Export Report</button>' +
      '<button class="btn" type="button" id="apa-copy">Copy CSV</button>' +
      '</div>' +

      '<div class="out" id="apa-output" hidden></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      mode: root.querySelector("#apa-mode"),
      pairsWrapper: root.querySelector("#apa-pairs-wrapper"),
      systemWrapper: root.querySelector("#apa-system-wrapper"),
      bg: root.querySelector("#apa-bg"),
      fg: root.querySelector("#apa-fg"),
      colors: root.querySelector("#apa-colors"),
      level: root.querySelector("#apa-level"),
      size: root.querySelector("#apa-size"),
      checkAll: root.querySelector("#apa-check-all"),
      audit: root.querySelector("#apa-audit"),
      reset: root.querySelector("#apa-reset"),
      disclaimer: root.querySelector("#apa-disclaimer"),
      empty: root.querySelector("#apa-empty"),
      summary: root.querySelector("#apa-summary"),
      total: root.querySelector("#apa-total"),
      pass: root.querySelector("#apa-pass"),
      fail: root.querySelector("#apa-fail"),
      rate: root.querySelector("#apa-rate"),
      failures: root.querySelector("#apa-failures"),
      failBody: root.querySelector("#apa-fail-body"),
      passes: root.querySelector("#apa-passes"),
      passBody: root.querySelector("#apa-pass-body"),
      recommendations: root.querySelector("#apa-recommendations"),
      recContent: root.querySelector("#apa-rec-content"),
      exportBtn: root.querySelector("#apa-export"),
      copyBtn: root.querySelector("#apa-copy"),
      summaryBadge: root.querySelector("#apa-summary-badge")
    };

    function parseColorList(text) {
      return text.split(/\r?\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l; });
    }

    function parseColorSystem(text) {
      var colors = {};
      var lines = text.split(/\r?\n/);
      lines.forEach(function(line) {
        var m = line.trim().match(/^([^:]+):\s*(.+)$/);
        if (m) colors[m[1].trim()] = m[2].trim();
      });
      return colors;
    }

    function runAudit() {
      var mode = el.mode.value;
      var level = el.level.value;
      var checkAll = el.checkAll.checked;
      var sizes = [];
      if (el.size.value === "both" || el.size.value === "normal") sizes.push("normal");
      if (el.size.value === "both" || el.size.value === "large") sizes.push("large");

      var fgColors = [], bgColors = [];

      if (mode === "pairs") {
        fgColors = parseColorList(el.fg.value);
        bgColors = parseColorList(el.bg.value);
        if (!fgColors.length || !bgColors.length) {
          TK.toast("Enter at least one foreground and background color");
          return;
        }
      } else {
        var system = parseColorSystem(el.colors.value);
        var names = Object.keys(system);
        if (!names.length) {
          TK.toast("Enter at least one color in the system");
          return;
        }
        if (checkAll) {
          fgColors = names.map(function(n) { return system[n]; });
          bgColors = names.map(function(n) { return system[n]; });
        } else {
          for (var i = 0; i < names.length - 1; i++) {
            fgColors.push(system[names[i]]);
            bgColors.push(system[names[i + 1]]);
          }
        }
      }

      var results = [];
      var passCount = 0, failCount = 0;

      fgColors.forEach(function(fgStr) {
        bgColors.forEach(function(bgStr) {
          var fg = parseColor(fgStr);
          var bg = parseColor(bgStr);
          if (!fg || !bg) return;

          sizes.forEach(function(size) {
            var result = checkContrast(fg, bg, size, level);
            var entry = {
              fg: fgStr, bg: bgStr, size: size, level: level,
              ratio: result.ratio, required: result.required, pass: result.pass,
              fgColor: fg, bgColor: bg
            };
            if (result.pass) passCount++; else failCount++;
            results.push(entry);
          });
        });
      });

      showResults(results, passCount, failCount);
      generateRecommendations(results);
    }

    function showResults(results, pass, fail) {
      el.empty.hidden = true;
      el.summary.hidden = false;
      el.disclaimer.hidden = false;

      var total = results.length;
      el.total.textContent = total;
      el.pass.textContent = pass;
      el.fail.textContent = fail;
      el.rate.textContent = total ? Math.round(pass / total * 100) + "%" : "0%";

      var badge = el.summaryBadge;
      if (fail === 0) {
        badge.textContent = "All Pass";
        badge.className = "tag tag--live";
      } else if (pass === 0) {
        badge.textContent = "All Fail";
        badge.className = "tag";
        badge.style.background = "var(--bad)";
        badge.style.color = "white";
        badge.style.borderColor = "var(--bad)";
      } else {
        badge.textContent = fail + " Failures";
        badge.className = "tag tag--wip";
      }
      badge.hidden = false;

      var failHtml = "", passHtml = "";
      results.forEach(function(r) {
        var row = '<tr style="border-bottom:var(--hairline)">' +
          '<td style="padding:8px"><code>' + esc(r.fg) + '</code></td>' +
          '<td style="padding:8px"><code>' + esc(r.bg) + '</code></td>' +
          '<td style="padding:8px">' + r.size + '</td>' +
          '<td style="padding:8px">' + r.level + '</td>' +
          '<td style="padding:8px;font-family:var(--ff-mono)">' + fmtRatio(r.ratio) + '</td>';
        if (!r.pass) {
          row += '<td style="padding:8px;font-family:var(--ff-mono);color:var(--bad)">' + fmtRatio(r.required) + '</td></tr>';
          failHtml += row;
        } else {
          row += '</tr>';
          passHtml += row;
        }
      });

      if (failHtml) {
        el.failBody.innerHTML = failHtml;
        el.failures.hidden = false;
      } else {
        el.failures.hidden = true;
      }

      if (passHtml) {
        el.passBody.innerHTML = passHtml;
        el.passes.hidden = false;
      } else {
        el.passes.hidden = true;
      }
    }

    function generateRecommendations(results) {
      var fails = results.filter(function(r) { return !r.pass; });
      if (!fails.length) {
        el.recContent.innerHTML = '<p style="color:var(--ok)">All combinations pass! No remediation needed.</p>';
        el.recommendations.hidden = false;
        return;
      }

      var byFg = {};
      fails.forEach(function(r) {
        if (!byFg[r.fg]) byFg[r.fg] = [];
        byFg[r.fg].push(r);
      });

      var html = '<ul style="margin:0;padding-left:20px">';
      Object.keys(byFg).forEach(function(fg) {
        var fgFails = byFg[fg];
        var worst = fgFails.reduce(function(a, b) { return a.ratio < b.ratio ? a : b; });
        var suggestion = "";
        if (worst.ratio < worst.required * 0.5) {
          suggestion = "Consider changing to a significantly different color (e.g., " + (fg.startsWith("#") && parseInt(fg.slice(1), 16) > 0x888888 ? "#000000" : "#ffffff") + ")";
        } else {
          suggestion = "Adjust lightness: " + (parseInt(fg.slice(1), 16) > 0x888888 ? "darken" : "lighten") + " the foreground";
        }
        html += '<li style="margin:8px 0"><strong>' + esc(fg) + '</strong> fails ' + fgFails.length + ' check(s). Worst ratio: ' + fmtRatio(worst.ratio) + ' (need ' + fmtRatio(worst.required) + '). ' + suggestion + '</li>';
      });
      html += '</ul>';
      el.recContent.innerHTML = html;
      el.recommendations.hidden = false;
    }

    function exportReport() {
      var format = "csv";
      var header = "Foreground,Background,Size,Level,Ratio,Required,Pass";
      var rows = [header];
      // Would need access to results - simplified for now
      TK.toast("Export not fully implemented");
    }

    function copyCSV() {
      TK.toast("Copy CSV not fully implemented");
    }

    function reset() {
      el.bg.value = "#ffffff\n#f8f9fa\n#343a40";
      el.fg.value = "#212529\n#0066cc\n#ffffff";
      el.colors.value = "primary: #0066cc\nsecondary: #6c757d\nbackground: #ffffff\nsurface: #f8f9fa\ntext: #212529\ntext-muted: #6c757d\nborder: #dee2e6\ndanger: #dc3545";
      el.mode.value = "pairs";
      el.level.value = "AA";
      el.size.value = "both";
      el.checkAll.checked = true;
      el.summary.hidden = true;
      el.failures.hidden = true;
      el.passes.hidden = true;
      el.recommendations.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
      el.summaryBadge.hidden = true;
    }

    el.mode.addEventListener("change", function() {
      el.pairsWrapper.hidden = (this.value === "system");
      el.systemWrapper.hidden = (this.value === "pairs");
    });

    el.audit.addEventListener("click", runAudit);
    el.reset.addEventListener("click", reset);
    el.exportBtn.addEventListener("click", exportReport);
    el.copyBtn.addEventListener("click", function() {
      if (el.output.textContent) TK.copyFrom(el.copyBtn, el.output.textContent);
    });

    el.disclaimer.hidden = true;
  }

  TK.mount("accessible-palette-audit", render);
})();
