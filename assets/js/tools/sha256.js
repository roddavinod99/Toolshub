/* ==========================================================================
   DevstackIO Tools — SHA-2 / SHA-3 hasher
   Digest text or a file with SHA-256, SHA-384, SHA-512, SHA3-256, SHA3-512
   and the rest of the family, then say plainly where each one belongs.
   ========================================================================== */

(function () {
  "use strict";

  var ALGOS = [
    { id: "sha256", name: "SHA-256", bits: 256, note: "The default for signatures, content addressing and certificates. Use this unless something tells you otherwise." },
    { id: "sha384", name: "SHA-384", bits: 384, note: "SHA-512 with a different initial state and a shorter digest. Common inside X.509 certificates." },
    { id: "sha512", name: "SHA-512", bits: 512, note: "The widest SHA-2 digest. No advantage over SHA-256 for most work, and slower on 32-bit hardware." },
    { id: "sha3-256", name: "SHA3-256", bits: 256, note: "SHA-3 uses a sponge rather than Merkle-Damgard. A different construction from SHA-2, and a different digest for the same input." },
    { id: "sha3-512", name: "SHA3-512", bits: 512, note: "The widest SHA-3 digest. Part of the US NIST FIPS 202 set." },
    { id: "sha3-384", name: "SHA3-384", bits: 384, note: "SHA-3 at 384 bits. Used where a policy demands SHA-3 but not the widest digest." },
    { id: "sha3-224", name: "SHA3-224", bits: 224, note: "The narrowest SHA-3 digest. Rare outside legacy protocols." },
    { id: "sha224", name: "SHA-224", bits: 224, note: "SHA-256 truncated to 224 bits. Seen in older Bitcoin-style protocols." },
    { id: "sha1", name: "SHA-1", bits: 160, legacy: true, note: "Legacy only. Collision attacks are practical, so SHA-1 must not sign or authenticate anything new." }
  ];

  var SAMPLES = [
    "abc",
    "The quick brown fox jumps over the lazy dog",
    ""
  ];

  function algoById(id) {
    var hit = null;
    ALGOS.forEach(function (a) {
      if (a.id === id) hit = a;
    });
    return hit;
  }

  function render(root) {
    var fileBytes = null;

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sha-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="sha-algo"><span>algorithm</span>' +
      '<b id="sha-algo-note">256 bit</b></label>' +
      '<select class="sel" id="sha-algo">' +
      ALGOS.map(function (a) {
        return (
          '<option value="' +
          a.id +
          '"' +
          (a.id === "sha256" ? " selected" : "") +
          ">" +
          TK.esc(a.name) +
          (a.legacy ? " (legacy)" : "") +
          "</option>"
        );
      }).join("") +
      "</select>" +
      '<p class="hint" id="sha-advice">The default for signatures, content addressing and certificates.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="sha-in"><span>text</span>' +
      '<b id="sha-char-count">0 chars</b></label>' +
      '<textarea class="tinp" id="sha-in" spellcheck="false" ' +
      'autocomplete="off" value="abc" placeholder="Type or paste the text to hash"></textarea>' +
      '<p class="hint">Encoded as UTF-8 before hashing. The bytes never leave this tab.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>or drop a file</span></div>' +
      '<label class="drop" id="sha-drop" for="sha-file">' +
      "<b>Drop a file here, or click to choose</b>" +
      "<span>read in this tab, never uploaded</span>" +
      '<input type="file" id="sha-file" />' +
      "</label>" +
      '<div class="out-line" id="sha-fileinfo" style="display:none">' +
      "<span id=\"sha-filename\">—</span><b id=\"sha-filesize\">—</b></div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="sha-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Digest</b><span id="sha-state" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>hex</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sha-copy-hex">copy</button></div>' +
      '<div class="out" id="sha-hex">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>base64</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="sha-copy-b64">copy</button></div>' +
      '<div class="out" id="sha-b64">—</div>' +
      "</div>" +
      '<div class="statgrid">' +
      '<div class="stat"><span>digest bytes</span><b id="sha-bytes">—</b></div>' +
      '<div class="stat"><span>digest bits</span><b id="sha-bits">—</b></div>' +
      '<div class="stat"><span>input bytes</span><b id="sha-input-bytes">—</b></div>' +
      '<div class="stat"><span>input chars</span><b id="sha-input-chars">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Which one should you use?</b></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      "<th>algorithm</th><th class=\"num\">bits</th><th>where it fits</th>" +
      "</tr></thead><tbody id=\"sha-table\">" +
      ALGOS.map(function (a) {
        return (
          '<tr data-algo="' +
          a.id +
          '"><td>' +
          TK.esc(a.name) +
          (a.legacy ? ' <span class="faint">(legacy)</span>' : "") +
          '</td><td class="num">' +
          a.bits +
          "</td><td>" +
          TK.esc(a.note) +
          "</td></tr>"
        );
      }).join("") +
      "</tbody></table></div>" +
      '<div class="note">A digest is a fingerprint, not a secret. Anyone with the ' +
      "input can recompute it, and a good hash does not hide the input. For " +
      "passwords use a slow key derivation function such as Argon2 or bcrypt, " +
      "never a plain SHA digest.</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      algo: root.querySelector("#sha-algo"),
      advice: root.querySelector("#sha-advice"),
      algoNote: root.querySelector("#sha-algo-note"),
      input: root.querySelector("#sha-in"),
      charCount: root.querySelector("#sha-char-count"),
      file: root.querySelector("#sha-file"),
      drop: root.querySelector("#sha-drop"),
      fileInfo: root.querySelector("#sha-fileinfo"),
      fileName: root.querySelector("#sha-filename"),
      fileSize: root.querySelector("#sha-filesize"),
      samples: root.querySelector("#sha-samples"),
      hex: root.querySelector("#sha-hex"),
      b64: root.querySelector("#sha-b64"),
      state: root.querySelector("#sha-state"),
      bytes: root.querySelector("#sha-bytes"),
      bits: root.querySelector("#sha-bits"),
      inputBytes: root.querySelector("#sha-input-bytes"),
      inputChars: root.querySelector("#sha-input-chars"),
      table: root.querySelector("#sha-table"),
      clear: root.querySelector("#sha-clear"),
      copyHex: root.querySelector("#sha-copy-hex"),
      copyB64: root.querySelector("#sha-copy-b64")
    };

    el.samples.innerHTML = SAMPLES.map(function (s) {
      return (
        '<button type="button" data-sample="' +
        TK.esc(s) +
        '">' +
        (s === "" ? "(empty)" : TK.esc(s.length > 22 ? s.slice(0, 22) + "…" : s)) +
        "</button>"
      );
    }).join("");

    function clearFile() {
      fileBytes = null;
      el.file.value = "";
      el.fileInfo.style.display = "none";
      el.fileName.textContent = "—";
      el.fileSize.textContent = "—";
    }

    function markRow(id) {
      TK.$$("#sha-table tr").forEach(function (tr) {
        var on = tr.getAttribute("data-algo") === id;
        tr.style.fontWeight = on ? "600" : "";
        tr.style.background = on ? "var(--panel-3)" : "";
      });
    }

    function paint() {
      var text = el.input.value;
      var bytes = fileBytes ? fileBytes : TK.utf8(text);
      var id = el.algo.value;
      var algo = algoById(id);

      el.charCount.textContent = text.length + (text.length === 1 ? " char" : " chars");
      el.inputChars.textContent = String(text.length);
      el.inputBytes.textContent = String(bytes.length);
      el.advice.textContent = algo ? algo.note : "";
      el.algoNote.textContent = algo ? algo.bits + " bit" : "—";
      markRow(id);

      var hex = THash.digest(id, bytes);
      if (!hex) {
        el.hex.textContent = "—";
        el.b64.textContent = "—";
        el.state.textContent = "unavailable";
        el.bytes.textContent = "—";
        el.bits.textContent = "—";
        return;
      }

      var digestBytes = TK.unhex(hex);
      el.hex.textContent = hex;
      el.b64.textContent = TK.b64(digestBytes);
      el.bytes.textContent = String(digestBytes.length);
      el.bits.textContent = String(digestBytes.length * 8);
      el.state.textContent = fileBytes ? "from file" : "from text";
    }

    el.algo.addEventListener("change", paint);

    el.input.addEventListener(
      "input",
      TK.debounce(function () {
        if (fileBytes) clearFile();
        paint();
      }, 90)
    );

    el.file.addEventListener("change", function () {
      var f = el.file.files && el.file.files[0];
      if (!f) {
        clearFile();
        paint();
        return;
      }
      TK.readFile(f).then(
        function (bytes) {
          fileBytes = bytes;
          el.fileInfo.style.display = "";
          el.fileName.textContent = f.name;
          el.fileSize.textContent = TK.bytes(f.size);
          paint();
        },
        function (err) {
          clearFile();
          TK.toast("Could not read that file: " + (err && err.message ? err.message : "unknown error"));
          paint();
        }
      );
    });

    el.drop.addEventListener("dragover", function (e) {
      e.preventDefault();
      el.drop.setAttribute("data-over", "true");
    });
    el.drop.addEventListener("dragleave", function () {
      el.drop.setAttribute("data-over", "false");
    });
    el.drop.addEventListener("drop", function (e) {
      e.preventDefault();
      el.drop.setAttribute("data-over", "false");
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      TK.readFile(f).then(
        function (bytes) {
          fileBytes = bytes;
          el.fileInfo.style.display = "";
          el.fileName.textContent = f.name;
          el.fileSize.textContent = TK.bytes(f.size);
          paint();
        },
        function () {
          TK.toast("Could not read that file");
        }
      );
    });

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      clearFile();
      el.input.value = btn.getAttribute("data-sample");
      paint();
    });

    el.clear.addEventListener("click", function () {
      el.input.value = "";
      clearFile();
      paint();
      el.input.focus();
    });

    el.copyHex.addEventListener("click", function () {
      if (el.hex.textContent === "—") return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyHex, el.hex.textContent);
    });

    el.copyB64.addEventListener("click", function () {
      if (el.b64.textContent === "—") return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copyB64, el.b64.textContent);
    });

    paint();
  }

  render.about =
    "<p><b>What a SHA hash is.</b> A one-way function that turns any byte " +
    "string into a fixed size fingerprint. SHA-256 gives 32 bytes, SHA-512 " +
    "gives 64. The digest is written as hex for reading and as base64 when " +
    "bytes are what you actually need.</p>" +
    "<p><b>SHA-2 and SHA-3 are not the same.</b> SHA-2 builds the digest from " +
    "a Merkle-Damgard construction; SHA-3 uses a sponge over a different " +
    "permutation. SHA3-256 and SHA-256 both produce 32 bytes, but they are " +
    "different functions and give different digests for the same input.</p>" +
    "<p><b>Choosing one.</b> SHA-256 is the default for signatures, " +
    "certificates and content addressing. SHA-512 is worth it when a protocol " +
    "asks for it. SHA-1 is here only to check values against old systems, " +
    "because collision attacks against it are practical. Nothing is uploaded: " +
    "the text and the file are hashed in the browser.</p>";

  TK.mount("sha256", render);
})();
