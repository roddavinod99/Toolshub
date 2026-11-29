(function () {
  "use strict";

  /* =========================================================================
     Devstackio Tools — Meeting Time Planner
     Pick the zones your team is in and the hours they work, and this scans a
     whole day to find the hours with the most people inside working hours.

     The zone and country lists come from the shipped table
     (assets/js/data/tz-countries.js, built from the IANA zone1970.tab), not
     from Intl.supportedValuesOf, which enumerates only part of the IANA
     database and differs between browsers. Every clock is rendered by Intl,
     so daylight-saving rules come from the browser. Nothing is uploaded.
     ========================================================================= */

  function countryTable() {
    return (typeof window !== "undefined" && window.TB_TZ_COUNTRIES) || {};
  }

  function zoneCountryTable() {
    return (typeof window !== "undefined" && window.TB_TZ_ZONE_COUNTRY) || {};
  }

  var ZONE_EXTRA = [
    "UTC",
    "Asia/Kolkata",
    "America/Argentina/Buenos_Aires",
    "Europe/Kyiv",
    "Asia/Yangon",
    "Asia/Ho_Chi_Minh",
    "Asia/Kathmandu",
    "America/Nuuk",
    "Africa/Asmara"
  ];

  var ZONE_LEGACY = {
    "Asia/Calcutta": "Asia/Kolkata",
    "Europe/Kiev": "Europe/Kyiv",
    "America/Godthab": "America/Nuuk",
    "Africa/Asmera": "Africa/Asmara",
    "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
    "Asia/Rangoon": "Asia/Yangon",
    "Asia/Saigon": "Asia/Ho_Chi_Minh",
    "Asia/Katmandu": "Asia/Kathmandu"
  };

  var FALLBACK_COUNTRY_ZONES = {
    "Australia": ["Australia/Sydney", "Australia/Perth"],
    "Brazil": ["America/Sao_Paulo"],
    "Canada": ["America/Toronto", "America/Vancouver"],
    "China": ["Asia/Shanghai"],
    "France": ["Europe/Paris"],
    "Germany": ["Europe/Berlin"],
    "India": ["Asia/Kolkata"],
    "Japan": ["Asia/Tokyo"],
    "Singapore": ["Asia/Singapore"],
    "United Kingdom": ["Europe/London"],
    "United States": ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles"]
  };

  var DEFAULT_ZONES = ["America/New_York", "Europe/London", "Asia/Kolkata", "Asia/Tokyo"];

  function acceptsZone(zone) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: zone }).format(new Date());
      return true;
    } catch (e) {
      return false;
    }
  }

  function buildZoneList() {
    var seen = {};
    var zones = [];
    function add(z) {
      if (!z || seen[z] || !acceptsZone(z)) return;
      seen[z] = true;
      zones.push(z);
    }
    try {
      if (Intl.supportedValuesOf) Intl.supportedValuesOf("timeZone").forEach(add);
    } catch (e) { /* the table and the safety net still apply */ }
    Object.keys(zoneCountryTable()).forEach(add);
    ZONE_EXTRA.forEach(add);
    var out = [];
    zones.forEach(function (z) {
      var modern = ZONE_LEGACY[z];
      if (modern && seen[modern]) return;
      out.push(z);
    });
    return out.sort();
  }

  var ALL_ZONES = buildZoneList();

  var COUNTRY_ZONES = {};
  var COUNTRY_NAMES = [];

  (function buildCountries() {
    var table = countryTable();
    Object.keys(table).forEach(function (code) {
      var row = table[code];
      if (!row || row.length < 2) return;
      var name = row[0];
      for (var i = 1; i < row.length; i++) {
        if (ALL_ZONES.indexOf(row[i]) < 0) continue;
        if (!COUNTRY_ZONES[name]) COUNTRY_ZONES[name] = [];
        if (COUNTRY_ZONES[name].indexOf(row[i]) < 0) COUNTRY_ZONES[name].push(row[i]);
      }
    });
    if (!Object.keys(COUNTRY_ZONES).length) COUNTRY_ZONES = FALLBACK_COUNTRY_ZONES;
    COUNTRY_NAMES = Object.keys(COUNTRY_ZONES).sort(function (a, b) { return a.localeCompare(b); });
  })();

  /* ------------------------------------------------------------- time maths */

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function localZone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch (e) {
      return "UTC";
    }
  }

  function wallParts(date, zone) {
    var fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
    });
    var out = {};
    fmt.formatToParts(date).forEach(function (p) {
      if (p.type !== "literal") out[p.type] = Number(p.value);
    });
    out.hour = out.hour % 24;
    return out;
  }

  function offsetMinutes(date, zone) {
    try {
      var p = wallParts(date, zone);
      return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - date.getTime()) / 60000);
    } catch (e) {
      return 0;
    }
  }

  function matchesWall(ms, y, m, d, h, mi, zone) {
    var p = wallParts(new Date(ms), zone);
    return p.year === y && p.month === m && p.day === d && p.hour === h && p.minute === mi;
  }

  /* Wall time in `zone` to a real instant, reporting a spring-forward gap. */
  function wallToUtc(y, m, d, h, mi, zone) {
    var target = Date.UTC(y, m - 1, d, h, mi, 0);
    var guess = target;
    for (var i = 0; i < 6; i++) {
      var off = offsetMinutes(new Date(guess), zone);
      var next = target - off * 60000;
      if (next === guess) break;
      guess = next;
    }
    if (matchesWall(guess, y, m, d, h, mi, zone)) return { date: new Date(guess), gap: false };
    return { date: null, gap: true };
  }

  function timeLabel(date, zone) {
    try {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23"
      }).format(date);
    } catch (e) {
      return "--:--";
    }
  }

  function offsetLabel(date, zone) {
    try {
      var parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(date);
      for (var i = 0; i < parts.length; i++) if (parts[i].type === "timeZoneName") return parts[i].value;
    } catch (e) { /* fall through */ }
    return "";
  }

  function dayLabel(date, zone) {
    try {
      var local = wallParts(date, zone);
      var utc = wallParts(date, "UTC");
      var a = Date.UTC(local.year, local.month - 1, local.day);
      var b = Date.UTC(utc.year, utc.month - 1, utc.day);
      var diff = Math.round((a - b) / 86400000);
      if (diff === 0) return "same day";
      return diff === 1 ? "next day" : diff === -1 ? "previous day" : (diff > 0 ? "+" + diff + " days" : diff + " days");
    } catch (e) {
      return "";
    }
  }

  function diffLabel(date, base, zone) {
    var mins = Math.round((offsetMinutes(date, zone) - offsetMinutes(date, base)));
    var neg = mins < 0;
    var abs = Math.abs(mins);
    if (abs === 0) return "same";
    return (neg ? "-" : "+") + pad(Math.floor(abs / 60)) + ":" + pad(abs % 60);
  }

  /* -------------------------------------------------------------- render */

  function render(root) {
    var base = localZone();
    if (ALL_ZONES.indexOf(base) < 0) base = "UTC";

    var tzOptions = ALL_ZONES.map(function (z) {
      return '<option value="' + TK.esc(z) + '">' + TK.esc(z) + "</option>";
    }).join("");

    var countryOptions = '<option value="">Add a whole country…</option>' + COUNTRY_NAMES.map(function (c) {
      return '<option value="' + TK.esc(c) + '">' + TK.esc(c) + " · " + COUNTRY_ZONES[c].length + "</option>";
    }).join("");

    var today = wallParts(new Date(), base);
    var todayStr = today.year + "-" + pad(today.month) + "-" + pad(today.day);

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Who is meeting</b><span id="mp-count" class="dat"></span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="mp-base"><span>Your timezone</span></label>' +
      '<select class="sel" id="mp-base">' + tzOptions + "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="mp-date"><span>Day to plan</span></label>' +
      '<input class="inp" id="mp-date" type="date" value="' + todayStr + '">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>Working hours</span></div>' +
      '<div style="display:flex;gap:10px;align-items:center">' +
      '<label class="lbl" style="margin:0" for="mp-start"><span>From</span></label>' +
      '<input class="inp--sm" id="mp-start" type="number" min="0" max="23" step="1" value="9">' +
      '<label class="lbl" style="margin:0 0 0 8px" for="mp-end"><span>to</span></label>' +
      '<input class="inp--sm" id="mp-end" type="number" min="1" max="24" step="1" value="17">' +
      "</div>" +
      '<p class="hint">Local hours each person is available, counted in their own zone.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="mp-search"><span>Add a zone</span></label>' +
      '<input class="inp" id="mp-search" type="search" placeholder="Search zones, e.g. tokyo" autocomplete="off" spellcheck="false">' +
      '<div class="chips" id="mp-zones" style="margin-top:8px;max-height:176px;overflow-y:auto"></div>' +
      '<div style="margin-top:10px">' +
      '<label class="lbl" for="mp-country"><span>Add everyone in a country</span></label>' +
      '<select class="sel" id="mp-country">' + countryOptions + "</select>" +
      '<p class="hint">All ' + COUNTRY_NAMES.length + ' countries with time zones.</p>' +
      "</div>" +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mp-now">Today</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mp-defaults">Defaults</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mp-clear">Clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Best hours to meet</b><span id="mp-best-chip" class="dat"></span></div>' +
      '<div class="pane-b">' +
      '<div id="mp-best"></div>' +
      '<div class="lbl" style="margin-top:14px"><span>Every hour of your day</span><span class="hint">tap to inspect</span></div>' +
      '<div id="mp-heat" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:4px"></div>' +
      '<p class="hint" id="mp-legend">Green: everyone free. Amber: some. Grey: none. Tap an hour to see the table below.</p>' +
      '<div id="mp-table" class="tbl-wrap" style="margin-top:12px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mp-copy">Copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mp-download">Download CSV</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      base: root.querySelector("#mp-base"),
      date: root.querySelector("#mp-date"),
      start: root.querySelector("#mp-start"),
      end: root.querySelector("#mp-end"),
      search: root.querySelector("#mp-search"),
      zones: root.querySelector("#mp-zones"),
      country: root.querySelector("#mp-country"),
      count: root.querySelector("#mp-count"),
      bestChip: root.querySelector("#mp-best-chip"),
      best: root.querySelector("#mp-best"),
      heat: root.querySelector("#mp-heat"),
      table: root.querySelector("#mp-table"),
      now: root.querySelector("#mp-now"),
      defaults: root.querySelector("#mp-defaults"),
      clear: root.querySelector("#mp-clear"),
      copy: root.querySelector("#mp-copy"),
      download: root.querySelector("#mp-download")
    };

    var state = {
      participants: [],
      hours: [],
      selected: 0,
      copyText: ""
    };

    el.base.value = base;

    function dateParts() {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(el.date.value);
      if (m) return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
      var p = wallParts(new Date(), base);
      return { y: p.year, m: p.month, d: p.day };
    }

    function windowHours() {
      var ws = Math.max(0, Math.min(23, Number(el.start.value)));
      var we = Math.max(1, Math.min(24, Number(el.end.value)));
      if (isNaN(ws)) ws = 0;
      if (isNaN(we)) we = 24;
      if (we <= ws) we = Math.min(24, ws + 1);
      return { ws: ws, we: we };
    }

    function scanDay() {
      var parts = dateParts();
      var w = windowHours();
      var out = [];
      for (var h = 0; h < 24; h++) {
        var conv = wallToUtc(parts.y, parts.m, parts.d, h, 0, base);
        if (conv.gap) {
          out.push({ hour: h, gap: true, count: 0, zones: [], date: null });
          continue;
        }
        var zones = [];
        var count = 0;
        state.participants.forEach(function (z) {
          var wp = wallParts(conv.date, z);
          var working = wp.hour >= w.ws && wp.hour < w.we;
          if (working) count++;
          zones.push({ zone: z, working: working });
        });
        out.push({ hour: h, gap: false, count: count, zones: zones, date: conv.date });
      }
      return out;
    }

    function bestHours() {
      var max = 0;
      state.hours.forEach(function (row) { if (!row.gap && row.count > max) max = row.count; });
      if (!max) return { max: 0, hours: [] };
      var hours = [];
      state.hours.forEach(function (row) { if (!row.gap && row.count === max) hours.push(row.hour); });
      return { max: max, hours: hours };
    }

    function cellTone(count, total) {
      if (!total || !count) return "var(--panel-3)";
      if (count === total) return "var(--ok-soft)";
      return "var(--signal-soft)";
    }

    function renderHeat(best) {
      var total = state.participants.length;
      var html = "";
      for (var h = 0; h < 24; h++) {
        var row = state.hours[h];
        var selected = state.selected === h;
        var label = pad(h) + ":00";
        var desc = row.gap ? label + ", no such local time (clock change)"
          : label + ", " + row.count + " of " + total + " in working hours";
        html +=
          '<button type="button" class="chip" id="mp-hour-' + h + '" data-hour="' + h + '"' +
          ' aria-pressed="' + (selected ? "true" : "false") + '" aria-label="' + TK.esc(desc) + '"' +
          ' style="display:block;width:100%;text-align:center;padding:6px 2px;cursor:pointer;' +
          'background:' + (row.gap ? "transparent" : cellTone(row.count, total)) + ';' +
          (row.gap ? "opacity:.45;" : "") +
          (selected ? "border-color:var(--signal);box-shadow:inset 0 0 0 1px var(--signal);" : "") + '"' +
          (best.hours.indexOf(h) >= 0 ? ' title="best hour"' : "") + '>' +
          '<span style="font-weight:600">' + pad(h) + '</span>' +
          '<span class="dim" style="display:block;font-size:11px">' + (row.gap ? "—" : row.count) + "</span>" +
          "</button>";
      }
      el.heat.innerHTML = html;
    }

    function renderTable() {
      var row = state.hours[state.selected];
      var total = state.participants.length;
      if (!state.participants.length) {
        el.table.innerHTML = '<p class="hint">Add at least one zone to compare.</p>';
        return;
      }
      if (!row || row.gap) {
        el.table.innerHTML = '<p class="hint">' + pad(state.selected) + ":00 does not exist in " + TK.esc(base) + " on that date: the clock jumps forward.</p>";
        return;
      }
      var body = "";
      row.zones.forEach(function (z) {
        body +=
          "<tr>" +
          "<td><b>" + TK.esc(z.zone) + "</b></td>" +
          '<td class="mono">' + TK.esc(timeLabel(row.date, z.zone)) + "</td>" +
          "<td>" + TK.esc(offsetLabel(row.date, z.zone)) + "</td>" +
          "<td>" + TK.esc(dayLabel(row.date, z.zone)) + "</td>" +
          '<td class="num">' + TK.esc(diffLabel(row.date, base, z.zone)) + "</td>" +
          '<td>' + (z.working ? '<span class="ok">working</span>' : '<span class="faint">off</span>') + "</td>" +
          "</tr>";
      });
      el.table.innerHTML =
        '<table class="tbl"><thead><tr><th>Zone</th><th>Local time</th><th>Offset</th><th>Day</th><th class="num">Vs ' +
        TK.esc(base) + "</th><th>Status</th></tr></thead><tbody>" + body + "</tbody></table>";
    }

    function renderBest(best) {
      var total = state.participants.length;
      if (!total) {
        el.best.className = "callout";
        el.best.setAttribute("data-tone", "warn");
        el.best.innerHTML = "Add the zones your team is in to find a time that works.";
        el.bestChip.textContent = "";
        return;
      }
      if (!best.max) {
        el.best.className = "callout";
        el.best.setAttribute("data-tone", "bad");
        el.best.innerHTML = "No hour on this day has anyone inside working hours. Try a wider window or a different day.";
        el.bestChip.textContent = "0 of " + total;
        return;
      }
      var list = best.hours.map(function (h) { return pad(h) + ":00"; }).join(", ");
      el.best.className = "callout";
      el.best.setAttribute("data-tone", best.max === total ? "ok" : "warn");
      el.best.innerHTML = "<b>" + best.max + " of " + total + "</b> in working hours at <b>" + TK.esc(list) +
        "</b> your time. " + (best.max === total ? "That works for everyone." : "The best overlap this day.");
      el.bestChip.textContent = best.max + " of " + total;
    }

    function renderZones() {
      var q = el.search.value.trim().toLowerCase();
      var html = [];
      var shown = 0;
      for (var i = 0; i < ALL_ZONES.length; i++) {
        var z = ALL_ZONES[i];
        if (q && z.toLowerCase().indexOf(q) < 0) continue;
        var on = state.participants.indexOf(z) >= 0;
        html.push(
          '<button type="button" class="chip" id="mp-zone-' + i + '" data-zone="' + TK.esc(z) + '"' +
          ' aria-pressed="' + (on ? "true" : "false") + '" style="cursor:pointer' +
          (on ? ";border-color:var(--signal);color:var(--signal-text);background:var(--signal-soft)" : "") + '">' +
          TK.esc(z) + "</button>"
        );
        shown++;
        if (shown >= 60) break;
      }
      if (!html.length) html.push('<span class="hint">No zone matches "' + TK.esc(el.search.value.trim()) + '".</span>');
      el.zones.innerHTML = html.join("");
    }

    function refresh() {
      state.hours = scanDay();
      var best = bestHours();
      el.count.textContent = state.participants.length + (state.participants.length === 1 ? " zone" : " zones");
      renderBest(best);
      renderHeat(best);
      renderTable();
      buildCopy(best);
    }

    function buildCopy(best) {
      var lines = ["Meeting Time Planner", "Day: " + el.date.value + "  (" + base + ")"];
      if (best && best.hours.length) {
        lines.push("Best: " + best.hours.map(function (h) { return pad(h) + ":00"; }).join(", ") +
          " — " + best.max + " of " + state.participants.length + " in working hours");
      }
      lines.push("");
      var row = state.hours[state.selected];
      if (row && !row.gap) {
        lines.push("At " + pad(state.selected) + ":00 " + base + ":");
        row.zones.forEach(function (z) {
          lines.push(z.zone + "\t" + timeLabel(row.date, z.zone) + "\t" + offsetLabel(row.date, z.zone) +
            "\t" + dayLabel(row.date, z.zone) + "\t" + diffLabel(row.date, base, z.zone) +
            "\t" + (z.working ? "working" : "off"));
        });
      }
      state.copyText = lines.join("\n");
    }

    function selectHour(h) {
      state.selected = h;
      var best = bestHours();
      renderHeat(best);
      renderTable();
      buildCopy(best);
    }

    function toggleZone(zone) {
      var ix = state.participants.indexOf(zone);
      if (ix >= 0) state.participants.splice(ix, 1);
      else state.participants.push(zone);
      renderZones();
      refresh();
    }

    function setDefaults() {
      state.participants = DEFAULT_ZONES.filter(function (z) {
        return ALL_ZONES.indexOf(z) >= 0 && z !== base;
      });
      renderZones();
      refresh();
    }

    el.zones.addEventListener("click", function (e) {
      var btn = e.target;
      while (btn && btn !== el.zones && btn.tagName !== "BUTTON") btn = btn.parentNode;
      if (!btn || btn === el.zones) return;
      var z = btn.getAttribute("data-zone");
      if (z) toggleZone(z);
    });

    el.heat.addEventListener("click", function (e) {
      var btn = e.target;
      while (btn && btn !== el.heat && btn.getAttribute && !btn.getAttribute("data-hour")) btn = btn.parentNode;
      if (!btn || !btn.getAttribute) return;
      var h = btn.getAttribute("data-hour");
      if (h !== null) selectHour(Number(h));
    });

    el.search.addEventListener("input", renderZones);
    el.country.addEventListener("change", function () {
      var c = el.country.value;
      if (!c) return;
      (COUNTRY_ZONES[c] || []).forEach(function (z) {
        if (state.participants.indexOf(z) < 0 && ALL_ZONES.indexOf(z) >= 0) state.participants.push(z);
      });
      el.country.value = "";
      renderZones();
      refresh();
    });
    el.base.addEventListener("change", function () {
      base = el.base.value;
      state.participants = state.participants.filter(function (z) { return z !== base; });
      setDefaults();
    });
    var live = TK.debounce(refresh, 120);
    el.date.addEventListener("input", live);
    el.start.addEventListener("input", live);
    el.end.addEventListener("input", live);
    el.now.addEventListener("click", function () {
      var p = wallParts(new Date(), base);
      el.date.value = p.year + "-" + pad(p.month) + "-" + pad(p.day);
      state.selected = p.hour;
      refresh();
    });
    el.defaults.addEventListener("click", setDefaults);
    el.clear.addEventListener("click", function () {
      state.participants = [];
      renderZones();
      refresh();
    });
    el.copy.addEventListener("click", function () {
      if (!state.copyText) return TK.toast("Nothing to copy yet");
      TK.copy(state.copyText).then(function () {
        TK.toast("Copied");
      }, function () {
        TK.toast("Copy blocked — select the table and press Ctrl+C");
      });
    });
    el.download.addEventListener("click", function () {
      if (!state.copyText) return TK.toast("Nothing to download yet");
      var row = state.hours[state.selected];
      var csv = ["zone,local time,offset,day,vs base,status"];
      if (row && !row.gap) {
        row.zones.forEach(function (z) {
          csv.push([z.zone, timeLabel(row.date, z.zone), offsetLabel(row.date, z.zone),
            dayLabel(row.date, z.zone), diffLabel(row.date, base, z.zone), z.working ? "working" : "off"].join(","));
        });
      }
      TK.download("meeting-times.csv", csv.join("\n"), "text/csv");
    });

    setDefaults();
    var p = wallParts(new Date(), base);
    state.selected = p.hour;
    refresh();
  }

  render.about =
    "<p><b>What it does.</b> Give it the zones your team is in and the hours " +
    "each person works, and it scans every hour of your chosen day, counts how " +
    "many people fall inside their own working hours, and names the hours with " +
    "the best overlap. The strip of 24 cells is that scan; tap a cell to see " +
    "every zone's clock at that hour.</p>" +
    "<p><b>Every zone, every country.</b> The zone and country lists come from " +
    "a table built from the IANA <code>zone1970.tab</code> (about 247 countries " +
    "and their zones), not from the browser's own enumeration, which lists only " +
    "part of the database and differs between browsers. Every clock is still " +
    "rendered by the browser's <code>Intl</code>, so daylight-saving rules are " +
    "the real ones.</p>" +
    "<p><b>Edge cases.</b> Half-hour and 45-minute offsets are shown exactly. If " +
    "a chosen hour does not exist in your zone because the clock springs " +
    "forward, the cell is dimmed and marked with a dash. A window that ends " +
    "before it starts is widened by one hour.</p>" +
    "<p><b>Privacy.</b> Everything runs in this tab using time zone data already " +
    "on your device. Nothing is uploaded or stored.</p>";

  TK.mount("meeting-planner", render);
})();
