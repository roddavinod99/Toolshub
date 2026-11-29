/* ==========================================================================
   Devstackio Tools — Find & Replace
   Literal or regular-expression search with the replacement semantics from
   JavaScript's String.prototype.replace. The MDN reference is the source for
   $&, $1, $<name>, $`, $' and $$ in regex mode.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLE =
    "The color of the color swatch is color-coded.\n" +
    "Color theory uses colour, but this line still says color.\n" +
    "A category is not a cat, even when the word cat appears.";

  function escapeRegex(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function lineAt(text, index) {
    var line = 1;
    for (var i = 0; i < index && i < text.length; i++) {
      if (text.charAt(i) === "\n") line++;
    }
    return line;
  }

  function short(s, max) {
    s = String(s);
    if (s.length <= max) return s;
    return s.slice(0, max - 1) + "…";
  }

  function flagsFor(global, ignoreCase, multiline, dotall) {
    return (global ? "g" : "") + (ignoreCase ? "i" : "") +
      (multiline ? "m" : "") + (dotall ? "s" : "");
  }

  function collectMatches(text, re) {
    var out = [];
    var m;
    if (!re.global) {
      m = re.exec(text);
      return m ? [m] : [];
    }
    re.lastIndex = 0;
    while ((m = re.exec(text)) && out.length < 100000) {
      out.push(m);
      if (m[0] === "") re.lastIndex++;
    }
    return out;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Find and replace</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="fr-text"><span>text</span></label>' +
      '<textarea class="tinp" id="fr-text" rows="9" spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="fr-find"><span>find</span></label>' +
      '<input class="inp" id="fr-find" type="text" value="color" spellcheck="false">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="fr-replace"><span>replace with</span></label>' +
      '<input class="inp" id="fr-replace" type="text" value="colour" spellcheck="false">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fr-mode"><span>find using</span></label>' +
      '<select class="sel" id="fr-mode">' +
      '<option value="literal">literal text</option>' +
      '<option value="regex">regular expression</option>' +
      "</select>" +
      '<p class="hint">In regular-expression mode, $1, $&amp;, $&lt;name&gt; and $$ follow JavaScript replacement rules.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="fr-case" checked> match case</label>' +
      '<label class="chk"><input type="checkbox" id="fr-word"> whole words only</label>' +
      '<label class="chk"><input type="checkbox" id="fr-all" checked> replace every match</label>' +
      '<label class="chk"><input type="checkbox" id="fr-multi" disabled> multiline (^ and $ match each line)</label>' +
      '<label class="chk"><input type="checkbox" id="fr-dotall" disabled> dot matches newlines</label>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="fr-samples">' +
      '<button type="button" data-f="color" data-r="colour" data-m="literal" data-c="1" data-w="0" data-a="1" data-t="' + TK.esc(SAMPLE) + '">literal colour</button>' +
      '<button type="button" data-f="(\\d{4})-(\\d{2})-(\\d{2})" data-r="$3/$2/$1" data-m="regex" data-c="1" data-w="0" data-a="1" data-t="2026-10-23&#10;1999-12-31">date groups</button>' +
      '<button type="button" data-f="cat" data-r="dog" data-m="literal" data-c="1" data-w="1" data-a="1" data-t="' + TK.esc(SAMPLE) + '">whole words</button>' +
      '<button type="button" data-f="color" data-r="colour" data-m="literal" data-c="0" data-w="0" data-a="0" data-t="' + TK.esc(SAMPLE) + '">first only, any case</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b>' +
      '<span class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="fr-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="fr-download">download</button>' +
      "</span>" +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="fr-count-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>matches</span><b id="fr-match-stat">—</b></div>' +
      '<div class="stat"><span>characters before</span><b id="fr-before">—</b></div>' +
      '<div class="stat"><span>characters after</span><b id="fr-after">—</b></div>' +
      '<div class="stat"><span>mode</span><b id="fr-mode-stat">—</b></div>' +
      "</div>" +
      '<div class="field" id="fr-error" hidden>' +
      '<div class="callout" data-tone="bad" id="fr-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="fr-out"><span>replaced text</span></label>' +
      '<textarea class="tinp" id="fr-out" rows="9" readonly spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>matches</span><b id="fr-table-note"></b></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th class="num">#</th><th class="num">line</th><th>match</th><th>replacement</th>' +
      '</tr></thead><tbody id="fr-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>pattern</span></div>' +
      '<div class="out" id="fr-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      text: root.querySelector("#fr-text"),
      find: root.querySelector("#fr-find"),
      replace: root.querySelector("#fr-replace"),
      mode: root.querySelector("#fr-mode"),
      caseSensitive: root.querySelector("#fr-case"),
      word: root.querySelector("#fr-word"),
      all: root.querySelector("#fr-all"),
      multi: root.querySelector("#fr-multi"),
      dotall: root.querySelector("#fr-dotall"),
      samples: root.querySelector("#fr-samples"),
      countOut: root.querySelector("#fr-count-out"),
      matchStat: root.querySelector("#fr-match-stat"),
      before: root.querySelector("#fr-before"),
      after: root.querySelector("#fr-after"),
      modeStat: root.querySelector("#fr-mode-stat"),
      error: root.querySelector("#fr-error"),
      errorText: root.querySelector("#fr-error-text"),
      out: root.querySelector("#fr-out"),
      tableNote: root.querySelector("#fr-table-note"),
      rows: root.querySelector("#fr-rows"),
      detail: root.querySelector("#fr-detail"),
      copy: root.querySelector("#fr-copy"),
      download: root.querySelector("#fr-download")
    };

    var last = null;

    el.text.value = SAMPLE;

    function syncFlags() {
      var regex = el.mode.value === "regex";
      el.multi.disabled = !regex;
      el.dotall.disabled = !regex;
      if (!regex) {
        el.multi.checked = false;
        el.dotall.checked = false;
      }
    }

    function fail(msg) {
      el.countOut.textContent = "—";
      el.matchStat.textContent = "—";
      el.before.textContent = "—";
      el.after.textContent = "—";
      el.modeStat.textContent = "—";
      el.out.value = "";
      el.rows.innerHTML = "";
      el.tableNote.textContent = "";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var text = el.text.value;
      var find = el.find.value;
      var replacement = el.replace.value;
      var mode = el.mode.value;
      var ignoreCase = !el.caseSensitive.checked;
      var whole = el.word.checked;
      var all = el.all.checked;

      syncFlags();

      if (!find.length) {
        fail("Enter something to find. An empty pattern would match at every position.");
        return;
      }

      var source;
      if (mode === "literal") {
        source = escapeRegex(find);
      } else {
        source = find;
      }
      if (whole) source = "\\b(?:" + source + ")\\b";

      var flags = flagsFor(all, ignoreCase, el.multi.checked, el.dotall.checked);
      var re;
      try {
        re = new RegExp(source, flags);
      } catch (e) {
        fail("Invalid regular expression: " + e.message);
        return;
      }

      var matches = collectMatches(text, new RegExp(source, flags));

      var output;
      try {
        if (mode === "literal") {
          output = text.replace(re, function () { return replacement; });
        } else {
          output = text.replace(re, replacement);
        }
      } catch (e2) {
        fail("The replacement could not be applied: " + e2.message);
        return;
      }

      var shown = matches.slice(0, 50);
      var rows = shown.map(function (m, i) {
        var idx = m.index == null ? 0 : m.index;
        var value = m[0] == null ? "" : m[0];
        return "<tr><td class=\"num\">" + (i + 1) + "</td><td class=\"num\">" +
          lineAt(text, idx) + "</td><td><code>" +
          (value === "" ? "<span class=\"faint\">empty match</span>" : TK.esc(short(value, 80))) +
          "</code></td><td><code>" + TK.esc(short(replacement, 80)) + "</code></td></tr>";
      });

      if (!rows.length) {
        rows.push('<tr><td colspan="4" class="faint">No matches.</td></tr>');
      }
      el.rows.innerHTML = rows.join("");
      el.tableNote.textContent = matches.length > 50
        ? "showing the first 50 of " + matches.length
        : "";

      el.error.hidden = true;
      el.countOut.textContent = matches.length + (matches.length === 1 ? " match" : " matches");
      el.matchStat.textContent = String(matches.length);
      el.before.textContent = String(text.length);
      el.after.textContent = String(output.length);
      el.modeStat.textContent = mode === "regex" ? "regex" : "literal";
      el.out.value = output;

      var flagText = flags || "(no flags)";
      el.detail.textContent =
        "pattern: /" + source + "/" + flagText +
        "\nreplacement: " + (mode === "regex" ? replacement : replacement + " (literal, $ has no special meaning)") +
        "\nmatches: " + matches.length +
        "\nfirst match: " + (matches.length
          ? "line " + lineAt(text, matches[0].index == null ? 0 : matches[0].index)
          : "none") +
        "\nreplace uses JavaScript String.prototype.replace semantics";

      last = {
        output: output,
        find: find,
        replacement: replacement,
        mode: mode,
        matches: matches.length,
        source: source,
        flags: flagText
      };
    }

    ["#fr-text", "#fr-find", "#fr-replace"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 140));
    });
    ["#fr-mode", "#fr-case", "#fr-word", "#fr-all", "#fr-multi", "#fr-dotall"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "change", paint);
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-f]");
      if (!btn) return;
      el.text.value = btn.getAttribute("data-t");
      el.find.value = btn.getAttribute("data-f");
      el.replace.value = btn.getAttribute("data-r");
      el.mode.value = btn.getAttribute("data-m");
      el.caseSensitive.checked = btn.getAttribute("data-c") === "1";
      el.word.checked = btn.getAttribute("data-w") === "1";
      el.all.checked = btn.getAttribute("data-a") === "1";
      syncFlags();
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      if (!last.output.length) return TK.toast("The result is empty");
      TK.copy(last.output).then(
        function () { TK.toast("Replaced text copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    el.download.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to download yet");
      TK.download("find-replace.txt", last.output, "text/plain;charset=utf-8");
      TK.toast("Download started");
    });

    syncFlags();
    paint();
  }

  render.about =
    "<p><b>Literal or regular expression.</b> Literal mode treats every " +
    "character in the find box as text, including dots, brackets and dollar " +
    "signs. Regex mode compiles the find box as a JavaScript regular " +
    "expression. Whole-word mode wraps the pattern in word boundaries, case " +
    "insensitivity adds the i flag, and the multiline and dot-all switches " +
    "add m and s.</p>" +
    "<p><b>The replacement is not plain text in regex mode.</b> It follows " +
    "String.prototype.replace: $&amp; is the whole match, $1 is a capture " +
    "group, $&lt;name&gt; is a named group, $` is the text before the match, " +
    "$' is the text after it, and $$ is a literal dollar sign. In literal " +
    "mode the replacement is inserted exactly as typed, so a dollar sign " +
    "stays a dollar sign.</p>" +
    "<p><b>Privacy.</b> The text stays in this page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("find-replace", render);
})();
