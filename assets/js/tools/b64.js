/* ==========================================================================
   Devstackio Tools — Base64 encode and decode
   Standard and URL-safe, both directions, with a validator that explains
   what is wrong instead of throwing.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLES = [
    { label: "hello world", value: "hello world", dir: "encode" },
    { label: "aGk=" , value: "aGk=", dir: "decode" },
    { label: "base64url", value: "SGVsbG8td29ybGQ_", dir: "decode" },
    { label: "bytes", value: "Any carnal pleasure.", dir: "encode" }
  ];

  var strict = new TextDecoder("utf-8", { fatal: true });

  function stripWs(s) {
    return String(s).replace(/[\r\n\t ]/g, "");
  }

  function repeat(ch, n) {
    var out = "";
    for (var i = 0; i < n; i++) out += ch;
    return out;
  }

  /* Returns { ok, error, hint, normalized } for a candidate base64 string. */
  function validate(str, urlSafe) {
    var s = stripWs(str);
    if (!s) return { ok: false, empty: true, error: "", hint: "", normalized: "" };

    var padAt = s.indexOf("=");
    if (padAt !== -1) {
      var tail = s.slice(padAt);
      if (!/^={1,2}$/.test(tail)) {
        return {
          ok: false,
          error: "Padding is only allowed as one or two = characters at the very end.",
          hint: "",
          normalized: ""
        };
      }
      if (padAt === 0) {
        return { ok: false, error: "The string starts with padding but has no data.", hint: "", normalized: "" };
      }
      s = s.slice(0, padAt);
    }

    var hasUrl = /[-_]/.test(s);
    var hasStd = /[+/]/.test(s);
    if (hasUrl && hasStd) {
      return {
        ok: false,
        error: "This mixes the standard and URL-safe alphabets. Pick one.",
        hint: "",
        normalized: ""
      };
    }
    if (!/^[A-Za-z0-9+/]*$/.test(s) && !/^[A-Za-z0-9\-_]*$/.test(s)) {
      var bad = s.replace(/[A-Za-z0-9+\-_]/g, "");
      return {
        ok: false,
        error: "Not valid base64: unexpected character" + (bad ? " " + JSON.stringify(bad[0]) : "") + ".",
        hint: "",
        normalized: ""
      };
    }
    if (s.length % 4 === 1) {
      return {
        ok: false,
        error: "A base64 group is 4 characters long. This one has " + s.length + ", which cannot happen.",
        hint: "",
        normalized: ""
      };
    }

    var norm = s.replace(/-/g, "+").replace(/_/g, "/");
    var missing = (4 - (norm.length % 4)) % 4;
    var padded = norm + repeat("=", missing);

    var hint = "";
    if (hasUrl && !urlSafe) {
      hint = "This looks like base64url. It was decoded anyway.";
    } else if (!hasUrl && urlSafe) {
      hint = "This looks like standard base64. It was decoded anyway.";
    } else if (missing && !urlSafe) {
      hint = "Standard base64 pads to a multiple of four. The missing padding was added.";
    } else if (!missing) {
      hint = "";
    }

    return { ok: true, error: "", hint: hint, normalized: padded };
  }

  function toText(bytes) {
    try {
      return { text: strict.decode(bytes), ok: true };
    } catch (e) {
      return { text: TK.hex(bytes), ok: false };
    }
  }

  function render(root) {
    var dir = "encode";
    var urlSafe = false;
    var pad = true;

    root.innerHTML =
      '<div class="wb wb--split">' +
      "'<style>' + " +
      "'.btn:active, .seg button:active, .copy:active {' + " +
      "'  transform: scale(0.96);' + " +
      "'}' + " +
      "'.copy.is-copied {' + " +
      "'  background: var(--signal);' + " +
      "'  color: var(--ink-faint);' + " +
      "'  border-color: var(--signal);' + " +
      "'  animation: anim-pop 220ms var(--ease);' + " +
      "'}' + " +
      "'@keyframes anim-pop {' + " +
      "'  0% { transform: scale(1); }' + " +
      "'  50% { transform: scale(0.92); opacity: 1; }' + " +
      "'  100% { transform: scale(1); opacity: 1; }' + " +
      "'}' + " +
      "'.out.is-popping {' + " +
      "'  animation: anim-result-pop 300ms var(--ease);' + " +
      "'}' + " +
      "'@keyframes anim-result-pop {' + " +
      "'  0% { transform: scale(1); opacity: 0.85; }' + " +
      "'  50% { transform: scale(1.06); opacity: 1; }' + " +
      "'  100% { transform: scale(1); opacity: 1; }' + " +
      "'}' + " +
      "'.out.is-entering {' + " +
      "'  animation: anim-result-enter 350ms var(--ease);' + " +
      "'}' + " +
      "'@keyframes anim-result-enter {' + " +
      "'  0% { transform: translateY(8px); opacity: 0.6; }' + " +
      "'  100% { transform: translateY(0); opacity: 1; }' + " +
      "'}' + " +
      "'.callout.is-shaking {' + " +
      "'  animation: anim-shake 400ms var(--ease);' + " +
      "'}' + " +
      "'@keyframes anim-shake {' + " +
      "'  0%, 100% { transform: translateX(0); }' + " +
      "'  25% { transform: translateX(-5px); }' + " +
      "'  75% { transform: translateX(5px); }' + " +
      "'}' + " +
      "'.callout.is-success {' + " +
      "'  background: var(--ok);' + " +
      "'  color: #ffffff;' + " +
      "'  animation: anim-success 400ms var(--ease);' + " +
      "'}' + " +
      "'@keyframes anim-success {' + " +
      "'  0% { background: var(--panel-2); }' + " +
      "'  50% { background: var(--ok); }' + " +
      "'  100% { background: var(--panel-2); }' + " +
      "'}' + " +
      "'@media (prefers-reduced-motion: reduce) {' + " +
      "'  .btn:active, .seg button:active, .copy:active,' + " +
      "'  .copy.is-copied, .out.is-popping, .out.is-entering,' + " +
      "'  .callout.is-shaking, .callout.is-success {' + " +
      "'    animation: none !important;' + " +
      "'    transform: none !important;' + " +
      "'    opacity: 1 !important;' + " +
      "'  }' + " +
      "'}' + " +
      "'</style>' + " +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="b64-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>direction</span></div>' +
      '<div class="seg" id="b64-dir">' +
      '<button type="button" id="b64-dir-encode" aria-pressed="true">encode</button>' +
      '<button type="button" id="b64-dir-decode" aria-pressed="false">decode</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>alphabet</span></div>' +
      '<div class="seg" id="b64-alpha">' +
      '<button type="button" id="b64-alpha-std" aria-pressed="true">standard</button>' +
      '<button type="button" id="b64-alpha-url" aria-pressed="false">url-safe</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="b64-pad" checked /> ' +
      "<span>pad the output with <code>=</code></span></label>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="b64-in"><span>text</span>' +
      '<b id="b64-char-count">0 chars</b></label>' +
      '<textarea class="tinp" id="b64-in" spellcheck="false" ' +
      'autocomplete="off" value="hello world" placeholder="Type or paste"></textarea>' +
      '<p class="hint" id="b64-hint">Everything is done in this tab.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="b64-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b id="b64-title">Encoded</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="b64-copy-out">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div id="b64-error"></div>' +
      '<div class="out" id="b64-out">—</div>' +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>input bytes</span><b id="b64-size-in">—</b></div>' +
      '<div class="stat"><span>output bytes</span><b id="b64-size-out">—</b></div>' +
      '<div class="stat"><span>input chars</span><b id="b64-chars">—</b></div>' +
      '<div class="stat"><span>growth</span><b id="b64-growth">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b id="b64-other-title">The other side</b></div>' +
      '<div class="pane-b">' +
      '<div class="out" id="b64-other">—</div>' +
      '<p class="hint" id="b64-other-note">Round-trip check.</p>' +
      "</div>" +
      '<div class="pane-h"><b>As a query parameter</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="b64-copy-query">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>percent-encoded</span></div>' +
      '<div class="out" id="b64-query">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>form-encoded</span></div>' +
      '<div class="out" id="b64-query-form">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>ready to paste</span></div>' +
      '<div class="out" id="b64-query-snippet">—</div>' +
      "</div>" +
      '<p class="hint">Percent encoding escapes everything that is not a letter, ' +
      "digit or <code>-._~</code>. Form encoding writes a space as <code>+</code>. " +
      "Both are safe to drop into a query string.</p>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      dirEncode: root.querySelector("#b64-dir-encode"),
      dirDecode: root.querySelector("#b64-dir-decode"),
      alphaStd: root.querySelector("#b64-alpha-std"),
      alphaUrl: root.querySelector("#b64-alpha-url"),
      pad: root.querySelector("#b64-pad"),
      input: root.querySelector("#b64-in"),
      charCount: root.querySelector("#b64-char-count"),
      hint: root.querySelector("#b64-hint"),
      samples: root.querySelector("#b64-samples"),
      title: root.querySelector("#b64-title"),
      out: root.querySelector("#b64-out"),
      error: root.querySelector("#b64-error"),
      other: root.querySelector("#b64-other"),
      otherTitle: root.querySelector("#b64-other-title"),
      otherNote: root.querySelector("#b64-other-note"),
      sizeIn: root.querySelector("#b64-size-in"),
      sizeOut: root.querySelector("#b64-size-out"),
      chars: root.querySelector("#b64-chars"),
      growth: root.querySelector("#b64-growth"),
      query: root.querySelector("#b64-query"),
      queryForm: root.querySelector("#b64-query-form"),
      querySnippet: root.querySelector("#b64-query-snippet"),
      clear: root.querySelector("#b64-clear"),
      copyOut: root.querySelector("#b64-copy-out"),
      copyQuery: root.querySelector("#b64-copy-query")
    };

    el.samples.innerHTML = SAMPLES.map(function (s) {
      return (
        '<button type="button" data-sample="' +
        TK.esc(s.value) +
        '" data-dir="' +
        s.dir +
        '">' +
        TK.esc(s.label) +
        "</button>"
      );
    }).join("");

    function press(on, off, value) {
      on.setAttribute("aria-pressed", value ? "true" : "false");
      off.setAttribute("aria-pressed", value ? "false" : "true");
    }

    function encode(bytes) {
      var std = TK.b64(bytes);
      if (!urlSafe) return std;
      var url = std.replace(/\+/g, "-").replace(/\//g, "_");
      if (pad) {
        while (url.length % 4) url += "=";
      } else {
        url = url.replace(/=+$/, "");
      }
      return url;
    }
    function paint() {
      var text = el.input.value;
      var out = "";
      var other = "";
      var otherNote = "";
      var inBytes = TK.utf8(text).length;
      var error = "";
      var hint = "";

      el.charCount.textContent = text.length + (text.length === 1 ? " char" : " chars");
      el.chars.textContent = String(text.length);
      el.sizeIn.textContent = String(inBytes);
      el.pad.disabled = !urlSafe;

      if (dir === "encode") {
        el.title.textContent = "Encoded";
        el.otherTitle.textContent = "The other side";
        var bytes = TK.utf8(text);
        out = encode(bytes);
        var back = validate(out, urlSafe);
        if (back.ok) {
          var raw = TK.unb64(back.normalized);
          var t = toText(raw);
          other = t.text;
          otherNote = t.ok
            ? "Decoded back from the result above. Round trip holds."
            : "The result is not valid UTF-8, so this is the hex of the same bytes.";
        } else {
          other = "";
          otherNote = back.error;
        }
        el.hint.textContent =
          "Standard base64 uses + and / and pads to a multiple of four. " +
          "URL-safe base64 replaces them with - and _.";
      } else {
        el.title.textContent = "Decoded";
        el.otherTitle.textContent = "The other side";
        var v = validate(text, urlSafe);
        if (v.empty) {
          error = "";
          hint = "Paste a base64 string to decode it.";
        } else if (!v.ok) {
          error = v.error;
          hint = "";
        } else {
          var bytes2;
          try {
            bytes2 = TK.unb64(v.normalized);
          } catch (e) {
            bytes2 = null;
            error = "That string could not be decoded. It is not valid base64.";
          }
          if (bytes2) {
            var t2 = toText(bytes2);
            out = t2.text;
            other = encode(bytes2);
            otherNote = t2.ok
              ? "Re-encoded from the decoded bytes."
              : "The bytes are not valid UTF-8, so the decoded text above is shown as hex.";
            hint = v.hint || "";
          }
        }
      }

      if (error) {
        el.error.innerHTML =
          '<div class="callout" data-tone="bad"><b>Cannot decode.</b> ' +
          TK.esc(error) +
          "</div>";
      } else {
        el.error.innerHTML = "";
      }

      el.out.textContent = out === "" ? "—" : out;
      el.other.textContent = other === "" ? "—" : other;
      el.otherNote.textContent = otherNote;
      el.sizeOut.textContent = String(out === "" ? 0 : TK.utf8(out).length);
      el.growth.textContent =
        inBytes === 0 ? "—" : Math.round((TK.utf8(out).length / inBytes) * 100) + "%";

      if (dir === "encode") {
        el.hint.textContent =
          "Standard base64 uses + and / and pads to a multiple of four. " +
          "URL-safe base64 replaces them with - and _.";
      } else {
        el.hint.textContent = hint || "Paste a base64 string to decode it.";
      }

      var q = out === "" ? "" : encodeURIComponent(out);
      var qf = out === "" ? "" : q.replace(/%20/g, "+");
      el.query.textContent = q === "" ? "—" : q;
      el.queryForm.textContent = qf === "" ? "—" : qf;
      el.querySnippet.textContent =
        q === "" ? "—" : "?data=" + q;
    }

    el.dirEncode.addEventListener("click", function () {
      dir = "encode";
      press(el.dirEncode, el.dirDecode, true);
      paint();
    });
    el.dirDecode.addEventListener("click", function () {
      dir = "decode";
      press(el.dirDecode, el.dirEncode, true);
      paint();
    });
    el.alphaStd.addEventListener("click", function () {
      urlSafe = false;
      el.pad.checked = true;
      el.pad.disabled = true;
      press(el.alphaStd, el.alphaUrl, true);
      paint();
    });
    el.alphaUrl.addEventListener("click", function () {
      urlSafe = true;
      el.pad.disabled = false;
      press(el.alphaUrl, el.alphaStd, true);
      paint();
    });
    el.pad.addEventListener("change", function () {
      pad = el.pad.checked;
      paint();
    });

    el.input.addEventListener(
      "input",
      TK.debounce(paint, 80)
    );

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      dir = btn.getAttribute("data-dir");
      press(el.dirEncode, el.dirDecode, dir === "encode");
      el.input.value = btn.getAttribute("data-sample");
      paint();
    });

    el.clear.addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    el.copyOut.addEventListener("click", function () {
      var v = el.out.textContent;
      if (!v || v === "—") return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyOut, v);
    });

    el.copyQuery.addEventListener("click", function () {
      var v = el.query.textContent;
      if (!v || v === "—") return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyQuery, v);
    });

    paint();
  }

  render.about =
    "<p><b>What base64 is.</b> A way of writing arbitrary bytes with six bits " +
    "of printable ASCII per character. Three bytes become four characters, so " +
    "the output is about a third larger than the input. It is an encoding, not " +
    "encryption: anyone can read it.</p>" +
    "<p><b>Standard and URL-safe.</b> Standard base64 uses <code>+</code> and " +
    "<code>/</code>, both of which have to be escaped in a URL. The URL-safe " +
    "variant, sometimes called base64url, swaps them for <code>-</code> and " +
    "<code>_</code> and leaves off the <code>=</code> padding. JSON Web " +
    "Tokens use the unpadded URL-safe form.</p>" +
    "<p><b>Decoding is checked, not guessed.</b> The page validates the " +
    "alphabet, the padding and the group length before decoding, and says " +
    "which of those failed. Everything runs in the browser, so nothing you " +
    "paste is sent anywhere.</p>";

  TK.mount("b64", render);
})();
