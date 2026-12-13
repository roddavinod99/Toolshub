/* ==========================================================================
   Devstackio Tools — IFSC Code Finder
   An IFSC names one bank branch. The lookup goes to /api/ifsc on this site's
   own server, which calls the branch directory; the browser never talks to
   the directory directly.
   ========================================================================== */

(function () {
  "use strict";

  var API_BASE = (document.body.getAttribute("data-root") || "") + "api";
  var CODE_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

  /* The four letters, the reserved zero and the six branch characters.
     Shown under the field so a mistyped code can be spotted without a
     round trip. */
  var SAMPLES = ["HDFC0000001", "SBIN0000001", "ICIC0000001", "UTIB0000001"];

  function esc(s) {
    return TK.esc(String(s == null ? "" : s));
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Find a branch</b><span class="faint">11 characters</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="if-code"><span>IFSC code</span><b id="if-len"></b></label>' +
      '<input class="inp" id="if-code" maxlength="11" autocomplete="off" spellcheck="false" ' +
      'inputmode="text" placeholder="HDFC0000001" aria-describedby="if-shape">' +
      '<p class="hint" id="if-shape">Four letters for the bank, a 0, then six characters for the branch.</p>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="if-lookup">look up the branch</button>' +
      "</div>" +
      '<div class="samples" id="if-samples"></div>' +
      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Branch</b><span id="if-status" class="faint"></span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="if-notice">Enter an IFSC code, or pick one of the samples.</div>' +
      '<div id="if-result" hidden>' +
      '<div class="statgrid">' +
      '<div class="stat stat--sig"><span>bank</span><b id="if-bank">—</b></div>' +
      '<div class="stat"><span>branch</span><b id="if-branch">—</b></div>' +
      '<div class="stat"><span>district</span><b id="if-district">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>address</span></div>' +
      '<div class="out" id="if-address">—</div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>pays</span></div>' +
      '<div class="chips" id="if-flags"></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="tbl-wrap"><table class="tbl"><tbody id="if-rows"></tbody></table></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      code: root.querySelector("#if-code"),
      len: root.querySelector("#if-len"),
      lookup: root.querySelector("#if-lookup"),
      samples: root.querySelector("#if-samples"),
      status: root.querySelector("#if-status"),
      notice: root.querySelector("#if-notice"),
      result: root.querySelector("#if-result"),
      bank: root.querySelector("#if-bank"),
      branch: root.querySelector("#if-branch"),
      district: root.querySelector("#if-district"),
      address: root.querySelector("#if-address"),
      flags: root.querySelector("#if-flags"),
      rows: root.querySelector("#if-rows")
    };

    el.samples.innerHTML = SAMPLES.map(function (c) {
      return '<button type="button" data-code="' + c + '">' + c + "</button>";
    }).join("");

    function message(text, tone) {
      el.notice.hidden = false;
      el.notice.textContent = text;
      if (tone) el.notice.setAttribute("data-tone", tone);
      else el.notice.removeAttribute("data-tone");
    }

    function busy(on) {
      el.lookup.disabled = on;
      el.code.disabled = on;
      el.status.textContent = on ? "looking up" : "";
    }

    function normalise(v) {
      return String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
    }

    function lookup() {
      var code = normalise(el.code.value);
      el.code.value = code;
      if (!code) {
        message("Enter an IFSC code, or pick one of the samples.");
        return;
      }
      if (!CODE_RE.test(code)) {
        message(
          "An IFSC is four letters, the digit 0, then six letters or digits — " +
            code.length + " of 11 characters so far.",
          "bad"
        );
        return;
      }

      busy(true);
      el.result.hidden = true;
      message("Looking up " + code + "…");

      fetch(API_BASE + "/ifsc?code=" + encodeURIComponent(code))
        .then(function (r) {
          return r.json().then(function (data) {
            return { ok: r.ok, data: data };
          });
        })
        .then(function (res) {
          if (!res.ok) {
            var err = res.data && res.data.error;
            if (err === "ifsc_not_found") {
              message(
                "No branch is listed under " + code + ". Check the last six characters against your " +
                  "cheque book or passbook — they are the part people mistype.",
                "bad"
              );
              return;
            }
            if (err === "invalid_ifsc") {
              message("That is not a valid IFSC format.", "bad");
              return;
            }
            message("The branch directory did not answer. Try again in a moment.", "bad");
            return;
          }
          paint(res.data);
        })
        .catch(function () {
          message(
            "Could not reach this site's own lookup service. Check your connection and try again.",
            "bad"
          );
        })
        .then(function () {
          busy(false);
        });
    }

    function paint(d) {
      el.result.hidden = false;
      el.notice.hidden = true;
      el.status.textContent = d.ifsc;

      el.bank.textContent = d.bank || "—";
      el.branch.textContent = d.branch || "—";
      el.district.textContent = d.district || d.city || "—";
      el.address.textContent = d.address || "No address is listed for this branch.";

      var flags = [
        ["NEFT", d.neft],
        ["RTGS", d.rtgs],
        ["IMPS", d.imps],
        ["UPI", d.upi]
      ];
      var on = flags.filter(function (f) {
        return f[1];
      });
      el.flags.innerHTML = on.length
        ? on
            .map(function (f) {
              return '<span class="chip">' + f[0] + "</span>";
            })
            .join("")
        : '<span class="chip chip--dead">no payment rail is listed</span>';

      var rows = [
        ["IFSC", d.ifsc],
        ["MICR", d.micr],
        ["City", d.city],
        ["Centre", d.centre],
        ["State", d.state],
        ["Phone", d.contact]
      ].filter(function (r) {
        return r[1];
      });

      el.rows.innerHTML = rows
        .map(function (r) {
          return (
            "<tr><td>" + esc(r[0]) + '</td><td class="num">' + esc(r[1]) + "</td></tr>"
          );
        })
        .join("");
    }

    TK.on(el.lookup, "click", lookup);
    TK.on(el.code, "input", function () {
      var v = normalise(el.code.value);
      if (v !== el.code.value) el.code.value = v;
      el.len.textContent = v.length + "/11";
      message(
        v.length
          ? "Entered " + v.length + " of 11 characters."
          : "Enter an IFSC code, or pick one of the samples."
      );
    });
    TK.on(el.code, "keydown", function (e) {
      if (e.key === "Enter") lookup();
    });
    TK.on(el.samples, "click", function (e) {
      var btn = e.target.closest("button[data-code]");
      if (!btn) return;
      el.code.value = btn.getAttribute("data-code");
      el.len.textContent = "11/11";
      lookup();
    });
  }

  render.about =
    "<p><b>What an IFSC is.</b> The Indian Financial System Code is eleven " +
    "characters that name exactly one bank branch: four letters for the bank, " +
    "a reserved zero, then six characters that identify the branch. It is what " +
    "a NEFT, RTGS or IMPS transfer needs to land in the right account.</p>" +
    "<p><b>Reading the code.</b> The first four letters are the bank's own " +
    "code, so HDFC, SBIN and ICIC are always HDFC Bank, State Bank of India and " +
    "ICICI Bank. The fifth character is a zero for every branch in the system, " +
    "which is why a code with something else there is always wrong. The last " +
    "six characters are the branch.</p>" +
    "<p><b>Where the answer comes from.</b> The lookup goes to this site's own " +
    "server, which asks a branch directory built from the Reserve Bank of " +
    "India's NEFT branch list. Your browser never calls the directory directly " +
    "and the code you type is not stored.</p>" +
    "<p><b>Check before you pay.</b> Confirm the branch name and address match " +
    "the payee. A valid IFSC with the wrong branch still makes a valid transfer " +
    "to the wrong place.</p>";

  TK.mount("ifsc-finder", render);
})();
