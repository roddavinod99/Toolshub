/* ==========================================================================
   Devstackio Tools — Data transfer calculator
   Time to move a given volume over a given link, with an efficiency factor
   for protocol overhead, and a table of what the same volume costs on the
   links people actually have.
   ========================================================================== */

(function () {
  "use strict";

  var SIZE_UNITS = [
    { name: "MB", factor: 1e6 },
    { name: "GB", factor: 1e9, def: true },
    { name: "TB", factor: 1e12 }
  ];

  var SPEED_UNITS = [
    { name: "Kbps", factor: 1e3 },
    { name: "Mbps", factor: 1e6, def: true },
    { name: "Gbps", factor: 1e9 }
  ];

  var PERIODS = [
    { name: "one minute", seconds: 60 },
    { name: "one hour", seconds: 3600, def: true },
    { name: "one day", seconds: 86400 },
    { name: "one month", seconds: 2592000 }
  ];

  var BITRATES = [
    { name: "0.5 Mbps, audio only", mbps: 0.5 },
    { name: "1 Mbps, low quality video", mbps: 1 },
    { name: "2 Mbps, standard definition", mbps: 2 },
    { name: "4 Mbps, 720p", mbps: 4 },
    { name: "8 Mbps, 1080p", mbps: 8 },
    { name: "16 Mbps, high quality 1080p", mbps: 16 },
    { name: "25 Mbps, 4K", mbps: 25 },
    { name: "50 Mbps, 4K high bitrate", mbps: 50 }
  ];

  var LINKS = [
    { label: "DSL", speed: 8 },
    { label: "DSL", speed: 16 },
    { label: "DSL", speed: 50 },
    { label: "Cable", speed: 200 },
    { label: "4G", speed: 10 },
    { label: "4G", speed: 50 },
    { label: "4G", speed: 150 },
    { label: "Fibre", speed: 100 },
    { label: "Fibre", speed: 300 },
    { label: "5G", speed: 100 },
    { label: "5G", speed: 300 },
    { label: "5G", speed: 1000 },
    { label: "Gigabit", speed: 1000 }
  ];

  function unitByName(list, name) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].name === name) return list[i];
    }
    return list[0];
  }

  function bitrateByName(name) {
    for (var i = 0; i < BITRATES.length; i++) {
      if (BITRATES[i].name === name) return BITRATES[i];
    }
    return BITRATES[0];
  }

  function formatTime(seconds) {
    if (!isFinite(seconds)) return "—";
    if (seconds < 1) return "under a second";
    if (seconds < 60) return Math.round(seconds) + " s";
    if (seconds < 3600) {
      var m = Math.floor(seconds / 60);
      var s = Math.round(seconds - m * 60);
      return m + " m" + (s ? " " + s + " s" : "");
    }
    if (seconds < 86400) {
      var h = Math.floor(seconds / 3600);
      var mm = Math.floor((seconds - h * 3600) / 60);
      return h + " h" + (mm ? " " + mm + " m" : "");
    }
    var d = Math.floor(seconds / 86400);
    var hh = Math.floor((seconds - d * 86400) / 3600);
    return d + " d" + (hh ? " " + hh + " h" : "");
  }

  function formatSize(bytes) {
    if (!isFinite(bytes)) return "—";
    var units = ["B", "KB", "MB", "GB", "TB", "PB"];
    var i = 0;
    var v = bytes;
    while (v >= 1000 && i < units.length - 1) {
      v /= 1000;
      i++;
    }
    return (v >= 100 || i === 0 ? v.toFixed(0) : v.toFixed(v >= 10 ? 1 : 2)) + " " + units[i];
  }

  function formatSpeed(bitsPerSecond) {
    if (!isFinite(bitsPerSecond)) return "—";
    if (bitsPerSecond >= 1e9) return (bitsPerSecond / 1e9).toFixed(2) + " Gbps";
    if (bitsPerSecond >= 1e6) return (bitsPerSecond / 1e6).toFixed(2) + " Mbps";
    if (bitsPerSecond >= 1e3) return (bitsPerSecond / 1e3).toFixed(0) + " Kbps";
    return bitsPerSecond.toFixed(0) + " bps";
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>What to move</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>input</span></div>' +
      '<div class="seg" id="bw-mode">' +
      '<button type="button" id="bw-mode-size" data-mode="size" aria-pressed="true">a file size</button>' +
      '<button type="button" id="bw-mode-stream" data-mode="stream" aria-pressed="false">streaming hours</button>' +
      "</div>" +
      "</div>" +
      '<div class="field" id="bw-size-field">' +
      '<label class="lbl" for="bw-size"><span>volume</span><b id="bw-size-state">—</b></label>' +
      '<div class="grid2">' +
      '<input class="inp" id="bw-size" type="number" min="0" step="any" value="4.7">' +
      '<select class="sel" id="bw-unit" aria-label="volume unit">' +
      SIZE_UNITS.map(function (u) {
        return '<option value="' + u.name + '"' + (u.def ? " selected" : "") + ">" + u.name + "</option>";
      }).join("") +
      "</select></div>" +
      "</div>" +
      '<div class="field" id="bw-stream-field" style="display:none">' +
      '<label class="lbl" for="bw-hours"><span>hours of video</span><b id="bw-hours-state">—</b></label>' +
      '<div class="grid2">' +
      '<input class="inp" id="bw-hours" type="number" min="0" step="any" value="2">' +
      '<select class="sel" id="bw-rate" aria-label="video bitrate">' +
      BITRATES.map(function (b) {
        return '<option value="' + TK.esc(b.name) + '">' + TK.esc(b.name) + "</option>";
      }).join("") +
      "</select></div>" +
      '<p class="hint">The size is worked out from the hours and the bitrate of the stream.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="bw-speed"><span>link speed</span><b id="bw-speed-state">—</b></label>' +
      '<div class="grid2">' +
      '<input class="inp" id="bw-speed" type="number" min="0" step="any" value="100">' +
      '<select class="sel" id="bw-speed-unit" aria-label="link speed unit">' +
      SPEED_UNITS.map(function (u) {
        return '<option value="' + u.name + '"' + (u.def ? " selected" : "") + ">" + u.name + "</option>";
      }).join("") +
      "</select></div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="bw-eff"><span>efficiency</span><b id="bw-eff-state">85%</b></label>' +
      '<input class="rng" id="bw-eff" type="range" min="30" max="100" step="1" value="85">' +
      '<p class="hint">What actually gets through. Headers, acknowledgements, ' +
      "the far end and the servers all take a cut.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="bw-period"><span>the period</span></label>' +
      '<select class="sel" id="bw-period">' +
      PERIODS.map(function (p) {
        return '<option value="' + p.seconds + '"' + (p.def ? " selected" : "") + ">" + p.name + "</option>";
      }).join("") +
      "</select>" +
      '<p class="hint">How much fits in the period you care about.</p>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Transfer</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="bw-copy">copy all</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="statgrid" id="bw-stats">' +
      '<div class="stat stat--sig"><span>time</span><b id="bw-s-time">—</b></div>' +
      '<div class="stat"><span>volume</span><b id="bw-s-size">—</b></div>' +
      '<div class="stat"><span>effective speed</span><b id="bw-s-rate">—</b></div>' +
      '<div class="stat"><span>per second</span><b id="bw-s-bps">—</b></div>' +
      "</div>" +
      '<div class="out out--big" id="bw-time" style="margin-top:14px">—</div>' +
      '<div id="bw-rows" style="margin-top:14px"></div>' +
      "</div>" +
      '<div class="pane-h"><b id="bw-period-title">What fits in one hour</b>' +
      '<span id="bw-period-head" class="dat">—</span></div>' +
      '<div class="pane-b" id="bw-period-body"></div>' +
      '<div class="pane-h"><b>Same volume on other links</b></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      "<th>link</th><th class=\"num\">speed</th><th class=\"num\">time</th>" +
      '<th class="num">per second</th></tr></thead><tbody id="bw-links"></tbody></table></div>' +
      '<p class="hint">Times are at your efficiency factor, so they are what you ' +
      "would actually wait.</p>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      mode: root.querySelector("#bw-mode"),
      modeSize: root.querySelector("#bw-mode-size"),
      modeStream: root.querySelector("#bw-mode-stream"),
      sizeField: root.querySelector("#bw-size-field"),
      streamField: root.querySelector("#bw-stream-field"),
      size: root.querySelector("#bw-size"),
      unit: root.querySelector("#bw-unit"),
      sizeState: root.querySelector("#bw-size-state"),
      hours: root.querySelector("#bw-hours"),
      rate: root.querySelector("#bw-rate"),
      hoursState: root.querySelector("#bw-hours-state"),
      speed: root.querySelector("#bw-speed"),
      speedUnit: root.querySelector("#bw-speed-unit"),
      speedState: root.querySelector("#bw-speed-state"),
      eff: root.querySelector("#bw-eff"),
      effState: root.querySelector("#bw-eff-state"),
      period: root.querySelector("#bw-period"),
      periodTitle: root.querySelector("#bw-period-title"),
      sTime: root.querySelector("#bw-s-time"),
      sSize: root.querySelector("#bw-s-size"),
      sRate: root.querySelector("#bw-s-rate"),
      sBps: root.querySelector("#bw-s-bps"),
      time: root.querySelector("#bw-time"),
      rows: root.querySelector("#bw-rows"),
      periodHead: root.querySelector("#bw-period-head"),
      periodBody: root.querySelector("#bw-period-body"),
      links: root.querySelector("#bw-links"),
      copy: root.querySelector("#bw-copy")
    };

    var mode = "size";
    var last = null;

    function row(label, value, id) {
      return (
        '<div class="out-line"><span>' + TK.esc(label) + "</span>" +
        '<b class="mono" style="color:var(--ink);min-width:0;overflow-wrap:anywhere" id="' + id + '">' +
        TK.esc(value) + "</b>" +
        '<button class="copy" type="button" data-copy="' + TK.esc(value) + '">copy</button></div>'
      );
    }

    function paint() {
      var size = parseFloat(el.size.value);
      var unit = unitByName(SIZE_UNITS, el.unit.value);
      var hours = parseFloat(el.hours.value);
      var rate = bitrateByName(el.rate.value);
      var speed = parseFloat(el.speed.value);
      var speedUnit = unitByName(SPEED_UNITS, el.speedUnit.value);
      var eff = parseInt(el.eff.value, 10) / 100;
      var period = parseInt(el.period.value, 10);

      el.sizeState.textContent = isNaN(size) ? "—" : size + " " + unit.name;
      el.hoursState.textContent = isNaN(hours) ? "—" : hours + " h at " + rate.mbps + " Mbps";
      el.speedState.textContent = isNaN(speed) ? "—" : speed + " " + speedUnit.name;
      el.effState.textContent = Math.round(eff * 100) + "%";

      var bytes;
      if (mode === "stream") {
        bytes = (isNaN(hours) ? 0 : hours) * 3600 * rate.mbps * 1e6 / 8;
      } else {
        bytes = (isNaN(size) ? 0 : size) * unit.factor;
      }

      var linkBits = (isNaN(speed) ? 0 : speed) * speedUnit.factor;
      var effective = linkBits * eff;

      if (bytes <= 0) {
        last = null;
        el.sTime.textContent = el.sSize.textContent = el.sRate.textContent = el.sBps.textContent = "—";
        el.time.textContent = "nothing to move";
        el.rows.innerHTML =
          '<div class="callout">Give a volume above zero and the time falls out.</div>';
        el.periodHead.textContent = "—";
        el.periodBody.innerHTML = "";
        el.links.innerHTML = "";
        return;
      }

      var seconds = effective > 0 ? (bytes * 8) / effective : Infinity;
      var perSecond = effective / 8;

      last = { bytes: bytes, seconds: seconds, effective: effective, linkBits: linkBits, eff: eff };

      el.sTime.textContent = formatTime(seconds);
      el.sSize.textContent = formatSize(bytes);
      el.sRate.textContent = formatSpeed(effective);
      el.sBps.textContent = formatSize(perSecond);
      el.time.textContent =
        effective > 0
          ? "Moves " + formatSize(bytes) + " in " + TK.duration(seconds) + "."
          : "That link speed is zero, so it never finishes.";

      var html = "";
      html += row("volume", formatSize(bytes) + " (" + bytes.toLocaleString("en-US") + " bytes)", "bw-size-out");
      html += row("line rate", formatSpeed(linkBits), "bw-line");
      html += row("after efficiency", formatSpeed(effective) + " at " + Math.round(eff * 100) + "%", "bw-effective");
      html += row("time", formatTime(seconds), "bw-time-out");
      if (isFinite(seconds)) {
        html += row("time in seconds", TK.fmt(seconds, 1), "bw-seconds");
        html += row("speed needed for 1 minute", formatSize((effective / 8) * 60), "bw-per-minute");
      }
      el.rows.innerHTML = html;

      /* what fits in the chosen period */
      var pName = PERIODS[0].name;
      var i;
      for (i = 0; i < PERIODS.length; i++) {
        if (PERIODS[i].seconds === period) pName = PERIODS[i].name;
      }
      el.periodHead.textContent = pName;
      el.periodTitle.textContent = "What fits in " + pName;
      var capacityReal = (effective / 8) * period;
      var capacityIdeal = (linkBits / 8) * period;
      el.periodBody.innerHTML =
        row("at the line rate", formatSize(capacityIdeal), "bw-cap-ideal") +
        row("at " + Math.round(eff * 100) + "% efficiency", formatSize(capacityReal), "bw-cap-real") +
        row(
          "your volume as a share",
          capacityReal > 0 ? ((bytes / capacityReal) * 100).toFixed(2) + "% of the period" : "—",
          "bw-cap-share"
        ) +
        row("time to move it", formatTime(seconds), "bw-cap-time");

      /* the same volume on other links */
      el.links.innerHTML = LINKS.map(function (l) {
        var bits = l.speed * 1e6;
        var t = bits * eff > 0 ? (bytes * 8) / (bits * eff) : Infinity;
        var mine = Math.abs(bits - linkBits) < 1;
        return (
          "<tr" + (mine ? ' style="color:var(--signal-text)"' : "") + "><td>" + TK.esc(l.label) + "</td>" +
          '<td class="num">' + l.speed + " Mbps</td>" +
          '<td class="num">' + (isFinite(t) ? formatTime(t) : "—") + "</td>" +
          '<td class="num">' + formatSize(bits * eff / 8) + "</td></tr>"
        );
      }).join("");
    }

    el.mode.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      mode = btn.getAttribute("data-mode");
      el.modeSize.setAttribute("aria-pressed", mode === "size" ? "true" : "false");
      el.modeStream.setAttribute("aria-pressed", mode === "stream" ? "true" : "false");
      el.sizeField.style.display = mode === "size" ? "" : "none";
      el.streamField.style.display = mode === "stream" ? "" : "none";
      paint();
    });

    [el.size, el.unit, el.hours, el.rate, el.speed, el.speedUnit, el.period].forEach(function (c) {
      c.addEventListener("input", TK.debounce(paint, 60));
      c.addEventListener("change", paint);
    });
    el.eff.addEventListener("input", paint);

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-copy"));
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text = [
        "volume: " + formatSize(last.bytes),
        "time: " + formatTime(last.seconds),
        "effective speed: " + formatSpeed(last.effective)
      ].join("\n");
      TK.copy(text).then(
        function () {
          TK.toast("Transfer details copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>The maths.</b> A file of N bytes takes N times eight bits to send. " +
    "Over a link of S bits per second the time is N times eight divided by S. " +
    "The efficiency factor sits between the two: a real transfer never fills " +
    "the line, because of the protocol headers, the acknowledgements coming " +
    "back, and whatever the server can actually serve. Eight five percent is " +
    "a common figure for a healthy connection.</p>" +
    "<p><b>Sizes and speeds.</b> The page uses decimal units, the ones a " +
    "broadband plan uses, so one MB is a million bytes and one Gbps is a " +
    "billion bits per second. If your vendor quotes binary units, a 1 TB " +
    "plan is about 0.91 TB here.</p>" +
    "<p><b>Streaming hours.</b> The other input takes a length of time and the " +
    "bitrate of the stream and works out the volume from those. A two hour " +
    "film at 8 Mbps is about 7.2 GB of traffic, which is what the page shows " +
    "before it works out the time.</p>" +
    "<p><b>Privacy.</b> Nothing leaves the page. Every number is worked out in " +
    "your browser.</p>";

  TK.mount("bandwidth", render);
})();
