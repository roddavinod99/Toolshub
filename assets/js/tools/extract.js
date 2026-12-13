/* ==========================================================================
   Devstackio Tools — Email and URL Extractor
   Extract email addresses and URLs from pasted text. Shows matches with
   context, de-duplicated lists, and copy/download for each kind. Everything
   runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* RFC 5322-ish email pattern: local@domain.tld */
  var EMAIL_RE = /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*/g;

  /* URL pattern: http/https/ftp/mailto, or bare domain-like strings.
     Trailing sentence punctuation (period) is excluded so it is not
     captured as part of the URL. */
  var URL_RE = /\b(?:https?:\/\/|ftp:\/\/)[^\s<>"'()]+|www\.[^\s<>"'()]+/g;

  function stripTrailingPunctuation(url) {
    return url.replace(/[.!?]+$/, "");
  }

  function uniq(arr) {
    var seen = {};
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      if (!seen[arr[i]]) {
        seen[arr[i]] = true;
        out.push(arr[i]);
      }
    }
    return out;
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ex-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ex-in"><span>text</span>' +
      '<b id="ex-count">0 characters</b></label>' +
      '<textarea class="tinp" id="ex-in" rows="12" spellcheck="false" ' +
      'placeholder="Paste text containing emails and URLs."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="ex-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Matches</b><span id="ex-stat" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field" style="margin-bottom:10px">' +
      '<label class="chk"><input type="checkbox" id="ex-emails" checked> emails</label>' +
      '<label class="chk" style="margin-left:14px"><input type="checkbox" id="ex-urls" checked> URLs</label>' +
      '</div>' +
      '<div id="ex-out" style="max-height:400px;overflow:auto"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="ex-copy-emails">copy emails</button>' +
      '<button class="btn btn--sm" type="button" id="ex-copy-urls">copy URLs</button>' +
      '<button class="btn btn--sm" type="button" id="ex-download">download</button>' +
      '</div>' +
      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#ex-in"),
      count: root.querySelector("#ex-count"),
      stat: root.querySelector("#ex-stat"),
      emails: root.querySelector("#ex-emails"),
      urls: root.querySelector("#ex-urls"),
      out: root.querySelector("#ex-out"),
      samples: root.querySelector("#ex-samples")
    };

    var SAMPLES = [
      {
        label: "example",
        text: "Contact us at alice@example.com or bob@test.org. " +
          "Visit https://example.com/page or http://test.org:8080/api. " +
          "Also www.github.com and alice@example.com again."
      }
    ];

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return (
        '<button type="button" data-sample="' +
        i +
        '">' +
        TK.esc(s.label) +
        "</button>"
      );
    }).join("");

    function paint() {
      var text = el.input.value;
      var showEmails = el.emails.checked;
      var showUrls = el.urls.checked;

      var emails = [];
      var urls = [];

      if (showEmails) {
        var m;
        EMAIL_RE.lastIndex = 0;
        while ((m = EMAIL_RE.exec(text)) !== null) {
          emails.push(m[0]);
        }
        emails = uniq(emails);
      }

      if (showUrls) {
        URL_RE.lastIndex = 0;
        while ((m = URL_RE.exec(text)) !== null) {
          urls.push(stripTrailingPunctuation(m[0]));
        }
        urls = uniq(urls);
      }

      var html = [];
      var total = 0;

      if (showEmails && emails.length) {
        html.push('<div class="note" style="margin-top:0"><b>' +
          emails.length + ' email' + (emails.length === 1 ? '' : 's') + '</b></div>');
        html.push('<div class="chips">');
        for (var i = 0; i < emails.length; i++) {
          html.push('<span class="chip" style="margin:3px 6px 3px 0">' +
            escapeHtml(emails[i]) + '</span>');
        }
        html.push('</div>');
        total += emails.length;
      }

      if (showUrls && urls.length) {
        html.push('<div class="note" style="margin-top:14px"><b>' +
          urls.length + ' URL' + (urls.length === 1 ? '' : 's') + '</b></div>');
        html.push('<div class="chips">');
        for (i = 0; i < urls.length; i++) {
          html.push('<span class="chip" style="margin:3px 6px 3px 0">' +
            escapeHtml(urls[i]) + '</span>');
        }
        html.push('</div>');
        total += urls.length;
      }

      if (total === 0) {
        html.push('<p class="hint">No matches found.</p>');
      }

      el.out.innerHTML = html.join("");
      el.stat.textContent = total + " match" + (total === 1 ? "" : "es") + " found";
      el.count.textContent = TK.fmt(text.length, 0) + " characters";
    }

    el.input.addEventListener("input", TK.debounce(paint, 80));
    el.emails.addEventListener("change", paint);
    el.urls.addEventListener("change", paint);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.input.value = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)].text;
      paint();
    });

    root.querySelector("#ex-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    root.querySelector("#ex-copy-emails").addEventListener("click", function () {
      var text = el.input.value;
      EMAIL_RE.lastIndex = 0;
      var found = [];
      var m;
      while ((m = EMAIL_RE.exec(text)) !== null) {
        if (found.indexOf(m[0]) < 0) found.push(m[0]);
      }
      if (!found.length) return TK.toast("No emails found");
      TK.copyFrom(this, found.join("\n"));
    });

    root.querySelector("#ex-copy-urls").addEventListener("click", function () {
      var text = el.input.value;
      URL_RE.lastIndex = 0;
      var found = [];
      var m;
      while ((m = URL_RE.exec(text)) !== null) {
        if (found.indexOf(m[0]) < 0) found.push(m[0]);
      }
      if (!found.length) return TK.toast("No URLs found");
      TK.copyFrom(this, found.join("\n"));
    });

    root.querySelector("#ex-download").addEventListener("click", function () {
      var text = el.input.value;
      if (!text) return TK.toast("Nothing to download yet");
      var emails = [];
      var urls = [];
      EMAIL_RE.lastIndex = 0;
      URL_RE.lastIndex = 0;
      var m;
      while ((m = EMAIL_RE.exec(text)) !== null) {
        if (emails.indexOf(m[0]) < 0) emails.push(m[0]);
      }
      while ((m = URL_RE.exec(text)) !== null) {
        var u = stripTrailingPunctuation(m[0]);
        if (urls.indexOf(u) < 0) urls.push(u);
      }
      var content =
        "Emails (" + emails.length + ")\n" +
        "==========\n" +
        emails.join("\n") +
        "\n\nURLs (" + urls.length + ")\n" +
        "==========\n" +
        urls.join("\n");
      TK.download("extracted.txt", content, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Extracts email addresses and URLs from pasted " +
    "text. Toggle each kind on or off, and the matches appear as de-duplicated " +
    "chips below.</p>" +
    "<p><b>Patterns.</b> Emails use a RFC 5322-ish pattern (local@domain). " +
    "URLs match http, https and ftp schemes plus bare www. addresses.</p>" +
    "<p><b>Output.</b> Copy buttons give de-duplicated lists, one per line. " +
    "Download saves both lists to a text file.</p>" +
    "<p><b>Privacy.</b> The extraction happens in this tab. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("extract", render);
})();
