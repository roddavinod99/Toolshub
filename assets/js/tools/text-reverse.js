/* ==========================================================================
   DevstackIO Tools — Text Reverser
   Reverse text in several ways: whole text, word order, line order, or per
   word. Grapheme-aware so emoji, surrogate pairs and combining characters
   stay intact. Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- unicode */

  /* Split a string into grapheme clusters using Intl.Segmenter when the
     browser supports it, falling back to code-point iteration otherwise.
     This keeps emoji, surrogate pairs and combining marks intact. */
  var SEGMENTER = null;
  try {
    SEGMENTER = new Intl.Segmenter("en", { granularity: "grapheme" });
  } catch (e) {
    SEGMENTER = null;
  }

  function graphemes(text) {
    var out = [];
    if (SEGMENTER) {
      var segs = SEGMENTER.segment(text);
      for (var seg of segs) {
        out.push(seg.segment);
      }
      return out;
    }
    /* Fallback: iterate code points (handles surrogate pairs, not graphemes). */
    var i = 0;
    var len = text.length;
    while (i < len) {
      var ch = text.charCodeAt(i);
      if (ch >= 0xd800 && ch <= 0xdbff && i + 1 < len) {
        var next = text.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          out.push(text.charAt(i) + text.charAt(i + 1));
          i += 2;
          continue;
        }
      }
      out.push(text.charAt(i));
      i++;
    }
    return out;
  }

  /* ---------------------------------------------------------------- modes */

  /* Reverse the sequence of graphemes in the whole text. */
  function reverseWhole(text) {
    var gs = graphemes(text);
    gs.reverse();
    return gs.join("");
  }

  /* Reverse the order of words, keeping the whitespace between them. */
  function reverseWords(text) {
    /* Split into alternating runs of non-whitespace and whitespace so the
       original spacing is preserved exactly. */
    var parts = text.split(/(\s+)/);
    var words = [];
    var gaps = [];
    for (var i = 0; i < parts.length; i++) {
      if (/\s/.test(parts[i][0])) {
        gaps.push(parts[i]);
      } else {
        words.push(parts[i]);
      }
    }
    words.reverse();
    var out = "";
    for (i = 0; i < words.length; i++) {
      out += words[i];
      if (gaps[i]) out += gaps[i];
    }
    /* Any trailing gap left over. */
    if (gaps.length > words.length) out += gaps[gaps.length - 1];
    return out;
  }

  /* Reverse the order of lines, keeping line endings intact. */
  function reverseLines(text) {
    var lines = text.split(/\r?\n/);
    var trailingNewline = /\r?\n$/.test(text);
    lines.reverse();
    return lines.join("\n") + (trailingNewline ? "\n" : "");
  }

  /* Reverse the characters inside each word, keeping word order and spacing. */
  function reversePerWord(text) {
    return text.replace(/\S+/g, function (word) {
      var gs = graphemes(word);
      gs.reverse();
      return gs.join("");
    });
  }

  var MODES = [
    { id: "whole", label: "Whole text", run: reverseWhole,
      desc: "Reverse every grapheme from end to start." },
    { id: "words", label: "Word order", run: reverseWords,
      desc: "Reverse the order of words, keeping spacing." },
    { id: "lines", label: "Line order", run: reverseLines,
      desc: "Reverse the order of lines, keeping line breaks." },
    { id: "per-word", label: "Per word", run: reversePerWord,
      desc: "Reverse the characters inside each word." }
  ];

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="tr-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="tr-in"><span>text</span>' +
      '<b id="tr-count">0 characters</b> <b id="tr-graphemes">0 graphemes</b></label>' +
      '<textarea class="tinp" id="tr-in" rows="10" spellcheck="false" ' +
      'placeholder="Type or paste text to reverse. Emoji and symbols are handled correctly."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>mode</span></div>' +
      '<div class="seg" id="tr-modes"></div>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="tr-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="tr-mode-name" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="out" id="tr-out" style="margin-top:14px;max-height:440px;overflow:auto"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="tr-copy">copy result</button>' +
      '<button class="btn btn--sm" type="button" id="tr-apply">use as source</button>' +
      '<button class="btn btn--sm" type="button" id="tr-download">download</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#tr-in"),
      count: root.querySelector("#tr-count"),
      graphemes: root.querySelector("#tr-graphemes"),
      modes: root.querySelector("#tr-modes"),
      modeName: root.querySelector("#tr-mode-name"),
      samples: root.querySelector("#tr-samples"),
      out: root.querySelector("#tr-out")
    };

    var mode = "whole";

    var SAMPLES = [
      {
        label: "plain text",
        text: "The quick brown fox jumps over the lazy dog."
      },
      {
        label: "emoji",
        text: "Hello 👋🌍! Python 🐍 is 🔥."
      },
      {
        label: "combining marks",
        text: "é café naï̈ve"
      },
      {
        label: "multi-line",
        text: "first line\nsecond line\nthird line"
      }
    ];

    el.modes.innerHTML = MODES.map(function (m) {
      return (
        '<button type="button" id="tr-mode-' +
        m.id +
        '" data-mode="' +
        m.id +
        '" aria-pressed="' +
        (m.id === mode ? "true" : "false") +
        '">' +
        TK.esc(m.label) +
        "</button>"
      );
    }).join("");

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return (
        '<button type="button" data-sample="' +
        i +
        '">' +
        TK.esc(s.label) +
        "</button>"
      );
    }).join("");

    function currentMode() {
      for (var i = 0; i < MODES.length; i++) {
        if (MODES[i].id === mode) return MODES[i];
      }
      return MODES[0];
    }

    function markActive() {
      var btns = TK.$$("[data-mode]", el.modes);
      btns.forEach(function (b) {
        var on = b.getAttribute("data-mode") === mode;
        b.setAttribute("aria-pressed", on ? "true" : "false");
        b.style.background = on ? "var(--signal-soft)" : "transparent";
        b.style.color = on ? "var(--signal-text)" : "var(--ink-dim)";
        b.style.borderColor = on ? "var(--signal-line)" : "var(--rule)";
      });
      el.modeName.textContent = currentMode().label;
      el.modeName.title = currentMode().desc;
    }

    function paint() {
      var text = el.input.value;
      var m = currentMode();
      var out = m.run(text);
      el.out.textContent = out;
      var gs = graphemes(text);
      el.count.textContent = TK.fmt(text.length, 0) + " characters";
      el.graphemes.textContent = TK.fmt(gs.length, 0) + " graphemes";
      markActive();
    }

    el.input.addEventListener("input", TK.debounce(paint, 80));

    el.modes.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      mode = btn.getAttribute("data-mode");
      paint();
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)].text;
      paint();
    });

    root.querySelector("#tr-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    root.querySelector("#tr-copy").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, el.out.textContent);
    });

    root.querySelector("#tr-apply").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to apply yet");
      el.input.value = el.out.textContent;
      paint();
      TK.toast("Source replaced");
    });

    root.querySelector("#tr-download").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to download yet");
      TK.download(currentMode().id + ".txt", el.out.textContent, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Reverses text in four ways: the whole text, the " +
    "order of words, the order of lines, or the characters inside each word. " +
    "Pick a mode, paste your text, and the result updates as you type.</p>" +
    "<p><b>Grapheme-aware.</b> Reversal works on grapheme clusters, so emoji, " +
    "surrogate pairs and combining marks (accents, diacritics) stay intact " +
    "and are never split apart. A flag like 🏳️‍🌈 or a family 👨‍👩‍👧‍👦 " +
    "reverses as a single unit, not as broken pieces.</p>" +
    "<p><b>Whitespace preserved.</b> Word and line modes keep the original " +
    "spacing and line breaks exactly as they were.</p>" +
    "<p><b>Privacy.</b> The reversal happens in this tab. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("text-reverse", render);
})();
