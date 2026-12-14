/* ==========================================================================
   DevstackIO Tools — Text and Binary
   Convert between text and binary encodings: hex, Base64, Base64URL and
   raw binary digits (bits). Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------- modes */

  /* text -> hex */
  function toHex(text) {
    var bytes = TK.utf8(text);
    return TK.hex(bytes);
  }

  /* hex -> text */
  function fromHex(hex) {
    var bytes = TK.unhex(hex);
    return TK.fromUtf8(bytes);
  }

  /* text -> base64 */
  function toB64(text) {
    return TK.b64utf8(text);
  }

  /* base64 -> text */
  function fromB64(b64) {
    return TK.unb64utf8(b64);
  }

  /* text -> base64url */
  function toB64url(text) {
    return TK.b64url(TK.utf8(text));
  }

  /* base64url -> text */
  function fromB64url(b64u) {
    return TK.fromUtf8(TK.unb64url(b64u));
  }

  /* text -> binary digits */
  function toBits(text) {
    var bytes = TK.utf8(text);
    var out = "";
    for (var i = 0; i < bytes.length; i++) {
      var b = bytes[i];
      for (var bit = 7; bit >= 0; bit--) {
        out += (b >> bit) & 1;
      }
    }
    return out;
  }

  /* binary digits -> text */
  function fromBits(bits) {
    var clean = String(bits).replace(/[^01]/g, "");
    if (clean.length % 8 !== 0) return "";
    var bytes = new Uint8Array(clean.length / 8);
    for (var i = 0; i < bytes.length; i++) {
      var v = 0;
      for (var b = 0; b < 8; b++) {
        v = (v << 1) | (clean.charCodeAt(i * 8 + b) === 49 ? 1 : 0);
      }
      bytes[i] = v;
    }
    return TK.fromUtf8(bytes);
  }

  var MODES = [
    { id: "hex", label: "Hexadecimal", to: toHex, from: fromHex,
      desc: "Each byte as two hex digits." },
    { id: "b64", label: "Base64", to: toB64, from: fromB64,
      desc: "Standard Base64 with + / and = padding." },
    { id: "b64url", label: "Base64URL", to: toB64url, from: fromB64url,
      desc: "URL-safe Base64 with - _ and no padding." },
    { id: "bits", label: "Binary digits", to: toBits, from: fromBits,
      desc: "Each byte as 8 bits (0 and 1)." }
  ];

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Encode</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="tb-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="tb-text"><span>text</span>' +
      '<b id="tb-count">0 characters</b></label>' +
      '<textarea class="tinp" id="tb-text" rows="8" spellcheck="false" ' +
      'placeholder="Type or paste text."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>encoding</span></div>' +
      '<div class="seg" id="tb-modes"></div>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="tb-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="tb-mode-name" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="out" id="tb-out" style="margin-top:14px;max-height:340px;overflow:auto"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="tb-copy">copy result</button>' +
      '<button class="btn btn--sm" type="button" id="tb-download">download</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      text: root.querySelector("#tb-text"),
      count: root.querySelector("#tb-count"),
      modes: root.querySelector("#tb-modes"),
      modeName: root.querySelector("#tb-mode-name"),
      out: root.querySelector("#tb-out"),
      samples: root.querySelector("#tb-samples")
    };

    var mode = "hex";

    var SAMPLES = [
      {
        label: "hello",
        text: "Hello, World!"
      },
      {
        label: "emoji",
        text: "Hi 👋🌍"
      }
    ];

    el.modes.innerHTML = MODES.map(function (m) {
      return (
        '<button type="button" id="tb-mode-' +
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
      var text = el.text.value;
      var m = currentMode();
      var out = m.to(text);
      el.out.textContent = out;
      el.count.textContent = TK.fmt(text.length, 0) + " characters";
      markActive();
    }

    el.text.addEventListener("input", TK.debounce(paint, 80));

    el.modes.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      mode = btn.getAttribute("data-mode");
      paint();
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.text.value = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)].text;
      paint();
    });

    root.querySelector("#tb-clear").addEventListener("click", function () {
      el.text.value = "";
      paint();
      el.text.focus();
    });

    root.querySelector("#tb-copy").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, el.out.textContent);
    });

    root.querySelector("#tb-download").addEventListener("click", function () {
      if (!el.out.textContent) return TK.toast("Nothing to download yet");
      TK.download(currentMode().id + ".txt", el.out.textContent, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Converts text to and from four binary encodings: " +
    "hexadecimal, Base64, Base64URL and raw binary digits (bits). Pick an " +
    "encoding, type text, and see the encoded result.</p>" +
    "<p><b>Encodings.</b> Hex writes each byte as two hex digits. Base64 uses " +
    "the standard alphabet with + / and = padding. Base64URL is URL-safe " +
    "(- _ and no padding). Binary digits write each byte as eight 0/1 bits.</p>" +
    "<p><b>Unicode.</b> All encodings operate on UTF-8 bytes, so emoji and " +
    "non-ASCII text are preserved exactly.</p>" +
    "<p><b>Privacy.</b> The conversion happens in this tab. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("text-binary", render);
})();
