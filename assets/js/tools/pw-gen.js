/* Devstackio Tools — password generator */

(function () {
  "use strict";

  var SETS = {
    upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    lower: "abcdefghijklmnopqrstuvwxyz",
    digits: "0123456789",
    symbols: "!@#$%^&*()-_=+[]{};:,.?/"
  };

  var AMBIGUOUS = "Il1O0o";
  var NO_REPEAT_SAFE = "23456789";

  /* 256 common words = exactly 8 bits of entropy per word. */
  var WORDS = (
    "acid acorn actor alarm album alert alley alpha amber anchor angel ankle apple apron arch arena " +
    "armor arrow aspen atlas attic audio auger aunt autumn axis bacon badge bagel baker balm banjo " +
    "bark basil basin batch beach bean bear beard beaver bell belt bench berry bike birch bird biscuit " +
    "bishop bison blade blank blaze blend blink block bloom board boat bolt bone bonus boot bottle box " +
    "brace braid brain branch brass bread brick bridge brine brisk broom broth brown brush bucket bud " +
    "bugle bulb bull bun bundle bunk burger burst bus butter button cabin cable cactus cadet cage cake " +
    "calf camel camp canal candle cane cannon canoe canvas cap cape car card cargo carpet carrot cart " +
    "case cash castle cat cave cedar cell chain chair chalk charm chart cheese chef cherry chess chest " +
    "chick chili chimney chin chip chive chord church cider cigar cinema circle city clam clamp clap " +
    "clay cliff climb clinic clip cloak clock cloud clover club clue coach coal coast coat cobra cocoa " +
    "code coffee coin collar colony comb comet compass cone cook copper coral cord cork corn cotton " +
    "couch cougar count court cove crab craft crane crate crayon cream creek crew cricket crimson crop " +
    "cross crow crown cube cup curl curry curve cushion cycle daisy dance dart dawn deal deck deer " +
    "delta denim desk dew dial dice diesel diet dime dish dock doctor dog dollar dolphin dome donkey " +
    "door dot dove dragon drain drama dream dress drill drink drum duck dune dusk eagle ear earth " +
    "easel east echo edge egg elbow elder"
  ).split(" ");

  var DEFAULTS = {
    mode: "password",
    len: 20,
    upper: true,
    lower: true,
    digits: true,
    symbols: true,
    ambiguous: false,
    noRepeat: false,
    requireEach: true,
    custom: "",
    words: 5,
    sep: "-",
    capitalize: true,
    addNumber: true,
    pinLen: 6,
    pinNoRepeat: true,
    qty: 1
  };

  function bits(n) {
    return n > 0 ? Math.log(n) / Math.LN2 : 0;
  }

  function passwordPool(s) {
    var pool = "";
    if (s.upper) pool += SETS.upper;
    if (s.lower) pool += SETS.lower;
    if (s.digits) pool += SETS.digits;
    if (s.symbols) pool += SETS.symbols;
    if (s.custom) {
      var seen = {};
      pool.split("").forEach(function (c) { seen[c] = true; });
      s.custom.split("").forEach(function (c) {
        if (!seen[c]) {
          seen[c] = true;
          pool += c;
        }
      });
    }
    if (!s.ambiguous) {
      pool = pool
        .split("")
        .filter(function (c) { return AMBIGUOUS.indexOf(c) === -1; })
        .join("");
    }
    return pool;
  }

  function classes(s) {
    var out = [];
    if (s.upper) out.push(SETS.upper);
    if (s.lower) out.push(SETS.lower);
    if (s.digits) out.push(SETS.digits);
    if (s.symbols) out.push(SETS.symbols);
    if (!s.ambiguous) {
      out = out.map(function (set) {
        return set
          .split("")
          .filter(function (c) { return AMBIGUOUS.indexOf(c) === -1; })
          .join("");
      });
    }
    return out.filter(function (set) { return set.length; });
  }

  function makePassword(s, len) {
    var pool = passwordPool(s);
    if (!pool) return "";
    var chars = [];

    if (s.noRepeat) {
      var unique = TK.shuffle(pool.split("")).slice(0, Math.min(len, pool.length));
      return unique.join("");
    }

    var groups = classes(s);
    if (s.requireEach && groups.length) {
      groups.forEach(function (g) {
        chars.push(g.charAt(TK.rndInt(g.length)));
      });
    }
    while (chars.length < len) {
      chars.push(pool.charAt(TK.rndInt(pool.length)));
    }
    return TK.shuffle(chars).slice(0, len).join("");
  }

  function makePassphrase(s) {
    var picks = [];
    for (var i = 0; i < s.words; i++) picks.push(TK.pick(WORDS));
    if (s.capitalize) {
      picks = picks.map(function (w) {
        return w.charAt(0).toUpperCase() + w.slice(1);
      });
    }
    var sep = s.sep === "space" ? " " : s.sep === "none" ? "" : s.sep;
    var out = picks.join(sep);
    if (s.addNumber) out += sep + (TK.rndInt(90) + 10);
    return out;
  }

  function makePin(s) {
    var out = "";
    var prev = "";
    for (var i = 0; i < s.pinLen; i++) {
      var d = "";
      if (s.pinNoRepeat && prev) {
        var pool = "0123456789".replace(prev, "");
        d = pool.charAt(TK.rndInt(pool.length));
      } else {
        d = String(TK.rndInt(10));
      }
      out += d;
      prev = d;
    }
    return out;
  }

  function entropyOf(s) {
    if (s.mode === "password") {
      var pool = passwordPool(s);
      if (!pool) return 0;
      if (s.noRepeat) {
        var n = Math.min(s.len, pool.length);
        var e = 0;
        for (var i = 0; i < n; i++) e += bits(pool.length - i);
        return e;
      }
      return s.len * bits(pool.length);
    }
    if (s.mode === "passphrase") {
      var e2 = s.words * bits(WORDS.length);
      if (s.addNumber) e2 += bits(90) + Math.log(10) / Math.LN2 - bits(90);
      return e2;
    }
    if (s.pinNoRepeat) {
      return bits(10) + Math.max(0, s.pinLen - 1) * bits(9);
    }
    return s.pinLen * bits(10);
  }

  function strength(e) {
    if (e < 28) return { label: "very weak", tone: "bad", pct: Math.max(4, (e / 128) * 100) };
    if (e < 40) return { label: "weak", tone: "bad", pct: (e / 128) * 100 };
    if (e < 60) return { label: "fair", tone: "warn", pct: (e / 128) * 100 };
    if (e < 80) return { label: "strong", tone: "ok", pct: (e / 128) * 100 };
    return { label: "very strong", tone: "ok", pct: Math.min(100, (e / 128) * 100) };
  }

  function poolLabel(s) {
    if (s.mode === "password") {
      var n = passwordPool(s).length;
      return n ? n + " chars" : "no characters";
    }
    if (s.mode === "passphrase") return WORDS.length + " words";
    return s.pinNoRepeat ? "9 per step" : "10 digits";
  }

  /* ------------------------------------------------------------------ view */

  function render(root, tool) {
    var saved = TK.load("pw-gen", {});
    var s = Object.assign({}, DEFAULTS, saved);

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Options</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="pg-reset">reset</button></div>' +
      '<div class="pane-b">' +
      '<div class="seg" role="group" aria-label="Generator mode">' +
      '<button type="button" data-mode="password">password</button>' +
      '<button type="button" data-mode="passphrase">passphrase</button>' +
      '<button type="button" data-mode="pin">pin</button>' +
      "</div>" +

      '<div class="pg-panel" id="pg-panel-password">' +
      '<div class="field">' +
      '<div class="lbl"><span>length</span><b id="pg-len-out">20</b></div>' +
      '<input class="rng" id="pg-len" type="range" min="4" max="128" step="1" value="20" aria-label="length">' +
      "</div>" +
      '<div class="grid2" style="margin-top:10px">' +
      '<label class="chk"><input type="checkbox" id="pg-upper"><span>Uppercase</span></label>' +
      '<label class="chk"><input type="checkbox" id="pg-lower"><span>Lowercase</span></label>' +
      '<label class="chk"><input type="checkbox" id="pg-digits"><span>Digits</span></label>' +
      '<label class="chk"><input type="checkbox" id="pg-symbols"><span>Symbols</span></label>' +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<label class="chk"><input type="checkbox" id="pg-ambiguous">' +
      "<span>Allow look-alikes <span class=\"mono faint\">Il1O0o</span></span></label>" +
      '<label class="chk"><input type="checkbox" id="pg-norepeat">' +
      "<span>No repeated characters</span></label>" +
      '<label class="chk"><input type="checkbox" id="pg-require">' +
      "<span>Use every selected class</span></label>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>extra symbols</span><b class="faint">optional</b></div>' +
      '<input class="inp" id="pg-custom" type="text" autocomplete="off" spellcheck="false" aria-label="extra symbols" ' +
      'placeholder="e.g. ~|\u00a7">' +
      '<p class="hint">Added to the symbol pool. Spaces are kept as characters.</p>' +
      "</div>" +
      "</div>" +

      '<div class="pg-panel" id="pg-panel-passphrase" hidden>' +
      '<div class="field">' +
      '<div class="lbl"><span>words</span><b id="pg-words-out">5</b></div>' +
      '<input class="rng" id="pg-words" type="range" min="3" max="12" step="1" value="5" aria-label="words">' +
      '<p class="hint">Drawn from a built-in list of 256 words, 8 bits per word.</p>' +
      "</div>" +
      '<div class="grid2" style="margin-top:12px">' +
      '<div class="field" style="margin:0">' +
      '<div class="lbl"><span>separator</span></div>' +
      '<select class="sel" id="pg-sep" aria-label="separator">' +
      '<option value="-">hyphen -</option>' +
      '<option value=".">dot .</option>' +
      '<option value="_">underscore _</option>' +
      '<option value="space">space</option>' +
      '<option value="none">none</option>' +
      "</select></div>" +
      '<div class="field" style="margin:0">' +
      '<div class="lbl"><span>options</span></div>' +
      '<label class="chk"><input type="checkbox" id="pg-capitalize"><span>Capitalise</span></label>' +
      '<label class="chk"><input type="checkbox" id="pg-addnum"><span>Add a number</span></label>' +
      "</div>" +
      "</div>" +
      "</div>" +

      '<div class="pg-panel" id="pg-panel-pin" hidden>' +
      '<div class="field">' +
      '<div class="lbl"><span>digits</span><b id="pg-pin-out">6</b></div>' +
      '<input class="rng" id="pg-pin" type="range" min="3" max="12" step="1" value="6" aria-label="digits">' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="pg-pinrepeat">' +
      "<span>No digit twice in a row</span></label>" +
      "</div>" +
      "</div>" +

      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>how many</span><b id="pg-qty-out">1</b></div>' +
      '<input class="rng" id="pg-qty" type="range" min="1" max="50" step="1" value="1" aria-label="how many">' +
      "</div>" +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="pg-go">Generate</button>' +
      "</div>" +
      "</div></div>" +

      '<div>' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b><span id="pg-count">1 password</span></div>' +
      '<div class="pane-b">' +
      '<div id="pg-out" class="out-pair"></div>' +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="pg-entropy">—</b><span>bits of entropy</span></div>' +
      '<div class="stat"><b id="pg-crack">—</b><span>offline crack time</span></div>' +
      '<div class="stat"><b id="pg-pool">—</b><span>character pool</span></div>' +
      '<div class="stat"><b id="pg-mode">—</b><span>mode</span></div>' +
      "</div>" +
      '<div style="margin-top:12px">' +
      '<div class="meter" id="pg-meter" data-tone="warn"><i></i></div>' +
      '<div class="meter-legend"><span id="pg-strength">—</span>' +
      "<span>0 — 128 bits</span></div>" +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn" type="button" id="pg-copy-all">Copy all</button>' +
      '<button class="btn" type="button" id="pg-download">Download .txt</button>' +
      '<button class="btn btn--quiet" type="button" id="pg-clear">Clear</button>' +
      "</div>" +
      '<p class="hint">Crack time assumes an offline attacker with a fast GPU, 10 billion guesses per second, ' +
      "and that the password survives half the keyspace on average.</p>" +
      "</div></div>" +

      '<div class="pane" style="margin-top:16px">' +
      '<div class="pane-h"><b>Recent</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="pg-history-clear">clear</button></div>' +
      '<div class="pane-b" id="pg-history"><p class="hint">Nothing generated yet in this browser.</p></div>' +
      "</div>" +
      "</div></div>";

    /* ---- refs */
    var el = {
      len: root.querySelector("#pg-len"),
      lenOut: root.querySelector("#pg-len-out"),
      upper: root.querySelector("#pg-upper"),
      lower: root.querySelector("#pg-lower"),
      digits: root.querySelector("#pg-digits"),
      symbols: root.querySelector("#pg-symbols"),
      ambiguous: root.querySelector("#pg-ambiguous"),
      norepeat: root.querySelector("#pg-norepeat"),
      require: root.querySelector("#pg-require"),
      custom: root.querySelector("#pg-custom"),
      words: root.querySelector("#pg-words"),
      wordsOut: root.querySelector("#pg-words-out"),
      sep: root.querySelector("#pg-sep"),
      capitalize: root.querySelector("#pg-capitalize"),
      addnum: root.querySelector("#pg-addnum"),
      pin: root.querySelector("#pg-pin"),
      pinOut: root.querySelector("#pg-pin-out"),
      pinrepeat: root.querySelector("#pg-pinrepeat"),
      qty: root.querySelector("#pg-qty"),
      qtyOut: root.querySelector("#pg-qty-out"),
      out: root.querySelector("#pg-out"),
      count: root.querySelector("#pg-count"),
      entropy: root.querySelector("#pg-entropy"),
      crack: root.querySelector("#pg-crack"),
      pool: root.querySelector("#pg-pool"),
      mode: root.querySelector("#pg-mode"),
      meter: root.querySelector("#pg-meter"),
      strength: root.querySelector("#pg-strength"),
      history: root.querySelector("#pg-history")
    };

    var modeButtons = TK.$$("[data-mode]", root);
    var panels = {
      password: root.querySelector("#pg-panel-password"),
      passphrase: root.querySelector("#pg-panel-passphrase"),
      pin: root.querySelector("#pg-panel-pin")
    };

    var values = [];

    function read() {
      s.mode = root.querySelector("[data-mode][aria-pressed='true']").getAttribute("data-mode");
      s.len = +el.len.value;
      s.upper = el.upper.checked;
      s.lower = el.lower.checked;
      s.digits = el.digits.checked;
      s.symbols = el.symbols.checked;
      s.ambiguous = el.ambiguous.checked;
      s.noRepeat = el.norepeat.checked;
      s.requireEach = el.require.checked;
      s.custom = el.custom.value.replace(/\s+$/g, "");
      s.words = +el.words.value;
      s.sep = el.sep.value;
      s.capitalize = el.capitalize.checked;
      s.addNumber = el.addnum.checked;
      s.pinLen = +el.pin.value;
      s.pinNoRepeat = el.pinrepeat.checked;
      s.qty = +el.qty.value;
    }

    function paintControls() {
      modeButtons.forEach(function (b) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-mode") === s.mode ? "true" : "false"
        );
      });
      Object.keys(panels).forEach(function (k) {
        panels[k].hidden = k !== s.mode;
      });
      el.len.value = s.len;
      el.lenOut.textContent = s.len;
      el.upper.checked = s.upper;
      el.lower.checked = s.lower;
      el.digits.checked = s.digits;
      el.symbols.checked = s.symbols;
      el.ambiguous.checked = s.ambiguous;
      el.norepeat.checked = s.noRepeat;
      el.require.checked = s.requireEach;
      el.custom.value = s.custom;
      el.words.value = s.words;
      el.wordsOut.textContent = s.words;
      el.sep.value = s.sep;
      el.capitalize.checked = s.capitalize;
      el.addnum.checked = s.addNumber;
      el.pin.value = s.pinLen;
      el.pinOut.textContent = s.pinLen;
      el.pinrepeat.checked = s.pinNoRepeat;
      el.qty.value = s.qty;
      el.qtyOut.textContent = s.qty;
    }

    function row(value) {
      var line = document.createElement("div");
      line.className = "out-line";
      var span = document.createElement("span");
      span.textContent = value;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "copy";
      btn.textContent = "copy";
      btn.addEventListener("click", function () {
        TK.copyFrom(btn, value);
      });
      line.appendChild(span);
      line.appendChild(btn);
      return line;
    }

    function paintOutput() {
      el.out.textContent = "";
      if (!values.length) {
        var empty = document.createElement("div");
        empty.className = "out out--muted";
        empty.textContent = "Pick your options, then generate.";
        el.out.appendChild(empty);
        return;
      }
      values.forEach(function (v) {
        el.out.appendChild(row(v));
      });
    }

    function paintStats() {
      var e = entropyOf(s);
      var st = strength(e);
      var seconds = Math.pow(2, e - 1) / 1e10;

      el.entropy.textContent = e.toFixed(1);
      el.crack.textContent = TK.duration(seconds);
      el.pool.textContent = poolLabel(s);
      el.mode.textContent = s.mode;
      el.meter.setAttribute("data-tone", st.tone);
      el.meter.querySelector("i").style.width =
        TK.clamp(st.pct, 3, 100).toFixed(1) + "%";
      el.strength.textContent =
        st.label + " · " + e.toFixed(0) + " bits · " +
        TK.duration(seconds) + " to crack offline";
      el.count.textContent =
        values.length + (values.length === 1 ? " value" : " values");
    }

    function persist() {
      TK.save("pw-gen", s);
    }

    function pushHistory(list) {
      var hist = TK.load("pw-hist", []);
      list.forEach(function (v) {
        hist.unshift({ v: v, t: Date.now() });
      });
      hist = hist.slice(0, 6);
      TK.save("pw-hist", hist);
      paintHistory();
    }

    function paintHistory() {
      var hist = TK.load("pw-hist", []);
      el.history.textContent = "";
      if (!hist.length) {
        var p = document.createElement("p");
        p.className = "hint";
        p.textContent = "Nothing generated yet in this browser.";
        el.history.appendChild(p);
        return;
      }
      hist.forEach(function (item) {
        el.history.appendChild(row(item.v));
      });
    }

    function generate() {
      read();
      persist();

      if (s.mode === "password" && !passwordPool(s)) {
        values = [];
        paintOutput();
        el.out.textContent = "";
        var warn = document.createElement("div");
        warn.className = "callout";
        warn.setAttribute("data-tone", "bad");
        warn.textContent = "Select at least one character class to generate a password.";
        el.out.appendChild(warn);
        paintStats();
        return;
      }

      var made = [];
      for (var i = 0; i < s.qty; i++) {
        if (s.mode === "password") made.push(makePassword(s, s.len));
        else if (s.mode === "passphrase") made.push(makePassphrase(s));
        else made.push(makePin(s));
      }

      if (s.mode === "password" && s.noRepeat) {
        var poolSize = passwordPool(s).length;
        if (s.len > poolSize) {
          TK.toast("No-repeat caps length at " + poolSize + " characters");
        }
      }

      values = made;
      paintOutput();
      paintStats();
      pushHistory(made.slice(0, 2));
    }

    /* ---- wiring */
    modeButtons.forEach(function (b) {
      b.addEventListener("click", function () {
        s.mode = b.getAttribute("data-mode");
        paintControls();
        generate();
      });
    });

    [el.len, el.words, el.pin, el.qty].forEach(function (r) {
      r.addEventListener("input", function () {
        el.lenOut.textContent = el.len.value;
        el.wordsOut.textContent = el.words.value;
        el.pinOut.textContent = el.pin.value;
        el.qtyOut.textContent = el.qty.value;
        generate();
      });
    });

    [
      el.upper, el.lower, el.digits, el.symbols, el.ambiguous, el.norepeat,
      el.require, el.capitalize, el.addnum, el.pinrepeat
    ].forEach(function (c) {
      c.addEventListener("change", generate);
    });

    el.sep.addEventListener("change", generate);
    el.custom.addEventListener("input", TK.debounce(generate, 220));

    root.querySelector("#pg-go").addEventListener("click", generate);

    root.querySelector("#pg-reset").addEventListener("click", function () {
      s = Object.assign({}, DEFAULTS);
      paintControls();
      generate();
      TK.toast("Options reset");
    });

    root.querySelector("#pg-copy-all").addEventListener("click", function () {
      if (!values.length) return TK.toast("Nothing to copy yet");
      TK.copy(values.join("\n")).then(
        function () { TK.toast("Copied " + values.length + (values.length === 1 ? " value" : " values")); },
        function () { TK.toast("Copy blocked by the browser"); }
      );
    });

    root.querySelector("#pg-download").addEventListener("click", function () {
      if (!values.length) return TK.toast("Nothing to download yet");
      var d = new Date();
      var stamp =
        d.getFullYear() +
        String(d.getMonth() + 1).padStart(2, "0") +
        String(d.getDate()).padStart(2, "0");
      TK.download(
        "Devstackio Tools-" + s.mode + "-" + stamp + ".txt",
        values.join("\r\n") + "\r\n",
        "text/plain"
      );
    });

    root.querySelector("#pg-clear").addEventListener("click", function () {
      values = [];
      paintOutput();
      paintStats();
    });

    root.querySelector("#pg-history-clear").addEventListener("click", function () {
      TK.save("pw-hist", []);
      paintHistory();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "r" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (window.TB_keysEnabled && !window.TB_keysEnabled()) return;
      var tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      generate();
    });

    paintControls();
    paintHistory();
    generate();
  }

  render.about =
    "<p><b>Everything happens on your device.</b> Values come from " +
    "<code>crypto.getRandomValues</code>, the browser's cryptographically secure random source, " +
    "with rejection sampling so every character is equally likely. Nothing is sent anywhere, " +
    "and there is no account, log or server to leak.</p>" +
    "<p>Entropy is calculated from the real size of the pool you selected, not a rough score. " +
    "A 20-character password mixing all four classes has about 131 bits — far beyond what an " +
    "offline attacker can search. Passphrases trade a little entropy per character for something " +
    "you can actually type from memory; six words from this list is 48 bits, eight is 64.</p>" +
    "<p>Paste each generated value into a password manager rather than a document, and give every " +
    "account its own. Reuse, not length, is what breaks most credentials.</p>";

  TK.mount("pw-gen", render);
})();
