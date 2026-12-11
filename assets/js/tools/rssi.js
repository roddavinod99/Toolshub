/* ==========================================================================
   DevstackIO Tools — Signal strength guide
   dBm to a quality score, to bars, to RSSI for the old and the new radios,
   a throughput estimate from the link rate and the signal to noise ratio, and
   a free space path loss table for 2.4 GHz and 5 GHz.
   ========================================================================== */

(function () {
  "use strict";

  /* Quality anchors, best first. The score is a straight line between them. */
  var BANDS = [
    { dbm: -30, score: 100, bars: 5, label: "excellent" },
    { dbm: -50, score: 85, bars: 4, label: "good" },
    { dbm: -70, score: 60, bars: 3, label: "usable" },
    { dbm: -80, score: 40, bars: 2, label: "weak" },
    { dbm: -90, score: 20, bars: 1, label: "very weak" },
    { dbm: -100, score: 0, bars: 0, label: "no signal" }
  ];

  var DISTANCES = [1, 2, 5, 10, 15, 20, 30, 50, 75, 100];

  var TX_POWER = 20; /* dBm, a typical router at 100 mW */
  var NOISE_FLOOR = -95;

  function quality(dbm) {
    if (dbm >= BANDS[0].dbm) return BANDS[0].score;
    if (dbm <= BANDS[BANDS.length - 1].dbm) return 0;
    for (var i = 0; i < BANDS.length - 1; i++) {
      var hi = BANDS[i];
      var lo = BANDS[i + 1];
      if (dbm <= hi.dbm && dbm >= lo.dbm) {
        var t = (lo.dbm - dbm) / (lo.dbm - hi.dbm);
        return Math.round(lo.score + t * (hi.score - lo.score));
      }
    }
    return 0;
  }

  function band(dbm) {
    for (var i = 0; i < BANDS.length; i++) {
      if (dbm >= BANDS[i].dbm) return BANDS[i];
    }
    return BANDS[BANDS.length - 1];
  }

  function rssiLegacy(dbm) {
    /* 802.11b and g: dBm plus one hundred */
    return Math.round(TK.clamp(dbm + 100, 0, 100));
  }

  function rssiA(dbm) {
    /* 802.11a: twice dBm plus one hundred */
    return Math.round(TK.clamp(2 * (dbm + 100), 0, 100));
  }

  function snrFactor(snr) {
    /* Nothing is usable at 3 dB, everything at 24 dB and above. */
    return TK.clamp((snr - 3) / 21, 0, 1);
  }

  function throughput(linkRate, snr) {
    return linkRate * snrFactor(snr) * 0.6;
  }

  /* Free space path loss: 20 log10 d + 20 log10 f - 27.55 */
  function log10(v) {
    return Math.log(v) / Math.LN10;
  }

  function fspl(distance, freqMHz) {
    return 20 * log10(distance) + 20 * log10(freqMHz) - 27.55;
  }

  function received(distance, freqMHz) {
    return TX_POWER - fspl(distance, freqMHz);
  }

  function barGlyphs(bars) {
    var out = "";
    var i;
    for (i = 0; i < 5; i++) out += i < bars ? "▮" : "▯";
    return out;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Reading</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="rssi-dbm"><span>signal</span><b id="rssi-state">—</b></label>' +
      '<input class="inp" id="rssi-dbm" type="number" min="-120" max="0" step="1" value="-55">' +
      '<input class="rng" id="rssi-slider" type="range" min="-100" max="-20" step="1" value="-55" ' +
      'style="margin-top:8px" aria-label="signal strength in dBm">' +
      '<p class="hint">The received power of the access point in dBm. Less is weaker: ' +
      "-30 is the best a phone will see, -70 is the floor for usable video.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>quality</span><b id="rssi-quality-label">—</b></div>' +
      '<div class="meter" id="rssi-meter" data-tone="ok"><i style="width:0%"></i></div>' +
      '<div class="meter-legend"><span>-100 dBm</span><span id="rssi-quality-value">—</span>' +
      "<span>-20 dBm</span></div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="rssi-noise"><span>noise floor</span><b id="rssi-noise-state">—</b></label>' +
      '<input class="inp" id="rssi-noise" type="number" min="-140" max="-30" step="1" value="-95">' +
      '<p class="hint">The background noise at the receiver. In a quiet room it is ' +
      "near -95 dBm, in a busy office it can be -85.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="rssi-rate"><span>link rate</span><b id="rssi-rate-state">—</b></label>' +
      '<input class="inp" id="rssi-rate" type="number" min="1" max="9600" step="1" value="72">' +
      '<p class="hint">The negotiated rate of the link in Mbps, as the driver shows it.</p>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>What it means</b></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid" id="rssi-stats">' +
      '<div class="stat stat--sig"><span>quality</span><b id="rssi-s-quality">—</b></div>' +
      '<div class="stat"><span>bars</span><b id="rssi-s-bars">—</b></div>' +
      '<div class="stat"><span>signal to noise</span><b id="rssi-s-snr">—</b></div>' +
      '<div class="stat"><span>throughput</span><b id="rssi-s-speed">—</b></div>' +
      "</div>" +
      '<div id="rssi-rows" style="margin-top:14px"></div>' +
      "</div>" +
      '<div class="pane-h"><b>Thresholds</b></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      '<th class="num">dBm</th><th>quality</th><th class="num">bars</th>' +
      '<th class="num">rssi a</th><th class="num">rssi b/g</th><th>what to expect</th>' +
      "</tr></thead><tbody id=\"rssi-bands\"></tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>Distance</b><span id="rssi-tx" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      '<th class="num">distance</th><th class="num">2.4 GHz</th><th class="num">snr</th>' +
      '<th class="num">5 GHz</th><th class="num">snr</th></tr></thead>' +
      '<tbody id="rssi-distance"></tbody></table></div>' +
      '<p class="hint">Free space only, from a ' + TX_POWER + " dBm transmitter at " +
      "2437 MHz and 5240 MHz. Walls, floors and people take much more than this, " +
      "so the real reading is lower.</p>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      dbm: root.querySelector("#rssi-dbm"),
      slider: root.querySelector("#rssi-slider"),
      state: root.querySelector("#rssi-state"),
      qualityLabel: root.querySelector("#rssi-quality-label"),
      qualityValue: root.querySelector("#rssi-quality-value"),
      meter: root.querySelector("#rssi-meter"),
      noise: root.querySelector("#rssi-noise"),
      noiseState: root.querySelector("#rssi-noise-state"),
      rate: root.querySelector("#rssi-rate"),
      rateState: root.querySelector("#rssi-rate-state"),
      sQuality: root.querySelector("#rssi-s-quality"),
      sBars: root.querySelector("#rssi-s-bars"),
      sSnr: root.querySelector("#rssi-s-snr"),
      sSpeed: root.querySelector("#rssi-s-speed"),
      rows: root.querySelector("#rssi-rows"),
      bands: root.querySelector("#rssi-bands"),
      distance: root.querySelector("#rssi-distance"),
      tx: root.querySelector("#rssi-tx")
    };

    function row(label, value, id) {
      return (
        '<div class="out-line"><span>' + TK.esc(label) + "</span>" +
        '<b class="mono" style="color:var(--ink);min-width:0;overflow-wrap:anywhere" id="' + id + '">' +
        TK.esc(value) + "</b>" +
        '<button class="copy" type="button" data-copy="' + TK.esc(value) + '">copy</button></div>'
      );
    }

    function paintBands() {
      var notes = {
        excellent: "video calls and large downloads run at full rate",
        good: "video calls are fine, downloads are quick",
        usable: "web and mail are fine, video starts to break up",
        weak: "pages load slowly, video stalls",
        "very weak": "connections drop, only the strongest frames get through",
        "no signal": "no usable connection"
      };
      el.bands.innerHTML = BANDS.map(function (b) {
        return (
          '<tr><td class="num">' + b.dbm + "</td><td>" + TK.esc(b.label) + "</td>" +
          '<td class="num">' + barGlyphs(b.bars) + "</td>" +
          '<td class="num">' + rssiA(b.dbm) + "</td>" +
          '<td class="num">' + rssiLegacy(b.dbm) + "</td>" +
          "<td>" + TK.esc(notes[b.label]) + "</td></tr>"
        );
      }).join("");
    }

    function paintDistance(noise) {
      el.tx.textContent = TX_POWER + " dBm transmitter, free space";
      el.distance.innerHTML = DISTANCES.map(function (d) {
        var r24 = received(d, 2437);
        var r5 = received(d, 5240);
        return (
          '<tr><td class="num">' + d + " m</td>" +
          '<td class="num">' + r24.toFixed(1) + " dBm</td>" +
          '<td class="num">' + (r24 - noise).toFixed(1) + " dB</td>" +
          '<td class="num">' + r5.toFixed(1) + " dBm</td>" +
          '<td class="num">' + (r5 - noise).toFixed(1) + " dB</td></tr>"
        );
      }).join("");
    }

    function paint() {
      var dbm = parseFloat(el.dbm.value);
      var noise = parseFloat(el.noise.value);
      var rate = parseFloat(el.rate.value);

      if (isNaN(noise)) noise = NOISE_FLOOR;
      if (isNaN(rate) || rate <= 0) rate = 72;

      el.noiseState.textContent = noise + " dBm";
      el.rateState.textContent = rate + " Mbps";

      if (isNaN(dbm)) {
        el.state.textContent = "—";
        el.state.style.color = "var(--ink-faint)";
        el.sQuality.textContent = el.sBars.textContent = el.sSnr.textContent = el.sSpeed.textContent = "—";
        el.qualityLabel.textContent = "—";
        el.qualityValue.textContent = "—";
        el.meter.querySelector("i").style.width = "0%";
        el.rows.innerHTML = '<div class="callout">Type a reading in dBm to see the numbers.</div>';
        paintDistance(noise);
        return;
      }

      var q = quality(dbm);
      var b = band(dbm);
      var snr = dbm - noise;
      var tput = throughput(rate, snr);
      var factor = snrFactor(snr);

      el.state.textContent = dbm + " dBm";
      el.state.style.color = dbm < -80 ? "var(--bad)" : "var(--ok)";
      el.qualityLabel.textContent = b.label + ", " + q + " out of 100";
      el.qualityValue.textContent = q + " / 100";
      el.meter.setAttribute(
        "data-tone",
        b.bars >= 4 ? "ok" : b.bars >= 3 ? "warn" : "bad"
      );
      el.meter.querySelector("i").style.width = q + "%";

      el.sQuality.textContent = q + " / 100";
      el.sBars.textContent = barGlyphs(b.bars);
      el.sSnr.textContent = snr.toFixed(0) + " dB";
      el.sSpeed.textContent = tput.toFixed(1) + " Mbps";

      var html = "";
      html += row("signal", dbm + " dBm", "rssi-signal");
      html += row("band", b.label, "rssi-band");
      html += row("bars", barGlyphs(b.bars) + "  (" + b.bars + " of 5)", "rssi-bars");
      html += row("rssi, 802.11a", rssiA(dbm), "rssi-a");
      html += row("rssi, 802.11b and g", rssiLegacy(dbm), "rssi-bg");
      html += row("signal to noise", snr.toFixed(1) + " dB", "rssi-snr-row");
      html += row("usable share of the link", Math.round(factor * 100) + "%", "rssi-factor");
      html += row("throughput", tput.toFixed(1) + " Mbps, " + (tput / 8).toFixed(2) + " MB/s", "rssi-throughput");
      html += row("time for 1 GB", tput > 0 ? Math.round((8e9 / (tput * 1e6)) * 10) / 10 + " s" : "never", "rssi-time");
      el.rows.innerHTML = html;

      paintDistance(noise);
    }

    el.dbm.addEventListener("input", function () {
      var v = parseFloat(el.dbm.value);
      if (!isNaN(v) && v >= -100 && v <= -20) el.slider.value = String(v);
      paint();
    });
    el.slider.addEventListener("input", function () {
      el.dbm.value = el.slider.value;
      paint();
    });
    el.noise.addEventListener("input", TK.debounce(paint, 60));
    el.rate.addEventListener("input", TK.debounce(paint, 60));

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-copy"));
    });

    paintBands();
    paint();
  }

  render.about =
    "<p><b>What dBm means.</b> The number a phone or a router shows is the " +
    "received power in dBm, a logarithmic scale where every 3 dB is a " +
    "doubling of the power. -30 dBm is the best a client normally sees, and " +
    "-70 dBm is the point where a video stream starts to break up. The score " +
    "on this page is a straight line through those bands, from 0 at -100 dBm " +
    "to 100 at -30 dBm.</p>" +
    "<p><b>Bars and RSSI.</b> The five bar scale is the one the operating " +
    "system draws. RSSI as a percentage is a different convention for the " +
    "same number: the old 802.11b and g radios add one hundred to the dBm " +
    "value, while 802.11a doubles the same offset, so a reading of -50 dBm " +
    "becomes 50 on the old radios and 100 on the new one. Both are shown.</p>" +
    "<p><b>Throughput.</b> The estimate is the link rate times two factors. " +
    "The signal to noise ratio decides how much of the link can be used: " +
    "nothing works at 3 dB, and from 3 dB to 24 dB the usable share rises " +
    "in a straight line. The second factor is 0.6, which is about what a TCP " +
    "session gets from the physical rate once the headers, the " +
    "acknowledgements and the far end have taken their cut.</p>" +
    "<p><b>Distance.</b> The table uses the free space path loss formula, " +
    "which assumes nothing in the way. A floor, a wall and a cupboard cost " +
    "far more than the air does, so treat the numbers as the best case " +
    "before any of that.</p>" +
    "<p><b>Privacy.</b> Nothing leaves the page. Every number is worked out in " +
    "your browser.</p>";

  TK.mount("rssi", render);
})();
