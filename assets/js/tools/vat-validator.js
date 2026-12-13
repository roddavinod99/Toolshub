/* ==========================================================================
   EU VAT Number Validator — Tool
   Validate EU VAT numbers using official VIES checksum algorithms for all 27 member states.
   ========================================================================== */

(function () {
  "use strict";

  var TB_VAT_RULES = window.TB_VAT_RULES || null;

  function loadVatRules(cb) {
    if (TB_VAT_RULES) { cb(TB_VAT_RULES); return; }
    if (window.TB_VAT_RULES) {
      TB_VAT_RULES = window.TB_VAT_RULES;
      cb(TB_VAT_RULES);
    } else {
      console.error("VAT rules data not loaded");
      cb({});
    }
  }

  function esc(str) {
    if (window.TK && typeof window.TK.esc === "function") return window.TK.esc(str);
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtResult(isValid, details, cleaned) {
    var cls = isValid ? "ok" : "bad";
    var icon = isValid ? "✓" : "✗";
    var label = isValid ? "Valid" : "Invalid";
    var copyHtml = cleaned ? '<button class="copy" data-copy="' + esc(cleaned) + '" title="Copy VAT number">Copy</button>' : '';
    var html = '<div class="result ' + cls + '">' +
      '<span class="icon">' + icon + '</span>' +
      '<span class="label">' + label + '</span>' +
      '<span class="details">' + esc(details) + '</span>' +
      copyHtml +
      '</div>';
    return html;
  }

  function validateVatNumber(input) {
    var cleaned = input.trim().toUpperCase().replace(/[\s.-]/g, "");

    // Check if it starts with a country code
    var countryCode = cleaned.slice(0, 2);
    var rules = TB_VAT_RULES[countryCode];

    if (!rules) {
      return {
        valid: false,
        error: "Unknown or unsupported country code: " + countryCode,
        country: countryCode,
        format: null,
        cleaned: cleaned
      };
    }

    // Check pattern
    if (!rules.pattern.test(cleaned)) {
      return {
        valid: false,
        error: "Format does not match " + countryCode + " pattern (" + rules.format + ")",
        country: rules.name,
        format: rules.format,
        abbreviation: rules.abbreviation,
        cleaned: cleaned
      };
    }

    // Run checksum validation
    var isValid = rules.validate(cleaned);

    return {
      valid: isValid,
      error: isValid ? null : "Checksum validation failed",
      country: rules.name,
      format: rules.format,
      abbreviation: rules.abbreviation,
      localName: rules.localName,
      cleaned: cleaned
    };
  }

  function render(root, tool) {
    var html = (
      '<div class="wb">' +
        '<div class="pane">' +
          '<div class="field">' +
            '<label class="lbl" for="vat-input">VAT Number</label>' +
            '<input class="inp" type="text" id="vat-input" placeholder="Enter VAT number (e.g. DE123456789, GB123456789, FR12345678901)" aria-label="VAT number">' +
            '<div class="hint">Include country prefix (e.g. DE, GB, FR). Spaces, dots, and dashes are ignored.</div>' +
          '</div>' +
          '<div class="field">' +
            '<label class="lbl" for="vat-batch">Batch Validate (one per line)</label>' +
            '<textarea class="tinp" id="vat-batch" rows="6" placeholder="DE123456789&#10;GB123456789&#10;FR12345678901&#10;..." aria-label="Batch VAT numbers"></textarea>' +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn--primary" id="vat-validate">Validate</button>' +
            '<button class="btn" id="vat-copy-result" disabled>Copy result</button>' +
            '<button class="btn" id="vat-clear">Clear</button>' +
          '</div>' +
          '<div class="hint" id="vat-status"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Results</b></div>' +
          '<div class="pane-b">' +
            '<div class="out" id="vat-output"></div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    root.innerHTML = html;

    var input = document.getElementById("vat-input");
    var batch = document.getElementById("vat-batch");
    var validateBtn = document.getElementById("vat-validate");
    var clearBtn = document.getElementById("vat-clear");
    var status = document.getElementById("vat-status");
    var output = document.getElementById("vat-output");

    function doValidate() {
      var single = input.value.trim();
      var batchText = batch.value.trim();
      var numbers = [];

      if (single) numbers.push(single);
      if (batchText) {
        batchText.split(/\r?\n/).forEach(function (line) {
          var trimmed = line.trim();
          if (trimmed) numbers.push(trimmed);
        });
      }

      if (!numbers.length) {
        status.textContent = "Please enter a VAT number";
        return;
      }

      if (!TB_VAT_RULES) {
        loadVatRules(function (data) { doValidate(); });
        return;
      }

      var results = numbers.map(function (num) {
        var result = validateVatNumber(num);
        return { original: num, result: result };
      });

      var html = results.map(function (r) {
        var res = r.result;
        var details = res.country + " (" + res.format + ")";
        if (res.localName) details += " — " + res.localName;
        if (res.abbreviation) details += " [" + res.abbreviation + "]";
        if (!res.valid) details += " — " + res.error;

        return fmtResult(res.valid, details, res.cleaned);
      }).join("");

      output.innerHTML = html;
      status.textContent = "Validated " + numbers.length + " number(s)";
      var copyResultBtn = document.getElementById("vat-copy-result");
      copyResultBtn.disabled = false;
      copyResultBtn.onclick = function () {
        var text = output.innerText;
        navigator.clipboard.writeText(text);
        TK.toast("Copied results!");
      };
    }

    function doClear() {
      input.value = "";
      batch.value = "";
      output.innerHTML = "";
      status.textContent = "";
    }

    validateBtn.onclick = doValidate;
    clearBtn.onclick = doClear;

    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        doValidate();
      }
    });

    // Load rules on startup
    loadVatRules(function (data) {
      status.textContent = "Ready — " + Object.keys(data).length + " EU countries supported";
    });
  }

  render.about =
    "<p><b>Validation method.</b> Each EU member state has its own VAT number format and checksum algorithm. This tool implements the official validation rules for all 27 EU countries, based on the <a href=\"https://github.com/koblas/stdnum-js\" target=\"_blank\" rel=\"noopener\">stdnum-js</a> library (MIT license) and official EU VIES specifications.</p>" +
    "<p><b>What it checks:</b> Country code prefix, format pattern (length, character types), and the mathematical checksum algorithm specific to each country.</p>" +
    "<p><b>What it does NOT check:</b> Whether the VAT number is currently active/registered in the VIES database (that requires a live SOAP API call to the European Commission, which this offline tool cannot perform).</p>" +
    "<p><b>Supported countries:</b> All 27 EU member states: Austria (AT), Belgium (BE), Bulgaria (BG), Croatia (HR), Cyprus (CY), Czech Republic (CZ), Denmark (DK), Estonia (EE), Finland (FI), France (FR), Germany (DE), Greece (GR), Hungary (HU), Ireland (IE), Italy (IT), Latvia (LV), Lithuania (LT), Luxembourg (LU), Malta (MT), Netherlands (NL), Poland (PL), Portugal (PT), Romania (RO), Slovakia (SK), Slovenia (SI), Spain (ES), Sweden (SE).</p>" +
    "<p><b>Batch mode:</b> Paste multiple VAT numbers (one per line) in the batch area to validate them all at once.</p>" +
    "<p><b>Offline.</b> All validation runs in your browser. No network requests are made.</p>";

  if (window.TK) {
    TK.mount("vat-validator", render);
  }
})();