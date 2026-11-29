/* ==========================================================================
   Devstackio Tools — Random Generator
   Cryptographically random numbers, strings and bytes. The numbers use
   rejection sampling so every value in the range has the same chance, and
   the strings draw from an explicit character set.
   ========================================================================== */

(function () {
  "use strict";

  var MAX_SAFE = 9007199254740991;
  var TWO53 = 9007199254740992;

  var CHARS = {
    lower: "abcdefghijklmnopqrstuvwxyz",
    upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    digits: "0123456789",
    symbols: "!@#$%^&*()-_=+[]{};:,.?/"
  };

  var AMBIGUOUS = "0O1lI|`'\"";

  function randomU32() {
    var a = new Uint32Array(1);
    window.crypto.getRandomValues(a);
    return a[0];
  }

  /* Uniform integer in [lo, hi], inclusive. For ranges that fit in 32 bits
     the draw is rejected above the largest multiple of the range, so the
     modulo cannot favour the low values. Wider ranges use 53 bits built
     from two draws. */
  function randInt(lo, hi) {
    var range = hi - lo + 1;
    if (range <= 1) return lo;

    if (range <= 4294967296) {
      var limit = Math.floor(4294967296 / range) * range;
      var x;
      do {
        x = randomU32();
      } while (x >= limit);
      return lo + (x % range);
    }

    var limit53 = Math.floor(TWO53 / range) * range;
    var y;
    do {
      y = randomU32() * 2097152 + (randomU32() >>> 11);
    } while (y >= limit53);
    return lo + (y % range);
  }

  function safeInt(n) {
    return isFinite(n) && Math.floor(n) === n && Math.abs(n) <= MAX_SAFE;
  }

  function dedupe(s) {
    var seen = {};
    var out = "";
    for (var i = 0; i < s.length; i++) {
      if (!seen[s.charAt(i)]) {
        seen[s.charAt(i)] = true;
        out += s.charAt(i);
      }
    }
    return out;
  }

  function bits(n) {
    if (n <= 1) return 0;
    return Math.log(n) / Math.LN2;
  }

  function wrap(text, width) {
    if (!width || text.length <= width) return text;
    var out = [];
    for (var i = 0; i < text.length; i += width) {
      out.push(text.slice(i, i + width));
    }
    return out.join("\n");
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Settings</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<div class="lbl"><span>mode</span></div>' +
      '<div class="seg" role="group" aria-label="Random output mode">' +
      '<button type="button" id="rnd-mode-number" aria-pressed="true">numbers</button>' +
      '<button type="button" id="rnd-mode-string" aria-pressed="false">strings</button>' +
      '<button type="button" id="rnd-mode-bytes" aria-pressed="false">bytes</button>' +
      "</div>" +
      "</div>" +

      '<div id="rnd-number-panel">' +
      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="rnd-min"><span>minimum</span></label>' +
      '<input class="inp" id="rnd-min" type="number" inputmode="numeric" step="1" value="1">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="rnd-max"><span>maximum</span></label>' +
      '<input class="inp" id="rnd-max" type="number" inputmode="numeric" step="1" value="100">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="rnd-count"><span>how many</span></label>' +
      '<input class="inp" id="rnd-count" type="number" inputmode="numeric" step="1" value="10">' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="rnd-unique" checked> no repeats</label>' +
      '<label class="chk"><input type="checkbox" id="rnd-sort"> sort the result</label>' +
      "</div>" +
      '<div class="samples">' +
      '<button class="chip" type="button" data-rnd-preset="d6">d6</button>' +
      '<button class="chip" type="button" data-rnd-preset="d20">d20</button>' +
      '<button class="chip" type="button" data-rnd-preset="hundred">1 to 100</button>' +
      '<button class="chip" type="button" data-rnd-preset="lottery">lottery 6 of 49</button>' +
      "</div>" +
      "</div>" +

      '<div id="rnd-string-panel" style="display:none">' +
      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="rnd-length"><span>length</span></label>' +
      '<input class="inp" id="rnd-length" type="number" inputmode="numeric" step="1" value="16">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="rnd-strings"><span>how many</span></label>' +
      '<input class="inp" id="rnd-strings" type="number" inputmode="numeric" step="1" value="5">' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>characters</span></div>' +
      '<label class="chk"><input type="checkbox" id="rnd-lower" checked> a to z</label>' +
      '<label class="chk"><input type="checkbox" id="rnd-upper" checked> A to Z</label>' +
      '<label class="chk"><input type="checkbox" id="rnd-digits" checked> 0 to 9</label>' +
      '<label class="chk"><input type="checkbox" id="rnd-symbols"> punctuation</label>' +
      '<label class="chk"><input type="checkbox" id="rnd-ambiguous"> keep look-alikes (0 O 1 l I)</label>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="rnd-custom"><span>extra characters</span></label>' +
      '<input class="inp" id="rnd-custom" type="text" spellcheck="false" autocomplete="off" placeholder="e.g. -_">' +
      "</div>" +
      "</div>" +

      '<div id="rnd-bytes-panel" style="display:none">' +
      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="rnd-byte-count"><span>bytes</span></label>' +
      '<input class="inp" id="rnd-byte-count" type="number" inputmode="numeric" step="1" value="32">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="rnd-byte-format"><span>written as</span></label>' +
      '<select class="sel" id="rnd-byte-format">' +
      '<option value="hex">hex</option>' +
      '<option value="base64">Base64</option>' +
      '<option value="base64url">Base64URL</option>' +
      "</select>" +
      "</div>" +
      "</div>" +
      '<p class="hint">Bytes come straight from the browser CSPRNG. Hex is grouped in pairs, Base64 is wrapped at 64 characters.</p>' +
      "</div>" +

      '<div class="btn-row" style="margin-top:14px">' +
      '<button class="btn btn--primary" type="button" id="rnd-generate">generate</button>' +
      '<button class="btn btn--quiet" type="button" id="rnd-clear">clear</button>' +
      "</div>" +
      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b><span id="rnd-count-out" class="dat">0 values</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" data-tone="bad" id="rnd-error" hidden><span id="rnd-error-text"></span></div>' +
      '<div class="out" id="rnd-output" style="max-height:340px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere">—</div>' +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="rnd-stat-values">—</b><span>values</span></div>' +
      '<div class="stat"><b id="rnd-stat-space">—</b><span>space</span></div>' +
      '<div class="stat"><b id="rnd-stat-bits">—</b><span>bits each</span></div>' +
      '<div class="stat"><b id="rnd-stat-total">—</b><span>total bits</span></div>' +
      "</div>" +
      '<div class="note" id="rnd-note">Every value comes from the browser\'s cryptographic random source. Rejection sampling removes the modulo bias that makes some values slightly more likely than others.</div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="rnd-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="rnd-download">download .txt</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      modeNumber: root.querySelector("#rnd-mode-number"),
      modeString: root.querySelector("#rnd-mode-string"),
      modeBytes: root.querySelector("#rnd-mode-bytes"),
      numberPanel: root.querySelector("#rnd-number-panel"),
      stringPanel: root.querySelector("#rnd-string-panel"),
      bytesPanel: root.querySelector("#rnd-bytes-panel"),
      min: root.querySelector("#rnd-min"),
      max: root.querySelector("#rnd-max"),
      count: root.querySelector("#rnd-count"),
      unique: root.querySelector("#rnd-unique"),
      sort: root.querySelector("#rnd-sort"),
      length: root.querySelector("#rnd-length"),
      strings: root.querySelector("#rnd-strings"),
      lower: root.querySelector("#rnd-lower"),
      upper: root.querySelector("#rnd-upper"),
      digits: root.querySelector("#rnd-digits"),
      symbols: root.querySelector("#rnd-symbols"),
      ambiguous: root.querySelector("#rnd-ambiguous"),
      custom: root.querySelector("#rnd-custom"),
      byteCount: root.querySelector("#rnd-byte-count"),
      byteFormat: root.querySelector("#rnd-byte-format"),
      generate: root.querySelector("#rnd-generate"),
      clear: root.querySelector("#rnd-clear"),
      error: root.querySelector("#rnd-error"),
      errorText: root.querySelector("#rnd-error-text"),
      output: root.querySelector("#rnd-output"),
      countOut: root.querySelector("#rnd-count-out"),
      statValues: root.querySelector("#rnd-stat-values"),
      statSpace: root.querySelector("#rnd-stat-space"),
      statBits: root.querySelector("#rnd-stat-bits"),
      statTotal: root.querySelector("#rnd-stat-total"),
      note: root.querySelector("#rnd-note"),
      copy: root.querySelector("#rnd-copy"),
      download: root.querySelector("#rnd-download")
    };

    var mode = "number";
    var state = { text: "", name: "random-numbers.txt", count: 0 };

    function setMode(next) {
      mode = next;
      el.modeNumber.setAttribute("aria-pressed", next === "number" ? "true" : "false");
      el.modeString.setAttribute("aria-pressed", next === "string" ? "true" : "false");
      el.modeBytes.setAttribute("aria-pressed", next === "bytes" ? "true" : "false");
      el.numberPanel.style.display = next === "number" ? "" : "none";
      el.stringPanel.style.display = next === "string" ? "" : "none";
      el.bytesPanel.style.display = next === "bytes" ? "" : "none";
      clear();
    }

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
      el.output.textContent = "—";
      el.countOut.textContent = "0 values";
      el.statValues.textContent = "—";
      el.statSpace.textContent = "—";
      el.statBits.textContent = "—";
      el.statTotal.textContent = "—";
      state.text = "";
      state.count = 0;
    }

    function clear() {
      el.error.hidden = true;
      el.output.textContent = "—";
      el.countOut.textContent = "0 values";
      el.statValues.textContent = "—";
      el.statSpace.textContent = "—";
      el.statBits.textContent = "—";
      el.statTotal.textContent = "—";
      state.text = "";
      state.count = 0;
      el.note.textContent = "Every value comes from the browser's cryptographic random source. Rejection sampling removes the modulo bias that makes some values slightly more likely than others.";
    }

    function finish(lines, space, bitsEach, note) {
      el.error.hidden = true;
      state.text = lines.join("\n");
      state.count = lines.length;
      el.output.textContent = state.text;
      el.countOut.textContent = lines.length + (lines.length === 1 ? " value" : " values");
      el.statValues.textContent = TK.fmt(lines.length);
      el.statSpace.textContent = TK.fmt(space);
      el.statBits.textContent = TK.fmt(bitsEach, 2);
      el.statTotal.textContent = TK.fmt(bitsEach * lines.length, 2);
      el.note.textContent = note;
    }

    function numbers() {
      var lo = Number(el.min.value);
      var hi = Number(el.max.value);
      var count = Number(el.count.value);
      var unique = el.unique.checked;
      var sorted = el.sort.checked;

      if (el.min.value.trim() === "" || el.max.value.trim() === "") {
        return showError("Enter both a minimum and a maximum.");
      }
      if (!safeInt(lo) || !safeInt(hi)) {
        return showError("Use whole numbers within the safe integer range, up to 9,007,199,254,740,991.");
      }
      if (lo > hi) return showError("The minimum must be less than or equal to the maximum.");
      if (!safeInt(count) || count < 1 || count > 1000) {
        return showError("Ask for between 1 and 1000 values.");
      }

      var range = hi - lo + 1;
      if (range > TWO53) {
        return showError("That range is wider than 2^53 values. Bring the minimum and maximum closer together.");
      }
      if (unique && count > range) {
        return showError("No repeats is impossible: the range only holds " + TK.fmt(range) +
          " value" + (range === 1 ? "" : "s") + ".");
      }

      var values = [];
      var seen = {};
      var guard = 0;
      while (values.length < count) {
        var v = randInt(lo, hi);
        if (!unique) {
          values.push(v);
        } else {
          var key = String(v);
          if (!seen[key]) {
            seen[key] = true;
            values.push(v);
          }
        }
        guard++;
        if (guard > 2000000) return showError("The draw did not finish. Try a smaller count or a wider range.");
      }
      if (sorted) values.sort(function (a, b) { return a - b; });

      var bitsEach = bits(range);
      var note = unique
        ? "Drawn without replacement, so no value appears twice. The total bits count the ordered draw, not just each value on its own."
        : "Each value is an independent uniform draw. Rejection sampling removes the modulo bias that makes some values slightly more likely than others.";
      finish(values.map(String), range, bitsEach, note);
      state.name = "random-numbers.txt";
    }

    function strings() {
      var length = Number(el.length.value);
      var count = Number(el.strings.value);
      if (!safeInt(length) || length < 1 || length > 256) {
        return showError("Choose a length between 1 and 256 characters.");
      }
      if (!safeInt(count) || count < 1 || count > 500) {
        return showError("Ask for between 1 and 500 strings.");
      }

      var chars = "";
      if (el.lower.checked) chars += CHARS.lower;
      if (el.upper.checked) chars += CHARS.upper;
      if (el.digits.checked) chars += CHARS.digits;
      if (el.symbols.checked) chars += CHARS.symbols;
      chars += el.custom.value;
      if (!el.ambiguous.checked) {
        var kept = "";
        for (var i = 0; i < chars.length; i++) {
          if (AMBIGUOUS.indexOf(chars.charAt(i)) === -1) kept += chars.charAt(i);
        }
        chars = kept;
      }
      chars = dedupe(chars);
      if (!chars) return showError("Pick at least one character set.");

      var lines = [];
      for (var n = 0; n < count; n++) {
        var s = "";
        for (var j = 0; j < length; j++) {
          s += chars.charAt(randInt(0, chars.length - 1));
        }
        lines.push(s);
      }
      var bitsEach = length * bits(chars.length);
      finish(
        lines,
        chars.length,
        bitsEach,
        "Each character is drawn independently from " + chars.length + " possible characters. The entropy is " +
          TK.fmt(bitsEach, 1) + " bits per string."
      );
      state.name = "random-strings.txt";
    }

    function bytes() {
      var count = Number(el.byteCount.value);
      var format = el.byteFormat.value;
      if (!safeInt(count) || count < 1 || count > 4096) {
        return showError("Choose between 1 and 4096 bytes.");
      }

      var data = new Uint8Array(count);
      window.crypto.getRandomValues(data);
      var text;
      if (format === "hex") {
        var hex = "";
        for (var i = 0; i < data.length; i++) {
          hex += (data[i] < 16 ? "0" : "") + data[i].toString(16);
        }
        text = wrap(hex, 64);
      } else if (format === "base64") {
        text = wrap(TK.b64(data), 64);
      } else {
        text = wrap(TK.b64url(data), 64);
      }
      var lines = text.split("\n");
      finish(
        lines,
        256,
        8,
        "Every byte is drawn from the browser's cryptographic source. " + count + " bytes carry " + TK.fmt(count * 8) + " bits of entropy."
      );
      state.text = text;
      state.count = count;
      el.countOut.textContent = count + (count === 1 ? " byte" : " bytes");
      el.statValues.textContent = TK.fmt(count);
      el.statTotal.textContent = TK.fmt(count * 8);
      state.name = "random-bytes.txt";
    }

    function generate() {
      if (!window.crypto || !window.crypto.getRandomValues) {
        return showError("This browser does not expose a cryptographic random source.");
      }
      if (mode === "number") numbers();
      else if (mode === "string") strings();
      else bytes();
    }

    el.modeNumber.addEventListener("click", function () { setMode("number"); });
    el.modeString.addEventListener("click", function () { setMode("string"); });
    el.modeBytes.addEventListener("click", function () { setMode("bytes"); });
    el.generate.addEventListener("click", generate);
    el.clear.addEventListener("click", clear);

    TK.$$("[data-rnd-preset]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var p = btn.getAttribute("data-rnd-preset");
        if (p === "d6") {
          el.min.value = "1"; el.max.value = "6"; el.count.value = "10";
          el.unique.checked = false; el.sort.checked = false;
        } else if (p === "d20") {
          el.min.value = "1"; el.max.value = "20"; el.count.value = "10";
          el.unique.checked = false; el.sort.checked = false;
        } else if (p === "hundred") {
          el.min.value = "1"; el.max.value = "100"; el.count.value = "10";
          el.unique.checked = true; el.sort.checked = true;
        } else {
          el.min.value = "1"; el.max.value = "49"; el.count.value = "6";
          el.unique.checked = true; el.sort.checked = true;
        }
        generate();
      });
    });

    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, state.text);
    });

    el.download.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to download yet");
      TK.download(state.name, state.text + "\n", "text/plain");
    });

    el.note.textContent = "Every value comes from the browser's cryptographic random source. Rejection sampling removes the modulo bias that makes some values slightly more likely than others.";
    generate();
  }

  render.about =
    "<p><b>Where the randomness comes from.</b> The tool calls " +
    "<code>crypto.getRandomValues</code>, the browser's cryptographic random " +
    "source, rather than <code>Math.random</code>. Numbers are drawn with " +
    "rejection sampling: a draw above the largest multiple of the range is " +
    "discarded, so the modulo cannot make the low values slightly more likely. " +
    "Wider ranges are built from two 32 bit draws into a 53 bit integer.</p>" +
    "<p><b>Strings and bytes.</b> A string is drawn one character at a time " +
    "from the selected set, so every position is independent. Bytes are read " +
    "straight from the same cryptographic source and shown as hex, Base64 or " +
    "Base64URL. The entropy figures are the mathematical maximum for the " +
    "chosen space; they do not claim that a short string is a strong password.</p>" +
    "<p><b>Privacy.</b> The values are generated in this tab and never sent " +
    "anywhere. Nothing is stored, so closing the page discards them.</p>";

  TK.mount("random", render);
})();
