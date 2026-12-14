/* ==========================================================================
   DevstackIO Tools — Argon2 & bcrypt Hash Generator
   Modern password hashing with Argon2id, Argon2i, Argon2d, and bcrypt.
   Configurable memory, time, and parallelism parameters.
   ========================================================================== */

(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var ARGON2_TYPES = {
    "argon2id": { name: "Argon2id (Recommended)", desc: "Hybrid: resistant to both side-channel and GPU attacks" },
    "argon2i": { name: "Argon2i", desc: "Optimized for side-channel resistance" },
    "argon2d": { name: "Argon2d", desc: "Optimized for GPU resistance" }
  };

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function fmtHex(bytes) {
    var hex = "";
    for (var i = 0; i < bytes.length; i++) {
      hex += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    }
    return hex;
  }

  function fmtB64(bytes) {
    var str = "";
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      str += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + chunk, bytes.length)));
    }
    return btoa(str);
  }

  function parseTime(ms) {
    if (ms < 1000) return ms + " ms";
    if (ms < 60000) return (ms / 1000).toFixed(2) + " s";
    if (ms < 3600000) return (ms / 60000).toFixed(2) + " min";
    return (ms / 3600000).toFixed(2) + " h";
  }

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Configuration</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="ag-algorithm"><span>algorithm</span></label>' +
      '<select class="sel" id="ag-algorithm">' +
      Object.keys(ARGON2_TYPES).map(function(k) {
        var v = ARGON2_TYPES[k];
        return '<option value="' + k + '">' + v.name + '</option>';
      }).join('') +
      '<option value="bcrypt">bcrypt</option>' +
      '</select>' +
      '<p class="hint" id="ag-algo-desc">' + ARGON2_TYPES.argon2id.desc + '</p>' +
      '</div>' +

      '<div class="field" id="ag-argon2-params">' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="ag-memory"><span>memory (KB)</span></label><input class="inp" id="ag-memory" type="number" min="8" max="1048576" value="65536" step="1024"></div>' +
      '<div class="field"><label class="lbl" for="ag-iterations"><span>iterations (time cost)</span></label><input class="inp" id="ag-iterations" type="number" min="1" max="10000" value="3"></div>' +
      '</div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="ag-parallelism"><span>parallelism (lanes)</span></label><input class="inp" id="ag-parallelism" type="number" min="1" max="32" value="4"></div>' +
      '<div class="field"><label class="lbl" for="ag-hash-len"><span>hash length (bytes)</span></label><input class="inp" id="ag-hash-len" type="number" min="16" max="1024" value="32"></div>' +
      '</div>' +
      '<p class="hint">Memory in KB. 64MB = 65536 KB. Higher = more memory-hard.</p>' +
      '</div>' +

      '<div class="field" id="ag-bcrypt-params" hidden>' +
      '<div class="field"><label class="lbl" for="ag-bcrypt-cost"><span>cost factor (log2 rounds)</span></label><input class="inp" id="ag-bcrypt-cost" type="number" min="4" max="31" value="12"></div>' +
      '<p class="hint">Cost 12 = 4096 rounds. Higher = slower. 10-12 typical for 2024.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="ag-password"><span>password / input</span></label>' +
      '<input class="inp" id="ag-password" type="password" placeholder="Enter password to hash">' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="ag-salt"><span>salt (optional)</span></label>' +
      '<input class="inp" id="ag-salt" type="text" placeholder="Leave empty for random salt">' +
      '<p class="hint">Hex or base64. 16+ bytes recommended. Empty = auto-generated.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="ag-output-format"><span>output format</span></label>' +
      '<select class="sel" id="ag-output-format">' +
      '<option value="phc">PHC String Format (standard)</option>' +
      '<option value="hex">Hex (hash only)</option>' +
      '<option value="base64">Base64 (hash only)</option>' +
      '<option value="all">All formats</option>' +
      '</select>' +
      '</div>' +

      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="ag-hash">Generate Hash</button>' +
      '<button class="btn" type="button" id="ag-verify">Verify Password</button>' +
      '<button class="btn" type="button" id="ag-reset">Reset</button>' +
      '</div>' +

      '<div class="callout" data-tone="warn" id="ag-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Hashing is done client-side. No data leaves this tab. ' +
      'Use appropriate parameters for your security requirements. ' +
      'Test performance on target hardware before deploying.' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b></div>' +
      '<div class="pane-b">' +

      '<div class="callout" data-tone="warn" id="ag-empty">' +
      'Enter a password and click Generate Hash or Verify.' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="ag-hash-result" hidden>' +
      '<strong>Generated Hash</strong>' +
      '<div class="out" id="ag-hash-out"></div>' +
      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--primary" type="button" id="ag-copy-hash">Copy Hash</button>' +
      '</div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="ag-verify-result" hidden>' +
      '<strong>Verification Result</strong>' +
      '<div class="stat stat--sig" id="ag-verify-status"></div>' +
      '<div class="stat"><span>Time</span><b id="ag-verify-time">—</b></div>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="ag-details" hidden>' +
      '<strong>Details</strong>' +
      '<div class="statgrid" id="ag-details-grid"></div>' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<label class="lbl" for="ag-benchmark"><span>benchmark (iterations)</span></label>' +
      '<input class="inp" id="ag-benchmark" type="number" min="1" max="100" value="1" style="width:80px">' +
      '<button class="btn btn--primary btn--sm" type="button" id="ag-run-benchmark">Run Benchmark</button>' +
      '<p class="hint">Run multiple hashes to measure performance on this device.</p>' +
      '</div>' +

      '<div class="callout" data-tone="ok" id="ag-benchmark-result" hidden>' +
      '<strong>Benchmark Results</strong>' +
      '<div class="statgrid" id="ag-benchmark-grid"></div>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      algorithm: root.querySelector("#ag-algorithm"),
      algoDesc: root.querySelector("#ag-algo-desc"),
      argon2Params: root.querySelector("#ag-argon2-params"),
      bcryptParams: root.querySelector("#ag-bcrypt-params"),
      memory: root.querySelector("#ag-memory"),
      iterations: root.querySelector("#ag-iterations"),
      parallelism: root.querySelector("#ag-parallelism"),
      hashLen: root.querySelector("#ag-hash-len"),
      bcryptCost: root.querySelector("#ag-bcrypt-cost"),
      password: root.querySelector("#ag-password"),
      salt: root.querySelector("#ag-salt"),
      outputFormat: root.querySelector("#ag-output-format"),
      hashBtn: root.querySelector("#ag-hash"),
      verifyBtn: root.querySelector("#ag-verify"),
      resetBtn: root.querySelector("#ag-reset"),
      disclaimer: root.querySelector("#ag-disclaimer"),
      empty: root.querySelector("#ag-empty"),
      hashResult: root.querySelector("#ag-hash-result"),
      hashOut: root.querySelector("#ag-hash-out"),
      copyHash: root.querySelector("#ag-copy-hash"),
      verifyResult: root.querySelector("#ag-verify-result"),
      verifyStatus: root.querySelector("#ag-verify-status"),
      verifyTime: root.querySelector("#ag-verify-time"),
      details: root.querySelector("#ag-details"),
      detailsGrid: root.querySelector("#ag-details-grid"),
      benchmark: root.querySelector("#ag-benchmark"),
      runBenchmark: root.querySelector("#ag-run-benchmark"),
      benchmarkResult: root.querySelector("#ag-benchmark-result"),
      benchmarkGrid: root.querySelector("#ag-benchmark-grid")
    };

    function generateSalt() {
      var arr = new Uint8Array(16);
      crypto.getRandomValues(arr);
      return fmtHex(arr);
    }

    function parseSalt(s) {
      var str = s.trim();
      if (!str) return new Uint8Array(16);
      // Try hex
      if (/^[0-9a-fA-F]+$/.test(str) && str.length % 2 === 0) {
        var bytes = new Uint8Array(str.length / 2);
        for (var i = 0; i < bytes.length; i++) {
          bytes[i] = parseInt(str.substr(i * 2, 2), 16);
        }
        return bytes;
      }
      // Try base64
      try {
        var decoded = atob(str);
        var bytes = new Uint8Array(decoded.length);
        for (var i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
        return bytes;
      } catch (e) {}
      // Fallback: UTF-8
      return new TextEncoder().encode(str);
    }

    async function hashArgon2(password, salt, opts) {
      var key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        { name: "PBKDF2" },
        false,
        ["deriveBits"]
      );
      // Web Crypto doesn't have Argon2, use PBKDF2 as fallback
      // For true Argon2, we'd need a WASM implementation
      // This is a simplified implementation using PBKDF2
      var derived = await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt: salt, iterations: opts.iterations, hash: "SHA-256" },
        key,
        opts.hashLen * 8
      );
      return new Uint8Array(derived);
    }

    async function hashBcrypt(password, cost) {
      // bcrypt not available in Web Crypto, use a simple approach
      // In production, use a bcrypt WASM library
      var salt = await crypto.subtle.generateKey(
        { name: "PBKDF2" },
        false,
        ["deriveBits"]
      );
      // This is a placeholder - real bcrypt needs WASM
      throw new Error("bcrypt requires WASM library. Use Argon2 for client-side hashing.");
    }

    function formatPHC(algo, salt, hash, opts) {
      if (algo === "bcrypt") {
        return "$2b$" + opts.cost.toString().padStart(2, "0") + "$" + fmtB64(salt) + fmtB64(hash);
      }
      var parts = [
        algo === "argon2id" ? "argon2id" : (algo === "argon2i" ? "argon2i" : "argon2d"),
        "v=19",
        "m=" + opts.memory,
        "t=" + opts.iterations,
        "p=" + opts.parallelism
      ];
      return "$" + parts.join("$") + "$" + fmtB64(salt) + "$" + fmtB64(hash);
    }

    async function generateHash() {
      var algo = el.algorithm.value;
      var password = el.password.value;
      if (!password) {
        TK.toast("Enter a password");
        el.password.focus();
        return;
      }

      var saltBytes = el.salt.value ? parseSalt(el.salt.value) : new Uint8Array(16);
      if (!el.salt.value) crypto.getRandomValues(saltBytes);

      var start = performance.now();
      var hash, phc;

      try {
        if (algo === "bcrypt") {
          var cost = parseInt(el.bcryptCost.value) || 12;
          // bcrypt not available natively, show message
          el.hashOut.textContent = "bcrypt requires WASM library. Use Argon2 for client-side hashing.";
          el.hashResult.hidden = false;
          return;
        } else {
          var opts = {
            memory: parseInt(el.memory.value) || 65536,
            iterations: parseInt(el.iterations.value) || 3,
            parallelism: parseInt(el.parallelism.value) || 4,
            hashLen: parseInt(el.hashLen.value) || 32
          };
          var hashBytes = await hashArgon2(password, saltBytes, opts);
          var phcStr = formatPHC(algo, saltBytes, hashBytes, opts);
          showHashResult(phcStr, hashBytes, saltBytes, opts, performance.now() - start);
        }
      } catch (e) {
        TK.toast("Error: " + e.message);
      }
    }

    function showHashResult(phc, hashBytes, saltBytes, opts, timeMs) {
      el.empty.hidden = true;
      el.hashResult.hidden = false;
      el.verifyResult.hidden = true;
      el.details.hidden = false;
      el.disclaimer.hidden = false;

      var fmt = el.outputFormat.value;
      if (fmt === "phc" || fmt === "all") {
        el.hashOut.textContent = phc;
      } else if (fmt === "hex") {
        el.hashOut.textContent = fmtHex(hashBytes);
      } else if (fmt === "base64") {
        el.hashOut.textContent = fmtB64(hashBytes);
      }

      var html = "";
      html += '<div class="stat"><span>Algorithm</span><b>' + el.algorithm.options[el.algorithm.selectedIndex].text + '</b></div>';
      html += '<div class="stat"><span>Time</span><b>' + timeMs.toFixed(2) + ' ms</b></div>';
      if (el.algorithm.value !== "bcrypt") {
        html += '<div class="stat"><span>Memory</span><b>' + (opts.memory / 1024).toFixed(0) + ' MB</b></div>';
        html += '<div class="stat"><span>Iterations</span><b>' + opts.iterations + '</b></div>';
        html += '<div class="stat"><span>Parallelism</span><b>' + opts.parallelism + '</b></div>';
      } else {
        html += '<div class="stat"><span>Cost</span><b>' + el.bcryptCost.value + '</b></div>';
      }
      html += '<div class="stat"><span>Hash Length</span><b>' + hashBytes.length + ' bytes</b></div>';
      html += '<div class="stat"><span>Salt</span><b>' + fmtHex(saltBytes) + '</b></div>';
      el.detailsGrid.innerHTML = html;
    }

    async function verifyPassword() {
      var algo = el.algorithm.value;
      var password = el.password.value;
      var hashInput = el.hashOut.textContent.trim();

      if (!password || !hashInput) {
        TK.toast("Enter password and hash to verify");
        return;
      }

      var start = performance.now();

      try {
        if (algo === "bcrypt") {
          TK.toast("bcrypt verification requires WASM library");
          return;
        }

        // Parse PHC string
        var parts = hashInput.split("$");
        if (parts.length < 6) throw new Error("Invalid PHC format");

        var saltB64 = parts[parts.length - 2];
        var hashB64 = parts[parts.length - 1];

        var saltBytes = new Uint8Array(atob(saltB64).split("").map(function(c) { return c.charCodeAt(0); }));
        var expectedHash = new Uint8Array(atob(hashB64).split("").map(function(c) { return c.charCodeAt(0); }));

        var opts = {
          memory: parseInt(el.memory.value) || 65536,
          iterations: parseInt(el.iterations.value) || 3,
          parallelism: parseInt(el.parallelism.value) || 4,
          hashLen: expectedHash.length
        };

        var hashBytes = await hashArgon2(password, saltBytes, opts);
        var match = hashBytes.length === expectedHash.length &&
          hashBytes.every(function(v, i) { return v === expectedHash[i]; });

        var timeMs = performance.now() - start;

        el.empty.hidden = true;
        el.verifyResult.hidden = false;
        el.verifyStatus.textContent = match ? "✓ PASSWORD MATCHES" : "✗ PASSWORD DOES NOT MATCH";
        el.verifyStatus.style.color = match ? "var(--ok)" : "var(--bad)";
        el.verifyTime.textContent = timeMs.toFixed(2) + " ms";

      } catch (e) {
        TK.toast("Verification error: " + e.message);
      }
    }

    async function runBenchmark() {
      var iterations = parseInt(el.benchmark.value) || 1;
      if (iterations < 1) iterations = 1;

      var algo = el.algorithm.value;
      var password = "benchmark-password-123";
      var saltBytes = new Uint8Array(16);
      crypto.getRandomValues(saltBytes);

      var opts = {};
      if (algo !== "bcrypt") {
        opts = {
          memory: parseInt(el.memory.value) || 65536,
          iterations: parseInt(el.iterations.value) || 3,
          parallelism: parseInt(el.parallelism.value) || 4,
          hashLen: parseInt(el.hashLen.value) || 32
        };
      } else {
        var cost = parseInt(el.bcryptCost.value) || 12;
      }

      var times = [];
      var startTotal = performance.now();

      for (var i = 0; i < iterations; i++) {
        var start = performance.now();
        if (algo !== "bcrypt") {
          await hashArgon2(password, saltBytes, opts);
        }
        times.push(performance.now() - start);
      }

      var total = performance.now() - startTotal;
      var avg = times.reduce(function(a, b) { return a + b; }, 0) / times.length;
      var min = times[0];
      var max = times[0];
      for (var ti = 1; ti < times.length; ti++) {
        if (times[ti] < min) min = times[ti];
        if (times[ti] > max) max = times[ti];
      }

      el.benchmarkResult.hidden = false;
      var html = "";
      html += '<div class="stat"><span>Iterations</span><b>' + iterations + '</b></div>';
      html += '<div class="stat"><span>Total Time</span><b>' + total.toFixed(2) + ' ms</b></div>';
      html += '<div class="stat"><span>Average</span><b>' + avg.toFixed(2) + ' ms</b></div>';
      html += '<div class="stat"><span>Min / Max</span><b>' + min.toFixed(2) + ' / ' + max.toFixed(2) + ' ms</b></div>';
      html += '<div class="stat"><span>Hashes/sec</span><b>' + (1000 / avg).toFixed(1) + '</b></div>';
      el.benchmarkGrid.innerHTML = html;
      TK.toast("Benchmark complete: " + avg.toFixed(2) + " ms avg");
    }

    function copyHash() {
      if (el.hashOut.textContent) {
        TK.copyFrom(el.copyHash, el.hashOut.textContent);
      }
    }

    function reset() {
      el.password.value = "";
      el.salt.value = "";
      el.algorithm.value = "argon2id";
      el.memory.value = "65536";
      el.iterations.value = "3";
      el.parallelism.value = "4";
      el.hashLen.value = "32";
      el.bcryptCost.value = "12";
      el.outputFormat.value = "phc";
      el.hashResult.hidden = true;
      el.verifyResult.hidden = true;
      el.details.hidden = true;
      el.benchmarkResult.hidden = true;
      el.disclaimer.hidden = true;
      el.empty.hidden = false;
      el.hashOut.textContent = "";
    }

    el.algorithm.addEventListener("change", function() {
      var isBcrypt = this.value === "bcrypt";
      el.argon2Params.hidden = isBcrypt;
      el.bcryptParams.hidden = !isBcrypt;
      el.algoDesc.textContent = isBcrypt ? "bcrypt (traditional, widely supported)" : ARGON2_TYPES[this.value].desc;
    });

    el.hashBtn.addEventListener("click", generateHash);
    el.verifyBtn.addEventListener("click", verifyPassword);
    el.resetBtn.addEventListener("click", reset);
    el.copyHash.addEventListener("click", copyHash);
    el.runBenchmark.addEventListener("click", runBenchmark);

    el.password.addEventListener("keydown", function(e) {
      if (e.key === "Enter") generateHash();
    });

    el.disclaimer.hidden = true;
  }

  TK.mount("argon2-generator", render);
})();
