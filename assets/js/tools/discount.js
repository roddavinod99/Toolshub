/* ==========================================================================
   Devstackio Tools — discount and tax
   A percentage discount and a fixed discount, then tax on what is left.
   ========================================================================== */

(function () {
  "use strict";

  function money(n) {
    if (!isFinite(n)) return "—";
    return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function pct(n) {
    if (!isFinite(n)) return "—";
    var s = n.toFixed(4);
    if (s.indexOf(".") !== -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Price</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="dc-price"><span>original price</span></label>' +
      '<input class="inp" id="dc-price" type="number" inputmode="decimal" step="0.01" min="0" value="100">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="dc-percent"><span>percentage discount</span><b>%</b></label>' +
      '<input class="inp" id="dc-percent" type="number" inputmode="decimal" step="any" min="0" value="20">' +
      "<p class=\"hint\">Applied first. Leave it at zero for no percentage off.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="dc-fixed"><span>fixed discount</span></label>' +
      '<input class="inp" id="dc-fixed" type="number" inputmode="decimal" step="0.01" min="0" value="5">' +
      "<p class=\"hint\">Taken off the price after the percentage discount.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="dc-tax"><span>tax rate</span><b>%</b></label>' +
      '<input class="inp" id="dc-tax" type="number" inputmode="decimal" step="any" min="0" value="8">' +
      "<p class=\"hint\">Charged on the discounted price.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="dc-samples">' +
      '<button type="button" data-p="100" data-pc="20" data-f="5" data-t="8">20% and 5 off</button>' +
      '<button type="button" data-p="59.99" data-pc="0" data-f="10" data-t="20">10 off then VAT</button>' +
      '<button type="button" data-p="250" data-pc="50" data-f="0" data-t="0">half price, no tax</button>' +
      '<button type="button" data-p="80" data-pc="10" data-f="0" data-t="5">10% then 5% tax</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>You pay</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="dc-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="dc-total-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>effective saving</span><b id="dc-saved-pct">—</b></div>' +
      '<div class="stat"><span>total saved</span><b id="dc-saved">—</b></div>' +
      '<div class="stat"><span>tax charged</span><b id="dc-taxamount">—</b></div>' +
      '<div class="stat"><span>price before tax</span><b id="dc-subtotal">—</b></div>' +
      "</div>" +
      '<div class="field" id="dc-error" hidden>' +
      '<div class="callout" data-tone="bad" id="dc-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>breakdown</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>line</th><th class=\"num\">amount</th>" +
      "</tr></thead><tbody id=\"dc-rows\"></tbody></table></div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>how the saving is measured</span></div>' +
      '<div class="out" id="dc-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      price: root.querySelector("#dc-price"),
      percent: root.querySelector("#dc-percent"),
      fixed: root.querySelector("#dc-fixed"),
      tax: root.querySelector("#dc-tax"),
      samples: root.querySelector("#dc-samples"),
      totalOut: root.querySelector("#dc-total-out"),
      savedPct: root.querySelector("#dc-saved-pct"),
      saved: root.querySelector("#dc-saved"),
      taxAmount: root.querySelector("#dc-taxamount"),
      subtotal: root.querySelector("#dc-subtotal"),
      error: root.querySelector("#dc-error"),
      errorText: root.querySelector("#dc-error-text"),
      rows: root.querySelector("#dc-rows"),
      detail: root.querySelector("#dc-detail"),
      copy: root.querySelector("#dc-copy")
    };

    var last = null;

    function fail(msg) {
      el.totalOut.textContent = "—";
      el.savedPct.textContent = "—";
      el.saved.textContent = "—";
      el.taxAmount.textContent = "—";
      el.subtotal.textContent = "—";
      el.rows.innerHTML = "";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var price = TK.num(el.price.value, NaN);
      var pDisc = TK.num(el.percent.value, NaN);
      var fixed = TK.num(el.fixed.value, NaN);
      var tax = TK.num(el.tax.value, NaN);

      if (!isFinite(price) || !isFinite(pDisc) || !isFinite(fixed) || !isFinite(tax)) {
        fail("Enter a price and the discount and tax figures.");
        return;
      }
      if (price <= 0) {
        fail("The price must be more than zero.");
        return;
      }
      if (pDisc < 0 || pDisc > 100) {
        fail("A percentage discount has to be between 0 and 100.");
        return;
      }
      if (fixed < 0) {
        fail("A fixed discount cannot be negative.");
        return;
      }
      if (tax < 0 || tax > 100) {
        fail("A tax rate has to be between 0 and 100.");
        return;
      }

      var pctOff = (price * pDisc) / 100;
      var afterPct = price - pctOff;
      var fixedOff = fixed > afterPct ? afterPct : fixed;
      var subtotal = afterPct - fixedOff;

      if (fixed > afterPct) {
        el.totalOut.textContent = "—";
        el.savedPct.textContent = "—";
        el.saved.textContent = "—";
        el.taxAmount.textContent = "—";
        el.subtotal.textContent = "—";
        el.rows.innerHTML = "";
        el.detail.textContent = "—";
        el.error.hidden = false;
        el.errorText.textContent =
          "The fixed discount of " +
          money(fixed) +
          " is larger than the price left after the percentage discount (" +
          money(afterPct) +
          "). The discount has been capped at the price.";
        last = null;
        return;
      }

      var taxAmount = (subtotal * tax) / 100;
      var total = subtotal + taxAmount;
      var saved = price - subtotal;
      var savedPct = (saved / price) * 100;
      var fullWithTax = price * (1 + tax / 100);
      var savedVsFull = fullWithTax > 0 ? ((fullWithTax - total) / fullWithTax) * 100 : 0;

      el.error.hidden = true;
      el.totalOut.textContent = money(total);
      el.savedPct.textContent = pct(savedPct) + "%";
      el.saved.textContent = money(saved);
      el.taxAmount.textContent = money(taxAmount);
      el.subtotal.textContent = money(subtotal);

      el.rows.innerHTML = [
        ["original price", money(price)],
        ["percentage discount " + pct(pDisc) + "%", "-" + money(pctOff)],
        ["price after percentage discount", money(afterPct)],
        ["fixed discount", "-" + money(fixedOff)],
        ["price before tax", money(subtotal)],
        ["tax " + pct(tax) + "%", "+" + money(taxAmount)],
        ["total to pay", money(total)]
      ]
        .map(function (row) {
          return '<tr><td>' + row[0] + '</td><td class="num">' + row[1] + "</td></tr>";
        })
        .join("");

      el.detail.textContent =
        "the discounts take " +
        money(saved) +
        " off, which is " +
        pct(savedPct) +
        "% of the original price" +
        "\nagainst paying " +
        money(fullWithTax) +
        " with no discount at all, you save " +
        pct(savedVsFull) +
        "%" +
        "\norder applied: percentage discount, then fixed discount, then tax on " +
        "what is left";

      last = {
        price: price,
        pctOff: pctOff,
        fixedOff: fixedOff,
        subtotal: subtotal,
        taxAmount: taxAmount,
        total: total,
        saved: saved,
        savedPct: savedPct
      };
    }

    ["#dc-price", "#dc-percent", "#dc-fixed", "#dc-tax"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 130));
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-p]");
      if (!btn) return;
      el.price.value = btn.getAttribute("data-p");
      el.percent.value = btn.getAttribute("data-pc");
      el.fixed.value = btn.getAttribute("data-f");
      el.tax.value = btn.getAttribute("data-t");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Original price: " +
        money(last.price) +
        "\nPercentage discount: -" +
        money(last.pctOff) +
        "\nFixed discount: -" +
        money(last.fixedOff) +
        "\nPrice before tax: " +
        money(last.subtotal) +
        "\nTax: +" +
        money(last.taxAmount) +
        "\nTotal: " +
        money(last.total) +
        "\nSaved: " +
        money(last.saved) +
        " (" +
        pct(last.savedPct) +
        "%)";
      TK.copy(text).then(
        function () {
          TK.toast("Breakdown copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>The order of operations.</b> The percentage discount comes off " +
    "first, then the fixed discount, then tax is charged on what is left. That " +
    "is the common retail order and it matters: a 20% discount followed by 8% " +
    "tax is not the same as 8% tax followed by a 20% discount, because the tax " +
    "is a percentage of a smaller number.</p>" +
    "<p><b>Two ways to read the saving.</b> The headline saving is the money " +
    "taken off the price as a percentage of the original price. The second " +
    "figure compares what you pay with what you would have paid at the full " +
    "price with the same tax, which is the honest saving when tax is added " +
    "later. A fixed discount larger than the price left is refused rather than " +
    "quietly clamped, and a negative or over-100 percentage is rejected.</p>" +
    "<p><b>Privacy.</b> The figures stay in the page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("discount", render);
})();
