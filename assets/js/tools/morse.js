/* ==========================================================================
   Devstackio Tools — Morse code translator
   Encode text to International Morse, decode it back, and play it through
   the Web Audio API at the correct dot and dash timings.
   ========================================================================== */

(function () {
  "use strict";

  /* The table is an ordered list so that decoding has a sensible choice when
     several characters share a code: the plain ASCII one comes first. */
  var TABLE = [
    ["A", ".-"], ["B", "-..."], ["C", "-.-."], ["D", "-.."], ["E", "."],
    ["F", "..-."], ["G", "--."], ["H", "...."], ["I", ".."], ["J", ".---"],
    ["K", "-.-"], ["L", ".-.."], ["M", "--"], ["N", "-."], ["O", "---"],
    ["P", ".--."], ["Q", "--.-"], ["R", ".-."], ["S", "..."], ["T", "-"],
    ["U", "..-"], ["V", "...-"], ["W", ".--"], ["X", "-..-"], ["Y", "-.--"],
    ["Z", "--.."],

    ["0", "-----"], ["1", ".----"], ["2", "..---"], ["3", "...--"], ["4", "....-"],
    ["5", "....."], ["6", "-...."], ["7", "--..."], ["8", "---.."], ["9", "----."],

    [".", ".-.-.-"], [",", "--..--"], ["?", "..--.."], ["'", ".----."],
    ["!", "-.-.--"], ["/", "-..-."], ["(", "-.--."], [")", "-.--.-"],
    ["&", ".---..."], [":", "---..."], [";", "-.-.-."], ["=", "-...-"],
    ["+", ".-.-."], ["-", "-....-"], ["_", "..--.-"], ["\"", ".-..-."],
    ["$", "...-..-"], ["@", ".--.-."], ["·", ".-.-.-"], ["%", "-..-."],

    ["À", ".--.-"], ["Á", ".--.-"], ["Â", ".--.-"], ["Ã", ".-.-"],
    ["Ä", ".-.-"], ["Å", ".--.-"], ["Æ", ".-.-"],
    ["Ç", "-.-.."], ["È", ".--.."], ["É", "..-.."], ["Ê", "..-.."],
    ["Ë", ".-..-"], ["Í", "..--"], ["Ì", "..--"], ["Î", "..--"],
    ["Ï", ".-..-"], ["Ñ", "--.--"], ["Ó", "---.."], ["Ô", "---.."],
    ["Ö", "---.."], ["Õ", "---.."], ["Ø", "---.."], ["Ù", "..--"],
    ["Û", "..--"], ["Ü", "..--"], ["Ý", "-.--"], ["ß", "....--"],
    ["à", ".--.-"], ["á", ".--.-"], ["â", ".--.-"], ["ã", ".-.-"],
    ["ä", ".-.-"], ["å", ".--.-"], ["æ", ".-.-"], ["ç", "-.-.."],
    ["è", ".--.."], ["é", "..-.."], ["ê", "..-.."], ["ë", ".-..-"],
    ["í", "..--"], ["ì", "..--"], ["î", "..--"], ["ï", ".-..-"],
    ["ñ", "--.--"], ["ó", "---.."], ["ô", "---.."], ["ö", "---.."],
    ["õ", "---.."], ["ø", "---.."], ["ù", "..--"], ["û", "..--"],
    ["ü", "..--"], ["ý", "-.--"], ["ÿ", "-.--"],
    ["Ą", ".-..-"], ["ą", ".-..-"], ["Ć", "-.-.."], ["ć", "-.-.."],
    ["Č", "-.-.."], ["č", "-.-.."], ["Ę", "..-.."], ["ę", "..-.."],
    ["Ł", ".-..-"], ["ł", ".-..-"], ["Ń", "--.-"], ["ń", "--.-"],
    ["Ś", "..."], ["ś", "..."], ["Ź", "--.."], ["ź", "--.."], ["Ż", "--.."],
    ["ż", "--.."], ["Ř", ".-.."], ["ř", ".-.."], ["Ť", "-"], ["ť", "-"]
  ];

  var MORSE = {};
  var REVERSE = {};
  TABLE.forEach(function (row) {
    MORSE[row[0]] = row[1];
    if (!Object.prototype.hasOwnProperty.call(REVERSE, row[1])) {
      REVERSE[row[1]] = row[0];
    }
  });

  var TONE = 700;
  var audioCtx = null;
  var playing = null;

  function codeFor(ch) {
    if (Object.prototype.hasOwnProperty.call(MORSE, ch)) return MORSE[ch];
    var up = ch.toUpperCase();
    if (Object.prototype.hasOwnProperty.call(MORSE, up)) return MORSE[up];
    return null;
  }

  function encode(text) {
    var words = [];
    var unknown = [];
    text.split(/\s+/).forEach(function (word) {
      if (!word) return;
      var letters = [];
      for (var i = 0; i < word.length; i++) {
        var ch = word[i];
        var code = codeFor(ch);
        if (!code) {
          unknown.push(ch);
          code = null;
        }
        letters.push({ ch: ch, code: code });
      }
      words.push(letters);
    });
    return { words: words, unknown: unknown };
  }

  function encodeText(words) {
    return words
      .map(function (letters) {
        return letters
          .map(function (l) {
            return l.code === null ? "?" : l.code;
          })
          .join(" ");
      })
      .join("   ");
  }

  function decode(morse) {
    var text = "";
    var unknown = [];
    var chunks = morse.split(/\s{3,}|\//);
    chunks.forEach(function (chunk, wi) {
      if (wi > 0) text += " ";
      chunk
        .split(/\s+/)
        .filter(function (x) {
          return x.length;
        })
        .forEach(function (code) {
          if (Object.prototype.hasOwnProperty.call(REVERSE, code)) {
            text += REVERSE[code];
          } else {
            text += "?";
            unknown.push(code);
          }
        });
    });
    return { text: text, unknown: unknown };
  }

  /* Timing: a dot is one unit, a dash three, the gap inside a character one
     unit, the gap between characters three units and between words seven. */
  function timeline(words, wpm) {
    var unit = 1200 / wpm;
    var segs = [];
    words.forEach(function (letters, wi) {
      if (wi > 0) segs.push({ on: false, units: 7 });
      letters.forEach(function (l, li) {
        if (li > 0) segs.push({ on: false, units: 3 });
        if (!l.code) return;
        for (var i = 0; i < l.code.length; i++) {
          segs.push({ on: true, units: l.code[i] === "." ? 1 : 3 });
          if (i < l.code.length - 1) segs.push({ on: false, units: 1 });
        }
      });
    });
    var total = 0;
    segs.forEach(function (s) {
      total += s.units * unit;
    });
    return { segs: segs, unit: unit, total: total };
  }

  function drawWave(canvas, segs, unit) {
    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(0, h - 2, w, 2);

    var total = 0;
    segs.forEach(function (s) {
      total += s.units;
    });
    if (!total) {
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.font = "14px monospace";
      ctx.fillText("nothing to play", 8, 30);
      return;
    }
    var tone = TK.cssVar("--signal", "#f77f00");
    var x = 0;
    segs.forEach(function (s) {
      var segW = (s.units / total) * w;
      if (s.on) {
        ctx.fillStyle = tone;
        ctx.fillRect(x, 6, Math.max(1, segW - 0.5), h - 10);
      }
      x += segW;
    });
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Message</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mor-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="mor-in"><span>text</span>' +
      '<b id="mor-count">0 characters</b></label>' +
      '<textarea class="tinp" id="mor-in" spellcheck="false" autocomplete="off" ' +
      'placeholder="SOS">SOS</textarea>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>direction</span></div>' +
      '<div class="seg" id="mor-mode">' +
      '<button type="button" id="mor-m-enc" data-mode="encode" aria-pressed="true">encode</button>' +
      '<button type="button" id="mor-m-dec" data-mode="decode" aria-pressed="false">decode</button>' +
      "</div>" +
      '<p class="hint" id="mor-hint">Letters are separated by one space and ' +
      "words by three.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="mor-wpm"><span>speed</span>' +
      '<b id="mor-wpm-val">20 wpm</b></label>' +
      '<input class="rng" id="mor-wpm" type="range" min="5" max="40" step="1" value="20">' +
      '<p class="hint">One unit lasts 1200 divided by the words per minute, ' +
      "so 60 milliseconds at 20 wpm.</p>" +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary btn--sm" type="button" id="mor-play">play</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mor-stop">stop</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="mor-copy">copy morse</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Morse</b><span id="mor-len">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="out out--big" id="mor-out"></div>' +
      '<p class="hint" id="mor-note"></p>' +
      "</div>" +
      '<div class="pane-h"><b>Waveform</b><span id="mor-dur">—</span></div>' +
      '<div class="pane-b">' +
      '<canvas id="mor-wave" width="1200" height="90" ' +
      'style="width:100%;height:90px;border:1px solid var(--rule);' +
      'border-radius:var(--radius);background:var(--panel);display:block"></canvas>' +
      '<div class="statgrid" id="mor-stats" style="margin-top:14px">' +
      '<div class="stat"><span>unit</span><b id="mor-unit">—</b></div>' +
      '<div class="stat"><span>length</span><b id="mor-time">—</b></div>' +
      '<div class="stat"><span>dots</span><b id="mor-dots">—</b></div>' +
      '<div class="stat"><span>dashes</span><b id="mor-dashes">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Reference</b><span id="mor-ref-count"></span></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>char</th><th>morse</th><th>char</th><th>morse</th>" +
      "</tr></thead><tbody id=\"mor-ref\"></tbody></table></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#mor-in"),
      count: root.querySelector("#mor-count"),
      mode: root.querySelector("#mor-mode"),
      hint: root.querySelector("#mor-hint"),
      wpm: root.querySelector("#mor-wpm"),
      wpmVal: root.querySelector("#mor-wpm-val"),
      out: root.querySelector("#mor-out"),
      len: root.querySelector("#mor-len"),
      note: root.querySelector("#mor-note"),
      wave: root.querySelector("#mor-wave"),
      dur: root.querySelector("#mor-dur"),
      unit: root.querySelector("#mor-unit"),
      time: root.querySelector("#mor-time"),
      dots: root.querySelector("#mor-dots"),
      dashes: root.querySelector("#mor-dashes"),
      ref: root.querySelector("#mor-ref"),
      refCount: root.querySelector("#mor-ref-count")
    };

    var mode = "encode";
    var morse = "";
    var tl = { segs: [], unit: 60, total: 0 };

    el.refCount.textContent = TABLE.length + " entries";
    el.ref.innerHTML = (function () {
      var rows = [];
      for (var i = 0; i < TABLE.length; i += 2) {
        var a = TABLE[i];
        var b = TABLE[i + 1];
        rows.push(
          "<tr><td>" +
            TK.esc(a[0]) +
            "</td><td>" +
            TK.esc(a[1]) +
            "</td><td>" +
            (b ? TK.esc(b[0]) : "") +
            "</td><td>" +
            (b ? TK.esc(b[1]) : "") +
            "</td></tr>"
        );
      }
      return rows.join("");
    })();

    function stopAudio() {
      if (!playing) return;
      try {
        playing.gain.gain.cancelScheduledValues(0);
        playing.gain.gain.setValueAtTime(0, playing.ctx.currentTime);
        playing.osc.stop(playing.ctx.currentTime + 0.02);
      } catch (e) {
        /* already stopped */
      }
      playing = null;
    }

    function paint() {
      var text = el.input.value;
      var wpm = parseInt(el.wpm.value, 10) || 20;
      el.wpmVal.textContent = wpm + " wpm";
      el.count.textContent =
        text.length + (text.length === 1 ? " character" : " characters");

      var note = "";
      var dots = 0;
      var dashes = 0;

      if (mode === "encode") {
        var enc = encode(text);
        morse = encodeText(enc.words);
        tl = timeline(enc.words, wpm);
        if (enc.unknown.length) {
          note =
            enc.unknown.length +
            " character" +
            (enc.unknown.length === 1 ? " has" : "s have") +
            " no Morse code: " +
            enc.unknown.join(" ") +
            ". They are shown as a question mark.";
        }
        el.out.textContent = morse || "—";
        el.len.textContent = morse ? morse.length + " marks" : "—";
        for (var i = 0; i < morse.length; i++) {
          if (morse[i] === ".") dots++;
          else if (morse[i] === "-") dashes++;
        }
      } else {
        var back = decode(text);
        morse = text;
        tl = timeline(encode(back.text).words, wpm);
        el.out.textContent = back.text || "—";
        el.len.textContent = back.text ? back.text.length + " characters" : "—";
        if (back.unknown.length) {
          note =
            back.unknown.length +
            " mark" +
            (back.unknown.length === 1 ? " is" : "s are") +
            " not in the table: " +
            back.unknown.join(" ") +
            ". They decode to a question mark.";
        }
        for (var j = 0; j < morse.length; j++) {
          if (morse[j] === ".") dots++;
          else if (morse[j] === "-") dashes++;
        }
      }

      el.note.textContent = note;
      el.dots.textContent = String(dots);
      el.dashes.textContent = String(dashes);
      el.unit.textContent = Math.round(tl.unit) + " ms";
      el.time.textContent =
        tl.total > 0 ? (tl.total / 1000).toFixed(2) + " s" : "—";
      el.dur.textContent =
        tl.total > 0 ? (tl.total / 1000).toFixed(2) + " seconds" : "—";
      drawWave(el.wave, tl.segs, tl.unit);
    }

    function play() {
      if (!tl.segs.length) return TK.toast("Nothing to play");
      stopAudio();
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return TK.toast("This browser has no Web Audio support");
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();

      var ctx = audioCtx;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = TONE;
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(ctx.destination);

      var t = ctx.currentTime + 0.08;
      tl.segs.forEach(function (s) {
        var dur = (s.units * tl.unit) / 1000;
        if (s.on) {
          gain.gain.setValueAtTime(1, t);
          gain.gain.setValueAtTime(0, t + Math.max(0.01, dur - 0.008));
        }
        t += dur;
      });
      osc.start(ctx.currentTime + 0.08);
      osc.stop(t + 0.05);
      playing = { osc: osc, gain: gain, ctx: ctx };
      TK.toast("Playing " + (tl.total / 1000).toFixed(1) + " seconds of Morse");
    }

    el.input.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 90)
    );

    el.mode.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      mode = btn.getAttribute("data-mode");
      TK.$$("button", el.mode).forEach(function (b) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-mode") === mode ? "true" : "false"
        );
      });
      el.hint.textContent =
        mode === "decode"
          ? "Paste Morse. One space between letters, three spaces or a slash between words."
          : "Letters are separated by one space and words by three.";
      stopAudio();
      paint();
    });

    el.wpm.addEventListener("input", function () {
      stopAudio();
      paint();
    });

    root.querySelector("#mor-play").addEventListener("click", play);
    root.querySelector("#mor-stop").addEventListener("click", function () {
      stopAudio();
      TK.toast("Stopped");
    });
    root.querySelector("#mor-copy").addEventListener("click", function () {
      TK.copyFrom(this, morse);
    });
    root.querySelector("#mor-clear").addEventListener("click", function () {
      el.input.value = "";
      stopAudio();
      paint();
      el.input.focus();
    });

    paint();
  }

  render.about =
    "<p><b>The timings are what make it Morse.</b> A dot is one unit, a dash " +
    "three, the gap inside a character one unit, the gap between characters " +
    "three units and the gap between words seven. One unit lasts 1200 " +
    "milliseconds divided by the speed in words per minute, so 60 " +
    "milliseconds at 20 wpm. That is the PARIS standard: the reference word " +
    "takes 50 units, which is one second at 20 wpm.</p>" +
    "<p><b>The text form.</b> Letters are written with one space between them " +
    "and words with three, or with a slash. In the written form the spaces " +
    "stand in for the gaps, so the timing only comes out right when the " +
    "sound is generated, which is what the waveform and the play button do. " +
    "The sound is a sine tone at 700 hertz, the frequency most Morse " +
    "listeners find clearest.</p>" +
    "<p><b>Accented characters.</b> The table carries the accented letters " +
    "that radio operators actually use, including the Polish set. Several of " +
    "them share a code, and a few codes are not in the International " +
    "Morse table at all, so decoding gives the plain ASCII letter wherever " +
    "one exists.</p>" +
    "<p><b>Privacy.</b> The translation and the tone are produced in this tab. " +
    "Nothing is uploaded and nothing is stored.</p>";

  TK.mount("morse", render);
})();
