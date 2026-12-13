/* ==========================================================================
   IBAN Validator — Tool
   Validate International Bank Account Numbers (IBAN) with format checking and MOD-97 checksum.
   Supports 80+ countries from the SWIFT IBAN Registry.
   ========================================================================== */

(function () {
  "use strict";

  var TB_IBAN_COUNTRIES = window.TB_IBAN_COUNTRIES || null;
  var TB_IBAN_MOD97 = window.TB_IBAN_MOD97 || null;

  function loadIbanRules(cb) {
    if (TB_IBAN_COUNTRIES) { cb(TB_IBAN_COUNTRIES, TB_IBAN_MOD97); return; }
    if (window.TB_IBAN_COUNTRIES) {
      TB_IBAN_COUNTRIES = window.TB_IBAN_COUNTRIES;
      TB_IBAN_MOD97 = window.TB_IBAN_MOD97;
      cb(TB_IBAN_COUNTRIES, TB_IBAN_MOD97);
    } else {
      console.error("IBAN rules data not loaded");
      cb({}, function () { return 0; });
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
    var copyHtml = cleaned ? '<button class="copy" data-copy="' + esc(cleaned) + '" title="Copy IBAN">Copy</button>' : '';
    var html = '<div class="result ' + cls + '">' +
      '<span class="icon">' + icon + '</span>' +
      '<span class="label">' + label + '</span>' +
      '<span class="details">' + esc(details) + '</span>' +
      copyHtml +
      '</div>';
    return html;
  }

  function validateIban(input) {
    var cleaned = input.trim().toUpperCase().replace(/[\s.-]/g, "");

    if (cleaned.length < 15 || cleaned.length > 34) {
      return {
        valid: false,
        error: "IBAN length must be between 15 and 34 characters",
        country: null,
        cleaned: cleaned
      };
    }

    var countryCode = cleaned.slice(0, 2);
    var spec = TB_IBAN_COUNTRIES[countryCode];

    if (!spec) {
      return {
        valid: false,
        error: "Unknown or unsupported country code: " + countryCode,
        country: countryCode,
        cleaned: cleaned
      };
    }

    var isValid = spec.isValid(cleaned);
    var bban = spec.toBBAN ? spec.toBBAN(cleaned) : null;

    return {
      valid: isValid,
      error: isValid ? null : "Checksum validation failed or format mismatch",
      country: countryCode,
      countryName: spec.countryCode,
      length: spec.length,
      structure: spec.structure,
      example: spec.example,
      official: spec.official,
      sepa: spec.sepa,
      bban: bban,
      cleaned: cleaned
    };
  }

  function render(root, tool) {
    var html = (
      '<div class="wb">' +
        '<div class="pane">' +
          '<div class="field">' +
            '<label class="lbl" for="iban-input">IBAN</label>' +
            '<input class="inp" type="text" id="iban-input" placeholder="Enter IBAN (e.g. DE89370400440532013000, GB29NWBK60161331926819)" aria-label="IBAN">' +
            '<div class="hint">Spaces, dots, and dashes are ignored. Country code determines format.</div>' +
          '</div>' +
          '<div class="field">' +
            '<label class="lbl" for="iban-batch">Batch Validate (one per line)</label>' +
            '<textarea class="tinp" id="iban-batch" rows="6" placeholder="DE89370400440532013000&#10;GB29NWBK60161331926819&#10;FR1420041010050500013M02606&#10;..." aria-label="Batch IBANs"></textarea>' +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn--primary" id="iban-validate">Validate</button>' +
            '<button class="btn" id="iban-copy-result" disabled>Copy result</button>' +
            '<button class="btn" id="iban-clear">Clear</button>' +
          '</div>' +
          '<div class="hint" id="iban-status"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Results</b></div>' +
          '<div class="pane-b">' +
            '<div class="out" id="iban-output"></div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    root.innerHTML = html;

    var input = document.getElementById("iban-input");
    var batch = document.getElementById("iban-batch");
    var validateBtn = document.getElementById("iban-validate");
    var copyBtn = document.getElementById("iban-copy-result");
    var clearBtn = document.getElementById("iban-clear");
    var status = document.getElementById("iban-status");
    var output = document.getElementById("iban-output");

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
        status.textContent = "Please enter an IBAN";
        return;
      }

      if (!TB_IBAN_COUNTRIES) {
        loadIbanRules(function (data) { doValidate(); });
        return;
      }

      var results = numbers.map(function (num) {
        var spec = TB_IBAN_COUNTRIES[num.trim().toUpperCase().replace(/[\s.-]/g, "").slice(0, 2)];
        var isValid = spec ? spec.isValid(num.trim().toUpperCase().replace(/[\s.-]/g, "")) : false;
        var bban = spec && spec.toBBAN ? spec.toBBAN(num.trim().toUpperCase().replace(/[\s.-]/g, "")) : null;

        return {
          original: num,
          cleaned: num.trim().toUpperCase().replace(/[\s.-]/g, ""),
          spec: spec,
          isValid: isValid,
          bban: bban
        };
      });

      var html = results.map(function (r) {
        var details = "";
        if (r.spec) {
          details = r.spec.countryCode + " (length: " + r.spec.length + ", SEPA: " + (r.spec.sepa ? "Yes" : "No") + ")";
          if (r.bban) details += " — BBAN: " + r.bban;
        } else {
          details = "Unknown country code: " + r.cleaned.slice(0, 2);
        }
        if (!r.isValid) details += " — Checksum or format invalid";

        return fmtResult(r.isValid, details, r.cleaned);
      }).join("");

      output.innerHTML = html;
      status.textContent = "Validated " + numbers.length + " IBAN(s)";

      // Attach copy handlers
      output.querySelectorAll(".copy").forEach(function (btn) {
        btn.onclick = function () {
          navigator.clipboard.writeText(btn.getAttribute("data-copy"));
          TK.toast("Copied!");
        };
      });

      var copyResultBtn = document.getElementById("iban-copy-result");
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
      var copyResultBtn = document.getElementById("iban-copy-result");
      copyResultBtn.disabled = true;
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
    loadIbanRules(function (data, mod97) {
      var count = Object.keys(data).length;
      status.textContent = "Ready — " + count + " countries supported (official + unofficial)";
    });
  }

  render.about =
    "<p><b>Validation method.</b> Uses the ISO 7064 MOD 97-10 algorithm (ISO 13616) for checksum verification, and country-specific BBAN format validation. Data from the <a href=\"https://github.com/altrim/iban.js\" target=\"_blank\" rel=\"noopener\">iban-ts</a> library (MIT license), based on the official SWIFT IBAN Registry (release 103, September 2026).</p>" +
    "<p><b>What it checks:</b> Country code, total length, BBAN structure (bank/branch/account format), and the MOD 97-10 checksum (ISO 7064 / ISO 13616).</p>" +
    "<p><b>Coverage:</b> 80+ countries and territories from the SWIFT IBAN Registry (official), plus 18 unofficial countries with known IBAN-like formats.</p>" +
    "<p><b>SEPA indicator:</b> Shows whether the country participates in the Single Euro Payments Area.</p>" +
    "<p><b>BBAN extraction:</b> For valid IBANs, the Basic Bank Account Number (BBAN) is displayed with block separators.</p>" +
    "<p><b>Batch mode:</b> Paste multiple IBANs (one per line) in the batch area to validate them all at once.</p>" +
    "<p><b>Offline.</b> All validation runs in your browser. No network requests are made.</p>";

  if (window.TK) {
    TK.mount("iban-validator", render);
  }
})();