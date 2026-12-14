/* ==========================================================================
   Devstackio Tools — PDF Digital Signature Validator
   Answers the only two questions a signed PDF's bytes can answer without a
   certificate authority: does the file still hash to what was signed, and
   what certificate signed it. Trust is reported as unverified, because it is.
   ========================================================================== */

(function () {
  "use strict";

  var API_BASE = (document.body.getAttribute("data-root") || "") + "api";
  var MAX_BYTES = 25 * 1024 * 1024;

  function esc(s) {
    return TK.esc(String(s == null ? "" : s));
  }

  function longDate(iso) {
    if (!iso) return "unknown";
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "unknown";
    return d.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>The signed PDF</b><span id="ps-src" class="faint">no file</span></div>' +
      '<div class="pane-b">' +
      '<label class="drop" id="ps-drop" for="ps-file">' +
      "<b>Drop a signed PDF here</b>" +
      "<span>or click to choose one &middot; stays on this device until you upload</span>" +
      '<input type="file" id="ps-file" accept="application/pdf,.pdf">' +
      "</label>" +
      '<button type="button" class="btn btn--primary" id="ps-upload" disabled>Upload and verify</button>' +
      '<div class="callout" id="ps-note">A PDF that carries no signature is not an error — the tool tells you plainly that there is nothing to check.</div>' +
      '<div class="field">' +
      '<div class="lbl"><span>what is checked</span></div>' +
      '<div class="chips"><span class="chip">byte-range digest</span>' +
      '<span class="chip">signer certificate</span><span class="chip">signing time</span></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Verdict</b><span id="ps-status" class="faint">waiting</span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="ps-empty">Choose a PDF to check.</div>' +
      '<div id="ps-result" hidden>' +
      '<div class="statgrid">' +
      '<div class="stat"><span>signatures</span><b id="ps-count">—</b></div>' +
      '<div class="stat stat--sig"><span>document</span><b id="ps-integrity">—</b></div>' +
      '<div class="stat"><span>file size</span><b id="ps-size">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px"><div class="callout" id="ps-verdict"></div></div>' +
      '<div id="ps-blocks"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      file: root.querySelector("#ps-file"),
      upload: root.querySelector("#ps-upload"),
      drop: root.querySelector("#ps-drop"),
      src: root.querySelector("#ps-src"),
      note: root.querySelector("#ps-note"),
      status: root.querySelector("#ps-status"),
      empty: root.querySelector("#ps-empty"),
      result: root.querySelector("#ps-result"),
      count: root.querySelector("#ps-count"),
      integrity: root.querySelector("#ps-integrity"),
      size: root.querySelector("#ps-size"),
      verdict: root.querySelector("#ps-verdict"),
      blocks: root.querySelector("#ps-blocks")
    };

    var seq = 0;

    function note(text, tone) {
      el.empty.hidden = false;
      el.empty.textContent = text;
      if (tone) el.empty.setAttribute("data-tone", tone);
      else el.empty.removeAttribute("data-tone");
    }

    function busy(on) {
      if (on) el.status.textContent = "checking";
      else if (el.status.textContent === "checking") el.status.textContent = "failed";
      el.file.disabled = on;
      el.upload.disabled = on || !selected;
    }

    function kb(n) {
      return n >= 1024 * 1024
        ? (Math.round((n / (1024 * 1024)) * 10) / 10) + " MB"
        : Math.round(n / 1024) + " KB";
    }

    /* The three answers, kept in one place so the wording cannot drift. */
    function integrityText(sig) {
      if (sig.integrity === "match") {
        return {
          tone: "ok",
          text:
            "The document is unchanged since it was signed. The bytes the " +
            "signature covers hash to exactly the digest the signature carries."
        };
      }
      if (sig.integrity === "mismatch") {
        return {
          tone: "bad",
          text:
            "The document changed after it was signed. The bytes no longer " +
            "hash to the digest in the signature, which is what tampering " +
            "looks like — or what editing a signed file looks like, which is " +
            "the same thing."
        };
      }
      return {
        tone: "warn",
        text:
          "The digest behind this signature uses an algorithm this tool does " +
          "not read, so the document's integrity could not be checked."
      };
    }

    function block(sig, index) {
      if (!sig.readable) {
        return (
          '<div class="field" style="margin-top:14px">' +
          '<div class="callout" data-tone="bad">' +
          "Signature " + (index + 1) + " could not be read. " + esc(sig.reason) +
          " The file may be truncated, or the signature may not be a CMS blob." +
          "</div></div>"
        );
      }

      var verdict = integrityText(sig);
      var cert = sig.signer;
      var certRows = cert
        ? [
            ["subject", cert.subject],
            ["issuer", cert.issuer],
            ["serial", cert.serial],
            ["valid from", longDate(cert.validFrom)],
            ["valid to", longDate(cert.validTo) + (cert.expired ? " (expired)" : "")],
            ["self-issued", cert.selfIssued ? "yes" : "no"],
            ["fingerprint (SHA-256)", cert.fingerprint]
          ]
            .map(function (r) {
              return (
                "<tr><td>" + esc(r[0]) + "</td>" +
                '<td class="num">' + esc(r[1]) + "</td></tr>"
              );
            })
            .join("")
        : '<tr><td colspan="2" class="faint">No certificate is embedded in this signature.</td></tr>';

      var sigLine;
      if (sig.signatureValid === true) {
        sigLine = "The signature arithmetic checks out against the signer's public key.";
      } else if (sig.signatureValid === false) {
        sigLine = "The signature does not verify against the public key in the certificate. Treat the file as untrustworthy.";
      } else {
        sigLine = "The signature arithmetic could not be checked — the algorithm or key type is outside what this tool verifies.";
      }

      return (
        '<div class="field" style="margin-top:18px">' +
        '<div class="pane-h" style="border:0;padding:0 0 6px"><b>Signature ' +
        (index + 1) + "</b><span class=\"faint\">" +
        (sig.digestAlgorithm ? sig.digestAlgorithm.toUpperCase() : "unknown digest") +
        "</span></div>" +
        '<div class="callout" data-tone="' + verdict.tone + '">' + verdict.text + "</div>" +
        '<div class="out-line" style="margin-top:10px">' + esc(sigLine) + "</div>" +
        '<div class="tbl-wrap" style="margin-top:12px"><table class="tbl">' +
        "<thead><tr><th>certificate</th><th>value</th></tr></thead>" +
        "<tbody>" + certRows + "</tbody></table></div>" +
        (sig.signingTime
          ? '<p class="hint">The signature states it was made on ' +
            esc(longDate(sig.signingTime)) +
            ". That time is written by the signer, not by a time-stamping authority, so it is a claim rather than proof.</p>"
          : "") +
        (sig.certificates && sig.certificates.length > 1
          ? '<p class="hint">' +
            sig.certificates.length +
            " certificates are embedded: the signer's and " +
            (sig.certificates.length - 1) +
            " above it. The chain is listed but not validated.</p>"
          : "") +
        "</div>"
      );
    }

    function paint(data) {
      var sigs = data.signatures || [];
      var bad = sigs.some(function (s) {
        return s.readable && s.integrity === "mismatch";
      });
      var unknown = sigs.some(function (s) {
        return !s.readable || s.integrity !== "match";
      });

      el.empty.hidden = true;
      el.result.hidden = false;
      el.count.textContent = String(sigs.length);
      el.size.textContent = kb(data.size || 0);
      el.integrity.textContent = bad ? "changed" : unknown ? "partly unknown" : "intact";

      if (bad) {
        el.verdict.setAttribute("data-tone", "bad");
        el.verdict.textContent =
          "This PDF was changed after it was signed. Do not rely on it as the " +
          "signed original.";
      } else if (unknown) {
        el.verdict.setAttribute("data-tone", "warn");
        el.verdict.textContent =
          "Some of this file could not be checked. Read the notes under each signature.";
      } else {
        el.verdict.setAttribute("data-tone", "ok");
        el.verdict.textContent =
          "The document is byte-for-byte what was signed. That is integrity, " +
          "not identity: the certificate was not checked against a trust " +
          "store, and revocation was not checked.";
      }

      el.blocks.innerHTML = sigs.map(block).join("");
      el.status.textContent = "checked";
    }

    var selected = null;
    function select(file) {
      if (!file || el.file.disabled) return;
      selected = null;
      el.upload.disabled = true;
      el.result.hidden = true;
      el.src.textContent = file.name;
      el.status.textContent = "invalid";
      var isPdf =
        file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");
      if (!isPdf) {
        note("That is not a PDF. Choose a file that ends in .pdf.", "bad");
        return;
      }
      if (file.size > MAX_BYTES) {
        note(
          "That file is " + kb(file.size) + ". This tool reads up to 25 MB.",
          "bad"
        );
        return;
      }

      selected = file;
      el.upload.disabled = false;
      el.status.textContent = "ready";
      note("Upload this PDF to this site's server to check its signatures. It is processed in memory.");
    }

    TK.on(el.upload, "click", function () {
      if (!selected || el.upload.disabled) return;
      var file = selected;
      var mine = ++seq;
      busy(true);
      el.result.hidden = true;
      el.empty.hidden = false;
      note("Reading the signature …");

      fetch(API_BASE + "/pdf-signature", {
        method: "POST",
        headers: { "content-type": "application/pdf" },
        body: file
      })
        .then(function (r) {
          return r.json().then(function (data) {
            return { ok: r.ok, status: r.status, data: data };
          });
        })
        .then(function (res) {
          if (mine !== seq) return;
          if (res.ok) {
            paint(res.data);
            return;
          }
          var err = res.data && res.data.error;
          if (err === "no_pdf_signature") {
            el.result.hidden = true;
            note(
              "This PDF carries no digital signature, so there is nothing to " +
                "verify. An unsigned document can still be genuine — it just " +
                "cannot prove it by itself.",
              ""
            );
            el.status.textContent = "unsigned";
            return;
          }
          if (err === "not_a_pdf") {
            note("That file does not start with a PDF header. It may be a different format with a .pdf name.", "bad");
            return;
          }
          if (err === "missing_pdf") {
            note("The file arrived empty. Choose it again.", "bad");
            return;
          }
          note(
            res.status === 413
              ? "That file is larger than the server accepts."
              : "This site's checker did not answer. Try again in a moment.",
            "bad"
          );
          el.status.textContent = "failed";
        })
        .catch(function () {
          if (mine !== seq) return;
          note(
            "Could not reach this site's own checker. Check your connection and try again.",
            "bad"
          );
          el.status.textContent = "failed";
        })
        .then(function () {
          if (mine === seq) busy(false);
        });
    });

    TK.on(el.file, "change", function () {
      select(el.file.files && el.file.files[0]);
    });
    ["dragenter", "dragover"].forEach(function (ev) {
      TK.on(el.drop, ev, function (e) {
        e.preventDefault();
        el.drop.setAttribute("data-over", "true");
      });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      TK.on(el.drop, ev, function (e) {
        e.preventDefault();
        el.drop.removeAttribute("data-over");
      });
    });
    TK.on(el.drop, "drop", function (e) {
      var dt = e.dataTransfer;
      var f = dt && dt.files && dt.files[0];
      select(f);
    });
  }

  render.about =
    "<p><b>What it checks.</b> A digital signature in a PDF is a block of " +
    "bytes that covers the rest of the file. The tool recomputes the digest " +
    "of exactly the bytes the signature claims to cover and compares it with " +
    "the digest stored inside the signature. If a single byte changed after " +
    "signing, the two no longer match. It also reads the signer's certificate " +
    "and the time the signature states.</p>" +
    "<p><b>What it does not check.</b> Whether the certificate is trustworthy. " +
    "That means following the chain to a root this browser trusts and asking " +
    "the issuing authority whether the certificate was revoked. Neither is " +
    "done here, so a matching digest proves the file has not changed &mdash; " +
    "not that the person named in the certificate is who signed it. A " +
    "self-made certificate passes this check.</p>" +
    "<p><b>Why the server sees the file.</b> Parsing CMS and X.509 needs a " +
    "library the browser does not expose. The file is posted to this site's " +
    "own endpoint, read in memory, and dropped; nothing is written to disk and " +
    "the response is not cached. If the PDF is confidential, sign and verify " +
    "it with a desktop tool instead.</p>" +
    "<p><b>Reading the verdict.</b> <b>Intact</b> means the covered bytes are " +
    "unchanged. <b>Changed</b> means they are not &mdash; do not treat that " +
    "file as the signed original. An expired certificate is reported as " +
    "expired, but a document signed while the certificate was valid can still " +
    "be genuine; that distinction needs the signing time to be trusted, which " +
    "only a timestamp authority provides.</p>";

  TK.mount("pdf-signature", render);
})();
