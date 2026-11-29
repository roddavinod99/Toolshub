/* ==========================================================================
   Devstackio Tools — Whitespace Cleaner
   A visible, ordered clean-up: line endings, invisible marks, tabs, line
   trimming, runs of spaces and blank lines. Unicode spaces are handled with
   the same character classes the JavaScript engine uses for \s, but the
   zero-width joiners are opt-in because they are meaningful in emoji.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLE =
    "  The   quick\tbrown fox  \n\n" +
    "  jumps over  the lazy dog.  \n" +
    "\u200B\u00A0\n" +
    "\tA tabbed line with   extra spaces.\t\n";

  var SAMPLES = {
    messy: SAMPLE,
    blanks: "first line\n\n\n\nsecond line\n\nthird line\n\n",
    invisible: "visible\u200Btext\u200E with\u00A0a soft\u00ADhyphen and a BOM\uFEFF.\n",
    code: "function demo() {\n\tif (ok) {\n\t\treturn 1;\n\t}\n}\n"
  };

  var HORIZONTAL = /[ \u00A0\u1680\u2000-\u200A\u202F\u205F\u3000\t]+/g;
  var INVISIBLE = /[\u00AD\u180E\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g;
  var JOINERS = /[\u200C\u200D]/g;

  function countMatches(text, re) {
    var m = text.match(re);
    return m ? m.length : 0;
  }

  function lineCount(text) {
    if (!text.length) return 0;
    return text.split("\n").length;
  }

  function blankCount(text) {
    if (!text.length) return 0;
    var lines = text.split("\n");
    var n = 0;
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].replace(/^\s+|\s+$/g, "").length === 0) n++;
    }
    return n;
  }

  function runCount(text) {
    return countMatches(text, /[ ]{2,}/g);
  }

  function spaces(n) {
    var s = "";
    for (var i = 0; i < n; i++) s += " ";
    return s;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Text to clean</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ws-input"><span>input</span></label>' +
      '<textarea class="tinp" id="ws-input" rows="11" spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="ws-crlf" checked> normalise line endings to LF</label>' +
      '<label class="chk"><input type="checkbox" id="ws-invisible" checked> strip zero-width spaces and bidi marks</label>' +
      '<label class="chk"><input type="checkbox" id="ws-joiners"> also strip zero-width joiners (can break emoji)</label>' +
      '<label class="chk"><input type="checkbox" id="ws-trim" checked> trim spaces from the start and end of each line</label>' +
      '<label class="chk"><input type="checkbox" id="ws-collapse" checked> collapse runs of spaces to one space</label>' +
      '<label class="chk"><input type="checkbox" id="ws-tabs" checked> convert tabs to spaces</label>' +
      '<label class="chk"><input type="checkbox" id="ws-blank" checked> remove blank lines</label>' +
      '<label class="chk"><input type="checkbox" id="ws-join"> join lines into one paragraph</label>' +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="ws-tabwidth"><span>tab width</span></label>' +
      '<input class="inp" id="ws-tabwidth" type="number" inputmode="numeric" step="1" min="0" max="16" value="2">' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="ws-trimdoc"><span>document</span></label>' +
      '<label class="chk"><input type="checkbox" id="ws-trimdoc" checked> trim the very start and end</label>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="ws-samples">' +
      '<button type="button" data-s="messy">messy prose</button>' +
      '<button type="button" data-s="blanks">blank lines</button>' +
      '<button type="button" data-s="invisible">invisible marks</button>' +
      '<button type="button" data-s="code">indented code</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Clean text</b>' +
      '<span class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ws-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ws-download">download</button>' +
      "</span>" +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="out out--big" id="ws-removed-out">—</div>' +
      '<div class="statgrid" style="margin-top:12px">' +
      '<div class="stat stat--sig"><span>characters after</span><b id="ws-after-stat">—</b></div>' +
      '<div class="stat"><span>lines after</span><b id="ws-lines-stat">—</b></div>' +
      '<div class="stat"><span>invisible removed</span><b id="ws-invisible-stat">—</b></div>' +
      '<div class="stat"><span>blank lines removed</span><b id="ws-blank-stat">—</b></div>' +
      "</div>" +
      '<div class="field" id="ws-error" hidden>' +
      '<div class="callout" data-tone="bad" id="ws-error-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ws-out"><span>result</span></label>' +
      '<textarea class="tinp" id="ws-out" rows="11" readonly spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>what changed</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>measure</th><th class="num">before</th><th class="num">after</th>' +
      '</tr></thead><tbody id="ws-rows"></tbody></table></div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>working</span></div>' +
      '<div class="out" id="ws-detail">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#ws-input"),
      crlf: root.querySelector("#ws-crlf"),
      invisible: root.querySelector("#ws-invisible"),
      joiners: root.querySelector("#ws-joiners"),
      trim: root.querySelector("#ws-trim"),
      collapse: root.querySelector("#ws-collapse"),
      tabs: root.querySelector("#ws-tabs"),
      blank: root.querySelector("#ws-blank"),
      join: root.querySelector("#ws-join"),
      tabWidth: root.querySelector("#ws-tabwidth"),
      trimDoc: root.querySelector("#ws-trimdoc"),
      samples: root.querySelector("#ws-samples"),
      removedOut: root.querySelector("#ws-removed-out"),
      afterStat: root.querySelector("#ws-after-stat"),
      linesStat: root.querySelector("#ws-lines-stat"),
      invisibleStat: root.querySelector("#ws-invisible-stat"),
      blankStat: root.querySelector("#ws-blank-stat"),
      error: root.querySelector("#ws-error"),
      errorText: root.querySelector("#ws-error-text"),
      out: root.querySelector("#ws-out"),
      rows: root.querySelector("#ws-rows"),
      detail: root.querySelector("#ws-detail"),
      copy: root.querySelector("#ws-copy"),
      download: root.querySelector("#ws-download")
    };

    var last = null;

    el.input.value = SAMPLE;

    function fail(msg) {
      el.removedOut.textContent = "—";
      el.afterStat.textContent = "—";
      el.linesStat.textContent = "—";
      el.invisibleStat.textContent = "—";
      el.blankStat.textContent = "—";
      el.out.value = "";
      el.rows.innerHTML = "";
      el.detail.textContent = "—";
      el.error.hidden = false;
      el.errorText.textContent = msg;
      last = null;
    }

    function paint() {
      var source = el.input.value;
      var tabWidth = TK.num(el.tabWidth.value, NaN);

      if (el.tabs.checked && (!isFinite(tabWidth) || tabWidth < 0 || tabWidth > 16 || Math.floor(tabWidth) !== tabWidth)) {
        fail("Tab width must be a whole number from 0 to 16.");
        return;
      }

      var beforeLines = lineCount(source);
      var beforeBlank = blankCount(source);
      var beforeTabs = countMatches(source, /\t/g);
      var beforeRuns = runCount(source);
      var beforeInvisible = countMatches(source, INVISIBLE) + countMatches(source, JOINERS);
      var beforeChars = source.length;

      var text = source;
      var steps = [];
      var removedBlankCount = 0;

      if (el.crlf.checked) {
        var oldLen = text.length;
        text = text.replace(/\r\n?/g, "\n");
        steps.push("normalise line endings" + (oldLen !== text.length ? " (removed " + (oldLen - text.length) + " CR)" : ""));
      }

      var removedInvisible = 0;
      if (el.invisible.checked) {
        var beforeStrip = text.length;
        text = text.replace(INVISIBLE, "");
        if (el.joiners.checked) text = text.replace(JOINERS, "");
        removedInvisible = beforeStrip - text.length;
        steps.push("strip " + removedInvisible + " invisible mark" + (removedInvisible === 1 ? "" : "s"));
      }

      if (el.tabs.checked) {
        var pad = spaces(tabWidth);
        text = text.replace(/\t/g, pad);
        steps.push("convert " + beforeTabs + " tab" + (beforeTabs === 1 ? "" : "s") + " to " + tabWidth + " space" + (tabWidth === 1 ? "" : "s"));
      }

      if (el.trim.checked) {
        text = text.split("\n").map(function (line) {
          return line.replace(/^\s+|\s+$/g, "");
        }).join("\n");
        steps.push("trim each line");
      }

      if (el.collapse.checked) {
        var beforeCollapse = text;
        text = text.replace(HORIZONTAL, " ");
        steps.push("collapse runs of spaces" + (beforeCollapse !== text ? "" : " (none found)"));
      }

      if (el.blank.checked) {
        var beforeBlankClean = text;
        text = text.split("\n").filter(function (line) {
          return line.replace(/^\s+|\s+$/g, "").length > 0;
        }).join("\n");
        var removedBlank = blankCount(beforeBlankClean) - blankCount(text);
        removedBlankCount = Math.max(0, removedBlank);
        steps.push("remove " + removedBlankCount + " blank line" + (removedBlankCount === 1 ? "" : "s"));
      }

      if (el.join.checked) {
        text = text.split("\n").join(" ");
        if (el.collapse.checked) text = text.replace(HORIZONTAL, " ");
        steps.push("join lines into one paragraph");
      }

      if (el.trimDoc.checked) {
        text = text.replace(/^\s+|\s+$/g, "");
        steps.push("trim the document");
      }

      var afterLines = lineCount(text);
      var afterBlank = blankCount(text);
      var afterRuns = runCount(text);
      var afterChars = text.length;
      var afterInvisible = countMatches(text, INVISIBLE) +
        (el.joiners.checked ? 0 : countMatches(text, JOINERS));
      var delta = beforeChars - afterChars;

      el.error.hidden = true;
      el.removedOut.textContent = delta === 0
        ? "No characters removed"
        : delta > 0
          ? delta + (delta === 1 ? " character removed" : " characters removed")
          : Math.abs(delta) + (Math.abs(delta) === 1 ? " character added" : " characters added");
      el.afterStat.textContent = String(afterChars);
      el.linesStat.textContent = String(afterLines);
      el.invisibleStat.textContent = String(removedInvisible);
      el.blankStat.textContent = String(removedBlankCount);

      el.rows.innerHTML = [
        ["characters", beforeChars, afterChars],
        ["lines", beforeLines, afterLines],
        ["blank lines", beforeBlank, afterBlank],
        ["tab characters", beforeTabs, countMatches(text, /\t/g)],
        ["runs of 2+ spaces", beforeRuns, afterRuns],
        ["invisible marks", beforeInvisible, afterInvisible]
      ].map(function (row) {
        return "<tr><td>" + row[0] + '</td><td class="num">' + TK.fmt(row[1], 0) +
          '</td><td class="num">' + TK.fmt(row[2], 0) + "</td></tr>";
      }).join("");

      el.detail.textContent =
        "steps, in order:\n" + steps.map(function (s, i) {
          return "  " + (i + 1) + ". " + s;
        }).join("\n") +
        "\ncharacters: " + beforeChars + " -> " + afterChars +
        "\nlines: " + beforeLines + " -> " + afterLines +
        "\nzero-width joiners are " + (el.joiners.checked ? "removed" : "kept") +
        " because they join emoji and script glyphs";

      el.out.value = text;
      last = { output: text, steps: steps };
    }

    ["#ws-input", "#ws-tabwidth"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "input", TK.debounce(paint, 140));
    });
    ["#ws-crlf", "#ws-invisible", "#ws-joiners", "#ws-trim", "#ws-collapse",
      "#ws-tabs", "#ws-blank", "#ws-join", "#ws-trimdoc"].forEach(function (sel) {
      TK.on(root.querySelector(sel), "change", paint);
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-s]");
      if (!btn) return;
      var key = btn.getAttribute("data-s");
      if (!SAMPLES[key]) return;
      el.input.value = SAMPLES[key];
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      if (!last.output.length) return TK.toast("The result is empty");
      TK.copy(last.output).then(
        function () { TK.toast("Clean text copied"); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    el.download.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to download yet");
      TK.download("clean-text.txt", last.output, "text/plain;charset=utf-8");
      TK.toast("Download started");
    });

    paint();
  }

  render.about =
    "<p><b>It changes the text in a fixed order.</b> Line endings are " +
    "normalised first, then invisible marks are removed, tabs become spaces, " +
    "each line is trimmed, runs of spaces collapse, blank lines are removed, " +
    "and the whole document is trimmed. The table shows what each measure " +
    "was before and after, so a clean-up is not a mystery.</p>" +
    "<p><b>Joiners are opt-in.</b> A zero-width joiner between two emoji " +
    "holds them together, and a zero-width non-joiner changes how some " +
    "scripts render. They are invisible but not noise, so the default keeps " +
    "them. Zero-width spaces, bidi controls, soft hyphens and a byte-order " +
    "mark are removed by default.</p>" +
    "<p><b>Indentation.</b> Collapsing spaces will flatten code indentation. " +
    "Turn off collapse, or use the code sample, when the shape of the lines " +
    "matters.</p>" +
    "<p><b>Privacy.</b> The text stays in this page. Nothing is uploaded or " +
    "stored.</p>";

  TK.mount("whitespace", render);
})();
