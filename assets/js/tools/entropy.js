/* ==========================================================================
   DevstackIO Tools — entropy and randomness meter
   Shannon entropy, character class coverage, a chi-squared look at whether
   the string is really random, the patterns it betrays, and what brute force
   would cost to break it.
   ========================================================================== */

(function () {
  "use strict";

  var ROWS = [
    "qwertyuiop",
    "asdfghjkl",
    "zxcvbnm",
    "1234567890",
    "1qaz2wsx3edc",
    "qazwsx",
    "zaq12wsx",
    "poiuytrewq"
  ];

  var SEQUENCES = ["abcdefghijklmnopqrstuvwxyz", "0123456789"];

  var CLASSES = [
    { id: "lower", label: "lowercase", size: 26 },
    { id: "upper", label: "uppercase", size: 26 },
    { id: "digit", label: "digits", size: 10 },
    { id: "symbol", label: "symbols", size: 33 },
    { id: "unicode", label: "unicode", size: 100 }
  ];

  var RATES = [
    { name: "Online, throttled", short: "10", rate: 10 },
    { name: "Slow hash, one GPU", short: "10k", rate: 1e4 },
    { name: "Fast hash, one GPU", short: "10B", rate: 1e10 },
    { name: "Fast hash, 100 GPUs", short: "1T", rate: 1e12 }
  ];

  var SAMPLES = [
    { label: "random bytes", value: "f3Kq9zT1pLmXb7wR2vYc" },
    { label: "repeated", value: "aaaaaaaaaaaaaaaa" },
    { label: "keyboard walk", value: "qwertyuiopasdfgh" },
    { label: "repeated block", value: "abcabcabcabcabc" },
    { label: "a sentence", value: "the quick brown fox jumps over the lazy dog" }
  ];

  function codePoints(str) {
    if (Array.from) return Array.from(str);
    return str.split("");
  }

  function erf(x) {
    var sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    var a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
    var a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    var t = 1 / (1 + p * x);
    var y = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-x * x);
    return sign * y;
  }

  function normalCdf(z) {
    return 0.5 * (1 + erf(z / Math.SQRT2));
  }

  function chiSquareP(chi, df) {
    if (df < 1) return 1;
    var z =
      (Math.pow(chi / df, 1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
    return 1 - normalCdf(z);
  }

  function sci(n) {
    if (!isFinite(n)) return "over 10^308";
    if (n === 0) return "0";
    if (n < 1e6) return String(Math.round(n));
    var s = n.toExponential(2);
    var parts = s.split("e");
    var exp = parseInt(parts[1], 10);
    return parts[0] + " × 10^" + exp;
  }

  function analyze(text) {
    var chars = codePoints(text);
    var len = chars.length;
    var counts = {};
    var classes = { lower: 0, upper: 0, digit: 0, symbol: 0, unicode: 0 };
    var i;

    for (i = 0; i < len; i++) {
      var ch = chars[i];
      counts[ch] = (counts[ch] || 0) + 1;
      var code = ch.codePointAt(0);
      if (code >= 97 && code <= 122) classes.lower++;
      else if (code >= 65 && code <= 90) classes.upper++;
      else if (code >= 48 && code <= 57) classes.digit++;
      else if (code >= 33 && code <= 126) classes.symbol++;
      else classes.unicode++;
    }

    var distinct = Object.keys(counts).length;
    var entropy = 0;
    if (len > 0) {
      for (i = 0; i < len; i++) {
        var p = counts[chars[i]] / len;
        entropy -= p * Math.log(p) / Math.LN2;
      }
    }

    var pool = 0;
    CLASSES.forEach(function (c) {
      if (classes[c.id] > 0) pool += c.size;
    });

    /* chi-squared against a uniform draw from the observed charset */
    var chi = 0;
    var df = distinct - 1;
    var expected = distinct > 0 ? len / distinct : 0;
    if (distinct > 1 && len > 0) {
      Object.keys(counts).forEach(function (k) {
        var d = counts[k] - expected;
        chi += (d * d) / expected;
      });
    }
    var pValue = distinct > 1 ? chiSquareP(chi, df) : 1;

    /* patterns */
    var patterns = [];
    var lower = text.toLowerCase();

    /* repeated characters */
    var run = 1;
    for (i = 1; i <= len; i++) {
      if (i < len && chars[i] === chars[i - 1]) {
        run++;
      } else {
        if (run >= 3) {
          patterns.push({
            kind: "repeat",
            label: "Repeated character",
            detail: chars[i - 1] + " × " + run,
            penalty: 10
          });
        }
        run = 1;
      }
    }

    /* repeated blocks: the whole string is one block repeated */
    var blockRepeat = /^(.{2,32}?)\1{2,}$/.test(lower);
    if (blockRepeat) {
      var m = /^(.{2,32}?)\1{2,}$/.exec(lower);
      patterns.push({
        kind: "block",
        label: "Repeated block",
        detail: "\"" + m[1] + "\" repeated",
        penalty: 1000
      });
    }

    /* sequences */
    for (i = 0; i < len - 2; i++) {
      var seqHit = null;
      for (var s = 0; s < SEQUENCES.length; s++) {
        var seq = SEQUENCES[s];
        if (seq.indexOf(lower.charAt(i)) < 0) continue;
        var dir = 0;
        var end = i + 1;
        while (end < len) {
          var prev = seq.indexOf(lower.charAt(end - 1));
          var next = seq.indexOf(lower.charAt(end));
          if (next < 0) break;
          var delta = next - prev;
          if (dir === 0) {
            if (Math.abs(delta) !== 1) break;
            dir = delta;
          } else if (delta !== dir) break;
          end++;
        }
        if (end - i >= 3) {
          seqHit = { text: lower.slice(i, end), at: i };
          break;
        }
      }
      if (seqHit) {
        patterns.push({
          kind: "sequence",
          label: "Sequence",
          detail: "\"" + seqHit.text + "\"",
          penalty: 100
        });
        i = seqHit.at + seqHit.text.length - 1;
      }
    }

    /* keyboard walks */
    for (i = 0; i < len - 3; i++) {
      var walk = null;
      for (var r = 0; r < ROWS.length; r++) {
        var row = ROWS[r];
        var rev = row.split("").reverse().join("");
        for (var wl = Math.min(len - i, row.length); wl >= 4; wl--) {
          var piece = lower.substr(i, wl);
          if (row.indexOf(piece) !== -1 || rev.indexOf(piece) !== -1) {
            walk = piece;
            break;
          }
        }
        if (walk) break;
      }
      if (walk) {
        patterns.push({
          kind: "walk",
          label: "Keyboard walk",
          detail: "\"" + walk + "\"",
          penalty: 1000
        });
        i += walk.length - 1;
      }
    }

    var penalty = 1;
    patterns.forEach(function (p) {
      penalty *= p.penalty;
    });

    var space = 1;
    if (len > 0 && distinct > 0) {
      space = Math.pow(distinct, len);
      space = Math.max(1, Math.floor(space / penalty));
    }

    return {
      len: len,
      chars: chars,
      counts: counts,
      distinct: distinct,
      classes: classes,
      entropy: entropy,
      bits: entropy * len,
      pool: pool,
      chi: chi,
      df: df,
      pValue: pValue,
      patterns: patterns,
      space: space,
      rawSpace: len > 0 && distinct > 0 ? Math.pow(distinct, len) : 1
    };
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>String</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ent-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ent-in"><span>value to measure</span>' +
      '<b id="ent-char-count">0 chars</b></label>' +
      '<textarea class="tinp" id="ent-in" spellcheck="false" ' +
      'autocomplete="off" value="f3Kq9zT1pLmXb7wR2vYc" ' +
      'placeholder="Paste a token, a key or a sentence"></textarea>' +
      '<p class="hint">Measured in this tab. Nothing is uploaded or stored.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="ent-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Entropy</b>' +
      '<span style="display:flex;align-items:center;gap:10px">' +
      '<span id="ent-state" class="dat">—</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ent-copy">copy report</button>' +
      "</span></div>" +
      '<div class="pane-b">' +
      '<div class="statgrid">' +
      '<div class="stat"><span>bits per character</span><b id="ent-bpc">—</b></div>' +
      '<div class="stat"><span>estimated bits</span><b id="ent-bits">—</b></div>' +
      '<div class="stat"><span>charset size</span><b id="ent-charset">—</b></div>' +
      '<div class="stat"><span>character pool</span><b id="ent-pool">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>against 128 bits</span><b id="ent-meter-label">—</b></div>' +
      '<div class="meter" id="ent-meter" data-tone="bad"><i></i></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Character classes</b></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>class</th><th class=\"num\">chars</th><th class=\"num\">share</th><th>coverage</th>" +
      '</tr></thead><tbody id="ent-classes">' +
      '<tr><td colspan="4">Nothing to measure yet.</td></tr>' +
      "</tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>Does it look random?</b></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid">' +
      '<div class="stat"><span>chi-squared</span><b id="ent-chi">—</b></div>' +
      '<div class="stat"><span>degrees of freedom</span><b id="ent-df">—</b></div>' +
      '<div class="stat"><span>p value</span><b id="ent-p">—</b></div>' +
      '<div class="stat"><span>verdict</span><b id="ent-verdict">—</b></div>' +
      "</div>" +
      '<p class="hint" id="ent-chi-note">The test asks whether the characters ' +
      "appear as often as they would if the string were drawn uniformly from " +
      "its own charset.</p>" +
      "</div>" +
      '<div class="pane-h"><b>Patterns</b></div>' +
      '<div class="pane-b">' +
      '<ul class="fb" id="ent-patterns"><li>Nothing to measure yet.</li></ul>' +
      "</div>" +
      '<div class="pane-h"><b>Brute force</b></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid">' +
      '<div class="stat"><span>search space</span><b id="ent-space">—</b></div>' +
      '<div class="stat"><span>after patterns</span><b id="ent-space-adj">—</b></div>' +
      '<div class="stat"><span>characters</span><b id="ent-len">—</b></div>' +
      '<div class="stat"><span>distinct</span><b id="ent-distinct">—</b></div>' +
      "</div>" +
      '<div class="tbl-wrap" style="margin-top:14px"><table class="tbl"><thead><tr>' +
      "<th>attacker</th><th class=\"num\">guesses/s</th><th class=\"num\">time</th>" +
      '</tr></thead><tbody id="ent-crack">' +
      RATES.map(function (r, ix) {
        return (
          "<tr><td>" +
          r.name +
          '</td><td class="num">' +
          r.short +
          '</td><td class="num" id="ent-rate-' +
          ix +
          '">—</td></tr>'
        );
      }).join("") +
      "</tbody></table></div>" +
      '<p class="hint">Average case: half the search space, tried once. The ' +
      "adjusted figure divides the space down for each pattern found, because " +
      "an attacker enumerates those first.</p>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#ent-in"),
      charCount: root.querySelector("#ent-char-count"),
      samples: root.querySelector("#ent-samples"),
      state: root.querySelector("#ent-state"),
      bpc: root.querySelector("#ent-bpc"),
      bits: root.querySelector("#ent-bits"),
      charset: root.querySelector("#ent-charset"),
      pool: root.querySelector("#ent-pool"),
      meter: root.querySelector("#ent-meter"),
      meterLabel: root.querySelector("#ent-meter-label"),
      classes: root.querySelector("#ent-classes"),
      chi: root.querySelector("#ent-chi"),
      df: root.querySelector("#ent-df"),
      p: root.querySelector("#ent-p"),
      verdict: root.querySelector("#ent-verdict"),
      chiNote: root.querySelector("#ent-chi-note"),
      patterns: root.querySelector("#ent-patterns"),
      space: root.querySelector("#ent-space"),
      spaceAdj: root.querySelector("#ent-space-adj"),
      len: root.querySelector("#ent-len"),
      distinct: root.querySelector("#ent-distinct"),
      crack: root.querySelector("#ent-crack"),
      clear: root.querySelector("#ent-clear"),
      copy: root.querySelector("#ent-copy")
    };

    var rates = RATES.map(function (r, ix) {
      return root.querySelector("#ent-rate-" + ix);
    });

    el.samples.innerHTML = SAMPLES.map(function (s) {
      return (
        '<button type="button" data-sample="' +
        TK.esc(s.value) +
        '">' +
        TK.esc(s.label) +
        "</button>"
      );
    }).join("");

    function paint() {
      var text = el.input.value;
      var a = analyze(text);
      el.charCount.textContent = a.len + (a.len === 1 ? " char" : " chars");

      if (!a.len) {
        el.state.textContent = "empty";
        el.bpc.textContent = "—";
        el.bits.textContent = "—";
        el.charset.textContent = "—";
        el.pool.textContent = "—";
        el.meterLabel.textContent = "—";
        el.meter.setAttribute("data-tone", "bad");
        el.meter.firstElementChild.style.width = "0%";
        el.classes.innerHTML = '<tr><td colspan="4">Nothing to measure yet.</td></tr>';
        el.chi.textContent = "—";
        el.df.textContent = "—";
        el.p.textContent = "—";
        el.verdict.textContent = "—";
        el.space.textContent = "—";
        el.spaceAdj.textContent = "—";
        el.len.textContent = "0";
        el.distinct.textContent = "0";
        el.patterns.innerHTML = "<li>Nothing to measure yet.</li>";
        rates.forEach(function (r) {
          r.textContent = "—";
        });
        return;
      }

      el.state.textContent = a.distinct + " distinct";
      el.bpc.textContent = TK.fmt(a.entropy, 2);
      el.bits.textContent = TK.fmt(a.bits, 1);
      el.charset.textContent = String(a.distinct);
      el.pool.textContent = String(a.pool);

      var share = Math.min(100, (a.bits / 128) * 100);
      el.meter.firstElementChild.style.width = Math.max(1, share) + "%";
      el.meter.setAttribute(
        "data-tone",
        a.bits >= 80 ? "ok" : a.bits >= 50 ? "warn" : "bad"
      );
      el.meterLabel.textContent = TK.fmt(a.bits, 1) + " of 128 bits";

      var rows = "";
      CLASSES.forEach(function (c) {
        var n = a.classes[c.id];
        var pct = a.len ? (n / a.len) * 100 : 0;
        var tone = n > 0 ? "ok" : "bad";
        rows +=
          "<tr><td>" +
          c.label +
          '</td><td class="num">' +
          n +
          '</td><td class="num">' +
          TK.fmt(pct, 1) +
          '%</td><td><div class="meter" data-tone="' +
          tone +
          '" style="width:120px"><i style="width:' +
          pct.toFixed(1) +
          '%"></i></div></td></tr>';
      });
      el.classes.innerHTML = rows;

      el.chi.textContent = TK.fmt(a.chi, 2);
      el.df.textContent = String(a.df);
      el.p.textContent = a.pValue.toFixed(4);

      var verdict, tone;
      if (a.distinct < 2) {
        verdict = "one character";
        tone = "bad";
      } else if (a.pValue < 0.01) {
        verdict = "not random";
        tone = "bad";
      } else if (a.pValue < 0.05) {
        verdict = "suspicious";
        tone = "warn";
      } else {
        verdict = "looks random";
        tone = "ok";
      }
      el.verdict.textContent = verdict;
      el.verdict.style.color =
        tone === "ok" ? "var(--ok)" : tone === "bad" ? "var(--bad)" : "var(--signal-text)";
      el.chiNote.textContent =
        "The test asks whether the characters appear as often as they would if " +
        "the string were drawn uniformly from its own charset. A p value below " +
        "0.05 means the distribution is too uneven for chance.";

      if (!a.patterns.length) {
        el.patterns.innerHTML =
          '<li data-tone="ok"><b>No obvious pattern.</b> No sequences, keyboard ' +
          "walks or repeated blocks were found.</li>";
      } else {
        el.patterns.innerHTML = a.patterns
          .map(function (p) {
            return (
              '<li data-tone="' +
              (p.kind === "repeat" ? "warn" : "bad") +
              '"><b>' +
              TK.esc(p.label) +
              ".</b> " +
              TK.esc(p.detail) +
              " — an attacker enumerates this kind of shape before anything " +
              "else.</li>"
            );
          })
          .join("");
      }

      el.space.textContent = sci(a.rawSpace);
      el.spaceAdj.textContent = sci(a.space);
      el.len.textContent = String(a.len);
      el.distinct.textContent = String(a.distinct);

      rates.forEach(function (r, ix) {
        var seconds = a.space / 2 / RATES[ix].rate;
        r.textContent = TK.duration(seconds);
      });
    }

    el.input.addEventListener(
      "input",
      TK.debounce(paint, 90)
    );

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = btn.getAttribute("data-sample");
      paint();
    });

    el.clear.addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    el.copy.addEventListener("click", function () {
      var a = analyze(el.input.value);
      if (!a.len) return TK.toast("Nothing to copy yet");
      var lines = [
        "Entropy report",
        "Characters: " + a.len,
        "Distinct characters (charset size): " + a.distinct,
        "Character pool: " + a.pool,
        "Bits per character: " + TK.fmt(a.entropy, 2),
        "Estimated entropy: " + TK.fmt(a.bits, 1) + " bits",
        "Chi-squared: " + TK.fmt(a.chi, 2) + " (df " + a.df + ", p " + a.pValue.toFixed(4) + ")",
        "Search space: " + sci(a.rawSpace) + ", adjusted " + sci(a.space),
        "Patterns found: " + (a.patterns.length ? a.patterns.length : "none")
      ];
      a.patterns.forEach(function (p) {
        lines.push("  - " + p.label + ": " + p.detail);
      });
      lines.push("Brute force (half the adjusted space):");
      RATES.forEach(function (r) {
        lines.push("  " + r.name + ": " + TK.duration(a.space / 2 / r.rate));
      });
      TK.copyFrom(el.copy, lines.join("\n"));
    });

    paint();
  }

  render.about =
    "<p><b>What Shannon entropy measures.</b> For a string with character " +
    "probabilities <code>p</code>, the entropy is " +
    "<code>-Σ p log2 p</code>, in bits per character. Multiply by the length " +
    "and you have the estimated number of bits in the string. A string of " +
    "<code>aaaaaaaa</code> has almost none. Random bytes from a wide alphabet " +
    "have close to the maximum.</p>" +
    "<p><b>The chi-squared look.</b> If the characters really were drawn " +
    "uniformly from the charset the string uses, every character would " +
    "appear about equally often. The chi-squared statistic measures how far " +
    "the counts are from that, and the p value says how surprising that is. " +
    "The test is rough: it assumes a uniform draw from the observed charset, " +
    "which is only right for genuinely random material.</p>" +
    "<p><b>Patterns and the search space.</b> Brute force over the observed " +
    "charset is the worst case. Sequences, keyboard walks, repeated characters " +
    "and repeated blocks are tried long before it, so the adjusted figure " +
    "divides the space down for each one found. The crack times assume the " +
    "attacker tries half the space once. Nothing leaves the page.</p>";

  TK.mount("entropy", render);
})();
