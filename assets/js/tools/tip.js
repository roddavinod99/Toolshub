/* ==========================================================================
   Devstackio Tools — tip calculator
   Bill, tip percentage, tax treatment and the split between people.
   ========================================================================== */

(function () {
  "use strict";

  var PRESETS = [0, 5, 10, 15, 18, 20, 25];
  var SUGGESTED = [10, 15, 18, 20, 25];

  function money(n) {
    if (!isFinite(n)) return "—";
    return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>The bill</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="tip-bill"><span>bill amount</span></label>' +
      '<input class="inp" id="tip-bill" type="number" inputmode="decimal" step="0.01" min="0" value="120">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="tip-pct"><span>tip</span><b>%</b></label>' +
      '<input class="inp" id="tip-pct" type="number" inputmode="decimal" step="0.5" min="0" value="18">' +
      '<div class="samples" id="tip-presets">' +
      PRESETS.map(function (p) {
        return '<button type="button" data-pct="' + p + '">' + p + "%</button>";
      }).join("") +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="tip-people"><span>number of people</span></label>' +
      '<input class="inp" id="tip-people" type="number" inputmode="numeric" step="1" min="1" value="4">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="tip-tax"><span>tax</span><b>%</b></label>' +
      '<input class="inp" id="tip-tax" type="number" inputmode="decimal" step="0.01" min="0" value="8">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="tip-base"><span>tip is calculated on</span></label>' +
      '<select class="sel" id="tip-base">' +
      '<option value="pre">the bill before tax</option>' +
      '<option value="post">the bill including tax</option>' +
      "</select>" +
      "<p class=\"hint\">Some countries add tax after the tip, some before. This " +
      "decides which figure the percentage is applied to.</p>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>The split</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="tip-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="tip-each-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>each person pays</span><b id="tip-each">—</b></div>' +
      '<div class="stat"><span>tip amount</span><b id="tip-tip">—</b></div>' +
      '<div class="stat"><span>tax</span><b id="tip-taxamount">—</b></div>' +
      '<div class="stat"><span>total</span><b id="tip-total">—</b></div>' +
      '<div class="stat"><span>tip per person</span><b id="tip-eachtip">—</b></div>' +
      "</div>" +
      '<div class="field" id="tip-error" hidden>' +
      '<div class="callout" data-tone="bad" id="tip-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>worked out</span></div>' +
      '<div class="out" id="tip-detail">—</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Suggested tips</b>' +
      '<span>click a row to use it</span></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>tip</th><th class=\"num\">tip amount</th><th class=\"num\">total</th>" +
      "<th class=\"num\">each</th>" +
      "</tr></thead><tbody id=\"tip-suggest\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      bill: root.querySelector("#tip-bill"),
      pct: root.querySelector("#tip-pct"),
      presets: root.querySelector("#tip-presets"),
      people: root.querySelector("#tip-people"),
      tax: root.querySelector("#tip-tax"),
      base: root.querySelector("#tip-base"),
      eachOut: root.querySelector("#tip-each-out"),
      each: root.querySelector("#tip-each"),
      tip: root.querySelector("#tip-tip"),
      taxAmount: root.querySelector("#tip-taxamount"),
      total: root.querySelector("#tip-total"),
      eachTip: root.querySelector("#tip-eachtip"),
      error: root.querySelector("#tip-error"),
      errorText: root.querySelector("#tip-error-text"),
      detail: root.querySelector("#tip-detail"),
      suggest: root.querySelector("#tip-suggest"),
      copy: root.querySelector("#tip-copy")
    };

    var last = null;

    function fail(msg) {
      el.eachOut.textContent = "—";
      el.each.textContent = "—";
      el.tip.textContent = "—";
      el.taxAmount.textContent = "—";
      el.total.textContent = "—";
      el.eachTip.textContent = "—";
      el.detail.textContent = "—";
      el.suggest.innerHTML = "";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var bill = TK.num(el.bill.value, NaN);
      var pct = TK.num(el.pct.value, NaN);
      var people = TK.num(el.people.value, NaN);
      var tax = TK.num(el.tax.value, NaN);
      var post = el.base.value === "post";

      if (!isFinite(bill) || !isFinite(pct) || !isFinite(people) || !isFinite(tax)) {
        fail("Enter a bill, a tip percentage, a head count and a tax rate.");
        return;
      }
      if (bill < 0) {
        fail("The bill cannot be negative.");
        return;
      }
      if (pct < 0) {
        fail("A tip percentage cannot be negative.");
        return;
      }
      if (tax < 0) {
        fail("A tax rate cannot be negative.");
        return;
      }
      if (people < 1) {
        fail("There has to be at least one person.");
        return;
      }
      if (Math.floor(people) !== people) {
        fail("The number of people must be a whole number.");
        return;
      }

      var taxAmount = (bill * tax) / 100;
      var tipBase = post ? bill + taxAmount : bill;
      var tip = (tipBase * pct) / 100;
      var total = bill + taxAmount + tip;
      var each = total / people;
      var eachTip = tip / people;

      el.error.hidden = true;
      el.eachOut.textContent = money(each) + " each";
      el.each.textContent = money(each);
      el.tip.textContent = money(tip);
      el.taxAmount.textContent = money(taxAmount);
      el.total.textContent = money(total);
      el.eachTip.textContent = money(eachTip);

      el.detail.textContent =
        "bill " +
        money(bill) +
        "\ntax " +
        money(taxAmount) +
        "\ntip base " +
        money(tipBase) +
        (post ? " (with tax)" : " (without tax)") +
        "\ntip " +
        money(tip) +
        " at " +
        pct +
        "%" +
        "\ntotal " +
        money(total) +
        "\nsplit " +
        people +
        (people === 1 ? " way" : " ways") +
        " -> " +
        money(each) +
        " each";

      el.suggest.innerHTML = SUGGESTED.map(function (s) {
        var sTip = (tipBase * s) / 100;
        var sTotal = bill + taxAmount + sTip;
        return (
          '<tr data-pct="' +
          s +
          '" style="cursor:pointer"><td>' +
          s +
          '%</td><td class="num">' +
          money(sTip) +
          '</td><td class="num">' +
          money(sTotal) +
          '</td><td class="num">' +
          money(sTotal / people) +
          "</td></tr>"
        );
      }).join("");

      last = {
        bill: bill,
        tip: tip,
        taxAmount: taxAmount,
        total: total,
        each: each,
        people: people,
        pct: pct
      };
    }

    ["#tip-bill", "#tip-pct", "#tip-people", "#tip-tax"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 120));
    });
    TK.on(el.base, "change", paint);

    el.presets.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-pct]");
      if (!btn) return;
      el.pct.value = btn.getAttribute("data-pct");
      paint();
    });

    el.suggest.addEventListener("click", function (e) {
      var row = e.target.closest("tr[data-pct]");
      if (!row) return;
      el.pct.value = row.getAttribute("data-pct");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Bill: " +
        money(last.bill) +
        "\nTax: " +
        money(last.taxAmount) +
        "\nTip (" +
        last.pct +
        "%): " +
        money(last.tip) +
        "\nTotal: " +
        money(last.total) +
        "\nEach of " +
        last.people +
        ": " +
        money(last.each);
      TK.copy(text).then(
        function () {
          TK.toast("Split copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>What the tip is calculated on.</b> The percentage is applied either " +
    "to the bill before tax or to the bill with tax added, and the page says " +
    "which. That choice changes the tip by a few units and it is the reason a " +
    "10% tip on a taxed bill is not the same as a 10% tip on an untaxed one. " +
    "Tax is always added on top of the bill, then the tip is added on top of " +
    "that.</p>" +
    "<p><b>The split.</b> The total is divided by the number of people and " +
    "rounded to the smallest currency unit at the end, so the per-person " +
    "figures can be a fraction of a unit off. A head count of zero, or a " +
    "fractional one, is refused rather than guessed at.</p>" +
    "<p><b>Privacy.</b> Everything is calculated in the page. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("tip", render);
})();
