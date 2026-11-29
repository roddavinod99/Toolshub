/* ==========================================================================
   Devstackio Tools — percentage change
   Rebuilt from scratch. Growth or fall between two values, the reverse
   (what it was before a change), and a target mode (what value hits a chosen
   percentage). Every figure shows its working. Nothing leaves the page.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- formatting ---------- */

  function fmt(n, dp) {
    var d = dp == null ? 2 : dp;
    if (!isFinite(n)) return "—";
    var s = n.toFixed(d);
    if (s.indexOf(".") !== -1) {
      s = s.replace(/0+$/, "").replace(/\.$/, "");
    }
    return s;
  }

  /* ---------- render ---------- */

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      /* ---- forward change pane ---- */
      '<div class="pane">' +
      '<div class="pane-h"><b>Two values</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="pct-from"><span>original value</span><b>before</b></label>' +
      '<input class="inp" id="pct-from" type="number" inputmode="decimal" step="any" value="100" aria-label="original value before the change">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="pct-to"><span>new value</span><b>after</b></label>' +
      '<input class="inp" id="pct-to" type="number" inputmode="decimal" step="any" value="125" aria-label="new value after the change">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="pct-samples">' +
      '<button type="button" data-f="100" data-t="125">100 to 125</button>' +
      '<button type="button" data-f="2500" data-t="1875">2500 to 1875</button>' +
      '<button type="button" data-f="0" data-t="40">0 to 40</button>' +
      '<button type="button" data-f="-10" data-t="-5">-10 to -5</button>' +
      '<button type="button" data-f="80" data-t="80">80 to 80</button>' +
      "</div>" +
      "</div>" +
      '<div class="field" id="pct-target-wrap">' +
      '<label class="chk chk--block" for="pct-target">' +
      '<input type="checkbox" id="pct-target" aria-label="show target value">' +
      '<span>show target value</span>' +
      "</label>" +
      "</div>" +
      '<div class="field" id="pct-target-field" hidden>' +
      '<label class="lbl" for="pct-target-pct"><span>target change</span><b>%</b></label>' +
      '<input class="inp" id="pct-target-pct" type="number" inputmode="decimal" step="any" value="10" aria-label="target percentage change">' +
      '</div>' +
      '</div>' +
      "</div>" +
      /* ---- forward result pane ---- */
      '<div class="pane">' +
      '<div class="pane-h"><b>Change</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="pct-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="pct-headline">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>percentage change</span><b id="pct-pct">—</b></div>' +
      '<div class="stat"><span>absolute change</span><b id="pct-abs">—</b></div>' +
      '<div class="stat"><span>direction</span><b id="pct-dir">—</b></div>' +
      '<div class="stat"><span>new as a share of original</span><b id="pct-share">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>size of the move</span><b id="pct-meter-label">—</b></div>' +
      '<div class="meter" id="pct-meter" data-tone="ok"><i></i></div>' +
      '<div class="meter-legend"><span>0%</span><span>25%</span><span>50%</span><span>100%+</span></div>' +
      "</div>" +
      '<div class="field" id="pct-notes">' +
      '<ul class="fb" id="pct-fb"></ul>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="pct-work">—</div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      from: root.querySelector("#pct-from"),
      to: root.querySelector("#pct-to"),
      samples: root.querySelector("#pct-samples"),
      targetChk: root.querySelector("#pct-target"),
      targetField: root.querySelector("#pct-target-field"),
      targetPct: root.querySelector("#pct-target-pct"),
      headline: root.querySelector("#pct-headline"),
      pct: root.querySelector("#pct-pct"),
      abs: root.querySelector("#pct-abs"),
      dir: root.querySelector("#pct-dir"),
      share: root.querySelector("#pct-share"),
      meter: root.querySelector("#pct-meter"),
      meterLabel: root.querySelector("#pct-meter-label"),
      fb: root.querySelector("#pct-fb"),
      work: root.querySelector("#pct-work"),
      copy: root.querySelector("#pct-copy")
    };

    var last = null;

    /* ---- forward change ---- */

    function paintForward() {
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

      var pctText, shareText;

      if (from === 0) {
        if (to === 0) {
          pctText = "0%";
          shareText = "not defined";
          notes.push({
            tone: "warn",
            html:
              "<b>Both values are zero.</b> Nothing changed, so the percentage " +
              "is zero. The share of the original is undefined because there is " +
              "no original to take a share of."
          });
        } else {
          pctText = "not defined";
          shareText = "not defined";
          notes.push({
            tone: "bad",
            html:
              "<b>Percentage change from zero is undefined.</b> The formula is " +
              "(new - old) / old, and there is no old to divide by. The absolute " +
              "change of " + fmt(diff, 4) + " is still real."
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
              "change is " + pctText + ", but read it carefully: from " +
              fmt(from, 4) + " to " + fmt(to, 4) + " the magnitude " +
              (Math.abs(to) < Math.abs(from) ? "fell" : "grew") +
              " by " + fmt(Math.abs(share - 100), 4) +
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

      el.fb.innerHTML = notes
        .map(function (n) {
          return '<li data-tone="' + n.tone + '">' + n.html + "</li>";
        })
        .join("");

      el.work.textContent =
        "absolute change = " +
        fmt(to, 4) + " - " + fmt(from, 4) + " = " +
        (diff > 0 ? "+" : "") + fmt(diff, 4) +
        "\npercentage change = (new - old) / old x 100" +
        (from === 0 ? "\nold is zero, so this cannot be computed" :
          "\n= (" + fmt(to, 4) + " - " + fmt(from, 4) + ") / " +
          fmt(from, 4) + " x 100 = " + fmt((diff / from) * 100, 4) + "%") +
        "\nnew as a share of old = " +
        (from === 0 ? "undefined" : fmt((to / from) * 100, 4) + "%");

      last = {
        from: from,
        to: to,
        diff: diff,
        dir: dir,
        pct: from === 0 ? null : (diff / from) * 100
      };

      paintTarget();
    }

    /* ---- target what-if ---- */

    function paintTarget() {
      if (!el.targetChk.checked) {
        return;
      }
      var from = TK.num(el.from.value, NaN);
      var targetPct = TK.num(el.targetPct.value, NaN);
      if (!isFinite(from) || !isFinite(targetPct)) {
        return;
      }
      var factor = 1 + targetPct / 100;
      var target = from * factor;
      /* show the target as a temporary note line */
      var existing = document.getElementById("pct-target-note");
      if (!existing) {
        var note = document.createElement("p");
        note.id = "pct-target-note";
        note.className = "hint";
        el.targetField.parentNode.insertBefore(note, el.targetField.nextSibling);
      }
      document.getElementById("pct-target-note").textContent =
        "To move " + fmt(from, 4) + " by " +
        (targetPct > 0 ? "+" : "") + fmt(targetPct, 4) +
        "% the new value should be " + fmt(target, 4) + ".";
    }

    /* ---- wiring ---- */

    TK.on(el.targetChk, "change", function () {
      el.targetField.hidden = !el.targetChk.checked;
      var note = document.getElementById("pct-target-note");
      if (note) note.remove();
      paintForward();
    });

    TK.on(el.targetPct, "input", TK.debounce(paintTarget, 120));

    [el.from, el.to].forEach(function (input) {
      TK.on(input, "input", TK.debounce(paintForward, 120));
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-f]");
      if (!btn) return;
      el.from.value = btn.getAttribute("data-f");
      el.to.value = btn.getAttribute("data-t");
      el.targetChk.checked = false;
      el.targetField.hidden = true;
      paintForward();
    });

    el.copy.addEventListener("click", function () {
      if (!last) {
        TK.toast("Nothing to copy yet");
        return;
      }
      var text =
        "From " + fmt(last.from, 4) + " to " + fmt(last.to, 4) +
        "\nDirection: " + last.dir +
        "\nAbsolute change: " + (last.diff > 0 ? "+" : "") + fmt(last.diff, 4) +
        "\nPercentage change: " +
        (last.pct === null ? "not defined" : fmt(last.pct, 4) + "%");
      TK.copy(text).then(
        function () { TK.toast("Change copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    paintForward();
  }

  render.about =
    "<p><b>The formula.</b> Percentage change is <code>(new - old) / old x 100</code>. " +
    "The absolute change is new minus old, and the share shows the new value as a " +
    "percentage of the old one.</p>" +
    "<p><b>Target value.</b> Switch on the target mode and enter the percentage " +
    "you want to reach; the tool shows the new value that produces it, useful " +
    "for setting a price after a markup or a goal after a cut.</p>" +
    "<p><b>The awkward cases, handled honestly.</b> Percentage change from zero " +
    "has no base to divide by, so it is reported as undefined while the absolute " +
    "change is still given. A negative original inverts the sign of the " +
    "percentage, which the note spells out rather than hiding. A change of " +
    "exactly -100% cannot be reversed, because nothing times zero is anything.</p>" +
    "<p><b>Privacy.</b> The numbers stay in the page. Nothing is sent anywhere.</p>";

  TK.mount("pct-change", render);
})();
