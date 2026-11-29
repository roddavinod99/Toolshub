/* ==========================================================================
   Devstackio Tools — MD5 Hasher
   MD5 digest of text or a file. The algorithm is real; the warning is real
   too. MD5 is broken for anything that has to resist an adversary.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLES = [
    "abc",
    "The quick brown fox jumps over the lazy dog",
    "hello world",
    ""
  ];

  function render(root) {
    var fileBytes = null;

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Input</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="md5-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="md5-in"><span>text</span>' +
      '<b id="md5-char-count">0 chars</b></label>' +
      '<textarea class="tinp" id="md5-in" spellcheck="false" ' +
      'autocomplete="off" value="abc" placeholder="Type or paste the text to hash"></textarea>' +
      '<p class="hint">Encoded as UTF-8 before hashing. The bytes never leave this tab.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>or drop a file</span></div>' +
      '<label class="drop" id="md5-drop" for="md5-file">' +
      "<b>Drop a file here, or click to choose</b>" +
      "<span>read in this tab, never uploaded</span>" +
      '<input type="file" id="md5-file" />' +
      "</label>" +
      '<div class="out-line" id="md5-fileinfo" style="display:none">' +
      "<span id=\"md5-filename\">—</span><b id=\"md5-filesize\">—</b></div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="md5-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>MD5 digest</b><span id="md5-state" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>hex</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="md5-copy-hex">copy</button></div>' +
      '<div class="out" id="md5-hex">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>base64</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="md5-copy-b64">copy</button></div>' +
      '<div class="out" id="md5-b64">—</div>' +
      "</div>" +
      '<div class="statgrid">' +
      '<div class="stat"><span>digest bytes</span><b id="md5-bytes">—</b></div>' +
      '<div class="stat"><span>digest bits</span><b id="md5-bits">—</b></div>' +
      '<div class="stat"><span>input bytes</span><b id="md5-input-bytes">—</b></div>' +
      '<div class="stat"><span>input chars</span><b id="md5-chars">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Is this safe to use?</b></div>' +
      '<div class="pane-b">' +
      '<div class="callout" data-tone="bad" id="md5-warning">' +
      "<b>MD5 is broken for security use.</b> Collision attacks are practical: " +
      "two different files can be made to share a digest. Keep MD5 for legacy " +
      "checksums and nothing else. Use SHA-256 for signatures, password " +
      "hashing and anything an attacker might try to forge." +
      "</div>" +
      '<div class="note">MD5 is 128 bits wide, so a digest is 16 bytes, ' +
      "printed as 32 hex characters. The base64 form is the same 16 bytes in " +
      "a shorter string.</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#md5-in"),
      charCount: root.querySelector("#md5-char-count"),
      file: root.querySelector("#md5-file"),
      drop: root.querySelector("#md5-drop"),
      fileInfo: root.querySelector("#md5-fileinfo"),
      fileName: root.querySelector("#md5-filename"),
      fileSize: root.querySelector("#md5-filesize"),
      samples: root.querySelector("#md5-samples"),
      hex: root.querySelector("#md5-hex"),
      b64: root.querySelector("#md5-b64"),
      state: root.querySelector("#md5-state"),
      bytes: root.querySelector("#md5-bytes"),
      bits: root.querySelector("#md5-bits"),
      inputBytes: root.querySelector("#md5-input-bytes"),
      chars: root.querySelector("#md5-chars"),
      clear: root.querySelector("#md5-clear"),
      copyHex: root.querySelector("#md5-copy-hex"),
      copyB64: root.querySelector("#md5-copy-b64")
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

    function paint() {
      var text = el.input.value;
      var bytes;
      var source;

      if (fileBytes) {
        bytes = fileBytes;
        source = "file";
      } else {
        bytes = TK.utf8(text);
        source = "text";
      }

      el.charCount.textContent = text.length + (text.length === 1 ? " char" : " chars");
      el.chars.textContent = String(text.length);
      el.inputBytes.textContent = String(bytes.length);

      var hex = THash.digest("md5", bytes);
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
      el.state.textContent = source === "file" ? "from file" : "from text";
    }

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
    "<p><b>What MD5 is.</b> A 128-bit message digest from 1992. It takes any " +
    "byte string and produces a 16 byte fingerprint. Changing one bit of the " +
    "input changes about half the output bits, which is what a good hash looks " +
    "like on the surface.</p>" +
    "<p><b>Why the warning.</b> MD5 has been broken for collision resistance " +
    "since 2004 and practical collision attacks landed in 2008. Two different " +
    "files can now be produced with the same MD5 digest, which is enough to " +
    "forge a signature or swap a download. MD5 is still fine for detecting " +
    "accidental corruption in a file you already trust.</p>" +
    "<p><b>What the page does.</b> The text is encoded as UTF-8, or the file is " +
    "read as raw bytes, and the digest is computed in the browser. Nothing is " +
    "uploaded, stored or logged. Use the SHA-256 tool for anything that has to " +
    "resist an adversary.</p>";

  TK.mount("md5", render);
})();
