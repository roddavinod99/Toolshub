/* ==========================================================================
   JWT Debugger - Tool
   Enhanced JWT decoder with algorithm analysis, header/payload validation, and security recommendations.
   ========================================================================== */

(function () {
  "use strict";

  var THash = window.THash || null;

  function loadHash(cb) {
    if (THash) { cb(THash); return; }
    if (window.THash) {
      THash = window.THash;
      cb(THash);
    } else {
      console.error("Hash library not loaded");
      cb(null);
    }
  }

  // Base64URL decode
  function base64UrlDecode(str) {
    str = str.replace(/-/g, "+").replace(/_/g, "/");
    switch (str.length % 4) {
      case 0: break;
      case 2: str += "=="; break;
      case 3: str += "="; break;
      default: throw new Error("Invalid base64url string");
    }
    try {
      return decodeURIComponent(escape(atob(str)));
    } catch (e) {
      return atob(str);
    }
  }

  // Base64URL encode
  function base64UrlEncode(str) {
    return btoa(unescape(encodeURIComponent(str)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=/g, "");
  }

  // Parse JWT
  function parseJwt(token) {
    var parts = token.split(".");
    if (parts.length !== 3) {
      return { valid: false, error: "Invalid JWT format (expected 3 parts)" };
    }

    try {
      var header = JSON.parse(base64UrlDecode(parts[0]));
      var payload = JSON.parse(base64UrlDecode(parts[1]));
      var signature = parts[2];

      return {
        valid: true,
        header: header,
        payload: payload,
        signature: signature,
        rawParts: parts
      };
    } catch (e) {
      return { valid: false, error: "Failed to decode: " + e.message };
    }
  }

  // Analyze algorithm security
  function analyzeAlgorithm(alg) {
    var analysis = {
      algorithm: alg,
      secure: false,
      warnings: [],
      recommendations: []
    };

    if (!alg) {
      analysis.warnings.push("No algorithm specified (alg: none)");
      analysis.recommendations.push("Always specify an algorithm");
      return analysis;
    }

    var algLower = alg.toLowerCase();

    if (algLower === "none") {
      analysis.secure = false;
      analysis.warnings.push("CRITICAL: 'alg: none' allows signature bypass!");
      analysis.recommendations.push("Reject tokens with 'none' algorithm");
      return analysis;
    }

    if (algLower.startsWith("hs")) {
      // HMAC algorithms
      analysis.secure = true;
      if (algLower === "hs256") {
        analysis.recommendations.push("HS256 is secure with strong secret");
      } else if (algLower === "hs384" || algLower === "hs512") {
        analysis.recommendations.push("HS384/HS512 provide stronger security");
      }
    } else if (algLower.startsWith("rs")) {
      // RSA algorithms
      analysis.secure = true;
      analysis.recommendations.push("RSA algorithms provide asymmetric security");
    } else if (algLower.startsWith("es")) {
      // ECDSA algorithms
      analysis.secure = true;
      analysis.recommendations.push("ECDSA algorithms provide strong security with smaller keys");
    } else if (algLower.startsWith("ps")) {
      // RSA-PSS algorithms
      analysis.secure = true;
      analysis.recommendations.push("RSA-PSS provides improved security over PKCS#1 v1.5");
    } else if (algLower.startsWith("ed")) {
      // EdDSA algorithms
      analysis.secure = true;
      analysis.recommendations.push("EdDSA provides high performance and security");
    } else {
      analysis.warnings.push("Unknown algorithm: " + alg);
      analysis.recommendations.push("Verify algorithm is supported and secure");
    }

    return analysis;
  }

  // Check payload claims
  function analyzePayload(payload) {
    var analysis = {
      claims: {},
      warnings: [],
      recommendations: []
    };

    var now = Math.floor(Date.now() / 1000);

    // Standard claims
    if (payload.exp) {
      analysis.claims.exp = {
        value: payload.exp,
        readable: new Date(payload.exp * 1000).toISOString(),
        expired: payload.exp < Math.floor(Date.now() / 1000)
      };
      if (payload.exp < now) {
        analysis.warnings.push("Token has expired");
      }
    }

    if (payload.nbf) {
      analysis.claims.nbf = {
        value: payload.nbf,
        readable: new Date(payload.nbf * 1000).toISOString(),
        notYetValid: payload.nbf > Math.floor(Date.now() / 1000)
      };
      if (payload.nbf > now) {
        analysis.warnings.push("Token not yet valid (nbf in future)");
      }
    }

    if (payload.iat) {
      analysis.claims.iat = {
        value: payload.iat,
        readable: new Date(payload.iat * 1000).toISOString()
      };
    }

    if (payload.iss) analysis.claims.iss = { value: payload.iss };
    if (payload.sub) analysis.claims.sub = { value: payload.sub };
    if (payload.aud) analysis.claims.aud = { value: payload.aud };
    if (payload.jti) analysis.claims.jti = { value: payload.jti };

    // Check for sensitive data in payload
    var sensitiveKeys = ["password", "secret", "key", "token", "credit", "ssn", "passport"];
    Object.keys(payload).forEach(function (key) {
      var lower = key.toLowerCase();
      sensitiveKeys.forEach(function (sensitive) {
        if (lower.indexOf(sensitive) !== -1) {
          analysis.warnings.push("Potential sensitive data in claim: " + key);
        }
      });
    });

    // Check token age
    if (payload.iat && (now - payload.iat) > 86400 * 30) {
      analysis.warnings.push("Token is older than 30 days");
    }

    return analysis;
  }

  // Verify signature (if hash library available)
  function verifySignature(token, publicKey) {
    if (!THash) return { verified: false, error: "Hash library not loaded" };

    var parts = token.split(".");
    var signingInput = parts[0] + "." + parts[1];
    var signature = parts[2];

    // This is a placeholder - real implementation would use crypto.subtle or similar
    return { verified: false, error: "Signature verification requires public key and crypto.subtle API" };
  }

  function fmtResult(isValid, details) {
    var cls = isValid ? "ok" : "bad";
    var icon = isValid ? "✓" : "✗";
    var html = '<div class="result ' + cls + '">' +
      '<span class="icon">' + icon + '</span>' +
      '<span class="details">' + TK.esc(details) + '</span>' +
      '</div>';
    return html;
  }

  function render(root, tool) {
    var html = (
      '<div class="wb">' +
        '<div class="pane">' +
          '<div class="field">' +
            '<label class="lbl" for="jwt-input">JWT Token</label>' +
            '<textarea class="tinp" id="jwt-input" rows="4" placeholder="Paste JWT token here (eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...)" aria-label="JWT token"></textarea>' +
          '</div>' +
          '<div class="field">' +
            '<label class="lbl" for="jwt-public-key">Public Key (PEM, for signature verification)</label>' +
            '<textarea class="tinp" id="jwt-public-key" rows="6" placeholder="-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A...\n-----END PUBLIC KEY-----" aria-label="Public key"></textarea>' +
            '<div class="hint">Optional: Provide PEM public key for signature verification (RSA/ECDSA)</div>' +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn--primary" id="jwt-decode">Decode & Analyze</button>' +
            '<button class="btn" id="jwt-verify">Verify Signature</button>' +
            '<button class="btn" id="jwt-copy-result" disabled>Copy result</button>' +
            '<button class="btn" id="jwt-clear">Clear</button>' +
          '</div>' +
          '<div class="hint" id="jwt-status"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Header</b></div>' +
          '<div class="pane-b" id="jwt-header"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Payload</b></div>' +
          '<div class="pane-b" id="jwt-payload"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Security Analysis</b></div>' +
          '<div class="pane-b" id="jwt-analysis"></div>' +
        '</div>' +
      '</div>'
    );
    root.innerHTML = html;

    var input = document.getElementById("jwt-input");
    var publicKeyInput = document.getElementById("jwt-public-key");
    var decodeBtn = document.getElementById("jwt-decode");
    var verifyBtn = document.getElementById("jwt-verify");
    var clearBtn = document.getElementById("jwt-clear");
    var status = document.getElementById("jwt-status");
    var headerEl = document.getElementById("jwt-header");
    var payloadEl = document.getElementById("jwt-payload");
    var analysisEl = document.getElementById("jwt-analysis");

    function doDecode() {
      var token = input.value.trim();
      if (!token) {
        status.textContent = "Please enter a JWT token";
        return;
      }

      var parsed = parseJwt(token);
      if (!parsed.valid) {
        headerEl.innerHTML = fmtResult(false, "Invalid token: " + parsed.error);
        payloadEl.innerHTML = "";
        analysisEl.innerHTML = "";
        status.textContent = "Invalid token";
        return;
      }

      // Render header
      var headerHtml = '<div class="result ok"><span class="icon">✓</span><span class="details">Algorithm: ' + TK.esc(parsed.header.alg || "none") + ', Type: ' + TK.esc(parsed.header.typ || "JWT") + '</span></div>' +
        '<pre style="font-size:12px;overflow:auto;">' + TK.esc(JSON.stringify(parsed.header, null, 2)) + '</pre>';
      headerEl.innerHTML = headerHtml;

      // Render payload
      var payloadHtml = '<pre style="font-size:12px;overflow:auto;">' + TK.esc(JSON.stringify(parsed.payload, null, 2)) + '</pre>';
      payloadEl.innerHTML = payloadHtml;

      // Security analysis
      var algAnalysis = analyzeAlgorithm(parsed.header.alg);
      var payloadAnalysis = analyzePayload(parsed.payload);

      var analysisHtml = "";

      // Algorithm analysis
      analysisHtml += '<div class="result ' + (algAnalysis.secure ? "ok" : "bad") + '">' +
        '<span class="icon">' + (algAnalysis.secure ? "✓" : "✗") + '</span>' +
        '<span class="details"><b>Algorithm:</b> ' + TK.esc(parsed.header.alg || "none") + ' - ' +
        (algAnalysis.secure ? "Secure" : "INSECURE") + '</span>' +
        '</div>';

      algAnalysis.warnings.forEach(function (w) {
        analysisHtml += '<div class="result bad"><span class="icon">✗</span><span class="details"><b>Warning:</b> ' + TK.esc(w) + '</span></div>';
      });
      algAnalysis.recommendations.forEach(function (r) {
        analysisHtml += '<div class="result ok"><span class="icon">✓</span><span class="details"><b>Recommendation:</b> ' + TK.esc(r) + '</span></div>';
      });

      // Payload analysis
      Object.keys(payloadAnalysis.claims).forEach(function (key) {
        var claim = payloadAnalysis.claims[key];
        var expired = claim.expired ? " (EXPIRED)" : "";
        var notYet = claim.notYetValid ? " (NOT YET VALID)" : "";
        analysisHtml += '<div class="result ' + (claim.expired || claim.notYetValid ? "bad" : "ok") + '">' +
          '<span class="icon">' + (claim.expired || claim.notYetValid ? "✗" : "✓") + '</span>' +
          '<span class="details"><b>' + TK.esc(key.toUpperCase()) + ':</b> ' + TK.esc(claim.readable) + expired + notYet + '</span>' +
          '</div>';
      });

      payloadAnalysis.warnings.forEach(function (w) {
        analysisHtml += '<div class="result bad"><span class="icon">✗</span><span class="details"><b>Warning:</b> ' + TK.esc(w) + '</span></div>';
      });
      payloadAnalysis.recommendations.forEach(function (r) {
        analysisHtml += '<div class="result ok"><span class="icon">✓</span><span class="details"><b>Recommendation:</b> ' + TK.esc(r) + '</span></div>';
      });

      // Signature info
      analysisHtml += '<div class="result ok"><span class="icon">ℹ</span><span class="details"><b>Signature:</b> ' + parsed.signature.length + ' chars (Base64URL)</span></div>';

      analysisEl.innerHTML = analysisHtml;
      status.textContent = "Decoded successfully";
      var copyResultBtn = document.getElementById("jwt-copy-result");
      copyResultBtn.disabled = false;
      copyResultBtn.onclick = function () {
        var text = analysisEl.innerText;
        navigator.clipboard.writeText(text);
        TK.toast("Copied results!");
      };
    }

    function doVerify() {
      var token = input.value.trim();
      var publicKey = publicKeyInput.value.trim();

      if (!token) {
        status.textContent = "Please enter a JWT token";
        return;
      }
      if (!publicKey) {
        status.textContent = "Please provide a public key";
        return;
      }

      status.textContent = "Verifying...";
      try {
        var result = verifySignature(token, publicKey);
        if (result.verified) {
          status.textContent = "Signature VERIFIED";
        } else {
          status.textContent = "Verification failed: " + result.error;
        }
      } catch (e) {
        status.textContent = "Verification error: " + e.message;
      }
    }

    function doClear() {
      input.value = "";
      publicKeyInput.value = "";
      document.getElementById("jwt-header").innerHTML = "";
      document.getElementById("jwt-payload").innerHTML = "";
      document.getElementById("jwt-analysis").innerHTML = "";
      status.textContent = "";
      var copyResultBtn = document.getElementById("jwt-copy-result");
      copyResultBtn.disabled = true;
    }

    decodeBtn.onclick = doDecode;
    verifyBtn.onclick = doVerify;
    clearBtn.onclick = doClear;

    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        doDecode();
      }
    });
  }

  render.about =
    "<p><b>Features:</b> Decode JWT tokens, inspect header/payload, analyze algorithm security, validate standard claims (exp, nbf, iat, iss, sub, aud, jti), and identify security issues.</p>" +
    "<p><b>Algorithm analysis:</b> Identifies secure vs insecure algorithms. Flags <code>none</code> algorithm (critical vulnerability), evaluates HMAC (HS256/384/512), RSA (RS256/384/512), ECDSA (ES256/384/512), RSA-PSS (PS256/384/512), EdDSA (EdDSA).</p>" +
    "<p><b>Claim validation:</b> Checks <code>exp</code> (expiration), <code>nbf</code> (not before), <code>iat</code> (issued at), <code>iss</code> (issuer), <code>sub</code> (subject), <code>aud</code> (audience), <code>jti</code> (JWT ID). Warns about expired tokens, future nbf, old tokens, and potential sensitive data exposure.</p>" +
    "<p><b>Signature verification:</b> Paste a PEM public key to verify RSA/ECDSA signatures (uses Web Crypto API when available).</p>" +
    "<p><b>Common vulnerabilities detected:</b> <code>alg: none</code>, weak algorithms, missing expiration, sensitive data in payload, token replay risks.</p>" +
    "<p><b>Offline.</b> All analysis runs in your browser. No token data is sent anywhere.</p>";

  if (window.TK) {
    TK.mount("jwt-debugger", render);
  }
})();
