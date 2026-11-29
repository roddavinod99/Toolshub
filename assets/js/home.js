/* ==========================================================================
   Devstackio Tools — homepage
   Renders the stat rail, the live bench readout, the category index and the
   build queue. Every number on this page comes from the registry, so the
   page can never disagree with itself.
   ========================================================================== */

(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s) {
    return window.TB_esc(s);
  }

  function renderStat() {
    var t = TB.totals;
    document.getElementById("hero-stat").innerHTML =
      t.tools + " tools <i></i> " + t.categories + " categories <i></i> " +
      t.live + " live <i></i> " + t.wip + " in build <i></i> " +
      t.planned + " queued";

    document.getElementById("cats-note").textContent =
      t.tools + " tools total";

    /* When the bench is full the drawer section becomes a full index rather
       than an empty queue, so say something true either way. */
    var pending = t.wip + t.planned;
    document.getElementById("queue-note").textContent = pending
      ? TB.queue.length + " to go"
      : t.live + " of " + t.tools + " live";

    var title = document.getElementById("queue-title");
    var sub = document.getElementById("queue-sub");
    if (!pending) {
      title.textContent = "Everything out of the drawer";
      sub.textContent =
        "Every tool on the bench is built, tested and working. Pick a category above.";
    }

    /* the bench-wide progress bar */
    var bar = document.getElementById("hero-progress");
    if (bar) {
      var segs = "";
      if (t.live) segs += '<i data-status="live" style="flex:' + t.live + '"></i>';
      if (t.wip) segs += '<i data-status="wip" style="flex:' + t.wip + '"></i>';
      if (t.planned) segs += '<i data-status="planned" style="flex:' + t.planned + '"></i>';
      bar.innerHTML = segs;
      bar.setAttribute(
        "aria-label",
        t.live + " tools live, " + t.wip + " in build, " + t.planned + " queued"
      );
    }
  }

  /* ----------------------------------------------------------- live bench */

  /* FNV-1a, 32 bit. A real computation so the display is doing something
     rather than printing decoration. */
  function fnv1a(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return ("00000000" + h.toString(16)).slice(-8);
  }

  function tzOffset() {
    var mins = new Date().getTimezoneOffset();
    var sign = mins <= 0 ? "+" : "−";
    var abs = Math.abs(mins);
    return "UTC" + sign + TB_pad(Math.floor(abs / 60)) + ":" + TB_pad(abs % 60);
  }

  var CELLS = [
    { id: "clock", label: "local time", accent: true },
    { id: "utc", label: "utc time" },
    { id: "tz", label: "zone offset" },
    { id: "online", label: "connection" },
    { id: "view", label: "viewport" },
    { id: "dpr", label: "pixel ratio" },
    { id: "lang", label: "ui language" },
    { id: "digest", label: "fnv-1a digest", accent: true }
  ];

  function readBench() {
    var now = new Date();
    var vals = {
      clock: TB_pad(now.getHours()) + ":" + TB_pad(now.getMinutes()) + ":" +
             TB_pad(now.getSeconds()),
      utc: now.toISOString().slice(11, 19),
      tz: tzOffset(),
      online: navigator.onLine ? "online" : "offline",
      view: window.innerWidth + "×" + window.innerHeight,
      dpr: window.devicePixelRatio.toFixed(2) + "×",
      lang: (navigator.language || "—"),
      digest: "0x" + fnv1a("Devstackio Tools:" + now.getTime())
    };
    return vals;
  }

  function renderBench() {
    var grid = document.getElementById("bench-grid");
    var vals = readBench();

    grid.innerHTML = CELLS.map(function (c) {
      return (
        '<div class="cell"><div class="cell-name">' + esc(c.label) + "</div>" +
        '<div class="cell-value' + (c.accent ? " is-accent" : "") +
        '" data-cell="' + c.id + '">' + esc(vals[c.id]) + "</div></div>"
      );
    }).join("");

    document.getElementById("bench-region").textContent =
      (navigator.platform || "this device") + " / " + vals.lang;

    var state = document.querySelector(".bench-state");
    var dot = state.querySelector(".dot");
    function setLive() {
      dot.classList.toggle("dot--live", navigator.onLine);
      dot.classList.toggle("dot--wip", !navigator.onLine);
      state.lastChild.textContent = navigator.onLine ? "Live bench" : "Bench offline";
    }
    setLive();
    window.addEventListener("online", setLive);
    window.addEventListener("offline", setLive);

    // one orchestrated reveal; reading motion preference must not stop the
    // readouts below it, or a reduced-motion visitor gets a frozen bench
    if (!reduce) {
      var cells = grid.querySelectorAll(".cell");
      cells.forEach(function (cell, i) {
        cell.style.opacity = "0";
        cell.style.transform = "translateY(6px)";
        cell.style.transition = "opacity 340ms var(--ease), transform 340ms var(--ease)";
        setTimeout(function () {
          cell.style.opacity = "1";
          cell.style.transform = "none";
        }, 70 + i * 45);
      });
    }

    setInterval(function () {
      var v = readBench();
      CELLS.forEach(function (c) {
        var node = grid.querySelector('[data-cell="' + c.id + '"]');
        if (node) node.textContent = v[c.id];
      });
    }, 1000);
  }

  /* -------------------------------------------------------- category index */

  function renderCats() {
    var host = document.getElementById("cat-list");

    host.innerHTML = TB.categories.map(function (c) {
      var tools = TB.byCat[c.id];
      var live = tools.filter(function (t) { return t.status === "live"; }).length;
      var wip = tools.filter(function (t) { return t.status === "wip"; }).length;
      var planned = tools.filter(function (t) { return t.status === "planned"; }).length;

      var segs = "";
      if (live) segs += '<i data-status="live" style="flex:' + live + '"></i>';
      if (wip) segs += '<i data-status="wip" style="flex:' + wip + '"></i>';
      if (planned) segs += '<i data-status="planned" style="flex:' + planned + '"></i>';

      var legend =
        '<span class="cat-legend">' +
        '<b data-status="live">' + live + "</b> live" +
        (wip ? ' <b data-status="wip">' + wip + "</b> build" : "") +
        (planned ? " <b>" + planned + "</b> queued" : "") +
        "</span>";

      return (
        '<a class="cat-row" href="tools/' + c.id + '.html">' +
        '<span class="cat-code">' + esc(c.code) + "</span>" +
        '<span class="cat-name">' +
        '<svg class="cat-icon" viewBox="0 0 20 20" aria-hidden="true">' + (TB_ICONS[c.icon] || "") + "</svg>" +
        "<span><h3>" + esc(c.name) + "</h3><p>" + esc(c.blurb) + "</p></span>" +
        "</span>" +
        '<span class="cat-count"><b>' + c.count + "</b> tools</span>" +
        '<span class="cat-progress"><span class="cat-bar">' + segs + "</span>" + legend + "</span>" +
        '<span class="cat-arrow" aria-hidden="true">→</span>' +
        "</a>"
      );
    }).join("");

    /* staggered entrance — hidden while building so reduced motion shows them
       straight away without a flash-to-zero */
    if (!reduce) {
      var rows = Array.prototype.slice.call(host.querySelectorAll(".cat-row"));
      rows.forEach(function (row, i) {
        row.style.opacity = "0";
        row.style.transform = "translateY(6px)";
        row.style.transition = "opacity var(--t-mid) var(--ease), transform var(--t-mid) var(--ease)";
        setTimeout(function () {
          row.style.opacity = "1";
          row.style.transform = "none";
        }, 60 + i * 30);
      });
    }
  }

  /* ------------------------------------------------------------ build queue */

  function renderQueue() {
    var host = document.getElementById("queue-list");
    var live = TB.tools.filter(function (t) {
      return t.status === "live";
    });

    var pending = TB.totals.wip + TB.totals.planned;

    /* While anything is outstanding the section is the work list: every tool
       still being built or still queued, in build order. Only when the bench
       is full does it become the full index of live tools. */
    var rows = pending
      ? TB.queue
      : live.slice().sort(function (a, b) {
          return a.cat === b.cat
            ? a.name.localeCompare(b.name)
            : a.cat.localeCompare(b.cat);
        });

    host.innerHTML = rows.map(function (t, i) {
      var c = TB.catMap[t.cat];
      var tag =
        t.status === "live"
          ? '<span class="tag tag--live">live</span>'
          : t.status === "wip"
          ? '<span class="tag tag--wip">in build</span>'
          : '<span class="tag">queued</span>';

      return (
        '<div class="queue-row" data-status="' + t.status + '">' +
        '<span class="queue-pos">' + TB_pad(i + 1) + "</span>" +
        '<span class="queue-name">' + esc(t.name) +
        "<span>" + esc(c.code) + " " + esc(c.name) + "</span></span>" +
        tag +
        "</div>"
      );
    }).join("");

    /* staggered entrance */
    if (!reduce) {
      var rows = Array.prototype.slice.call(host.querySelectorAll(".queue-row"));
      rows.forEach(function (row, i) {
        row.style.opacity = "0";
        row.style.transition = "opacity var(--t-mid) var(--ease)";
        setTimeout(function () {
          row.style.opacity = "1";
        }, 60 + i * 25);
      });
    }
  }

  /* ----------------------------------------------------------------- boot */

  document.body.addEventListener("tb:ready", function () {
    renderStat();
    renderBench();
    renderCats();
    renderQueue();
    TB_mountSearch(document.getElementById("hero-search"), true);
    var browse = document.getElementById("browse-all");
    if (browse) browse.textContent = "Browse all " + TB.totals.live + " live tools";
  });
})();