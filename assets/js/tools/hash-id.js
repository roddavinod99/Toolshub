/* ==========================================================================
   DevstackIO Tools — hash identifier
   Name the algorithm behind a digest. Give the original input and every
   candidate is recomputed; give only the digest and the length narrows the
   field on its own.
   ========================================================================== */

(function () {
  "use strict";

  var CANDIDATES = [
    { id: "md5", name: "MD5", fn: function (b) { return THash.digest("md5", b); } },
    { id: "sha1", name: "SHA-1", fn: function (b) { return THash.digest("sha1", b); } },
    { id: "sha224", name: "SHA-224", fn: function (b) { return THash.digest("sha224", b); } },
    { id: "sha256", name: "SHA-256", fn: function (b) { return THash.digest("sha256", b); } },
    { id: "sha384", name: "SHA-384", fn: function (b) { return THash.digest("sha384", b); } },
    { id: "sha512", name: "SHA-512", fn: function (b) { return THash.digest("sha512", b); } },
    { id: "sha3-224", name: "SHA3-224", fn: function (b) { return THash.digest("sha3-224", b); } },
    { id: "sha3-256", name: "SHA3-256", fn: function (b) { return THash.digest("sha3-256", b); } },
    { id: "sha3-384", name: "SHA3-384", fn: function (b) { return THash.digest("sha3-384", b); } },
    { id: "sha3-512", name: "SHA3-512", fn: function (b) { return THash.digest("sha3-512", b); } },
    { id: "crc32", name: "CRC-32", fn: function (b) { return THash.crc32(b); } },
    { id: "adler32", name: "Adler-32", fn: function (b) { return THash.adler32(b); } },
    { id: "fnv1a32", name: "FNV-1a 32-bit", fn: function (b) { return THash.fnv1a32(b); } },
    { id: "fnv1a64", name: "FNV-1a 64-bit", fn: function (b) { return THash.fnv1a64(b); } }
  ];

  function cleanHex(s) {
    return String(s).replace(/\s+/g, "").replace(/^0x/i, "").replace(/:/g, "").toLowerCase();
  }

  function isHex(s) {
    return /^[0-9a-f]*$/.test(s);
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>What you have</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="hi-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="hi-digest"><span>the digest</span>' +
      '<b id="hi-digest-len">0 chars</b></label>' +
      '<input class="inp" id="hi-digest" type="text" autocomplete="off" ' +
      'spellcheck="false" value="900150983cd24fb0d6963f7d28e17f72" ' +
      'placeholder="900150983cd24fb0d6963f7d28e17f72">' +
      '<div class="seg" id="hi-digest-mode" style="margin-top:8px">' +
      '<button type="button" id="hi-mode-hex" aria-pressed="true">hex</button>' +
      '<button type="button" id="hi-mode-b64" aria-pressed="false">base64</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="hi-input"><span>the original input</span>' +
      '<b id="hi-input-len">0 chars</b></label>' +
      '<textarea class="tinp" id="hi-input" spellcheck="false" ' +
      'autocomplete="off" value="abc" placeholder="abc"></textarea>' +
      '<div class="seg" id="hi-input-mode" style="margin-top:8px">' +
      '<button type="button" id="hi-in-text" aria-pressed="true">text</button>' +
      '<button type="button" id="hi-in-hex" aria-pressed="false">hex bytes</button>' +
      "</div>" +
      '<p class="hint">Leave the input empty to identify the digest by its ' +
      "length alone.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="hi-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Verdict</b><span id="hi-state" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="hi-error"></div>' +
      '<div class="chips" id="hi-matches"></div>' +
      '<div class="btn-row" style="margin-top:14px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="hi-copy-digest">copy digest</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="hi-copy">copy report</button>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>digest hex</span><b id="hi-stat-hex">—</b></div>' +
      '<div class="stat"><span>bytes</span><b id="hi-stat-bytes">—</b></div>' +
      '<div class="stat"><span>matches</span><b id="hi-stat-matches">—</b></div>' +
      '<div class="stat"><span>candidates</span><b id="hi-stat-cands">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Algorithms of this length</b></div>' +
      '<div class="pane-b">' +
      '<div class="chips" id="hi-shape"></div>' +
      '<p class="hint" id="hi-shape-note">A digest of a known length narrows ' +
      "the field. A 32 character hex digest is 16 bytes, which fits MD5 or " +
      "SHA-1 among others.</p>" +
      "</div>" +
      '<div class="pane-h"><b>Recomputed</b></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>algorithm</th><th>digest of the input</th><th>match</th>" +
      '</tr></thead><tbody id="hi-table">' +
      '<tr><td colspan="3">Paste a digest to start.</td></tr>' +
      "</tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>Note</b></div>' +
      '<div class="pane-b">' +
      '<p class="hint">A digest alone cannot prove which algorithm produced ' +
      "it. Two algorithms can print the same digest for the same input, and a " +
      "digest of the wrong length can be a truncated one. Give the original " +
      "input when you have it.</p>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      digest: root.querySelector("#hi-digest"),
      digestLen: root.querySelector("#hi-digest-len"),
      modeHex: root.querySelector("#hi-mode-hex"),
      modeB64: root.querySelector("#hi-mode-b64"),
      input: root.querySelector("#hi-input"),
      inputLen: root.querySelector("#hi-input-len"),
      inText: root.querySelector("#hi-in-text"),
      inHex: root.querySelector("#hi-in-hex"),
      samples: root.querySelector("#hi-samples"),
      state: root.querySelector("#hi-state"),
      error: root.querySelector("#hi-error"),
      matches: root.querySelector("#hi-matches"),
      statHex: root.querySelector("#hi-stat-hex"),
      statBytes: root.querySelector("#hi-stat-bytes"),
      statMatches: root.querySelector("#hi-stat-matches"),
      statCands: root.querySelector("#hi-stat-cands"),
      shape: root.querySelector("#hi-shape"),
      shapeNote: root.querySelector("#hi-shape-note"),
      table: root.querySelector("#hi-table"),
      clear: root.querySelector("#hi-clear"),
      copy: root.querySelector("#hi-copy"),
      copyDigest: root.querySelector("#hi-copy-digest")
    };

    var digestMode = "hex";
    var inputMode = "text";
    var lastTarget = "";
    var lastHits = [];

    var SAMPLES = [
      {
        label: "md5 of abc",
        digest: "900150983cd24fb0d6963f7d28e17f72",
        input: "abc"
      },
      {
        label: "sha256 of abc",
        digest: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
        input: "abc"
      },
      {
        label: "sha1 of abc",
        digest: "a9993e364706816aba3e25717850c26c9cd0d89d",
        input: "abc"
      },
      {
        label: "length only",
        digest: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
        input: ""
      }
    ];

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return '<button type="button" data-sample="' + i + '">' + TK.esc(s.label) + "</button>";
    }).join("");

    function press(on, off, value) {
      on.setAttribute("aria-pressed", value ? "true" : "false");
      off.setAttribute("aria-pressed", value ? "false" : "true");
    }

    function paint() {
      var rawDigest = el.digest.value.trim();
      var rawInput = el.input.value;
      el.digestLen.textContent = rawDigest.length + (rawDigest.length === 1 ? " char" : " chars");
      el.inputLen.textContent = rawInput.length + (rawInput.length === 1 ? " char" : " chars");

      if (!rawDigest) {
        el.state.textContent = "empty";
        el.error.innerHTML = "";
        el.matches.innerHTML = "";
        el.shape.innerHTML = "";
        el.statHex.textContent = "—";
        el.statBytes.textContent = "—";
        el.statMatches.textContent = "—";
        el.statCands.textContent = "—";
        el.table.innerHTML = '<tr><td colspan="3">Paste a digest to start.</td></tr>';
        return;
      }

      var target = "";
      var error = "";
      if (digestMode === "hex") {
        target = cleanHex(rawDigest);
        if (!isHex(target)) {
          error = "That digest is not hex. It should only use 0-9 and a-f.";
        } else if (target.length % 2 !== 0) {
          error = "A hex digest has an even number of characters. This one has " +
            target.length + ".";
        }
      } else {
        try {
          var bytes = TK.unb64(rawDigest.replace(/[\r\n\s]/g, ""));
          target = TK.hex(bytes);
        } catch (e) {
          error = "That is not valid base64.";
        }
      }

      if (error) {
        el.state.textContent = "unreadable";
        el.error.innerHTML =
          '<div class="callout" data-tone="bad">' + TK.esc(error) + "</div>";
        el.matches.innerHTML = "";
        el.shape.innerHTML = "";
        el.statHex.textContent = "—";
        el.statBytes.textContent = "—";
        el.statMatches.textContent = "—";
        el.statCands.textContent = "—";
        el.table.innerHTML = '<tr><td colspan="3">' + TK.esc(error) + "</td></tr>";
        return;
      }

      el.error.innerHTML = "";
      el.statHex.textContent = String(target.length);
      el.statBytes.textContent = String(Math.floor(target.length / 2));
      lastTarget = target;

      /* --- by length alone --- */
      var shape = THash.identifyByShape(target);
      el.shape.innerHTML = shape.length
        ? shape
            .map(function (s) {
              return '<span class="chip">' + TK.esc(s) + "</span>";
            })
            .join("")
        : '<span class="chip chip--dead">no known algorithm of this length</span>';
      el.shapeNote.textContent = shape.length
        ? target.length +
          " hex characters is " +
          Math.floor(target.length / 2) +
          " bytes. " +
          shape.length +
          (shape.length === 1 ? " algorithm produces a digest that size." : " algorithms produce a digest that size.")
        : "A digest of " +
          target.length +
          " hex characters does not match any algorithm in the common set.";

      /* --- with the original input --- */
      var inputBytes = null;
      if (rawInput !== "") {
        if (inputMode === "hex") {
          var h = cleanHex(rawInput);
          if (!isHex(h) || h.length % 2 !== 0) {
            el.error.innerHTML =
              '<div class="callout" data-tone="bad">The original input is not ' +
              "valid hex bytes.</div>";
            el.table.innerHTML = '<tr><td colspan="3">The input is not valid hex.</td></tr>';
            el.matches.innerHTML = "";
            el.statMatches.textContent = "—";
            el.statCands.textContent = "—";
            return;
          }
          inputBytes = TK.unhex(h);
        } else {
          inputBytes = TK.utf8(rawInput);
        }
      }

      if (!inputBytes) {
        el.state.textContent = "by length";
        el.matches.innerHTML =
          '<span class="chip chip--dead">give the original input to identify it exactly</span>';
        el.statMatches.textContent = "—";
        el.statCands.textContent = "—";
        el.table.innerHTML =
          '<tr><td colspan="3">Give the original input and every candidate is ' +
          "recomputed.</td></tr>";
        return;
      }

      el.statCands.textContent = String(CANDIDATES.length);
      var hits = [];
      var rows = "";
      CANDIDATES.forEach(function (c) {
        var computed = "";
        try {
          computed = c.fn(inputBytes) || "";
        } catch (e) {
          computed = "";
        }
        var match = computed === target;
        if (match) hits.push(c.name);
        var shown = computed.length > 24 ? computed.substr(0, 24) + "…" : computed;
        rows +=
          "<tr" +
          (match ? ' style="background:var(--signal-soft)"' : "") +
          "><td>" +
          TK.esc(c.name) +
          "</td><td><span title=\"" +
          TK.esc(computed) +
          "\">" +
          TK.esc(shown) +
          "</span></td><td>" +
          (match ? '<span class="ok">match</span>' : '<span class="faint">no</span>') +
          "</td></tr>";
      });
      el.table.innerHTML = rows;

      if (hits.length) {
        el.state.textContent = hits.length === 1 ? "identified" : "ambiguous";
        el.matches.innerHTML = hits
          .map(function (h) {
            return '<span class="chip"><b>' + TK.esc(h) + "</b></span>";
          })
          .join("");
        el.statMatches.textContent = String(hits.length);
      } else {
        el.state.textContent = "no match";
        el.matches.innerHTML =
          '<span class="chip chip--dead">no candidate reproduces that digest</span>';
        el.statMatches.textContent = "0";
      }
      lastHits = hits;
    }

    el.digest.addEventListener(
      "input",
      TK.debounce(paint, 90)
    );
    el.input.addEventListener(
      "input",
      TK.debounce(paint, 90)
    );

    el.modeHex.addEventListener("click", function () {
      digestMode = "hex";
      press(el.modeHex, el.modeB64, true);
      paint();
    });
    el.modeB64.addEventListener("click", function () {
      digestMode = "base64";
      press(el.modeB64, el.modeHex, true);
      paint();
    });
    el.inText.addEventListener("click", function () {
      inputMode = "text";
      press(el.inText, el.inHex, true);
      paint();
    });
    el.inHex.addEventListener("click", function () {
      inputMode = "hex";
      press(el.inHex, el.inText, true);
      paint();
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      var s = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)];
      digestMode = "hex";
      press(el.modeHex, el.modeB64, true);
      inputMode = "text";
      press(el.inText, el.inHex, true);
      el.digest.value = s.digest;
      el.input.value = s.input;
      paint();
    });

    el.clear.addEventListener("click", function () {
      el.digest.value = "";
      el.input.value = "";
      paint();
      el.digest.focus();
    });

    el.copyDigest.addEventListener("click", function () {
      if (!lastTarget) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyDigest, lastTarget);
    });

    el.copy.addEventListener("click", function () {
      if (!lastTarget) return TK.toast("Nothing to copy yet");
      var lines = [
        "Digest: " + lastTarget,
        "Bytes: " + Math.floor(lastTarget.length / 2),
        "Algorithm: " + (lastHits.length ? lastHits.join(", ") : "no candidate matched"),
        "Candidates of this length: " + THash.identifyByShape(lastTarget).join(", ")
      ];
      if (el.input.value !== "") {
        lines.push("Original input: " + el.input.value);
      }
      TK.copyFrom(el.copy, lines.join("\n"));
    });

    paint();
  }

  render.about =
    "<p><b>How it works.</b> Every candidate algorithm is run over the " +
    "original input and the result is compared with the digest you pasted. " +
    "The ones that agree are your answer. The list covers MD5, the SHA-2 and " +
    "SHA-3 families, CRC-32, Adler-32 and FNV-1a in both widths.</p>" +
    "<p><b>Length alone is a hint, not an answer.</b> A digest's length tells " +
    "you how many bytes it holds, which rules most algorithms out. A 32 " +
    "character hex digest is 16 bytes: MD5 fits, SHA-1 does not, but MD4, NTLM " +
    "and Murmur3 do, and the page cannot tell those apart without the input.</p>" +
    "<p><b>Everything runs in the browser.</b> The digest and the input you " +
    "paste are read in this tab and are never sent anywhere.</p>";

  TK.mount("hash-id", render);
})();
