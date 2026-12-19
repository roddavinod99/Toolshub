/* ==========================================================================
   DevstackIO Tools — Protect PDF
   Encrypt a PDF with a password to prevent unauthorized opening, printing
   or copying. Everything runs in this tab; nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var PDFOps = window.PDFOps;

  function render(root, tool) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>PDF</b><span id="ppdf-info" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ppdf-file"><span>pdf file</span></label>' +
      '<input type="file" id="ppdf-file" accept="application/pdf">' +
      '<p class="hint">Pick one PDF. It is encrypted in this tab; nothing is uploaded.</p>' +
      "</div>" +
      '<div class="field" style="margin-top:12px">' +
      '<label class="lbl" for="ppdf-password"><span>open password</span></label>' +
      '<input type="password" id="ppdf-password" placeholder="password needed to open the file">' +
      '<p class="hint">Required. Anyone opening the PDF must enter this.</p>' +
      '</div>' +
      '<div class="field" style="margin-top:10px">' +
      '<label class="lbl" for="ppdf-owner"><span>owner password (optional)</span></label>' +
      '<input type="password" id="ppdf-owner" placeholder="permissions password (optional)">' +
      '<p class="hint">Optional. Required to change permissions or remove security.</p>' +
      '</div>' +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>permissions</span></div>' +
      '<label class="lbl" style="display:inline-flex;align-items:center;gap:6px;margin:0">' +
      '<input type="checkbox" id="ppdf-perm-print" checked>' +
      '<span>allow printing</span></label>' +
      '<label class="lbl" style="display:inline-flex;align-items:center;gap:6px;margin:0;margin-left:10px">' +
      '<input type="checkbox" id="ppdf-perm-copy" checked>' +
      '<span>allow copying</span></label>' +
      '<label class="lbl" style="display:inline-flex;align-items:center;gap:6px;margin:0;margin-left:10px">' +
      '<input type="checkbox" id="ppdf-perm-modify" checked>' +
      '<span>allow modifying</span></label>' +
      '<p class="hint" style="margin-top:6px">Uncheck a permission to restrict that action.</p>' +
      '</div>' +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Protected PDF</b><span id="ppdf-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="ppdf-stats" class="statgrid" style="margin-top:10px"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn" type="button" id="ppdf-go">protect pdf</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var els = {
      fileInput: root.querySelector("#ppdf-file"),
      info: root.querySelector("#ppdf-info"),
      password: root.querySelector("#ppdf-password"),
      owner: root.querySelector("#ppdf-owner"),
      permPrint: root.querySelector("#ppdf-perm-print"),
      permCopy: root.querySelector("#ppdf-perm-copy"),
      permModify: root.querySelector("#ppdf-perm-modify"),
      stats: root.querySelector("#ppdf-stats"),
      stat: root.querySelector("#ppdf-stat"),
      go: root.querySelector("#ppdf-go")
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
        '<div class="stat"><b>' + (state.doc ? (PDFOps.isPassword(state.doc) ? "yes" : "no") : "—") + '</b><span>already protected</span></div>';
      els.stat.textContent = n + " page" + (n === 1 ? "" : "s");
      els.go.disabled = !state.doc || !els.password.value;
    }

    async function protectAndDownload() {
      if (!state.doc || !els.password.value) return;
      var userPass = els.password.value;
      var ownerPass = els.owner.value || "";
      var perms = {};
      if (!els.permPrint.checked) perms.printing = false;
      if (!els.permCopy.checked) perms.copying = false;
      if (!els.permModify.checked) perms.modifying = false;

      var doc;
      try {
        /* If the source is already protected, we need its open password to
           load it before re-protecting. Assume the open password field
           doubles as the source password when already protected. */
        var loadPass = state.doc && PDFOps.isPassword(state.doc) ? userPass : undefined;
        doc = await PDFOps.load(state.bytes, loadPass);
      } catch (e) {
        var msg = (e && e.message ? e.message : String(e));
        if (/password|encrypt|decrypt/i.test(msg)) {
          TK.toast("Wrong password — could not open the source PDF.");
        } else {
          TK.toast("Could not open the PDF: " + msg);
        }
        return;
      }

      try {
        PDFOps.protect(doc, userPass, ownerPass, perms);
      } catch (e) {
        TK.toast("Protect failed: " + (e && e.message ? e.message : String(e)));
        return;
      }

      var bytes;
      try {
        bytes = await PDFOps.save(doc);
      } catch (e) {
        TK.toast("Save failed: " + (e && e.message ? e.message : String(e)));
        return;
      }

      var name = (state.file && state.file.name ? state.file.name.replace(/\.pdf$/i, "") : "pdf") + "-protected.pdf";
      TK.download(name, bytes, "application/pdf");
      TK.toast("PDF protected with a password.");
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
        var protectedTxt = PDFOps.isPassword(doc) ? "already password-protected" : "not password-protected";
        els.info.textContent = escapeHtml(file.name) + " · " + n + " page" + (n === 1 ? "" : "s") + " · " + protectedTxt;
        buildStats();
      }, function (e) {
        var msg = (e && e.message ? e.message : String(e));
        if (/password|encrypt|decrypt/i.test(msg)) {
          TK.toast("That PDF is password-protected — enter its open password above to re-protect it.");
        } else {
          TK.toast("Could not open that PDF: " + msg);
        }
      });
    });

    [els.password, els.owner].forEach(function (el) {
      el.addEventListener("input", buildStats);
    });

    els.go.addEventListener("click", protectAndDownload);

    /* Initialise */
    buildStats();
    els.go.disabled = true;
  }

  render.about =
    "<p><b>What it does.</b> Encrypts a PDF with a password. Anyone opening " +
    "the file must enter the <i>open password</i>. Optionally set an " +
    "<i>owner password</i> (needed to change permissions or remove security) " +
    "and choose which actions remain allowed: printing, copying, modifying.</p>" +
    "<p><b>Privacy.</b> Everything happens in this tab. Your PDF and its " +
    "passwords are never uploaded or sent to a server.</p>" +
    "<p><b>Output.</b> The result is downloaded as <i>name-protected.pdf</i>. " +
    "Do not lose the passwords — a password-protected PDF cannot be opened " +
    "without them.</p>";

  TK.mount("protect-pdf", render);
})();
