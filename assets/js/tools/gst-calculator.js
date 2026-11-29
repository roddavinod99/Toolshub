/* ==========================================================================
   Devstackio Tools — GST Calculator
   Works out Goods and Services Tax (GST) inclusive and exclusive prices,
   with presets for common GST rates. Everything runs in this tab. Nothing is
   uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var RATES = [
    { label: "5%", rate: 5 },
    { label: "7%", rate: 7 },
    { label: "10%", rate: 10 },
    { label: "12%", rate: 12 },
    { label: "18%", rate: 18 },
    { label: "20%", rate: 20 },
    { label: "28%", rate: 28 }
  ];

  function money(n) {
    if (!isFinite(n)) return "—";
    return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split"><style>' +
  '.btn:active, .seg button:active, .copy:active {' +
  '  transform: scale(0.96);' +
  '}' +
  '.copy.is-copied {' +
  '  background: var(--signal);' +
  '  color: var(--ink-faint);' +
  '  border-color: var(--signal);' +
  '  animation: anim-pop 220ms var(--ease);' +
  '}' +
  '@keyframes anim-pop {' +
  '  0% { transform: scale(1); }' +
  '  50% { transform: scale(0.92); opacity: 1; }' +
  '  100% { transform: scale(1); opacity: 1; }' +
  '}' +
  '.out.is-popping {' +
  '  animation: anim-result-pop 300ms var(--ease);' +
  '}' +
  '@keyframes anim-result-pop {' +
  '  0% { transform: scale(1); opacity: 0.85; }' +
  '  50% { transform: scale(1.06); opacity: 1; }' +
  '  100% { transform: scale(1); opacity: 1; }' +
  '}' +
  '.out.is-entering {' +
  '  animation: anim-result-enter 350ms var(--ease);' +
  '}' +
  '@keyframes anim-result-enter {' +
  '  0% { transform: translateY(8px); opacity: 0.6; }' +
  '  100% { transform: translateY(0); opacity: 1; }' +
  '}' +
  '.callout.is-shaking {' +
  '  animation: anim-shake 400ms var(--ease);' +
  '}' +
  '@keyframes anim-shake {' +
  '  0%, 100% { transform: translateX(0); }' +
  '  25% { transform: translateX(-5px); }' +
  '  75% { transform: translateX(5px); }' +
  '}' +
  '.callout.is-success {' +
  '  background: var(--ok);' +
  '  color: #ffffff;' +
  '  animation: anim-success 400ms var(--ease);' +
  '}' +
  '@keyframes anim-success {' +
  '  0% { background: var(--panel-2); }' +
  '  50% { background: var(--ok); }' +
  '  100% { background: var(--panel-2); }' +
  '}' +
  '@media (prefers-reduced-motion: reduce) {' +
  '  .btn:active, .seg button:active, .copy:active,' +
  '  .copy.is-copied, .out.is-popping, .out.is-entering,' +
  '  .callout.is-shaking, .callout.is-success {' +
  '    animation: none !important;' +
  '    transform: none !important;' +
  '    opacity: 1 !important;' +
  '  }' +
  '}' +
  '</style>' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Amount</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="gst-amount"><span>amount</span></label>' +
      '<input class="inp" id="gst-amount" type="number" inputmode="decimal" step="0.01" min="0" value="100">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>GST rate</span></div>' +
      '<div class="seg" id="gst-rates"></div>' +
      "<p class=\"hint\">Tap a preset or type a custom rate.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="gst-custom"><span>custom rate</span><b>%</b></label>' +
      '<input class="inp" id="gst-custom" type="number" inputmode="decimal" step="0.01" min="0" max="100" value="18">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>direction</span></div>' +
      '<label class="chk"><input type="radio" id="gst-dir-excl" name="gst-dir" value="excl" checked> amount excludes GST</label>' +
      '<label class="chk" style="margin-left:14px"><input type="radio" id="gst-dir-incl" name="gst-dir" value="incl"> amount includes GST</label>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat stat--sig"><span>GST amount</span><b id="gst-gst">—</b></div>' +
      '<div class="stat"><span>net amount</span><b id="gst-net">—</b></div>' +
      '<div class="stat"><span>gross amount</span><b id="gst-gross">—</b></div>' +
      "</div>" +
      '<div class="out-line" id="gst-breakdown" style="margin-top:12px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="gst-copy">copy result</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      amount: root.querySelector("#gst-amount"),
      rates: root.querySelector("#gst-rates"),
      custom: root.querySelector("#gst-custom"),
      dirExcl: root.querySelector("#gst-dir-excl"),
      dirIncl: root.querySelector("#gst-dir-incl"),
      gst: root.querySelector("#gst-gst"),
      net: root.querySelector("#gst-net"),
      gross: root.querySelector("#gst-gross"),
      breakdown: root.querySelector("#gst-breakdown"),
      copy: root.querySelector("#gst-copy")
    };

    el.rates.innerHTML = RATES.map(function (r) {
      return (
        '<label class="chip" style="margin:3px 6px 3px 0">' +
        '<input type="radio" id="gst-rate-' + r.rate + '" name="gst-rate" value="' + r.rate + '"' +
        (r.rate === 10 ? " checked" : "") + ">" +
        TK.esc(r.label) + "</label>"
      );
    }).join("");

    function rate() {
      var btns = TK.$$("input", el.rates);
      for (var i = 0; i < btns.length; i++) {
        if (btns[i].checked) return Number(btns[i].value);
      }
      return TK.num(el.custom.value, 10);
    }

    function paint() {
      var amt = TK.num(el.amount.value, NaN);
      var r = rate();
      var excl = el.dirExcl.checked;

      if (!isFinite(amt) || amt < 0) {
        el.gst.textContent = "—";
        el.net.textContent = "—";
        el.gross.textContent = "—";
        el.breakdown.innerHTML = '<div class="callout" data-tone="bad">Enter a valid amount.</div>';
        return;
      }
      if (!isFinite(r) || r < 0 || r > 100) {
        el.breakdown.innerHTML = '<div class="callout" data-tone="bad">Enter a valid GST rate (0–100%).</div>';
        return;
      }

      var gst, net, gross;
      if (excl) {
        net = amt;
        gst = amt * r / 100;
        gross = amt + gst;
      } else {
        gross = amt;
        net = amt / (1 + r / 100);
        gst = gross - net;
      }

      el.gst.textContent = money(gst);
      el.net.textContent = money(net);
      el.gross.textContent = money(gross);

      el.breakdown.innerHTML =
        '<div class="out-line"><span>GST rate</span><b class="mono">' +
        r.toFixed(2) + "%</b></div>" +
        '<div class="out-line"><span>calculation</span><b class="mono">' +
        (excl ? "amount × rate ÷ 100 = GST" : "amount ÷ (1 + rate ÷ 100) = net, gross − net = GST") +
        "</b></div>";
    }

    el.amount.addEventListener("input", TK.debounce(paint, 140));
    el.custom.addEventListener("input", TK.debounce(paint, 140));
    el.dirExcl.addEventListener("change", paint);
    el.dirIncl.addEventListener("change", paint);
    el.rates.addEventListener("change", function () {
      paint();
    });

    el.copy.addEventListener("click", function () {
      var amtVal = TK.num(el.amount.value, 0);
      var rVal = rate();
      var exclVal = el.dirExcl.checked;
      var gstVal, netVal, grossVal;
      if (exclVal) {
        netVal = amtVal;
        gstVal = amtVal * rVal / 100;
        grossVal = amtVal + gstVal;
      } else {
        grossVal = amtVal;
        netVal = amtVal / (1 + rVal / 100);
        gstVal = grossVal - netVal;
      }
      var text =
        "GST Calculator result\n" +
        "=======================\n" +
        "Amount: " + money(amtVal) + "\n" +
        "GST rate: " + rVal.toFixed(2) + "%\n" +
        "Direction: " + (exclVal ? "excludes GST" : "includes GST") + "\n" +
        "GST amount: " + money(gstVal) + "\n" +
        "Net amount: " + money(netVal) + "\n" +
        "Gross amount: " + money(grossVal) + "\n";
      TK.copyFrom(el.copy, text);
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Calculates GST (Goods and Services Tax) either " +
    "added to a net amount (exclusive) or extracted from a gross amount " +
    "(inclusive). Pick a preset rate or type a custom one.</p>" +
    "<p><b>Common rates.</b> 5%, 7%, 10%, 12%, 18%, 20% and 28% are offered " +
    "as presets, covering GST/VAT rates used in several countries.</p>" +
    "<p><b>Privacy.</b> Your figures stay in this tab. Nothing is uploaded " +
    "or stored.</p>";

  
    /* add a class briefly, then remove it; forces reflow so it restarts */
    function tempClass(el, className, ms) {
      if (!el) return;
      el.classList.remove(className);
      void el.offsetHeight;
      el.classList.add(className);
      setTimeout(function () {
        el.classList.remove(className);
      }, ms);
    }

  /* copy-button flash: fires on every .copy click, alongside existing
     copy handlers (event listeners are additive). */
  function copyFlash(root) {
    function tempClass(el, className, ms) {
      if (!el) return;
      el.classList.remove(className);
      void el.offsetHeight;
      el.classList.add(className);
      setTimeout(function () {
        el.classList.remove(className);
      }, ms);
    }
    TK.$$("button.copy", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        tempClass(btn, "is-copied", 600);
      });
    });
  }

  var mount = function (root, tool) {
    render(root, tool);
    copyFlash(root);
  };
  mount.about = render.about;
  TK.mount("gst-calculator", mount);
})();
