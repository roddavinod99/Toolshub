/* ==========================================================================
   DevstackIO Tools — Case Converter
   Twelve case modes over a whole block of text, with a rule for acronyms
   and for hyphenated words in title case.
   ========================================================================== */

(function () {
  "use strict";

  /* Words that stay lower case inside a title unless they open or close it. */
  var SMALL = {};
  (
    "a an and as at but by en for if in nor of on or per the to v via vs " +
    "a. an. and. as. at. but. by. for. in. of. on. or. the. to. vs."
  )
    .split(" ")
    .forEach(function (w) {
      if (w) SMALL[w] = true;
    });

  var SAMPLES = [
    {
      label: "a headline",
      text: "the quick brown fox jumps over THE lazy dog"
    },
    {
      label: "an identifier",
      text: "userProfileSettingsURL"
    },
    {
      label: "acronyms",
      text: "the HTML5 spec and the W3C say the API returns JSON over HTTP"
    }
  ];

  /* ------------------------------------------------------------- helpers */

  function isLetter(ch) {
    return /[a-zà-öø-ÿ]/i.test(ch);
  }

  /* Split an identifier-ish string into its words: case boundaries, digit
     boundaries and every non alphanumeric run all count as separators. */
  function splitWords(text) {
    var spaced = String(text)
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
      .replace(/([a-zA-Z])([0-9])/g, "$1 $2")
      .replace(/([0-9])([a-zA-Z])/g, "$1 $2");
    var parts = spaced.split(/[^a-zA-Z0-9]+/);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      if (parts[i]) out.push(parts[i]);
    }
    return out;
  }

  function capFirst(w) {
    if (!w) return w;
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }

  /* ---------------------------------------------------------------- modes */

  function upperCase(text) {
    return text.toUpperCase();
  }

  function lowerCase(text) {
    return text.toLowerCase();
  }

  function capPart(w, keepAcronyms, isFirst, isLast) {
    if (!w) return w;
    var lower = w.toLowerCase();
    if (keepAcronyms) {
      var m = /^([A-Z][A-Z0-9]+)(['’]?[a-z]*)$/.exec(w);
      if (m) return m[1] + m[2];
    }
    if (!isFirst && !isLast && SMALL[lower]) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }

  function titleToken(token, keepAcronyms, isFirst, isLast) {
    var parts = token.split("-");
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      out.push(
        capPart(
          parts[i],
          keepAcronyms,
          isFirst && i === 0,
          isLast && i === parts.length - 1
        )
      );
    }
    return out.join("-");
  }

  function titleCase(text, keepAcronyms) {
    var re = /[A-Za-z0-9À-ɏ]+(?:['’][A-Za-z0-9À-ɏ]+)*(?:-[A-Za-z0-9À-ɏ]+(?:['’][A-Za-z0-9À-ɏ]+)*)*/g;
    var hits = [];
    var m;
    while ((m = re.exec(text)) !== null) {
      hits.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
      if (m.index === re.lastIndex) re.lastIndex++;
    }
    var out = "";
    var pos = 0;
    for (var i = 0; i < hits.length; i++) {
      out += text.slice(pos, hits[i].start);
      out += titleToken(
        hits[i].text,
        keepAcronyms,
        i === 0,
        i === hits.length - 1
      );
      pos = hits[i].end;
    }
    return out + text.slice(pos);
  }

  /* Put back the all caps runs from the original, at the same offsets. */
  function restoreAcronyms(original, lowered) {
    var out = lowered;
    var re = /[A-Z]{2,}/g;
    var m;
    while ((m = re.exec(original)) !== null) {
      if (m.index + m[0].length > out.length) continue;
      out =
        out.slice(0, m.index) + m[0] + out.slice(m.index + m[0].length);
    }
    return out;
  }

  function sentenceCase(text, keepAcronyms) {
    var lowered = text.toLowerCase();
    var out = "";
    var cap = true;
    for (var i = 0; i < lowered.length; i++) {
      var ch = lowered.charAt(i);
      if (cap && isLetter(ch)) {
        out += ch.toUpperCase();
        cap = false;
        continue;
      }
      if (/[.!?…]/.test(ch)) {
        var j = i + 1;
        while (j < lowered.length && /[.!?…]/.test(lowered.charAt(j))) j++;
        while (j < lowered.length && /["'”’)\]]/.test(lowered.charAt(j))) j++;
        if (j >= lowered.length || /\s/.test(lowered.charAt(j))) cap = true;
      }
      out += ch;
    }
    return keepAcronyms ? restoreAcronyms(text, out) : out;
  }

  function camelCase(text) {
    var words = splitWords(text);
    var out = [];
    for (var i = 0; i < words.length; i++) {
      var w = words[i].toLowerCase();
      out.push(i === 0 ? w : capFirst(w));
    }
    return out.join("");
  }

  function pascalCase(text) {
    var words = splitWords(text);
    var out = [];
    for (var i = 0; i < words.length; i++) {
      out.push(capFirst(words[i].toLowerCase()));
    }
    return out.join("");
  }

  function snakeCase(text) {
    return splitWords(text)
      .map(function (w) {
        return w.toLowerCase();
      })
      .join("_");
  }

  function kebabCase(text) {
    return splitWords(text)
      .map(function (w) {
        return w.toLowerCase();
      })
      .join("-");
  }

  function constantCase(text) {
    return splitWords(text)
      .map(function (w) {
        return w.toUpperCase();
      })
      .join("_");
  }

  function alternatingCase(text) {
    var s = text.toLowerCase();
    var out = "";
    var up = true;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (isLetter(ch)) {
        out += up ? ch.toUpperCase() : ch;
        up = !up;
      } else {
        out += ch;
      }
    }
    return out;
  }

  function inverseCase(text) {
    var out = "";
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) {
        out += ch.toLowerCase();
      } else if (ch === ch.toLowerCase() && ch !== ch.toUpperCase()) {
        out += ch.toUpperCase();
      } else {
        out += ch;
      }
    }
    return out;
  }

  /* "no case": one continuous lowercase token, spaces and punctuation gone. */
  function noCase(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9À-ɏ]+/g, "");
  }

  var MODES = [
    { id: "upper", label: "UPPER CASE", run: upperCase },
    { id: "lower", label: "lower case", run: lowerCase },
    { id: "title", label: "Title Case", run: titleCase },
    { id: "sentence", label: "Sentence case", run: sentenceCase },
    { id: "camel", label: "camelCase", run: camelCase },
    { id: "pascal", label: "PascalCase", run: pascalCase },
    { id: "snake", label: "snake_case", run: snakeCase },
    { id: "kebab", label: "kebab-case", run: kebabCase },
    { id: "constant", label: "CONSTANT_CASE", run: constantCase },
    { id: "alternating", label: "aLtErNaTiNg", run: alternatingCase },
    { id: "inverse", label: "iNVERSE cASE", run: inverseCase },
    { id: "nocase", label: "no case", run: noCase }
  ];

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="cs-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="cs-in"><span>text</span>' +
      '<b id="cs-count">0 characters</b></label>' +
      '<textarea class="tinp" id="cs-in" rows="10" spellcheck="false" ' +
      'placeholder="Type or paste the text to convert."></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="cs-acronyms"> ' +
      "keep acronyms uppercase</label>" +
      '<p class="hint">Title and sentence case only. NASA stays NASA, ' +
      "otherwise it becomes Nasa.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="cs-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="cs-mode-name" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="btn-row" id="cs-modes" style="margin-top:0"></div>' +
      '<div class="out" id="cs-out" style="margin-top:14px;max-height:440px;overflow:auto"></div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--sm" type="button" id="cs-copy">copy result</button>' +
      '<button class="btn btn--sm" type="button" id="cs-apply">use as source</button>' +
      '<button class="btn btn--sm" type="button" id="cs-download">download</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#cs-in"),
      count: root.querySelector("#cs-count"),
      acronyms: root.querySelector("#cs-acronyms"),
      samples: root.querySelector("#cs-samples"),
      modes: root.querySelector("#cs-modes"),
      modeName: root.querySelector("#cs-mode-name"),
      out: root.querySelector("#cs-out")
    };

    var mode = "title";

    el.modes.innerHTML = MODES.map(function (m) {
      return (
        '<button class="btn btn--sm" type="button" id="cs-mode-' +
        m.id +
        '" data-mode="' +
        m.id +
        '" aria-pressed="false">' +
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
    }

    function paint() {
      var text = el.input.value;
      var m = currentMode();
      var out;
      if (m.id === "title") out = titleCase(text, el.acronyms.checked);
      else if (m.id === "sentence")
        out = sentenceCase(text, el.acronyms.checked);
      else out = m.run(text);
      el.out.textContent = out;
      el.count.textContent = TK.fmt(text.length, 0) + " characters";
      markActive();
    }

    el.input.addEventListener("input", TK.debounce(paint, 80));
    el.acronyms.addEventListener("change", paint);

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

    root.querySelector("#cs-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    root.querySelector("#cs-copy").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, el.out.textContent);
    });

    root.querySelector("#cs-apply").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to apply yet");
      el.input.value = el.out.textContent;
      paint();
      TK.toast("Source replaced");
    });

    root.querySelector("#cs-download").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to download yet");
      TK.download(currentMode().id + ".txt", el.out.textContent, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>Twelve modes over the whole text.</b> Every button applies its " +
    "mode to the entire block, not to the selection, and the result " +
    "refreshes as you type. The identifier modes split on case boundaries " +
    "and on every non alphanumeric run, so " +
    "<code>userProfileSettingsURL</code> becomes " +
    "<code>user_profile_settings_url</code> in snake case and " +
    "<code>userProfileSettingsUrl</code> in camel case.</p>" +
    "<p><b>Title case rules.</b> Short words such as a, an, the, of, and, " +
    "or, in and on stay lower case unless they open or close the title. A " +
    "hyphenated word is treated as two words, so <code>well-known</code> " +
    "becomes <code>Well-Known</code>, and an apostrophe does not break a " +
    "word, so <code>don't</code> becomes <code>Don't</code>. With " +
    "<b>keep acronyms uppercase</b> on, a run of two or more capitals is " +
    "left alone, so NASA, HTML5 and W3C survive title and sentence case " +
    "unchanged.</p>" +
    "<p><b>Privacy.</b> The conversion happens in this tab. Nothing is sent " +
    "anywhere.</p>";

  TK.mount("case", render);
})();
