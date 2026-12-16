/* ==========================================================================
   DevstackIO Tools — category page
   Renders the category header, a local filter, and its tool list.
   ========================================================================== */

(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var ICONS = {
    calc:
      '<rect x="4" y="2.6" width="12" height="14.8" rx="2"/><path d="M7 6.6h6"/>' +
      '<path d="M7.4 11h.01M12 11h.01M7.4 14h.01M12 14h.01"/>',
    net:
      '<circle cx="10" cy="4.6" r="2"/><circle cx="4.6" cy="15.2" r="2"/>' +
      '<circle cx="15.4" cy="15.2" r="2"/><path d="M9 6.4 5.7 13.4M11 6.4l3.3 7M6.6 15.2h6.8"/>',
    shield:
      '<path d="M10 2.6 4 5.1v4.5c0 3.6 2.5 6.6 6 8 3.5-1.4 6-4.4 6-8V5.1Z"/>' +
      '<path d="m7.6 10.2 1.8 1.8 3.2-3.4"/>',
    text: '<path d="M3.5 5h13M3.5 10h13M3.5 15h8"/>',
    char:
      '<circle cx="10" cy="10" r="7.2"/><path d="M7.3 12.8 10 6.4l2.7 6.4M8.3 10.5h3.4"/>',
    image:
      '<rect x="2.6" y="4" width="14.8" height="12" rx="2"/>' +
      '<circle cx="7.3" cy="8.5" r="1.3"/>' +
      '<path d="m3.4 14.6 4.4-4.1 3 2.6 2.6-2.3 3.2 3.6"/>',
    code: '<path d="m7 6.4-4 3.6 4 3.6M13 6.4l4 3.6-4 3.6"/>',
    palette:
      '<path d="M10 2.8a7.2 7.2 0 0 0 0 14.4c1.2 0 1.8-.8 1.8-1.7 0-.9-.7-1.4-.7-2.2 0-.9.7-1.5 1.7-1.5h1.4A3.6 3.6 0 0 0 17.8 8c0-2.9-3.4-5.2-7.8-5.2Z"/>' +
      '<circle cx="6.9" cy="9" r=".85"/><circle cx="10" cy="6.6" r=".85"/>' +
      '<circle cx="13.1" cy="8.3" r=".85"/>',
    convert:
      '<path d="M3.2 6.4h12.2l-2.8-2.8M16.8 13.6H4.6l2.8 2.8"/>',
    generate:
      '<path d="M3.4 16.6 12.8 7.2l-1.6-1.6L2 15Z"/>' +
      '<path d="m13.6 4.2.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8Z"/>' +
      '<path d="m16.6 11.4.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5Z"/>',
    web:
      '<circle cx="10" cy="10" r="7"/>' +
      '<path d="M10 4.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z"/>' +
      '<path d="M10 10h-3v3l2 2 2-2v-3Z"/>',
    clock:
      '<circle cx="10" cy="10" r="7"/>' +
      '<path d="M10 4.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z"/>' +
      '<path d="M10 10v-4.5M10 10l3 3.5M10 10l-2.5 3M15 10a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z"/>'
  };

  var ICON_SEARCH =
    '<svg viewBox="0 0 16 16" fill="none" stroke-width="1.6" aria-hidden="true">' +
    '<circle cx="7" cy="7" r="4.6"/><path d="M10.4 10.4 14 14"/></svg>';

  var STATUS_TEXT = { live: "live", wip: "in build", planned: "queued" };

  function esc(s) {
    return window.TB_esc(s);
  }

  document.body.addEventListener("tb:ready", function () {
    var id = document.body.getAttribute("data-cat");
    var cat = TB.catMap[id];
    if (!cat) return;

    var tools = TB.byCat[id];
    var live = tools.filter(function (t) { return t.status === "live"; });
    var wip = tools.filter(function (t) { return t.status === "wip"; });
    var planned = tools.filter(function (t) { return t.status === "planned"; });

    document.title = cat.name + " tools — DevstackIO Tools";

    /* header — the static HTML already carries it for crawlers */
    var head = document.getElementById("cat-head");
    if (!head.querySelector("h1")) {
      head.innerHTML =
        '<a class="crumb" href="../all-tools.html">&larr; all tools</a>' +
        '<div class="cat-head-row">' +
        '<svg class="cat-head-icon" viewBox="0 0 20 20" aria-hidden="true">' + (TB_ICONS[cat.icon] || "") + "</svg>" +
        "<div><h1>" + esc(cat.name) + "</h1><p>" + esc(cat.blurb) + "</p></div>" +
        "</div>" +
        '<div class="cat-facts">' +
        "<div><b>" + tools.length + "</b><span>tools here</span></div>" +
        "<div><b>" + live.length + "</b><span>live</span></div>" +
        "<div><b>" + wip.length + "</b><span>in build</span></div>" +
        "<div><b>" + planned.length + "</b><span>queued</span></div>" +
        "</div>";
    }

    /* filter + list */
    var list = document.getElementById("tool-list");
    var count;

    function tag(t) {
      var cls = t.status === "live" ? " tag--live" : t.status === "wip" ? " tag--wip" : "";
      return '<span class="tag' + cls + '">' + STATUS_TEXT[t.status] + "</span>";
    }

    function row(t) {
      var inner =
        "<div>" +
        '<div class="tool-name">' + esc(t.name) + "</div>" +
        '<div class="tool-desc">' + esc(t.desc) + "</div>" +
        '<div class="tool-keys">' + t.keys.map(function (k) { return esc(k); }).join(" <i>/</i> ") + "</div>" +
        "</div>" +
        tag(t);

      if (t.status === "live") {
        return (
          '<a class="tool" href="' + t.cat + "/" + t.id + '.html" ' +
          'id="' + esc(t.id) + '" data-tool-id="' + esc(t.id) + '" ' +
          'data-status="live">' + inner + "</a>"
        );
      }
      return '<div class="tool" id="' + esc(t.id) + '" data-tool-id="' + esc(t.id) +
        '" data-status="' + t.status + '">' + inner + "</div>";
    }

    var groups = [
      { label: "Ready to use", status: "live" },
      { label: "Being built now", status: "wip" },
      { label: "Queued", status: "planned" }
    ].filter(function (g) {
      return tools.some(function (t) {
        return t.status === g.status;
      });
    });

    function render(q) {
      q = (q || "").trim().toLowerCase();

      var hits = tools.filter(function (t) {
        if (!q) return true;
        return (
          t.name.toLowerCase().indexOf(q) > -1 ||
          t.desc.toLowerCase().indexOf(q) > -1 ||
          t.keys.join(" ").toLowerCase().indexOf(q) > -1
        );
      });

      count.textContent =
        q ? hits.length + " of " + tools.length + " match" : tools.length + " tools";

      if (!hits.length) {
        list.innerHTML =
          '<div class="tool-empty">Nothing in ' + esc(cat.name.toLowerCase()) +
          ' matches <b>' + esc(q) + "</b>. Clear the filter to see all " + tools.length + ".</div>";
        return;
      }

      list.innerHTML = groups
        .map(function (g) {
          var rows = hits.filter(function (t) {
            return t.status === g.status;
          });
          if (!rows.length) return "";
          return (
            '<div class="tool-group"><h2 class="tool-group-name">' + esc(g.label) +
            " — " + rows.length + "</h2>" + rows.map(row).join("") + "</div>"
          );
        })
        .join("");
    }

    document.getElementById("tool-bar").innerHTML =
      '<div class="tool-filter">' + ICON_SEARCH +
      '<input id="filter" type="search" autocomplete="off" spellcheck="false" ' +
      'placeholder="Filter these ' + tools.length + ' tools" aria-label="Filter tools in this category">' +
      "</div>" +
      /* The count changes with every keystroke, so it is read out as it
         changes: a number that only moves on screen is not an
         announcement. */
      '<span class="dat" id="tool-count" aria-live="polite" aria-atomic="true"></span>';

    count = document.getElementById("tool-count");

    var input = document.getElementById("filter");
    input.addEventListener("input", function () {
      render(input.value);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "f" && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) &&
          window.TB_keysEnabled && window.TB_keysEnabled()) {
        e.preventDefault();
        input.focus();
      }
    });

    if (list.querySelector(".tool-group") && tools.length) {
      count.textContent = tools.length + " tools";
    } else {
      render("");
    }

    /* deep link from search: highlight the tool we came for */
    if (location.hash.length > 1) {
      /* getElementById, not querySelector: a hand-typed hash like "#2" is a
         valid fragment but an invalid selector, and querySelector would throw */
      var target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.classList.add("is-target");
        target.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
        history.replaceState(null, "", location.pathname);
      }
    }
  });
})();