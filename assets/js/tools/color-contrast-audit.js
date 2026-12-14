/* ==========================================================================
   Color Contrast Audit — Tool
   Bulk contrast checking for color palettes against WCAG standards.
   ========================================================================== */

(function () {
  "use strict";

  // Reuse existing contrast calculation from the contrast tool
  // We'll import the color library if available
  var Color = window.Color;
  var TCL = window.TCL;

  // WCAG contrast thresholds
  var WCAG_AA_NORMAL = 4.5;
  var WCAG_AA_LARGE = 3.0;
  var WCAG_AAA_NORMAL = 7.0;
  var WCAG_AAA_LARGE = 4.5;

  function getLuminance(r, g, b) {
    // sRGB to linear RGB
    var a = [r, g, b].map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }

  function getContrast(hex1, hex2) {
    var rgb1 = hexToRgb(hex1);
    var rgb2 = hexToRgb(hex2);
    if (!rgb1 || !rgb2) return null;

    var lum1 = getLuminance(rgb1.r, rgb1.g, rgb1.b);
    var lum2 = getLuminance(rgb2.r, rgb2.g, rgb2.b);

    // If colors are identical, return Infinity (perfect contrast conceptually)
    if (Math.abs(lum1 - lum2) < 0.0001) {
      return Infinity;
    }

    var lighter = Math.max(lum1, lum2);
    var darker = Math.min(lum1, lum2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function hexToRgb(hex) {
    var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  }

  function parseColorInput(input) {
    var colors = [];
    var lines = input.split(/[\n,;]/);
    lines.forEach(function (line) {
      line = line.trim();
      if (!line) return;
      // Try to extract hex color
      var match = line.match(/#?([a-fA-F0-9]{3}|[a-fA-F0-9]{6})\b/);
      if (match) {
        var hex = match[0].startsWith('#') ? match[0] : '#' + match[0];
        // Normalize 3-digit hex to 6-digit
        if (hex.length === 4) {
          hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
        }
        colors.push(hex.toUpperCase());
      }
    });
    return colors;
  }

  function getRating(ratio) {
    if (ratio >= WCAG_AAA_NORMAL) return { level: 'AAA', normal: true, large: true, class: 'ok' };
    if (ratio >= WCAG_AAA_LARGE) return { level: 'AAA', normal: false, large: true, class: 'ok' };
    if (ratio >= WCAG_AA_NORMAL) return { level: 'AA', normal: true, large: true, class: 'ok' };
    if (ratio >= WCAG_AA_LARGE) return { level: 'AA', normal: false, large: true, class: 'ok' };
    return { level: 'Fail', normal: false, large: false, class: 'bad' };
  }

  function render(root, tool) {
    var html = (
      '<div class="wb">' +
        '<div class="pane">' +
          '<div class="field">' +
            '<label class="lbl" for="audit-colors">Colors (one per line, hex format)</label>' +
            '<textarea class="tinp" id="audit-colors" rows="10" placeholder="#FFFFFF\n#000000\n#FF0000\n#00FF00\n#0000FF" aria-label="Colors to audit"></textarea>' +
            '<div class="hint">Enter colors in hex format (e.g. #FFFFFF, #000, rgb(255,255,255)). One per line or comma-separated.</div>' +
          '</div>' +
          '<div class="field">' +
            '<label class="lbl" for="audit-bg">Background color (optional, for single color check)</label>' +
            '<input class="inp" type="text" id="audit-bg" placeholder="#FFFFFF" aria-label="Background color">' +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn--primary" id="audit-run">Audit Contrast</button>' +
            '<button class="btn" id="audit-copy" disabled>Copy Results</button>' +
            '<button class="btn" id="audit-clear">Clear</button>' +
          '</div>' +
          '<div class="hint" id="audit-status"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Results</b></div>' +
          '<div class="pane-b">' +
            '<div class="out tbl-wrap" id="audit-output" role="region" aria-label="Contrast results" tabindex="0"></div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    root.innerHTML = html;

    var colorsInput = document.getElementById("audit-colors");
    var bgInput = document.getElementById("audit-bg");
    var runBtn = document.getElementById("audit-run");
    var copyBtn = document.getElementById("audit-copy");
    var clearBtn = document.getElementById("audit-clear");
    var status = document.getElementById("audit-status");
    var output = document.getElementById("audit-output");

    function doRun() {
      var colorsText = colorsInput.value.trim();
      var bgColor = bgInput.value.trim() || "#FFFFFF";
      var colors = parseColorInput(colorsText);

      if (!colors.length) {
        status.textContent = "Please enter at least one color";
        return;
      }

      // Normalize background
      var bgMatch = bgColor.match(/#?([a-fA-F0-9]{3}|[a-fA-F0-9]{6})\b/);
      if (bgMatch) {
        bgColor = bgMatch[0].startsWith('#') ? bgMatch[0] : '#' + bgMatch[0];
        if (bgColor.length === 4) {
          bgColor = '#' + bgColor[1] + bgColor[1] + bgColor[2] + bgColor[2] + bgColor[3] + bgColor[3];
        }
      } else {
        bgColor = "#FFFFFF";
      }

      var results = colors.map(function (color) {
        var ratio = getContrast(color, bgColor);
        var rating = ratio ? getRating(ratio) : null;
        return {
          color: color,
          ratio: ratio ? ratio.toFixed(2) : 'N/A',
          rating: rating,
          normal: rating ? (rating.normal ? '✓' : '✗') : '?',
          large: rating ? (rating.large ? '✓' : '✗') : '?'
        };
      });

      // Sort by contrast ratio (highest first)
      results.sort(function (a, b) {
        return (b.ratio === 'N/A' ? -1 : 1) * (a.ratio === 'N/A' ? 1 : -1) * (parseFloat(b.ratio) - parseFloat(a.ratio));
      });

      var html = '<table class="tbl"><thead><tr><th>Color</th><th>Swatch</th><th>Contrast</th><th>AA Normal</th><th>AA Large</th><th>AAA Normal</th><th>AAA Large</th></thead><tbody>';
      results.forEach(function (r) {
        var cls = r.rating ? r.rating.class : 'bad';
        html += '<tr class="result ' + cls + '">' +
          '<td><code>' + r.color + '</code></td>' +
          '<td><span class="swatch" style="background:' + r.color + '"></span></td>' +
          '<td>' + r.ratio + ':1</td>' +
          '<td>' + r.normal + '</td>' +
          '<td>' + r.large + '</td>' +
          '<td>' + (ratingForLevel(r.ratio, 'AAA', true) ? '✓' : '✗') + '</td>' +
          '<td>' + (ratingForLevel(r.ratio, 'AAA', false) ? '✓' : '✗') + '</td>' +
          '</tr>';
      });
      html += '</tbody></table>';
      output.innerHTML = html;

      // Copy button
      copyBtn.disabled = false;
      copyBtn.onclick = function () {
        var text = results.map(function (r) {
          return r.color + '\t' + r.ratio + ':1\tAA:' + r.normal + '\tAA Large:' + r.large;
        }).join('\n');
        navigator.clipboard.writeText(text);
        TK.toast('Copied results!');
      };

      status.textContent = "Audited " + colors.length + " colors against " + bgColor;
    }

    function ratingForLevel(ratioStr, level, isNormal) {
      if (ratioStr === 'N/A') return false;
      var ratio = parseFloat(ratioStr);
      if (level === 'AAA') return isNormal ? ratio >= 7.0 : ratio >= 4.5;
      if (level === 'AA') return isNormal ? ratio >= 4.5 : ratio >= 3.0;
      return false;
    }

    function doClear() {
      colorsInput.value = "";
      bgInput.value = "#FFFFFF";
      output.innerHTML = "";
      status.textContent = "";
      copyBtn.disabled = true;
    }

    runBtn.onclick = doRun;
    clearBtn.onclick = doClear;

    // Sample data
    colorsInput.value = "#FFFFFF\n#000000\n#FF0000\n#00FF00\n#0000FF\n#FFFF00\n#FF00FF\n#00FFFF";
    bgInput.value = "#FFFFFF";
    doRun();
  }

  render.about =
    "<p><b>What it does:</b> Audits a list of colors against a background color for WCAG contrast compliance. Checks both normal text (4.5:1 AA, 7:1 AAA) and large text (3:1 AA, 4.5:1 AAA) requirements.</p>" +
    "<p><b>WCAG Standards:</b></p>" +
    "<ul>" +
    "<li><b>AA Normal:</b> 4.5:1 contrast ratio</li>" +
    "<li><b>AA Large:</b> 3:1 contrast ratio (18pt+ or 14pt bold)</li>" +
    "<li><b>AAA Normal:</b> 7:1 contrast ratio</li>" +
    "<li><b>AAA Large:</b> 4.5:1 contrast ratio</li>" +
    "</ul>" +
    "<p><b>Input formats:</b> Hex colors (#FFF, #FFFFFF, #ff0000, rgb(255,0,0)). One per line or comma-separated.</p>" +
    "<p><b>Background:</b> Defaults to white (#FFFFFF). Change to test against different backgrounds.</p>" +
    "<p><b>Offline.</b> All calculations run in your browser. No data is sent anywhere.</p>";

  if (window.TK) {
    TK.mount("color-contrast-audit", render);
  }
})();
