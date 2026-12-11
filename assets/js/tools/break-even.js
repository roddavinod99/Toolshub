/* ==========================================================================
   DevstackIO Tools — Break-Even Calculator
   Fixed costs divided by contribution per unit, the revenue at that point,
   and the profit or loss at any volume.
   ========================================================================== */

(function () {
  "use strict";

  function money(n) {
    return isFinite(n) ? TK.fmt(n, 2) : "—";
  }

  function plain(n, dp) {
    if (!isFinite(n)) return "—";
    var s = n.toFixed(dp == null ? 2 : dp);
    if (s.indexOf(".") !== -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>The business</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="be-fixed"><span>fixed costs</span></label>' +
      '<input class="inp" id="be-fixed" type="number" inputmode="decimal" step="0.01" min="0" value="10000">' +
      '<p class="hint">Rent, salaries, software and anything else that does not change with volume.</p>' +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="be-var"><span>variable cost per unit</span></label>' +
      '<input class="inp" id="be-var" type="number" inputmode="decimal" step="0.01" min="0" value="20">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="be-price"><span>price per unit</span></label>' +
      '<input class="inp" id="be-price" type="number" inputmode="decimal" step="0.01" min="0" value="50">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="be-target"><span>target profit</span></label>' +
      '<input class="inp" id="be-target" type="number" inputmode="decimal" step="0.01" min="0" value="0">' +
      '<p class="hint">Leave at zero for the break-even point, or enter the profit you want to reach.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="be-volume"><span>check profit at volume</span></label>' +
      '<input class="inp" id="be-volume" type="number" inputmode="decimal" step="1" min="0" value="500">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="be-samples">' +
      '<button type="button" data-f="10000" data-v="20" data-p="50" data-t="0" data-q="500">10k fixed, 50 price</button>' +
      '<button type="button" data-f="2500" data-v="8" data-p="20" data-t="1500" data-q="400">target 1,500 profit</button>' +
      '<button type="button" data-f="0" data-v="5" data-p="12" data-t="0" data-q="100">no fixed costs</button>' +
      '<button type="button" data-f="5000" data-v="30" data-p="25" data-t="0" data-q="100">sell below cost</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Break-even units</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="be-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="be-units-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>contribution</span><b id="be-contrib-out">—</b></div>' +
      '<div class="stat"><span>margin</span><b id="be-margin-out">—</b></div>' +
      '<div class="stat"><span>revenue</span><b id="be-revenue-out">—</b></div>' +
      '<div class="stat"><span>profit at volume</span><b id="be-profit-out">—</b></div>' +
      "</div>" +
      '<div class="field" id="be-error" hidden>' +
      '<div class="callout" data-tone="bad" id="be-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>the path</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>volume</th><th class="num">revenue</th><th class="num">profit</th>' +
      '</tr></thead><tbody id="be-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="be-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      fixed: root.querySelector("#be-fixed"),
      variable: root.querySelector("#be-var"),
      price: root.querySelector("#be-price"),
      target: root.querySelector("#be-target"),
      volume: root.querySelector("#be-volume"),
      samples: root.querySelector("#be-samples"),
      unitsOut: root.querySelector("#be-units-out"),
      contribOut: root.querySelector("#be-contrib-out"),
      marginOut: root.querySelector("#be-margin-out"),
      revenueOut: root.querySelector("#be-revenue-out"),
      profitOut: root.querySelector("#be-profit-out"),
      error: root.querySelector("#be-error"),
      errorText: root.querySelector("#be-error-text"),
      rows: root.querySelector("#be-rows"),
      detail: root.querySelector("#be-detail"),
      copy: root.querySelector("#be-copy")
    };

    var last = null;

    function fail(msg) {
      el.unitsOut.textContent = "—";
      el.contribOut.textContent = "—";
      el.marginOut.textContent = "—";
      el.revenueOut.textContent = "—";
      el.profitOut.textContent = "—";
      el.rows.innerHTML = "";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var fixed = TK.num(el.fixed.value, NaN);
      var variable = TK.num(el.variable.value, NaN);
      var price = TK.num(el.price.value, NaN);
      var target = TK.num(el.target.value, NaN);
      var volume = TK.num(el.volume.value, NaN);

      if (!isFinite(fixed) || !isFinite(variable) || !isFinite(price) ||
          !isFinite(target) || !isFinite(volume)) {
        fail("Enter the fixed costs, variable cost, price and volume.");
        return;
      }
      if (fixed < 0 || variable < 0 || price < 0 || target < 0 || volume < 0) {
        fail("Costs, price, target and volume cannot be negative.");
        return;
      }
      if (price <= variable) {
        fail("The price must be greater than the variable cost per unit. Otherwise every sale loses money before fixed costs.");
        return;
      }

      var contribution = price - variable;
      var margin = (contribution / price) * 100;
      var breakExact = fixed / contribution;
      var breakUnits = Math.max(0, Math.ceil(breakExact - 1e-12));
      var breakRevenue = breakUnits * price;
      var targetUnits = Math.max(0, Math.ceil((fixed + target) / contribution - 1e-12));
      var targetRevenue = targetUnits * price;
      var profitAtVolume = volume * contribution - fixed;

      el.error.hidden = true;
      el.unitsOut.textContent = TK.fmt(breakUnits, 0);
      el.contribOut.textContent = money(contribution);
      el.marginOut.textContent = plain(margin, 2) + "%";
      el.revenueOut.textContent = money(breakRevenue);
      el.profitOut.textContent = money(profitAtVolume);

      var rows = [];
      var points = [0, breakUnits, volume];
      var seen = {};
      for (var i = 0; i < points.length; i++) {
        var q = points[i];
        if (seen[q]) continue;
        seen[q] = true;
        var profit = q * contribution - fixed;
        rows.push(
          '<tr><td>' + TK.fmt(q, 0) + '</td><td class="num">' + money(q * price) +
          '</td><td class="num">' + money(profit) + "</td></tr>"
        );
      }
      el.rows.innerHTML = rows.join("");

      el.detail.textContent =
        "contribution per unit = price - variable cost\n" +
        "                     = " + money(price) + " - " + money(variable) + " = " + money(contribution) +
        "\nbreak-even units = fixed costs / contribution\n" +
        "                 = " + money(fixed) + " / " + money(contribution) + " = " + plain(breakExact, 4) +
        "\nrounded up to whole units: " + TK.fmt(breakUnits, 0) +
        "\nrevenue at break-even = " + TK.fmt(breakUnits, 0) + " x " + money(price) + " = " + money(breakRevenue) +
        "\nunits for " + money(target) + " profit: " + TK.fmt(targetUnits, 0) +
        " (" + money(targetRevenue) + " revenue)" +
        "\nprofit at volume " + TK.fmt(volume, 0) + " = " + money(profitAtVolume);

      last = {
        fixed: fixed,
        variable: variable,
        price: price,
        contribution: contribution,
        margin: margin,
        breakExact: breakExact,
        breakUnits: breakUnits,
        breakRevenue: breakRevenue,
        target: target,
        targetUnits: targetUnits,
        targetRevenue: targetRevenue,
        volume: volume,
        profitAtVolume: profitAtVolume
      };
    }

    ["#be-fixed", "#be-var", "#be-price", "#be-target", "#be-volume"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 130));
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-f]");
      if (!btn) return;
      el.fixed.value = btn.getAttribute("data-f");
      el.variable.value = btn.getAttribute("data-v");
      el.price.value = btn.getAttribute("data-p");
      el.target.value = btn.getAttribute("data-t");
      el.volume.value = btn.getAttribute("data-q");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "Fixed costs: " + money(last.fixed) +
        "\nVariable cost per unit: " + money(last.variable) +
        "\nPrice per unit: " + money(last.price) +
        "\nContribution per unit: " + money(last.contribution) +
        "\nBreak-even units: " + TK.fmt(last.breakUnits, 0) +
        "\nBreak-even revenue: " + money(last.breakRevenue) +
        "\nUnits for target profit: " + TK.fmt(last.targetUnits, 0) +
        "\nProfit at volume " + TK.fmt(last.volume, 0) + ": " + money(last.profitAtVolume);
      TK.copy(text).then(
        function () { TK.toast("Break-even breakdown copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    paint();
  }

  render.about =
    "<p><b>Break-even is a unit count, not a revenue estimate.</b> Contribution " +
    "per unit is price minus variable cost. Divide fixed costs by that " +
    "contribution and you get the exact number of units needed to cover " +
    "fixed costs. Because you cannot usually sell a fraction of a unit, the " +
    "tool rounds up and shows the revenue at that whole-unit point.</p>" +
    "<p><b>When the price is below variable cost.</b> Every sale loses money " +
    "before fixed costs are considered, so no volume can break even. The tool " +
    "refuses that case instead of returning a negative or infinite unit count. " +
    "A target profit is handled the same way: (fixed costs + target profit) / " +
    "contribution, rounded up.</p>" +
    "<p><b>Privacy.</b> The figures stay in this page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("break-even", render);
})();
