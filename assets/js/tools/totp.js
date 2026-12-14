/* ==========================================================================
   DevstackIO Tools — TOTP code generator
   RFC 6238 codes from your own Base32 secret. HMAC-SHA1 by default, with
   SHA-256 and SHA-512 available. The secret never leaves this tab.
   ========================================================================== */

(function () {
  "use strict";

  var B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

  var ALGOS = [
    { id: "sha1", name: "SHA1", hmac: "hmacSha1" },
    { id: "sha256", name: "SHA256", hmac: "hmacSha256" },
    { id: "sha512", name: "SHA512", hmac: "hmacSha512" }
  ];

  function b32Decode(str) {
    var s = String(str).replace(/[\s\r\n]+/g, "").replace(/=+$/, "").toUpperCase();
    if (!s) return { bytes: new Uint8Array(0), error: "" };
    for (var i = 0; i < s.length; i++) {
      if (B32.indexOf(s.charAt(i)) < 0) {
        return {
          bytes: null,
          error:
            "That secret contains " +
            JSON.stringify(s.charAt(i)) +
            ", which is not in the base32 alphabet. Base32 uses A-Z and 2-7."
        };
      }
    }
    if (s.length % 8 === 1) {
      return {
        bytes: null,
        error:
          "A base32 group is 8 characters. This secret has " +
          s.length +
          ", which cannot be a whole number of groups."
      };
    }
    var bits = 0;
    var value = 0;
    var out = [];
    for (var j = 0; j < s.length; j++) {
      value = (value << 5) | B32.indexOf(s.charAt(j));
      bits += 5;
      if (bits >= 8) {
        out.push((value >>> (bits - 8)) & 255);
        bits -= 8;
        value &= (1 << bits) - 1;
      }
    }
    return { bytes: new Uint8Array(out), error: "" };
  }

  function b32Encode(bytes) {
    var bits = 0;
    var value = 0;
    var out = "";
    for (var i = 0; i < bytes.length; i++) {
      value = (value << 8) | bytes[i];
      bits += 8;
      while (bits >= 5) {
        out += B32.charAt((value >>> (bits - 5)) & 31);
        bits -= 5;
        value &= (1 << bits) - 1;
      }
    }
    if (bits > 0) out += B32.charAt((value << (5 - bits)) & 31);
    while (out.length % 8) out += "=";
    return out;
  }

  function counterBytes(n) {
    var b = new Uint8Array(8);
    var v = n;
    for (var i = 7; i >= 0; i--) {
      b[i] = v % 256;
      v = Math.floor(v / 256);
    }
    return b;
  }

  function hotp(key, counter, digits, algoId) {
    var msg = counterBytes(counter);
    var hex;
    if (algoId === "sha256") hex = THash.hmacSha256(key, msg);
    else if (algoId === "sha512") hex = THash.hmacSha512(key, msg);
    else hex = THash.hmacSha1(key, msg);
    var h = TK.unhex(hex);
    var offset = h[h.length - 1] & 0x0f;
    var bin =
      ((h[offset] & 0x7f) << 24) |
      (h[offset + 1] << 16) |
      (h[offset + 2] << 8) |
      h[offset + 3];
    var code = bin % Math.pow(10, digits);
    var out = String(code);
    while (out.length < digits) out = "0" + out;
    return out;
  }

  function group(str, size) {
    var out = [];
    for (var i = 0; i < str.length; i += size) {
      out.push(str.substr(i, size));
    }
    return out.join(" ");
  }

  function render(root) {
    var timer = null;
    var current = { code: "", counter: 0, remaining: 0, error: "" };

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Secret</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="totp-new">new secret</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="totp-secret"><span>base32 secret</span>' +
      '<b id="totp-secret-len">0 chars</b></label>' +
      '<input class="inp" id="totp-secret" type="text" autocomplete="off" ' +
      'spellcheck="false" value="GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ" ' +
      'placeholder="GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ">' +
      '<p class="hint">RFC 4648 base32, no padding needed, lower case is fine. ' +
      "The field starts with the example secret from the RFC, so the page " +
      "works straight away. Put your own in before you trust a code. Your " +
      "secret is read here and nowhere else.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="totp-algo"><span>algorithm</span></label>' +
      '<select class="sel" id="totp-algo">' +
      ALGOS.map(function (a) {
        return (
          '<option value="' + a.id + '"' +
          (a.id === "sha1" ? " selected" : "") +
          ">" +
          TK.esc(a.name) +
          "</option>"
        );
      }).join("") +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="totp-digits"><span>digits</span></label>' +
      '<select class="sel" id="totp-digits">' +
      '<option value="6" selected>6 digits</option>' +
      '<option value="8">8 digits</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="totp-step"><span>time step, seconds</span>' +
      '<b id="totp-step-label">30</b></label>' +
      '<input class="inp" id="totp-step" type="number" min="1" max="600" step="1" value="30">' +
      '<p class="hint">30 seconds is the RFC 6238 default and what most apps use.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="totp-at"><span>evaluate at</span></label>' +
      '<input class="inp" id="totp-at" type="number" step="1" placeholder="unix seconds">' +
      '<p class="hint">Leave empty for the live code. Put a unix time here to ' +
      "compute the code for that moment.</p>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Code</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="totp-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div id="totp-error"></div>' +
      '<div class="out out--big" id="totp-code">—</div>' +
      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>seconds left in this window</span>' +
      '<b id="totp-remaining">—</b></div>' +
      '<div class="meter" id="totp-meter" data-tone="ok"><i></i></div>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>counter</span><b id="totp-counter">—</b></div>' +
      '<div class="stat"><span>previous window</span><b id="totp-prev">—</b></div>' +
      '<div class="stat"><span>next window</span><b id="totp-next">—</b></div>' +
      '<div class="stat"><span>secret bytes</span><b id="totp-bytes">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Add to an authenticator</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="totp-copy-uri">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="totp-issuer"><span>issuer</span></label>' +
      '<input class="inp" id="totp-issuer" type="text" autocomplete="off" ' +
      'spellcheck="false" value="DevstackIO Tools">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="totp-account"><span>account</span></label>' +
      '<input class="inp" id="totp-account" type="text" autocomplete="off" ' +
      'spellcheck="false" value="user@example.com">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>otpauth uri</span></div>' +
      '<div class="out" id="totp-uri">—</div>' +
      '<p class="hint">This is the plain text a QR code would carry. An ' +
      "authenticator reads it and shows the same code.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>secret, grouped</span></div>' +
      '<div class="out" id="totp-grouped">—</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Base32 encoder</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="totp-b32-in"><span>text to encode</span></label>' +
      '<input class="inp" id="totp-b32-in" type="text" autocomplete="off" ' +
      'spellcheck="false" value="12345678901234567890">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>base32</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="totp-copy-b32">copy</button></div>' +
      '<div class="out" id="totp-b32-out">—</div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="totp-use-b32">use as secret</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      secret: root.querySelector("#totp-secret"),
      secretLen: root.querySelector("#totp-secret-len"),
      algo: root.querySelector("#totp-algo"),
      digits: root.querySelector("#totp-digits"),
      step: root.querySelector("#totp-step"),
      stepLabel: root.querySelector("#totp-step-label"),
      at: root.querySelector("#totp-at"),
      newSecret: root.querySelector("#totp-new"),
      code: root.querySelector("#totp-code"),
      error: root.querySelector("#totp-error"),
      remaining: root.querySelector("#totp-remaining"),
      meter: root.querySelector("#totp-meter"),
      counter: root.querySelector("#totp-counter"),
      prev: root.querySelector("#totp-prev"),
      next: root.querySelector("#totp-next"),
      bytes: root.querySelector("#totp-bytes"),
      issuer: root.querySelector("#totp-issuer"),
      account: root.querySelector("#totp-account"),
      uri: root.querySelector("#totp-uri"),
      grouped: root.querySelector("#totp-grouped"),
      b32In: root.querySelector("#totp-b32-in"),
      b32Out: root.querySelector("#totp-b32-out"),
      copy: root.querySelector("#totp-copy"),
      copyUri: root.querySelector("#totp-copy-uri"),
      copyB32: root.querySelector("#totp-copy-b32"),
      useB32: root.querySelector("#totp-use-b32")
    };

    function settings() {
      var step = parseInt(el.step.value, 10);
      if (!isFinite(step) || step < 1) step = 30;
      if (step > 600) step = 600;
      var digits = parseInt(el.digits.value, 10);
      if (digits !== 8) digits = 6;
      return { step: step, digits: digits, algo: el.algo.value };
    }

    function paint() {
      var s = settings();
      el.stepLabel.textContent = String(s.step);

      var raw = el.secret.value;
      var clean = raw.replace(/[\s\r\n]+/g, "").replace(/=+$/, "").toUpperCase();
      el.secretLen.textContent = clean.length + (clean.length === 1 ? " char" : " chars");

      var fixed = el.at.value.trim();
      var now = fixed === "" ? Math.floor(Date.now() / 1000) : parseInt(fixed, 10);
      if (!isFinite(now)) now = Math.floor(Date.now() / 1000);

      var decoded = b32Decode(raw);

      if (!raw.trim()) {
        el.error.innerHTML =
          '<div class="callout">Enter a base32 secret, or make one with the ' +
          "button at the top.</div>";
        el.code.textContent = "—";
        el.remaining.textContent = "—";
        el.counter.textContent = "—";
        el.prev.textContent = "—";
        el.next.textContent = "—";
        el.bytes.textContent = "0";
        el.meter.firstElementChild.style.width = "0%";
        el.uri.textContent = "—";
        el.grouped.textContent = "—";
        current = { code: "", counter: 0, remaining: 0, error: "" };
        return;
      }

      if (decoded.error) {
        el.error.innerHTML =
          '<div class="callout" data-tone="bad"><b>That is not a base32 ' +
          "secret.</b> " +
          TK.esc(decoded.error) +
          "</div>";
        el.code.textContent = "—";
        el.remaining.textContent = "—";
        el.counter.textContent = "—";
        el.prev.textContent = "—";
        el.next.textContent = "—";
        el.bytes.textContent = "—";
        el.meter.firstElementChild.style.width = "0%";
        current = { code: "", counter: 0, remaining: 0, error: decoded.error };
        el.uri.textContent = "—";
        el.grouped.textContent = "—";
        return;
      }

      el.error.innerHTML = "";
      var key = decoded.bytes;
      var counter = Math.floor(now / s.step);
      var code = hotp(key, counter, s.digits, s.algo);

      current = { code: code, counter: counter, remaining: 0, error: "" };

      el.code.textContent = code;
      el.counter.textContent = String(counter);
      el.prev.textContent = hotp(key, counter - 1, s.digits, s.algo);
      el.next.textContent = hotp(key, counter + 1, s.digits, s.algo);
      el.bytes.textContent = String(key.length);

      var elapsed = now % s.step;
      var remaining = s.step - elapsed;
      if (remaining === s.step) remaining = 0;
      if (remaining === s.step) remaining = 0;
      if (fixed !== "") {
        el.remaining.textContent = fixed;
        el.meter.firstElementChild.style.width = "0%";
        el.meter.setAttribute("data-tone", "warn");
      } else {
        el.remaining.textContent = String(remaining) + " s";
        var pct = (remaining / s.step) * 100;
        el.meter.firstElementChild.style.width = Math.max(1, pct) + "%";
        el.meter.setAttribute("data-tone", remaining > s.step / 2 ? "ok" : "warn");
      }

      var issuer = el.issuer.value || "DevstackIO Tools";
      var account = el.account.value || "user@example.com";
      var algoName = s.algo === "sha256" ? "SHA256" : s.algo === "sha512" ? "SHA512" : "SHA1";
      el.uri.textContent =
        "otpauth://totp/" +
        encodeURIComponent(issuer) +
        ":" +
        encodeURIComponent(account) +
        "?secret=" +
        clean +
        "&issuer=" +
        encodeURIComponent(issuer) +
        "&algorithm=" +
        algoName +
        "&digits=" +
        s.digits +
        "&period=" +
        s.step;
      el.grouped.textContent = clean ? group(clean, 4) : "—";
    }

    function tick() {
      if (el.at.value.trim() !== "") return;
      paint();
    }

    el.secret.addEventListener("input", TK.debounce(paint, 90));
    el.algo.addEventListener("change", paint);
    el.digits.addEventListener("change", paint);
    el.step.addEventListener("input", TK.debounce(paint, 120));
    el.at.addEventListener("input", TK.debounce(paint, 120));
    el.issuer.addEventListener("input", TK.debounce(paint, 200));
    el.account.addEventListener("input", TK.debounce(paint, 200));

    el.newSecret.addEventListener("click", function () {
      var b = new Uint8Array(20);
      window.crypto.getRandomValues(b);
      el.secret.value = b32Encode(b).replace(/=+$/, "");
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!current.code) return TK.toast("No code yet");
      TK.copyFrom(el.copy, current.code);
    });

    el.copyUri.addEventListener("click", function () {
      var v = el.uri.textContent;
      if (!v || v === "—") return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyUri, v);
    });

    el.copyB32.addEventListener("click", function () {
      var v = el.b32Out.textContent;
      if (!v || v === "—") return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyB32, v);
    });

    el.useB32.addEventListener("click", function () {
      var encoded = b32Encode(TK.utf8(el.b32In.value)).replace(/=+$/, "");
      el.secret.value = encoded;
      paint();
    });

    el.b32In.addEventListener(
      "input",
      TK.debounce(function () {
        el.b32Out.textContent = b32Encode(TK.utf8(el.b32In.value));
      }, 90)
    );

    el.b32Out.textContent = b32Encode(TK.utf8(el.b32In.value));

    if (!timer) timer = setInterval(tick, 250);

    paint();
  }

  render.about =
    "<p><b>What a TOTP is.</b> A one-time password derived from a shared " +
    "secret and the current time. The secret is decoded from base32, the " +
    "clock is divided into steps of 30 seconds, and the step number is " +
    "signed with HMAC. The last few bits of the HMAC say which part of it is " +
    "the code.</p>" +
    "<p><b>What the window means.</b> The code is valid for the whole 30 " +
    "second step, so both ends of the window are shown: the previous code, " +
    "for a device whose clock runs slow, and the next one, for a clock that " +
    "runs fast. The meter shows how much of the current step is left.</p>" +
    "<p><b>The maths.</b> The secret is decoded with RFC 4648 base32, which " +
    "uses A-Z and 2-7 and is case insensitive. The step number is written as " +
    "an eight byte big-endian counter, the HMAC is taken over it, and the " +
    "code is the last six or eight digits of the dynamic truncation. Type a " +
    "unix time into <code>evaluate at</code> to reproduce the code for a " +
    "particular moment, which is how the RFC test vectors are checked.</p>" +
    "<p><b>Nothing leaves the page.</b> The secret is never stored, logged " +
    "or sent. Close the tab and it is gone. If this is a real account, " +
    "rotate the secret if you ever pasted it anywhere you did not trust.</p>";

  TK.mount("totp", render);
})();
