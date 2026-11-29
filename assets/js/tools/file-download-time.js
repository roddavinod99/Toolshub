/* ==========================================================================
   Devstackio Tools — File Download Time Calculator
   Works out how long a download takes at a given connection speed, with
   conversions between bits and bytes and common speed tiers. Everything runs
   in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var TIERS = [
    { label: "1 Mbps", bits: 1_000_000 },
    { label: "5 Mbps", bits: 5_000_000 },
    { label: "10 Mbps", bits: 10_000_000 },
    { label: "25 Mbps", bits: 25_000_000 },
    { label: "50 Mbps", bits: 50_000_000 },
    { label: "100 Mbps", bits: 100_000_000 },
    { label: "250 Mbps", bits: 250_000_000 },
    { label: "500 Mbps", bits: 500_000_000 },
    { label: "1 Gbps", bits: 1_000_000_000 }
  ];

  function formatSeconds(seconds) {
    if (!isFinite(seconds)) return "—";
    var h = Math.floor(seconds / 3600);
    var m = Math.floor((seconds % 3600) / 60);
    var s = Math.floor(seconds % 60);
    var parts = [];
    if (h > 0) parts.push(h + " h");
    if (m > 0 || h > 0) parts.push(m + " m");
    parts.push(s + " s");
    return parts.join(" ");
  }

  function formatBytes(bytes) {
    if (!isFinite(bytes)) return "—";
    var units = ["B", "KB", "MB", "GB", "TB"];
    var i = 0;
    var b = bytes;
    while (b >= 1024 && i < units.length - 1) {
      b /= 1024;
      i++;
    }
    return (i === 0 ? b : b.toFixed(i < 2 ? 2 : 1)) + " " + units[i];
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
      '<div class="pane-h"><b>File size</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="fdl-size"><span>size</span></label>' +
      '<input class="inp" id="fdl-size" type="number" inputmode="decimal" step="0.01" min="0" value="100">' +
      '<label class="chk" style="margin-left:10px"><input type="checkbox" id="fdl-size-gb"> GB</label>' +
      '<label class="chk" style="margin-left:10px"><input type="checkbox" id="fdl-size-mb"> MB</label>' +
      '<label class="chk" style="margin-left:10px"><input type="checkbox" id="fdl-size-kb"> KB</label>' +
      '<label class="chk" style="margin-left:10px"><input type="checkbox" id="fdl-size-bits"> bits</label>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fdl-speed"><span>connection speed</span></label>' +
      '<select class="sel" id="fdl-speed"></select>' +
      '<label class="chk" style="margin-left:10px"><input type="checkbox" id="fdl-speed-bits"> bits per second</label>' +
      "<p class=\"hint\">Speeds are quoted in bits per second (Mbps), but files " +
      "are sized in bytes (MB). The tool converts automatically.</p>" +
      "</div>" +
      '</div>' +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Download time</b></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat stat--sig"><span>time</span><b id="fdl-time">—</b></div>' +
      '<div class="stat"><span>bytes per second</span><b id="fdl-bps">—</b></div>' +
      '<div class="stat"><span>size in bytes</span><b id="fdl-bytes">—</b></div>' +
      "</div>" +
      '<div class="callout" id="fdl-explain" style="margin-top:12px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="fdl-copy">copy result</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      size: root.querySelector("#fdl-size"),
      sizeGb: root.querySelector("#fdl-size-gb"),
      sizeMb: root.querySelector("#fdl-size-mb"),
      sizeKb: root.querySelector("#fdl-size-kb"),
      sizeBits: root.querySelector("#fdl-size-bits"),
      speed: root.querySelector("#fdl-speed"),
      speedBits: root.querySelector("#fdl-speed-bits"),
      time: root.querySelector("#fdl-time"),
      bps: root.querySelector("#fdl-bps"),
      bytes: root.querySelector("#fdl-bytes"),
      explain: root.querySelector("#fdl-explain"),
      copy: root.querySelector("#fdl-copy")
    };

    el.speed.innerHTML = TIERS.map(function (t) {
      return '<option value="' + t.bits + '">' + TK.esc(t.label) + "</option>";
    }).join("");

    function sizeInBytes() {
      var s = TK.num(el.size.value, NaN);
      if (!isFinite(s) || s < 0) return NaN;
      if (el.sizeBits.checked) return s / 8;
      if (el.sizeKb.checked) return s * 1024;
      if (el.sizeMb.checked) return s * 1024 * 1024;
      if (el.sizeGb.checked) return s * 1024 * 1024 * 1024;
      return s;
    }

    function speedInBps() {
      var bps = TK.num(el.speed.value, NaN);
      if (!isFinite(bps) || bps <= 0) return NaN;
      if (el.speedBits.checked) return bps / 8;
      return bps;
    }

    function paint() {
      var bytes = sizeInBytes();
      var bps = speedInBps();

      if (!isFinite(bytes) || !isFinite(bps) || bytes < 0 || bps <= 0) {
        el.time.textContent = "—";
        el.bps.textContent = "—";
        el.bytes.textContent = "—";
        el.explain.innerHTML = '<div class="callout" data-tone="bad">Enter a valid file size and speed.</div>';
        return;
      }

      var seconds = bytes / bps;
      el.time.textContent = formatSeconds(seconds);
      el.bps.textContent = TK.fmt(Math.round(bps), 0) + " B/s";
      el.bytes.textContent = formatBytes(bytes);

      var minutes = seconds / 60;
      var tierLabel = el.speed.options[el.speed.selectedIndex].text;
      el.explain.innerHTML =
        "<p>Downloading " + formatBytes(bytes) + " at " + TK.esc(tierLabel) +
        " takes about <b>" + formatSeconds(seconds) + "</b>.</p>" +
        "<p>That is " + TK.fmt(Math.round(bytes / seconds), 2) + " MB/s " +
        "(" + TK.fmt(Math.round(bps / 1_000_000), 2) + " Mbps effective).</p>" +
        "<p class=\"hint\">Real-world speeds vary with network congestion, " +
        "server limits and protocol overhead.</p>";
    }

    [el.size, el.speed].forEach(function (input) {
      TK.on(input, "input", TK.debounce(paint, 140));
    });
    el.sizeGb.addEventListener("change", paint);
    el.sizeMb.addEventListener("change", paint);
    el.sizeKb.addEventListener("change", paint);
    el.sizeBits.addEventListener("change", paint);
    el.speedBits.addEventListener("change", paint);

    el.copy.addEventListener("click", function () {
      var text =
        "File Download Time result\n" +
        "===========================\n" +
        "File size: " + el.size.value + "\n" +
        "Connection: " + el.speed.options[el.speed.selectedIndex].text + "\n" +
        "Download time: " + el.time.textContent + "\n" +
        "Size in bytes: " + el.bytes.textContent + "\n" +
        "Bytes per second: " + el.bps.textContent + "\n";
      TK.copyFrom(el.copy, text);
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Divides file size by connection speed to " +
    "estimate download time. Speeds are quoted in bits per second (Mbps, " +
    "Gbps) while file sizes are in bytes (KB, MB, GB); the tool converts " +
    "automatically (8 bits = 1 byte).</p>" +
    "<p><b>Privacy.</b> The numbers stay in this tab. Nothing is uploaded " +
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
  TK.mount("file-download-time", mount);
})();
