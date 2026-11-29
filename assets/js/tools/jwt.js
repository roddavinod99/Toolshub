/* ==========================================================================
   Devstackio Tools — JWT decoder
   Read the header and the payload of a JSON Web Token, list the registered
   claims, check the expiry, and verify an HMAC signature if you hold the
   secret. The token never leaves the page.
   ========================================================================== */

(function () {
  "use strict";

  var CLAIMS = [
    { id: "iss", label: "issuer", kind: "text" },
    { id: "sub", label: "subject", kind: "text" },
    { id: "aud", label: "audience", kind: "text" },
    { id: "exp", label: "expires", kind: "time" },
    { id: "nbf", label: "not before", kind: "time" },
    { id: "iat", label: "issued at", kind: "time" },
    { id: "jti", label: "jwt id", kind: "text" }
  ];

  function b64urlDecode(seg) {
    if (!/^[A-Za-z0-9_-]*$/.test(seg)) {
      throw new Error("This part of the token is not base64url.");
    }
    var s = seg.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return TK.unb64(s);
  }

  function b64urlEncode(bytes) {
    return TK.b64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  /* HMAC over a raw secret, for the algorithms the toolkit does not carry. */
  function hmacHex(globalName, blockSize, keyBytes, message) {
    var k = keyBytes;
    if (k.length > blockSize) {
      var kh = window[globalName].create();
      kh.update(k);
      k = new Uint8Array(kh.arrayBuffer());
    }
    var pad = new Uint8Array(blockSize);
    pad.set(k);
    var inner = new Uint8Array(blockSize);
    var outer = new Uint8Array(blockSize);
    for (var i = 0; i < blockSize; i++) {
      inner[i] = pad[i] ^ 0x36;
      outer[i] = pad[i] ^ 0x5c;
    }
    var msg = TK.utf8(message);
    var innerMsg = new Uint8Array(blockSize + msg.length);
    innerMsg.set(inner);
    innerMsg.set(msg, blockSize);
    var ih = window[globalName].create();
    ih.update(innerMsg);
    var innerHash = new Uint8Array(ih.arrayBuffer());
    var oh = window[globalName].create();
    oh.update(outer);
    oh.update(innerHash);
    return TK.hex(new Uint8Array(oh.arrayBuffer()));
  }

  function hmacFor(alg, keyBytes, message) {
    if (alg === "HS256") return THash.hmacSha256(keyBytes, message);
    if (alg === "HS512") return THash.hmacSha512(keyBytes, message);
    if (alg === "HS384") return hmacHex("sha384", 128, keyBytes, message);
    if (alg === "HS1") return THash.hmacSha1(keyBytes, message);
    return null;
  }

  function prettyTime(seconds) {
    if (seconds == null || !isFinite(seconds)) return "—";
    var d = new Date(seconds * 1000);
    function p(n) {
      return (n < 10 ? "0" : "") + n;
    }
    return (
      d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
      " " + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds())
    );
  }

  function humanSpan(seconds) {
    var s = Math.floor(Math.abs(seconds));
    var days = Math.floor(s / 86400);
    var hours = Math.floor((s % 86400) / 3600);
    var mins = Math.floor((s % 3600) / 60);
    var secs = s % 60;
    var out = [];
    if (days) out.push(days + (days === 1 ? " day" : " days"));
    if (hours) out.push(hours + (hours === 1 ? " hour" : " hours"));
    if (!days && !hours) {
      if (mins) out.push(mins + (mins === 1 ? " minute" : " minutes"));
      else out.push(secs + (secs === 1 ? " second" : " seconds"));
    }
    return out.join(" ") || "0 seconds";
  }

  function render(root) {
    var visible = false;

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Token</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jwt-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="jwt-in"><span>json web token</span>' +
      '<b id="jwt-len">0 chars</b></label>' +
      '<textarea class="tinp" id="jwt-in" spellcheck="false" ' +
      'autocomplete="off" placeholder="eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature"></textarea>' +
      '<p class="hint">Decoded in this tab. The token is never sent anywhere, ' +
      "and it is not written to storage.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="jwt-secret"><span>hmac secret</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jwt-show" ' +
      'aria-pressed="false">show</button></label>' +
      '<input class="inp" id="jwt-secret" type="password" autocomplete="off" ' +
      'spellcheck="false" value="s3cr3t" placeholder="only needed to check the signature">' +
      '<p class="hint">Used once, in memory, to recompute the HMAC. The field ' +
      "starts with a demo secret and a token signed with it, so the page " +
      "works straight away. Replace both with your own.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="jwt-samples"></div>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jwt-make">make a sample token</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Decoded</b><span id="jwt-state" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="jwt-warnings"></div>' +
      '<div class="statgrid">' +
      '<div class="stat"><span>algorithm</span><b id="jwt-alg">—</b></div>' +
      '<div class="stat"><span>type</span><b id="jwt-typ">—</b></div>' +
      '<div class="stat"><span>expires in</span><b id="jwt-remain">—</b></div>' +
      '<div class="stat"><span>segments</span><b id="jwt-segments">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Claims</b></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>claim</th><th>value</th><th>meaning</th>" +
      '</tr></thead><tbody id="jwt-claims">' +
      '<tr><td colspan="3">Paste a token to read its claims.</td></tr>' +
      "</tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>Signature</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>result</span></div>' +
      '<div id="jwt-verify">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>signature as sent</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jwt-copy-sig">copy</button></div>' +
      '<div class="out" id="jwt-sig">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>recomputed</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jwt-copy-calc">copy</button></div>' +
      '<div class="out" id="jwt-calc">—</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Raw</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>header, base64url</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jwt-copy-h">copy</button></div>' +
      '<div class="out" id="jwt-h64">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>header, json</span></div>' +
      '<div class="out" id="jwt-hjson">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>payload, base64url</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="jwt-copy-p">copy</button></div>' +
      '<div class="out" id="jwt-p64">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>payload, json</span></div>' +
      '<div class="out" id="jwt-pjson">—</div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#jwt-in"),
      len: root.querySelector("#jwt-len"),
      secret: root.querySelector("#jwt-secret"),
      show: root.querySelector("#jwt-show"),
      samples: root.querySelector("#jwt-samples"),
      make: root.querySelector("#jwt-make"),
      state: root.querySelector("#jwt-state"),
      warnings: root.querySelector("#jwt-warnings"),
      alg: root.querySelector("#jwt-alg"),
      typ: root.querySelector("#jwt-typ"),
      remain: root.querySelector("#jwt-remain"),
      segments: root.querySelector("#jwt-segments"),
      claims: root.querySelector("#jwt-claims"),
      verify: root.querySelector("#jwt-verify"),
      sig: root.querySelector("#jwt-sig"),
      calc: root.querySelector("#jwt-calc"),
      h64: root.querySelector("#jwt-h64"),
      hjson: root.querySelector("#jwt-hjson"),
      p64: root.querySelector("#jwt-p64"),
      pjson: root.querySelector("#jwt-pjson"),
      clear: root.querySelector("#jwt-clear")
    };

    var SAMPLES = [
      { label: "hs256", id: "hs256" },
      { label: "hs512", id: "hs512" },
      { label: "alg none", id: "none" },
      { label: "not a token", id: "bad" }
    ];

    el.samples.innerHTML = SAMPLES.map(function (s) {
      return '<button type="button" data-sample="' + s.id + '">' + TK.esc(s.label) + "</button>";
    }).join("");

    function warnings(list) {
      if (!list.length) {
        el.warnings.innerHTML = "";
        return;
      }
      el.warnings.innerHTML = list
        .map(function (w) {
          return (
            '<div class="callout" data-tone="' +
            w.tone +
            '" style="margin-bottom:10px"><b>' +
            TK.esc(w.title) +
            "</b> " +
            w.body +
            "</div>"
          );
        })
        .join("");
    }

    function paint() {
      var token = el.input.value.trim();
      el.len.textContent = token.length + (token.length === 1 ? " char" : " chars");
      el.segments.textContent = token ? String(token.split(".").length) : "—";

      if (!token) {
        el.state.textContent = "empty";
        el.alg.textContent = "—";
        el.typ.textContent = "—";
        el.remain.textContent = "—";
        el.claims.innerHTML = '<tr><td colspan="3">Paste a token to read its claims.</td></tr>';
        el.verify.innerHTML = "—";
        el.sig.textContent = "—";
        el.calc.textContent = "—";
        el.h64.textContent = "—";
        el.hjson.textContent = "—";
        el.p64.textContent = "—";
        el.pjson.textContent = "—";
        warnings([]);
        return;
      }

      var parts = token.split(".");
      if (parts.length !== 3) {
        el.state.textContent = "not a jwt";
        el.alg.textContent = "—";
        el.typ.textContent = "—";
        el.remain.textContent = "—";
        el.claims.innerHTML = '<tr><td colspan="3">A JWT has three parts separated by dots.</td></tr>';
        el.verify.innerHTML =
          '<div class="callout" data-tone="bad">This is not a JSON Web Token. ' +
          "A JWT is <code>header.payload.signature</code>.</div>";
        el.sig.textContent = parts[2] || "—";
        el.calc.textContent = "—";
        el.h64.textContent = parts[0] || "—";
        el.hjson.textContent = "—";
        el.p64.textContent = parts[1] || "—";
        el.pjson.textContent = "—";
        warnings([]);
        return;
      }

      var header = null;
      var payload = null;
      var err = "";
      try {
        header = JSON.parse(TK.fromUtf8(b64urlDecode(parts[0])));
      } catch (e) {
        err = "The header is not readable: " + e.message;
      }
      try {
        payload = JSON.parse(TK.fromUtf8(b64urlDecode(parts[1])));
      } catch (e) {
        err = err || "The payload is not readable: " + e.message;
      }
      if (!err && (!header || typeof header !== "object" || Array.isArray(header))) {
        err = "The header is not a JSON object.";
      }
      if (!err && (!payload || typeof payload !== "object" || Array.isArray(payload))) {
        err = "The payload is not a JSON object.";
      }

      if (err) {
        el.state.textContent = "unreadable";
        el.alg.textContent = "—";
        el.typ.textContent = "—";
        el.remain.textContent = "—";
        el.claims.innerHTML = '<tr><td colspan="3">' + TK.esc(err) + "</td></tr>";
        el.verify.innerHTML =
          '<div class="callout" data-tone="bad">' + TK.esc(err) + "</div>";
        el.sig.textContent = parts[2] || "—";
        el.calc.textContent = "—";
        el.h64.textContent = parts[0];
        el.hjson.textContent = "—";
        el.p64.textContent = parts[1];
        el.pjson.textContent = "—";
        warnings([]);
        return;
      }

      var alg = header.alg || "(none)";
      el.state.textContent = "decoded";
      el.alg.textContent = alg;
      el.typ.textContent = header.typ || "—";
      el.h64.textContent = parts[0];
      el.hjson.textContent = JSON.stringify(header, null, 2);
      el.p64.textContent = parts[1];
      el.pjson.textContent = JSON.stringify(payload, null, 2);
      el.sig.textContent = parts[2] === "" ? "(empty)" : parts[2];

      var now = Math.floor(Date.now() / 1000);
      var warn = [];

      if (alg === "none") {
        warn.push({
          tone: "bad",
          title: "alg is none.",
          body:
            "This token carries no signature at all. Anyone can edit the payload " +
            "and the token will still look valid to a decoder that skips " +
            "verification. Never accept a token that says <code>none</code>."
        });
      } else if (/^(RS|ES|PS)/.test(alg)) {
        warn.push({
          tone: "warn",
          title: "Asymmetric signature.",
          body:
            "This token is signed with a public key algorithm, so the signature " +
            "can only be checked against the issuer's public key. This page has " +
            "no key, so it cannot verify it."
        });
      } else if (!/^HS/.test(alg)) {
        warn.push({
          tone: "warn",
          title: "Unknown algorithm.",
          body: "The header names <code>" + TK.esc(alg) + "</code>, which is not a known JWT algorithm."
        });
      }

      /* ---- claims ---- */
      var rows = "";
      var claimNames = {};
      CLAIMS.forEach(function (c) {
        claimNames[c.id] = true;
      });

      function valueCell(v) {
        if (v === null || v === undefined) return "—";
        if (typeof v === "object") return JSON.stringify(v);
        return String(v);
      }

      CLAIMS.forEach(function (c) {
        var v = payload[c.id];
        var present = Object.prototype.hasOwnProperty.call(payload, c.id);
        var value = "";
        var meaning = "";
        if (!present) {
          value = "—";
          meaning = "not present";
        } else if (c.kind === "time") {
          if (typeof v !== "number") {
            value = valueCell(v);
            meaning = "not a number of seconds";
          } else {
            value = prettyTime(v);
            meaning = v + " (unix seconds)";
          }
        } else {
          value = valueCell(v);
          meaning = "";
        }
        rows +=
          "<tr><td>" + c.label + ' <span class="faint">' + c.id + "</span></td>" +
          "<td>" + TK.esc(value) + "</td>" +
          "<td>" + TK.esc(meaning) + "</td></tr>";
      });

      Object.keys(payload).forEach(function (k) {
        if (claimNames[k]) return;
        rows +=
          "<tr><td>extra <span class=\"faint\">" + TK.esc(k) + "</span></td>" +
          "<td>" + TK.esc(valueCell(payload[k])) + "</td><td></td></tr>";
      });

      el.claims.innerHTML = rows;

      /* ---- expiry ---- */
      var exp = typeof payload.exp === "number" ? payload.exp : null;
      var nbf = typeof payload.nbf === "number" ? payload.nbf : null;
      if (exp === null) {
        el.remain.textContent = "no exp";
        warn.push({
          tone: "warn",
          title: "No expiry.",
          body:
            "The payload has no <code>exp</code> claim, so the token does not " +
            "expire on its own. A token that lives forever is a token you cannot " +
            "revoke."
        });
      } else {
        var left = exp - now;
        if (left <= 0) {
          el.remain.textContent = "expired";
          warn.push({
            tone: "bad",
            title: "Expired.",
            body: "The token expired " + humanSpan(left) + " ago, on " + TK.esc(prettyTime(exp)) + "."
          });
        } else {
          el.remain.textContent = humanSpan(left);
        }
      }
      if (nbf !== null && nbf > now) {
        warn.push({
          tone: "warn",
          title: "Not valid yet.",
          body: "The <code>nbf</code> claim starts in " + humanSpan(nbf - now) + "."
        });
      }

      warnings(warn);

      /* ---- signature ---- */
      var secret = el.secret.value;
      var signingInput = parts[0] + "." + parts[1];
      if (alg === "none") {
        el.verify.innerHTML =
          '<div class="callout" data-tone="bad">There is no signature to ' +
          "check. The header says <code>alg: none</code>.</div>";
        el.calc.textContent = "—";
      } else if (!secret) {
        el.verify.innerHTML =
          '<div class="callout">No secret given, so the signature was not ' +
          "checked. A token that decodes is not the same as a token that is " +
          "authentic.</div>";
        el.calc.textContent = "—";
      } else if (!/^HS/.test(alg)) {
        el.verify.innerHTML =
          '<div class="callout" data-tone="warn">Only HMAC signatures (HS256, ' +
          "HS384, HS512) can be checked here.</div>";
        el.calc.textContent = "—";
      } else {
        var computed = hmacFor(alg, TK.utf8(secret), signingInput);
        var sent = parts[2];
        var computedB64 = computed ? b64urlEncode(TK.unhex(computed)) : "";
        el.calc.textContent = computed ? computed : "—";
        var ok = computedB64 === sent;
        if (ok) {
          el.verify.innerHTML =
            '<div class="callout" data-tone="ok"><b>Signature matches.</b> The ' +
            "HMAC of the header and payload equals the signature that was sent, " +
            "so the token has not been altered.</div>";
        } else {
          el.verify.innerHTML =
            '<div class="callout" data-tone="bad"><b>Signature does not ' +
            "match.</b> Either the secret is wrong, or the token was changed " +
            "after it was signed. Both are possible; treat the token as " +
            "untrusted.</div>";
        }
      }
    }

    function makeSample(alg) {
      var secret = el.secret.value || "s3cr3t";
      var now = Math.floor(Date.now() / 1000);
      var header = { alg: alg, typ: "JWT" };
      var payload = {
        iss: "https://issuer.example",
        sub: "user-42",
        aud: "Devstackio Tools",
        iat: now,
        nbf: now,
        exp: now + 3600,
        jti: "b6f1c0de-1234-4a2b-9c3d-000000000001"
      };
      var h = b64urlEncode(TK.utf8(JSON.stringify(header)));
      var p = b64urlEncode(TK.utf8(JSON.stringify(payload)));
      var input = h + "." + p;
      var sig = "";
      if (alg !== "none") {
        var hexSig = hmacFor(alg, TK.utf8(secret), input);
        sig = b64urlEncode(TK.unhex(hexSig));
      }
      return input + "." + sig;
    }

    el.input.addEventListener(
      "input",
      TK.debounce(paint, 90)
    );

    el.secret.addEventListener(
      "input",
      TK.debounce(paint, 120)
    );

    el.show.addEventListener("click", function () {
      visible = !visible;
      el.secret.type = visible ? "text" : "password";
      el.show.textContent = visible ? "hide" : "show";
      el.show.setAttribute("aria-pressed", visible ? "true" : "false");
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      var which = btn.getAttribute("data-sample");
      if (which === "bad") {
        el.input.value = "this-is-not-a-jwt";
      } else if (which === "none") {
        el.input.value = makeSample("none");
      } else {
        el.input.value = makeSample(which === "hs512" ? "HS512" : "HS256");
      }
      paint();
    });

    el.make.addEventListener("click", function () {
      el.input.value = makeSample("HS256");
      paint();
    });

    el.clear.addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    var copies = [
      ["#jwt-copy-sig", "#jwt-sig"],
      ["#jwt-copy-calc", "#jwt-calc"],
      ["#jwt-copy-h", "#jwt-h64"],
      ["#jwt-copy-p", "#jwt-p64"]
    ];
    copies.forEach(function (pair) {
      var btn = root.querySelector(pair[0]);
      var target = root.querySelector(pair[1]);
      btn.addEventListener("click", function () {
        var v = target.textContent;
        if (!v || v === "—") return TK.toast("Nothing to copy yet");
        TK.copyFrom(btn, v);
      });
    });

    /* open on a token that is signed with the demo secret in the field */
    el.input.value = makeSample("HS256");
    paint();
  }

  render.about =
    "<p><b>What a JWT is.</b> Three base64url strings separated by dots: a " +
    "header, a payload and a signature. The header names the algorithm, the " +
    "payload carries the claims, and the signature covers the first two parts " +
    "joined by a dot. Base64url is only an encoding, so anybody can read the " +
    "claims.</p>" +
    "<p><b>Reading is not trusting.</b> Any token decodes, including one an " +
    "attacker wrote. A token is authentic only if its signature verifies " +
    "against a key you trust. This page checks HMAC signatures (HS1, HS256, " +
    "HS384, HS512) by recomputing the HMAC over <code>header.payload</code> and " +
    "comparing it with the signature that was sent.</p>" +
    "<p><b>The clocks that matter.</b> <code>exp</code> is the expiry, " +
    "<code>nbf</code> the moment the token becomes usable and <code>iat</code> " +
    "when it was issued. All three are unix seconds. A token with " +
    "<code>alg: none</code> carries no signature at all, which is why the " +
    "header calls that out loudly. Nothing is uploaded: the token and the " +
    "secret are read in this tab and go no further.</p>";

  TK.mount("jwt", render);
})();
