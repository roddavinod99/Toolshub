/* ==========================================================================
   DevstackIO Tools — CSP Header Generator
   Builds a Content Security Policy header with script, style, image and
   connect sources. Output is copyable and downloadable. Everything runs in
   this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  function escAttr(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function cleanSource(s) {
    var v = String(s == null ? "" : s).trim();
    if (!v) return "";
    return v;
  }

  var DIRECTIVES = [
    { id: "csp-default-src", label: "default-src", hint: "fallback for other directives" },
    { id: "csp-script-src", label: "script-src", hint: "JavaScript sources" },
    { id: "csp-style-src", label: "style-src", hint: "CSS sources" },
    { id: "csp-img-src", label: "img-src", hint: "image sources" },
    { id: "csp-connect-src", label: "connect-src", hint: "XHR, fetch, WebSocket" },
    { id: "csp-font-src", label: "font-src", hint: "font sources" },
    { id: "csp-media-src", label: "media-src", hint: "audio and video" },
    { id: "csp-object-src", label: "object-src", hint: "plugins (usually 'none')" }
  ];

  var SOURCE_KEYWORDS = ["'self'", "'none'", "'unsafe-inline'", "'unsafe-eval'", "'strict-dynamic'", "https:"];

  function render(root) {
    var directiveHtml = DIRECTIVES.map(function (d) {
      return (
        '<div class="field">' +
        '<label class="lbl" for="' + d.id + '"><span>' + d.label + '</span></label>' +
        '<input class="inp" id="' + d.id + '" type="text" spellcheck="false" autocomplete="off" ' +
        'placeholder="' + d.hint + '">' +
        '</div>'
      );
    }).join("");

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Directives</b></div>' +
      '<div class="pane-b">' +

      directiveHtml +

      '<div class="field">' +
      '<div class="lbl"><span>source keywords</span></div>' +
      SOURCE_KEYWORDS.map(function (k) {
        return '<label class="chk" style="margin-right:12px"><input type="checkbox" ' +
          'id="csp-kw-' + k.replace(/'/g, "").replace(/[^a-zA-Z0-9]/g, "-") + '">' + k + '</label>';
      }).join("") +
      '</div>' +

      '<div class="samples" style="margin-top:14px">' +
      '<button class="chip" type="button" data-csp-sample="strict">strict</button>' +
      '<button class="chip" type="button" data-csp-sample="relaxed">relaxed</button>' +
      '<button class="chip" type="button" data-csp-sample="cdn">with CDN</button>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="csp-stat-directives">—</b><span>directives</span></div>' +
      '<div class="stat"><b id="csp-stat-length">—</b><span>header length</span></div>' +
      "</div>" +

      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="csp-output-title">Content-Security-Policy</span>' +
      '<button class="copy" type="button" id="csp-copy">copy header</button></div>' +
      '<textarea class="tinp" id="csp-output" rows="10" readonly spellcheck="false" ' +
      'aria-labelledby="csp-output-title"></textarea>' +
      "</div>" +

      '<div class="note">Send the output as the Content-Security-Policy HTTP header. Start with a restrictive policy and relax it as needed.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="csp-download">download csp-header.txt</button>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {};
    DIRECTIVES.forEach(function (d) {
      el[d.id.replace(/-/g, "_")] = root.querySelector("#" + d.id);
    });
    el.output = root.querySelector("#csp-output");
    el.statDirectives = root.querySelector("#csp-stat-directives");
    el.statLength = root.querySelector("#csp-stat-length");
    el.copy = root.querySelector("#csp-copy");
    el.download = root.querySelector("#csp-download");

    var missing = [];
    Object.keys(el).forEach(function (key) {
      if (!el[key]) missing.push(key);
    });
    if (missing.length) {
      throw new Error("Missing elements: " + missing.join(", "));
    }

    var state = { text: "" };

    var SAMPLES = {
      strict: {
        "default-src": "'none'",
        "script-src": "'self'",
        "style-src": "'self'",
        "img-src": "'self'",
        "connect-src": "'self'",
        "font-src": "'self'",
        "media-src": "'none'",
        "object-src": "'none'"
      },
      relaxed: {
        "default-src": "'self'",
        "script-src": "'self' https:",
        "style-src": "'self' 'unsafe-inline'",
        "img-src": "*",
        "connect-src": "'self'",
        "font-src": "'self'",
        "media-src": "'self'",
        "object-src": "'none'"
      },
      cdn: {
        "default-src": "'self'",
        "script-src": "'self' https://cdn.example.com",
        "style-src": "'self' https://cdn.example.com",
        "img-src": "'self' https: data:",
        "connect-src": "'self'",
        "font-src": "'self' https://cdn.example.com",
        "media-src": "'self'",
        "object-src": "'none'"
      }
    };

    function build() {
      var parts = [];
      var count = 0;

      DIRECTIVES.forEach(function (d) {
        var node = el[d.id.replace(/-/g, "_")];
        var val = cleanSource(node.value);
        if (val) {
          parts.push(d.label + " " + val);
          count++;
        }
      });

      /* Source keywords */
      SOURCE_KEYWORDS.forEach(function (k) {
        var cbId = "csp-kw-" + k.replace(/'/g, "").replace(/[^a-zA-Z0-9]/g, "-");
        var cb = document.getElementById(cbId);
        if (cb && cb.checked) {
          /* Add the keyword to default-src if not already there */
          var defIdx = parts.findIndex(function (p) { return p.indexOf("default-src ") === 0; });
          if (defIdx > -1) {
            parts[defIdx] = parts[defIdx] + " " + k;
          } else {
            parts.push("default-src " + k);
            count++;
          }
          count++;
        }
      });

      var text = parts.join("; ") + (parts.length ? ";" : "") + "\n";
      state.text = text;
      el.output.value = text;

      el.statDirectives.textContent = TK.fmt(count);
      el.statLength.textContent = TK.fmt(text.length);
    }

    var update = TK.debounce(build, 80);

    Object.keys(el).forEach(function (key) {
      var node = el[key];
      if (node && node.addEventListener) {
        node.addEventListener("input", update);
      }
    });

    /* Checkbox keyword inputs */
    SOURCE_KEYWORDS.forEach(function (k) {
      var cbId = "csp-kw-" + k.replace(/'/g, "").replace(/[^a-zA-Z0-9]/g, "-");
      var cb = document.getElementById(cbId);
      if (cb) cb.addEventListener("change", update);
    });

    TK.$$("[data-csp-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var s = SAMPLES[btn.getAttribute("data-csp-sample")];
        if (!s) return;
        DIRECTIVES.forEach(function (d) {
          var node = el[d.id.replace(/-/g, "_")];
          if (node) node.value = s[d.label] || "";
        });
        /* Uncheck all keyword checkboxes */
        SOURCE_KEYWORDS.forEach(function (k) {
          var cbId = "csp-kw-" + k.replace(/'/g, "").replace(/[^a-zA-Z0-9]/g, "-");
          var cb = document.getElementById(cbId);
          if (cb) cb.checked = false;
        });
        build();
      });
    });

    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, state.text);
    });

    el.download.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to download yet");
      /* Save CSP header directly to disk via File System Access API (Chromium),
         falling back to a regular download. */
      if (TK.chromium.fileSystem) {
        window.showSaveFilePicker({
          suggestedName: "csp-header.txt",
          types: [{ description: "Text file", accept: { "text/plain": [".txt"] } }]
        }).then(function (handle) {
          return handle.createWritable().then(function (writable) {
            return writable.write(state.text).then(function () {
              return writable.close();
            });
          });
        }).then(function () {
          TK.toast("CSP header saved to disk");
        }).catch(function (err) {
          if (err.name !== "AbortError") {
            TK.download("csp-header.txt", state.text, "text/plain;charset=utf-8");
            TK.toast("Could not save to disk, downloaded instead");
          }
        });
      } else {
        TK.download("csp-header.txt", state.text, "text/plain;charset=utf-8");
      }
    });

    /* Share CSP header via Web Share API (Chromium/Android). */
    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      if (navigator.share) {
        navigator.share({ title: "CSP Header", text: state.text, url: window.location.href }).catch(function () {});
      }
      TK.copyFrom(el.copy, state.text);
    });

    build();
  }

  render.about =
    "<p><b>Content Security Policy.</b> CSP is an HTTP header that tells the "
    + "browser which sources of content are allowed to load. It helps prevent "
    + "cross-site scripting (XSS) and data injection attacks.</p>"
    + "<p><b>Directives.</b> Each directive controls a resource type: "
    + "script-src for JavaScript, style-src for CSS, img-src for images, and "
    + "so on. default-src is the fallback for any directive not set.</p>"
    + "<p><b>Keywords.</b> 'self' allows the same origin, 'none' blocks "
    + "everything, 'unsafe-inline' allows inline scripts and styles (unsafe), "
    + "and https: allows any HTTPS source.</p>"
    + "<p><b>Advice.</b> Start with a restrictive policy and add sources only "
    + "as needed. Test in report-only mode before enforcing.</p>"
    + "<p><b>Privacy.</b> The header is assembled in this tab. Nothing is "
    + "uploaded or stored.</p>";

  TK.mount("csp-gen", render);
})();
