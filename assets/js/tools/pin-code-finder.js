/* ==========================================================================
   Devstackio Tools — PIN Code Finder
   A six-digit PIN names a postal delivery area. One PIN covers several post
   offices, so the answer is a list, not a single row.
   ========================================================================== */

(function () {
  "use strict";

  var API_BASE = (document.body.getAttribute("data-root") || "") + "api";
  var PIN_RE = /^[1-9][0-9]{5}$/;
  var SAMPLES = ["110001", "400001", "600001", "560001", "700001"];

  function esc(s) {
    return TK.esc(String(s == null ? "" : s));
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Find a PIN code</b><span class="faint">6 digits</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="pn-code"><span>PIN code</span><b id="pn-len"></b></label>' +
      '<input class="inp" id="pn-code" maxlength="6" inputmode="numeric" autocomplete="postal-code" ' +
      'spellcheck="false" placeholder="110001" aria-describedby="pn-shape">' +
      '<p class="hint" id="pn-shape">Six digits. The first digit is the postal zone, which is never 0.</p>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="pn-lookup">look up the area</button>' +
      "</div>" +
      '<div class="samples" id="pn-samples"></div>' +
      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Post offices</b><span id="pn-status" class="faint"></span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="pn-notice">Enter a PIN code, or pick one of the samples.</div>' +
      '<div id="pn-result" hidden>' +
      '<div class="statgrid">' +
      '<div class="stat stat--sig"><span>offices</span><b id="pn-count">—</b></div>' +
      '<div class="stat"><span>state</span><b id="pn-state">—</b></div>' +
      '<div class="stat"><span>district</span><b id="pn-district">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="tbl-wrap"><table class="tbl">' +
      "<thead><tr><th>post office</th><th>type</th><th>delivery</th><th>district</th><th>state</th></tr></thead>" +
      '<tbody id="pn-rows"></tbody>' +
      "</table></div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      code: root.querySelector("#pn-code"),
      len: root.querySelector("#pn-len"),
      lookup: root.querySelector("#pn-lookup"),
      samples: root.querySelector("#pn-samples"),
      status: root.querySelector("#pn-status"),
      notice: root.querySelector("#pn-notice"),
      result: root.querySelector("#pn-result"),
      count: root.querySelector("#pn-count"),
      state: root.querySelector("#pn-state"),
      district: root.querySelector("#pn-district"),
      rows: root.querySelector("#pn-rows")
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

    function lookup() {
      var code = String(el.code.value || "").replace(/\D/g, "").slice(0, 6);
      el.code.value = code;

      if (!code) {
        message("Enter a PIN code, or pick one of the samples.");
        return;
      }
      if (!PIN_RE.test(code)) {
        message(
          code.charAt(0) === "0"
            ? "An Indian PIN code never starts with 0. Check the first digit."
            : "A PIN code is six digits. " + code.length + " entered so far.",
          "bad"
        );
        return;
      }

      busy(true);
      el.result.hidden = true;
      message("Looking up " + code + "…");

      fetch(API_BASE + "/pincode?code=" + encodeURIComponent(code))
        .then(function (r) {
          return r.json().then(function (data) {
            return { ok: r.ok, data: data };
          });
        })
        .then(function (res) {
          if (!res.ok) {
            var err = res.data && res.data.error;
            if (err === "pincode_not_found") {
              message(
                "No post office is listed under " + code + ". Check the digits — " +
                  "a PIN that exists always has at least one delivery office.",
                "bad"
              );
              return;
            }
            message("The postal directory did not answer. Try again in a moment.", "bad");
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
      var offices = d.offices || [];
      el.result.hidden = false;
      el.notice.hidden = true;
      el.status.textContent = d.pincode || "";

      el.count.textContent = String(offices.length);
      el.state.textContent = offices.length ? offices[0].state || "—" : "—";
      el.district.textContent = offices.length ? offices[0].district || "—" : "—";

      el.rows.innerHTML = offices
        .map(function (o) {
          return (
            "<tr>" +
            "<td>" + esc(o.name) + "</td>" +
            "<td>" + esc(o.branchType || "—") + "</td>" +
            "<td>" + esc(o.delivery || "—") + "</td>" +
            "<td>" + esc(o.district || "—") + "</td>" +
            "<td>" + esc(o.state || "—") + "</td>" +
            "</tr>"
          );
        })
        .join("");

      if (!offices.length) {
        el.rows.innerHTML = '<tr><td colspan="5" class="faint">No offices listed.</td></tr>';
      }
    }

    TK.on(el.lookup, "click", lookup);
    TK.on(el.code, "input", function () {
      var digits = String(el.code.value || "").replace(/\D/g, "").slice(0, 6);
      if (digits !== el.code.value) el.code.value = digits;
      el.len.textContent = digits.length + "/6";
      message(digits.length ? "Entered " + digits.length + " of 6 digits." : "Enter a PIN code, or pick one of the samples.");
    });
    TK.on(el.code, "keydown", function (e) {
      if (e.key === "Enter") lookup();
    });
    TK.on(el.samples, "click", function (e) {
      var btn = e.target.closest("button[data-code]");
      if (!btn) return;
      el.code.value = btn.getAttribute("data-code");
      el.len.textContent = "6/6";
      lookup();
    });
  }

  render.about =
    "<p><b>What a PIN code is.</b> The Postal Index Number is six digits that " +
    "name a postal delivery area. The first digit is the zone, the first two " +
    "are the circle, the first three are the district sorting centre and the " +
    "last three identify the delivery office inside it.</p>" +
    "<p><b>Why the answer is a list.</b> One PIN covers a delivery area, and a " +
    "delivery area holds several post offices: the delivery office itself plus " +
    "the branch offices that route through it. The list says which is which — " +
    "a delivery office is where post for that PIN is actually delivered.</p>" +
    "<p><b>Where the answer comes from.</b> The lookup goes to this site's own " +
    "server, which queries the India Post PIN directory. Your browser never " +
    "calls the directory directly, and the number you type is not stored.</p>" +
    "<p><b>What is not included.</b> No street-level address lookup and no " +
    "postage calculation. A PIN identifies an area, not a house.</p>";

  TK.mount("pin-code-finder", render);
})();
