/* ==========================================================================
   Devstackio Tools — Payment Fee Calculator
   The fee on a charge, or the charge needed to receive a target after the
   fee. The provider presets are examples, not live account pricing.
   ========================================================================== */

(function () {
  "use strict";

  var PRESETS = [
    { id: "custom", label: "custom rate", pct: 2.9, fixed: 0.3 },
    { id: "stripe", label: "Stripe - US card (example)", pct: 2.9, fixed: 0.3 },
    { id: "shopify", label: "Shopify Payments Basic - US (example)", pct: 2.9, fixed: 0.3 },
    { id: "paypal", label: "PayPal Checkout - US (example)", pct: 3.49, fixed: 0.49 },
    { id: "paypal-card", label: "PayPal card payments - US (example)", pct: 2.99, fixed: 0.49 }
  ];

  function money(n) {
    return isFinite(n) ? TK.fmt(n, 2) : "—";
  }

  function pct(n) {
    if (!isFinite(n)) return "—";
    var s = n.toFixed(2);
    if (s.indexOf(".") !== -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>The payment</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="fee-preset"><span>provider preset</span></label>' +
      '<select class="sel" id="fee-preset">' +
      PRESETS.map(function (p) {
        return '<option value="' + p.id + '">' + TK.esc(p.label) + "</option>";
      }).join("") +
      "</select>" +
      '<p class="hint">US domestic card examples, checked 23 Oct 2026. Your country, card type and account pricing can differ.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fee-mode"><span>the amount is</span></label>' +
      '<select class="sel" id="fee-mode">' +
      '<option value="charge">the total the customer pays</option>' +
      '<option value="receive">what I need to receive</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fee-amount"><span>amount</span></label>' +
      '<input class="inp" id="fee-amount" type="number" inputmode="decimal" step="0.01" min="0" value="100">' +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="fee-pct"><span>percentage fee</span><b>%</b></label>' +
      '<input class="inp" id="fee-pct" type="number" inputmode="decimal" step="any" min="0" value="2.9">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="fee-fixed"><span>fixed fee</span></label>' +
      '<input class="inp" id="fee-fixed" type="number" inputmode="decimal" step="0.01" min="0" value="0.30">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fee-extra"><span>extra percentage</span><b>%</b></label>' +
      '<input class="inp" id="fee-extra" type="number" inputmode="decimal" step="any" min="0" value="0">' +
      '<p class="hint">Add 1.5 for an international card, or the conversion surcharge your provider lists.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="fee-samples">' +
      '<button type="button" data-a="100" data-m="charge">100 charge</button>' +
      '<button type="button" data-a="100" data-m="receive">receive 100</button>' +
      '<button type="button" data-a="25" data-m="charge">25 charge</button>' +
      '<button type="button" data-a="1000" data-m="receive">receive 1,000</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b id="fee-headline">You receive</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="fee-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="fee-main-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>fee</span><b id="fee-fee-out">—</b></div>' +
      '<div class="stat"><span>effective rate</span><b id="fee-effective-out">—</b></div>' +
      '<div class="stat"><span>customer pays</span><b id="fee-gross-out">—</b></div>' +
      '<div class="stat"><span>you receive</span><b id="fee-net-out">—</b></div>' +
      "</div>" +
      '<div class="field" id="fee-warning" hidden>' +
      '<div class="callout" data-tone="warn" id="fee-warning-text">—</div>' +
      "</div>" +
      '<div class="field" id="fee-error" hidden>' +
      '<div class="callout" data-tone="bad" id="fee-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>breakdown</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>line</th><th class="num">amount</th>' +
      '</tr></thead><tbody id="fee-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="fee-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      preset: root.querySelector("#fee-preset"),
      mode: root.querySelector("#fee-mode"),
      amount: root.querySelector("#fee-amount"),
      pct: root.querySelector("#fee-pct"),
      fixed: root.querySelector("#fee-fixed"),
      extra: root.querySelector("#fee-extra"),
      samples: root.querySelector("#fee-samples"),
      headline: root.querySelector("#fee-headline"),
      mainOut: root.querySelector("#fee-main-out"),
      feeOut: root.querySelector("#fee-fee-out"),
      effectiveOut: root.querySelector("#fee-effective-out"),
      grossOut: root.querySelector("#fee-gross-out"),
      netOut: root.querySelector("#fee-net-out"),
      warning: root.querySelector("#fee-warning"),
      warningText: root.querySelector("#fee-warning-text"),
      error: root.querySelector("#fee-error"),
      errorText: root.querySelector("#fee-error-text"),
      rows: root.querySelector("#fee-rows"),
      detail: root.querySelector("#fee-detail"),
      copy: root.querySelector("#fee-copy")
    };

    var last = null;

    function fail(msg) {
      el.mainOut.textContent = "—";
      el.feeOut.textContent = "—";
      el.effectiveOut.textContent = "—";
      el.grossOut.textContent = "—";
      el.netOut.textContent = "—";
      el.rows.innerHTML = "";
      el.detail.textContent = "—";
      el.warning.hidden = true;
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var amount = TK.num(el.amount.value, NaN);
      var rate = TK.num(el.pct.value, NaN);
      var fixed = TK.num(el.fixed.value, NaN);
      var extra = TK.num(el.extra.value, NaN);
      var mode = el.mode.value;

      if (!isFinite(amount) || !isFinite(rate) || !isFinite(fixed) || !isFinite(extra)) {
        fail("Enter the amount, the percentage and the fixed fee.");
        return;
      }
      if (amount < 0) {
        fail("The amount cannot be negative.");
        return;
      }
      if (rate < 0 || extra < 0 || fixed < 0) {
        fail("Fee percentages and the fixed fee cannot be negative.");
        return;
      }

      var totalRate = (rate + extra) / 100;
      if (totalRate >= 1) {
        fail("A percentage fee of 100% or more leaves nothing to receive.");
        return;
      }

      var gross;
      var fee;
      var net;

      if (mode === "receive") {
        gross = (amount + fixed) / (1 - totalRate);
        fee = gross - amount;
        net = amount;
      } else {
        gross = amount;
        fee = gross * totalRate + fixed;
        net = gross - fee;
      }

      var effective = gross > 0 ? (fee / gross) * 100 : NaN;

      el.error.hidden = true;
      el.warning.hidden = true;

      if (mode === "receive") {
        el.headline.textContent = "Customer pays";
        el.mainOut.textContent = money(gross);
      } else {
        el.headline.textContent = "You receive";
        el.mainOut.textContent = money(net);
      }

      el.feeOut.textContent = money(fee);
      el.effectiveOut.textContent = isFinite(effective) ? pct(effective) + "%" : "—";
      el.grossOut.textContent = money(gross);
      el.netOut.textContent = money(net);

      if (mode === "charge" && net < 0) {
        el.warning.hidden = false;
        el.warningText.textContent =
          "The fixed fee is larger than this charge. The arithmetic shows a negative payout; most processors would reject the payment.";
      }

      el.rows.innerHTML = [
        ["customer pays", money(gross)],
        ["percentage fee " + pct(rate + extra) + "%", "-" + money(gross * totalRate)],
        ["fixed fee", "-" + money(fixed)],
        ["total fee", "-" + money(fee)],
        ["you receive", money(net)],
        ["effective fee rate", isFinite(effective) ? pct(effective) + "%" : "—"]
      ]
        .map(function (row) {
          return '<tr><td>' + row[0] + '</td><td class="num">' + row[1] + "</td></tr>";
        })
        .join("");

      el.detail.textContent =
        "fee = charge x " + pct(rate + extra) + "% + " + money(fixed) +
        "\ncharge = " + money(gross) +
        "\nfee = " + money(gross * totalRate) + " + " + money(fixed) + " = " + money(fee) +
        "\nnet = charge - fee = " + money(net) +
        (mode === "receive"
          ? "\ngross-up: charge = (target + fixed) / (1 - rate) = (" + money(amount) + " + " + money(fixed) + ") / (1 - " + pct(totalRate * 100) + "%)"
          : "") +
        "\nthe processor may round to the nearest cent; this is the exact arithmetic";

      last = {
        mode: mode,
        amount: amount,
        rate: rate,
        extra: extra,
        fixed: fixed,
        gross: gross,
        fee: fee,
        net: net,
        effective: effective
      };
    }

    el.preset.addEventListener("change", function () {
      var id = el.preset.value;
      for (var i = 0; i < PRESETS.length; i++) {
        if (PRESETS[i].id === id) {
          el.pct.value = PRESETS[i].pct;
          el.fixed.value = PRESETS[i].fixed;
          break;
        }
      }
      paint();
    });

    el.mode.addEventListener("change", paint);

    ["#fee-amount", "#fee-pct", "#fee-fixed", "#fee-extra"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 130));
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-a]");
      if (!btn) return;
      el.amount.value = btn.getAttribute("data-a");
      el.mode.value = btn.getAttribute("data-m");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Customer pays: " + money(last.gross) +
        "\nFee: " + money(last.fee) +
        " (" + pct(last.effective) + "% effective)" +
        "\nYou receive: " + money(last.net) +
        "\nRate used: " + pct(last.rate + last.extra) + "% + " + money(last.fixed);
      TK.copy(text).then(
        function () { TK.toast("Fee breakdown copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    paint();
  }

  render.about =
    "<p><b>The fee is charged on the payment, then the fixed fee is added.</b> " +
    "For a charge mode payment, fee = amount x rate + fixed. For a receive " +
    "mode target, the charge is grossed up: charge = (target + fixed) / " +
    "(1 - rate). The second formula is the one most fee calculators get " +
    "wrong, because applying the rate to the target leaves the fixed fee " +
    "short.</p>" +
    "<p><b>The presets are examples, not live pricing.</b> They are US " +
    "domestic card rates checked on 23 October 2026. Your country, card type, " +
    "payment method, volume and account pricing can all change the number. " +
    "Edit the percentage and fixed fee, or use the provider's own pricing " +
    "page before you rely on a figure.</p>" +
    "<p><b>Privacy.</b> The figures stay in this page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("fees", render);
})();
