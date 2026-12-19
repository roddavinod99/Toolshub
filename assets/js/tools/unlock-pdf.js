/* ==========================================================================
   DevstackIO Tools — Unlock PDF
   Remove password security from a PDF so you can use it freely. Enter the
   current password. Everything runs in this tab; nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var PDFOps = window.PDFOps;

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>PDF</b><span id="updf-info" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="updf-file"><span>pdf file</span></label>' +
      '<input type="file" id="updf-file" accept="application/pdf">' +
      '<p class="hint">Pick one PDF. It is unlocked in this tab; nothing is uploaded.</p>' +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<label class="lbl" for="updf-password"><span>current password</span></label>' +
      '<input type="password" id="updf-password" placeholder="enter the open password">' +
      '<p class="hint">The password used to open the PDF. Wrong password = cannot read the file.</p>' +
      '</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Unlocked PDF</b><span id="updf-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="updf-stats" class="statgrid" style="margin-top:10px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn" type="button" id="updf-go">unlock pdf</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var els = {
      fileInput: root.querySelector("#updf-file"),
      info: root.querySelector("#updf-info"),
      password: root.querySelector("#updf-password"),
      stats: root.querySelector("#updf-stats"),
      stat: root.querySelector("#updf-stat"),
      go: root.querySelector("#updf-go")
    };

    var state = { doc: null, pages: [], file: null };

    function escapeHtml(s) {
      return String(s)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    }

    function buildStats() {
      var n = state.pages.length;
      els.stats.innerHTML =
        '<div class="stat"><b>' + n + '</b><span>pages</span></div>' +
        '<div class="stat"><b>' + (state.doc ? (PDFOps.isPassword(state.doc) ? "yes" : "no") : "—") + '</b><span>password protected</span></div>';
      els.stat.textContent = n + " page" + (n === 1 ? "" : "s");
      els.go.disabled = !state.doc || !els.password.value;
    }

    async function unlockAndDownload() {
      if (!state.doc || !els.password.value) return;
      var password = els.password.value;
      var doc;
      try {
        doc = await PDFOps.load(state.bytes, password);
      } catch (e) {
        var msg = (e && e.message ? e.message : String(e));
        if (/password|encrypt|decrypt/i.test(msg)) {
          TK.toast("Wrong password — could not open the PDF.");
        } else {
          TK.toast("Could not open the PDF: " + msg);
        }
        return;
      }

      if (!PDFOps.isPassword(doc)) {
        TK.toast("That PDF is not password-protected; downloading as-is.");
      }

      try {
        PDFOps.unlock(doc, password);
      } catch (e) {
        TK.toast("Unlock failed: " + (e && e.message ? e.message : String(e)));
        return;
      }

      var bytes;
      try {
        bytes = await PDFOps.save(doc);
      } catch (e) {
        TK.toast("Save failed: " + (e && e.message ? e.message : String(e)));
        return;
      }

      var name = (state.file && state.file.name ? state.file.name.replace(/\.pdf$/i, "") : "pdf") + "-unlocked.pdf";
      TK.download(name, bytes, "application/pdf");
      TK.toast("Password security removed.");
    }

    /* ------------------------------------------------------------- events */

    els.fileInput.addEventListener("change", function () {
      var file = this.files && this.files[0];
      if (!file) return;
      PDFOps.readBytes(file).then(function (bytes) {
        state.bytes = bytes;
        return PDFOps.load(bytes);
      }).then(function (doc) {
        state.doc = doc;
        state.file = file;
        state.pages = PDFOps.pageSizes(doc);
        var n = state.pages.length;
        var protectedTxt = PDFOps.isPassword(doc) ? "password-protected" : "not password-protected";
        els.info.textContent = escapeHtml(file.name) + " · " + n + " page" + (n === 1 ? "" : "s") + " · " + protectedTxt;
        buildStats();
      }, function (e) {
        var msg = (e && e.message ? e.message : String(e));
        if (/password|encrypt|decrypt/i.test(msg)) {
          TK.toast("That PDF is password-protected — enter the password to open it.");
        } else {
          TK.toast("Could not open that PDF: " + msg);
        }
      });
    });

    els.password.addEventListener("input", function () {
      buildStats();
      /* If a document is already loaded and protected, retry loading with
         the new password so a wrong password is caught early. */
      if (state.doc && state.bytes && PDFOps.isPassword(state.doc)) {
        try {
          var d2 = PDFOps.load(state.bytes, els.password.value);
          if (d2) {
            state.doc = d2;
            buildStats();
          }
        } catch (e) {
          /* wrong password; keep old state, go button stays disabled */
        }
      }
    });

    els.go.addEventListener("click", unlockAndDownload);

    /* Initialise */
    buildStats();
    els.go.disabled = true;
  }

  render.about =
    "<p><b>What it does.</b> Removes the open (user) password from a PDF so " +
    "it can be opened, printed and copied without entering a password. " +
    "Enter the current password; if it is correct the password security is " +
    "stripped and the file is saved without encryption.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Your PDF and its " +
    "password are never uploaded or sent to a server.</p>" +
    "<p><b>Output.</b> The result is downloaded as <i>name-unlocked.pdf</i>. " +
    "A wrong password cannot open the file, so make sure you enter the " +
    "correct one.</p>";

  TK.mount("unlock-pdf", render);
})();
