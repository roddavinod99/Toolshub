/* ==========================================================================
   Devstackio Tools — Profit Margin Calculator
   Three ways to read the same deal: cost and price give the margin, cost and
   a target margin give the price, price and a target margin give the cost.
   ========================================================================== */

(function () {
  "use strict";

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
      '<div class="pane-h"><b>The deal</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="pm-mode"><span>what do you know?</span></label>' +
      '<select class="sel" id="pm-mode">' +
      '<option value="margin">cost and price</option>' +
      '<option value="price">cost and target margin</option>' +
      '<option value="cost">price and target margin</option>' +
      "</select>" +
      "</div>" +
      '<div class="field" id="pm-cost-field">' +
      '<label class="lbl" for="pm-cost"><span>cost per unit</span></label>' +
      '<input class="inp" id="pm-cost" type="number" inputmode="decimal" step="0.01" min="0" value="60">' +
      "</div>" +
      '<div class="field" id="pm-price-field">' +
      '<label class="lbl" for="pm-price"><span>selling price per unit</span></label>' +
      '<input class="inp" id="pm-price" type="number" inputmode="decimal" step="0.01" min="0" value="100">' +
      "</div>" +
      '<div class="field" id="pm-margin-field" hidden>' +
      '<label class="lbl" for="pm-margin"><span>target margin</span><b>%</b></label>' +
      '<input class="inp" id="pm-margin" type="number" inputmode="decimal" step="any" value="40">' +
      '<p class="hint">A margin is a share of the selling price, not a markup on cost.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="pm-qty"><span>quantity</span></label>' +
      '<input class="inp" id="pm-qty" type="number" inputmode="decimal" step="1" min="0" value="1">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="pm-samples">' +
      '<button type="button" data-m="margin" data-c="60" data-p="100" data-g="40">40% margin</button>' +
      '<button type="button" data-m="price" data-c="60" data-g="40">price for 40%</button>' +
      '<button type="button" data-m="cost" data-p="100" data-g="40">cost at 40%</button>' +
      '<button type="button" data-m="margin" data-c="12" data-p="10" data-g="0">sell at a loss</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Profit per unit</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="pm-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="pm-profit-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>margin</span><b id="pm-margin-out">—</b></div>' +
      '<div class="stat"><span>markup</span><b id="pm-markup-out">—</b></div>' +
      '<div class="stat"><span>total profit</span><b id="pm-total-profit">—</b></div>' +
      '<div class="stat"><span>total revenue</span><b id="pm-revenue">—</b></div>' +
      "</div>" +
      '<div class="field" id="pm-error" hidden>' +
      '<div class="callout" data-tone="bad" id="pm-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>the numbers</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>line</th><th class="num">amount</th>' +
      '</tr></thead><tbody id="pm-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="pm-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      mode: root.querySelector("#pm-mode"),
      cost: root.querySelector("#pm-cost"),
      price: root.querySelector("#pm-price"),
      margin: root.querySelector("#pm-margin"),
      qty: root.querySelector("#pm-qty"),
      costField: root.querySelector("#pm-cost-field"),
      priceField: root.querySelector("#pm-price-field"),
      marginField: root.querySelector("#pm-margin-field"),
      samples: root.querySelector("#pm-samples"),
      profitOut: root.querySelector("#pm-profit-out"),
      marginOut: root.querySelector("#pm-margin-out"),
      markupOut: root.querySelector("#pm-markup-out"),
      totalProfit: root.querySelector("#pm-total-profit"),
      revenue: root.querySelector("#pm-revenue"),
      error: root.querySelector("#pm-error"),
      errorText: root.querySelector("#pm-error-text"),
      rows: root.querySelector("#pm-rows"),
      detail: root.querySelector("#pm-detail"),
      copy: root.querySelector("#pm-copy")
    };

    var last = null;

    function syncFields() {
      var mode = el.mode.value;
      el.costField.hidden = mode === "cost";
      el.priceField.hidden = mode === "price";
      el.marginField.hidden = mode === "margin";
    }

    function fail(msg) {
      el.profitOut.textContent = "—";
      el.marginOut.textContent = "—";
      el.markupOut.textContent = "—";
      el.totalProfit.textContent = "—";
      el.revenue.textContent = "—";
      el.rows.innerHTML = "";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var mode = el.mode.value;
      var cost = TK.num(el.cost.value, NaN);
      var price = TK.num(el.price.value, NaN);
      var marginIn = TK.num(el.margin.value, NaN);
      var qty = TK.num(el.qty.value, NaN);

      syncFields();

      if (!isFinite(qty) || qty <= 0) {
        fail("Quantity must be more than zero.");
        return;
      }

      if (mode === "margin") {
        if (!isFinite(cost) || !isFinite(price)) {
          fail("Enter the cost and the selling price.");
          return;
        }
        if (cost < 0 || price < 0) {
          fail("Cost and price cannot be negative.");
          return;
        }
        if (price <= 0) {
          fail("The selling price must be more than zero to calculate a margin.");
          return;
        }
      } else if (mode === "price") {
        if (!isFinite(cost) || !isFinite(marginIn)) {
          fail("Enter the cost and the target margin.");
          return;
        }
        if (cost < 0) {
          fail("Cost cannot be negative.");
          return;
        }
        if (marginIn >= 100) {
          fail("A margin of 100% or more would need an infinite price.");
          return;
        }
        price = cost / (1 - marginIn / 100);
      } else {
        if (!isFinite(price) || !isFinite(marginIn)) {
          fail("Enter the selling price and the target margin.");
          return;
        }
        if (price < 0) {
          fail("Price cannot be negative.");
          return;
        }
        if (marginIn >= 100) {
          fail("A margin of 100% or more leaves no cost to sell at.");
          return;
        }
        cost = price * (1 - marginIn / 100);
      }

      var profit = price - cost;
      var margin = price > 0 ? (profit / price) * 100 : NaN;
      var markup = cost > 0 ? (profit / cost) * 100 : NaN;
      var totalProfit = profit * qty;
      var revenue = price * qty;

      el.error.hidden = true;
      el.profitOut.textContent = money(profit);
      el.marginOut.textContent = isFinite(margin) ? pct(margin) + "%" : "—";
      el.markupOut.textContent = isFinite(markup) ? pct(markup) + "%" : "—";
      el.totalProfit.textContent = money(totalProfit);
      el.revenue.textContent = money(revenue);

      el.rows.innerHTML = [
        ["cost per unit", money(cost)],
        ["selling price per unit", money(price)],
        ["profit per unit", money(profit)],
        ["margin (profit / price)", isFinite(margin) ? pct(margin) + "%" : "undefined"],
        ["markup (profit / cost)", isFinite(markup) ? pct(markup) + "%" : "undefined"],
        ["quantity", TK.fmt(qty, 0)],
        ["total revenue", money(revenue)],
        ["total profit", money(totalProfit)]
      ]
        .map(function (row) {
          return '<tr><td>' + row[0] + '</td><td class="num">' + row[1] + "</td></tr>";
        })
        .join("");

      el.detail.textContent =
        "margin = (price - cost) / price x 100\n" +
        "       = (" + money(price) + " - " + money(cost) + ") / " + money(price) + " x 100\n" +
        "       = " + (isFinite(margin) ? pct(margin) + "%" : "undefined when the price is zero") +
        "\nmarkup = (price - cost) / cost x 100\n" +
        "       = " + (isFinite(markup) ? pct(markup) + "%" : "undefined when the cost is zero") +
        "\nmargin uses the selling price as its base; markup uses the cost as its base";

      last = {
        cost: cost,
        price: price,
        profit: profit,
        margin: margin,
        markup: markup,
        qty: qty,
        totalProfit: totalProfit,
        revenue: revenue
      };
    }

    el.mode.addEventListener("change", function () {
      syncFields();
      paint();
    });

    ["#pm-cost", "#pm-price", "#pm-margin", "#pm-qty"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 130));
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-m]");
      if (!btn) return;
      el.mode.value = btn.getAttribute("data-m");
      el.cost.value = btn.getAttribute("data-c") || "60";
      el.price.value = btn.getAttribute("data-p") || "100";
      el.margin.value = btn.getAttribute("data-g") || "40";
      syncFields();
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Cost: " + money(last.cost) +
        "\nPrice: " + money(last.price) +
        "\nProfit per unit: " + money(last.profit) +
        "\nMargin: " + (isFinite(last.margin) ? pct(last.margin) + "%" : "undefined") +
        "\nMarkup: " + (isFinite(last.markup) ? pct(last.markup) + "%" : "undefined") +
        "\nQuantity: " + TK.fmt(last.qty, 0) +
        "\nTotal revenue: " + money(last.revenue) +
        "\nTotal profit: " + money(last.totalProfit);
      TK.copy(text).then(
        function () { TK.toast("Margin breakdown copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    syncFields();
    paint();
  }

  render.about =
    "<p><b>Margin and markup are not the same number.</b> Margin is profit " +
    "divided by the selling price. Markup is profit divided by the cost. A " +
    "product that costs 60 and sells for 100 has a 40% margin and a 66.67% " +
    "markup. The margin can never reach 100% while the cost is above zero; the " +
    "markup can go past 100% and keep climbing.</p>" +
    "<p><b>The three modes.</b> With cost and price, the tool reports the " +
    "margin and markup you already have. With cost and a target margin, it " +
    "solves price = cost / (1 - margin). With price and a target margin, it " +
    "solves cost = price x (1 - margin). A target margin of 100% or more is " +
    "refused because it would need an infinite price or a zero cost.</p>" +
    "<p><b>Privacy.</b> The figures stay in this page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("profit-margin", render);
})();
