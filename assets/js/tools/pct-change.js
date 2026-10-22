/* ==========================================================================
   Toolbench — percentage change
   Growth or fall between two values, and the reverse: what it was before.
   ========================================================================== */

(function () {
  "use strict";

  function fmt(n, dp) {
    if (!isFinite(n)) return "—";
    var s = n.toFixed(dp == null ? 2 : dp);
    if (s.indexOf(".") !== -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Two values</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="pc2-from"><span>original value</span><b>before</b></label>' +
      '<input class="inp" id="pc2-from" type="number" inputmode="decimal" step="any" value="100">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="pc2-to"><span>new value</span><b>after</b></label>' +
      '<input class="inp" id="pc2-to" type="number" inputmode="decimal" step="any" value="125">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="pc2-samples">' +
      '<button type="button" data-f="100" data-t="125">100 to 125</button>' +
      '<button type="button" data-f="2500" data-t="1875">2500 to 1875</button>' +
      '<button type="button" data-f="0" data-t="40">0 to 40</button>' +
      '<button type="button" data-f="-10" data-t="-5">-10 to -5</button>' +
      '<button type="button" data-f="80" data-t="80">80 to 80</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Change</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="pc2-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="pc2-headline">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>percentage change</span><b id="pc2-pct">—</b></div>' +
      '<div class="stat"><span>absolute change</span><b id="pc2-abs">—</b></div>' +
      '<div class="stat"><span>direction</span><b id="pc2-dir">—</b></div>' +
      '<div class="stat"><span>new as a share of original</span><b id="pc2-share">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>size of the move</span><b id="pc2-meter-label">—</b></div>' +
      '<div class="meter" id="pc2-meter" data-tone="ok"><i></i></div>' +
      '<div class="meter-legend"><span>0%</span><span>25%</span><span>50%</span><span>100%+</span></div>' +
      "</div>" +
      '<div class="field" id="pc2-notes">' +
      '<ul class="fb" id="pc2-fb"></ul>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="pc2-work">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Working backwards</b></div>' +
      '<div class="pane-b">' +
      '<p class="hint">Given the value after a change and the size of the change, ' +
      "find what it was before.</p>" +
      '<div class="field">' +
      '<label class="lbl" for="pc2-rev-to"><span>value after the change</span></label>' +
      '<input class="inp" id="pc2-rev-to" type="number" inputmode="decimal" step="any" value="80">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="pc2-rev-pct"><span>change</span><b>%</b></label>' +
      '<input class="inp" id="pc2-rev-pct" type="number" inputmode="decimal" step="any" value="-20">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>value before the change</span></div>' +
      '<div class="out out--big" id="pc2-rev-out">—</div>' +
      "</div>" +
      '<div class="out-line"><span>check</span>' +
      '<b class="mono" id="pc2-rev-check">—</b>' +
      '<button class="copy" type="button" id="pc2-rev-copy">copy</button></div>' +
      '<p class="hint" id="pc2-rev-why">original = after / (1 + change / 100)</p>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      from: root.querySelector("#pc2-from"),
      to: root.querySelector("#pc2-to"),
      samples: root.querySelector("#pc2-samples"),
      headline: root.querySelector("#pc2-headline"),
      pct: root.querySelector("#pc2-pct"),
      abs: root.querySelector("#pc2-abs"),
      dir: root.querySelector("#pc2-dir"),
      share: root.querySelector("#pc2-share"),
      meter: root.querySelector("#pc2-meter"),
      meterLabel: root.querySelector("#pc2-meter-label"),
      fb: root.querySelector("#pc2-fb"),
      work: root.querySelector("#pc2-work"),
      revTo: root.querySelector("#pc2-rev-to"),
      revPct: root.querySelector("#pc2-rev-pct"),
      revOut: root.querySelector("#pc2-rev-out"),
      revCheck: root.querySelector("#pc2-rev-check"),
      revCopy: root.querySelector("#pc2-rev-copy"),
      copy: root.querySelector("#pc2-copy")
    };

    var last = null;

    function paintReverse() {
      var to = TK.num(el.revTo.value, NaN);
      var pct = TK.num(el.revPct.value, NaN);
      if (!isFinite(to) || !isFinite(pct)) {
        el.revOut.textContent = "—";
        el.revCheck.textContent = "—";
        return;
      }
      var factor = 1 + pct / 100;
      if (factor === 0) {
        el.revOut.textContent = "not defined";
        el.revCheck.textContent = "a change of -100% leaves nothing to divide by";
        return;
      }
      var before = to / factor;
      if (!isFinite(before)) {
        el.revOut.textContent = "not defined";
        el.revCheck.textContent = "that change cannot be reversed";
        return;
      }
      el.revOut.textContent = fmt(before, 4);
      var back = before * factor;
      el.revCheck.textContent =
        fmt(before, 4) + " x " + fmt(factor, 4) + " = " + fmt(back, 4);
    }

    function paint() {
      var from = TK.num(el.from.value, NaN);
      var to = TK.num(el.to.value, NaN);

      if (!isFinite(from) || !isFinite(to)) {
        el.headline.textContent = "—";
        el.pct.textContent = "—";
        el.abs.textContent = "—";
        el.dir.textContent = "—";
        el.share.textContent = "—";
        el.meter.firstElementChild.style.width = "0%";
        el.meterLabel.textContent = "—";
        el.fb.innerHTML = "";
        el.work.textContent = "—";
        last = null;
        return;
      }

      var diff = to - from;
      var dir = diff > 0 ? "increase" : diff < 0 ? "decrease" : "no change";
      var notes = [];

      el.abs.textContent = (diff > 0 ? "+" : "") + fmt(diff, 4);
      el.dir.textContent = dir;

      var pctText;
      var shareText;

      if (from === 0) {
        if (to === 0) {
          pctText = "0%";
          shareText = "not defined";
          notes.push({
            tone: "warn",
            html:
              "<b>Both values are zero.</b> Nothing changed, so the percentage is " +
              "zero. The share of the original is undefined because there is no " +
              "original to take a share of."
          });
        } else {
          pctText = "not defined";
          shareText = "not defined";
          notes.push({
            tone: "bad",
            html:
              "<b>Percentage change from zero is undefined.</b> The formula is " +
              "(new - old) / old, and there is no old to divide by. The absolute " +
              "change of " +
              fmt(diff, 4) +
              " is still real."
          });
        }
        el.pct.textContent = pctText;
        el.share.textContent = shareText;
        el.headline.textContent =
          to === 0 ? "no change" : "absolute change " + (diff > 0 ? "+" : "") + fmt(diff, 4);
        el.meter.firstElementChild.style.width = "0%";
        el.meterLabel.textContent = "no percentage base";
      } else {
        var pct = (diff / from) * 100;
        var share = (to / from) * 100;
        pctText = (pct > 0 ? "+" : "") + fmt(pct, 4) + "%";
        shareText = fmt(share, 4) + "%";
        el.pct.textContent = pctText;
        el.share.textContent = shareText;
        el.headline.textContent =
          dir === "no change"
            ? "no change"
            : fmt(Math.abs(pct), 4) + "% " + dir;
        var mag = Math.min(100, Math.abs(pct));
        el.meter.firstElementChild.style.width = mag.toFixed(1) + "%";
        el.meter.setAttribute(
          "data-tone",
          Math.abs(pct) > 50 ? "bad" : Math.abs(pct) > 20 ? "warn" : "ok"
        );
        el.meterLabel.textContent = fmt(Math.abs(pct), 4) + "%";

        if (from < 0) {
          notes.push({
            tone: "warn",
            html:
              "<b>The original value is negative.</b> The arithmetic percentage " +
              "change is " +
              pctText +
              ", but read it carefully: from " +
              fmt(from, 4) +
              " to " +
              fmt(to, 4) +
              " the magnitude " +
              (Math.abs(to) < Math.abs(from) ? "fell" : "grew") +
              " by " +
              fmt(Math.abs(share - 100), 4) +
              "%. A negative base inverts the sign of the percentage."
          });
        }
        if (to < 0 && from > 0) {
          notes.push({
            tone: "warn",
            html:
              "<b>The new value is negative.</b> The change crosses zero, so the " +
              "percentage is larger than 100% and the sign flips with it."
          });
        }
      }

      if (from === 0 && to === 0) {
        el.pct.textContent = "0%";
        el.abs.textContent = "0";
        el.dir.textContent = "no change";
      }

      el.fb.innerHTML = notes
        .map(function (n) {
          return '<li data-tone="' + n.tone + '">' + n.html + "</li>";
        })
        .join("");

      el.work.textContent =
        "absolute change = " +
        fmt(to, 4) +
        " - " +
        fmt(from, 4) +
        " = " +
        (diff > 0 ? "+" : "") +
        fmt(diff, 4) +
        "\npercentage change = (new - old) / old x 100" +
        (from === 0 ? "\nold is zero, so this cannot be computed" : "") +
        (from === 0
          ? ""
          : "\n= (" +
            fmt(to, 4) +
            " - " +
            fmt(from, 4) +
            ") / " +
            fmt(from, 4) +
            " x 100 = " +
            fmt((diff / from) * 100, 4) +
            "%") +
        "\nnew as a share of old = " +
        (from === 0 ? "undefined" : fmt((to / from) * 100, 4) + "%");

      last = {
        from: from,
        to: to,
        diff: diff,
        dir: dir,
        pct: from === 0 ? null : (diff / from) * 100
      };
    }

    [el.from, el.to].forEach(function (input) {
      TK.on(input, "input", TK.debounce(paint, 120));
    });

    [el.revTo, el.revPct].forEach(function (input) {
      TK.on(input, "input", TK.debounce(paintReverse, 120));
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-f]");
      if (!btn) return;
      el.from.value = btn.getAttribute("data-f");
      el.to.value = btn.getAttribute("data-t");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text =
        "From " +
        fmt(last.from, 4) +
        " to " +
        fmt(last.to, 4) +
        "\nDirection: " +
        last.dir +
        "\nAbsolute change: " +
        (last.diff > 0 ? "+" : "") +
        fmt(last.diff, 4) +
        "\nPercentage change: " +
        (last.pct === null ? "not defined" : fmt(last.pct, 4) + "%");
      TK.copy(text).then(
        function () {
          TK.toast("Change copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    el.revCopy.addEventListener("click", function () {
      var text = el.revOut.textContent.trim();
      if (!text || text === "—" || text === "not defined") {
        return TK.toast("Nothing to copy yet");
      }
      TK.copy(text).then(
        function () {
          TK.toast("Copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
    paintReverse();
  }

  render.about =
    "<p><b>The formula.</b> Percentage change is <code>(new - old) / old x 100</code>. " +
    "The absolute change is simply new minus old, and the share shows the new " +
    "value as a percentage of the old one. The page also does the reverse: given " +
    "the value after a change and the size of that change, it divides out to find " +
    "the original, which is <code>after / (1 + change / 100)</code>.</p>" +
    "<p><b>The awkward cases, handled honestly.</b> Percentage change from zero " +
    "has no base to divide by, so it is reported as undefined while the absolute " +
    "change is still given. A negative original inverts the sign of the " +
    "percentage, which the note spells out rather than hiding. A change of " +
    "exactly -100% cannot be reversed, because nothing times zero is anything.</p>" +
    "<p><b>Privacy.</b> The numbers stay in the page. Nothing is sent anywhere.</p>";

  TK.mount("pct-change", render);
})();
