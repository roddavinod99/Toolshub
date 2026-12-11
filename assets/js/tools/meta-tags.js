/* ==========================================================================
   DevstackIO Tools — Meta Tag Generator
   Builds standard HTML <meta> tags: charset, viewport, robots, description,
   author, theme color and more. Output is copyable and downloadable as a
   snippet to paste into the document head. Everything runs in this tab.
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

  function escText(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Tags</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="meta-title"><span>title</span></label>' +
      '<input class="inp" id="meta-title" type="text" spellcheck="false" autocomplete="off" ' +
      'value="Northwind Studio" placeholder="Page title">' +
      '<p class="hint">Becomes the page title element.</p>' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="meta-description"><span>description</span></label>' +
      '<textarea class="tinp" id="meta-description" rows="3" spellcheck="false">A small design studio building calm, useful interfaces.</textarea>' +
      '<p class="hint">The meta description shown in search results.</p>' +
      "</div>" +

      '<div class="grid2">' +
      '<div class="field">' +
      '<label class="lbl" for="meta-author"><span>author</span></label>' +
      '<input class="inp" id="meta-author" type="text" spellcheck="false" autocomplete="off" ' +
      'placeholder="optional">' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="meta-robots"><span>robots</span></label>' +
      '<select class="sel" id="meta-robots">' +
      '<option value="index, follow">index, follow</option>' +
      '<option value="noindex, follow">noindex, follow</option>' +
      '<option value="index, nofollow">index, nofollow</option>' +
      '<option value="noindex, nofollow">noindex, nofollow</option>' +
      '<option value="custom">custom</option>' +
      '</select>' +
      '</div>' +
      "</div>" +

      '<div class="field" id="meta-robots-custom-field" style="display:none">' +
      '<label class="lbl" for="meta-robots-custom"><span>custom robots</span></label>' +
      '<input class="inp" id="meta-robots-custom" type="text" spellcheck="false" autocomplete="off" ' +
      'placeholder="noarchive, nosnippet">' +
      "</div>" +

      '<div class="field">' +
      '<label class="lbl" for="meta-theme"><span>theme colour</span><b id="meta-theme-v">#f77f00</b></label>' +
      '<input class="inp" id="meta-theme" type="color" value="#f77f00">' +
      "</div>" +

      '<div class="field">' +
      '<div class="lbl"><span>options</span></div>' +
      '<label class="chk"><input type="checkbox" id="meta-charset" checked> charset UTF-8</label>' +
      '<label class="chk"><input type="checkbox" id="meta-viewport" checked> viewport</label>' +
      '<label class="chk"><input type="checkbox" id="meta-theme-color" checked> theme-color</label>' +
      '</div>' +

      '<div class="samples" style="margin-top:14px">' +
      '<button class="chip" type="button" data-meta-sample="default">default</button>' +
      '<button class="chip" type="button" data-meta-sample="noindex">noindex page</button>' +
      '<button class="chip" type="button" data-meta-sample="minimal">minimal</button>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="meta-stat-count">—</b><span>tags</span></div>' +
      '<div class="stat"><b id="meta-stat-bytes">—</b><span>bytes</span></div>' +
      "</div>" +

      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="meta-output-title">meta-tags.html</span>' +
      '<button class="copy" type="button" id="meta-copy">copy</button></div>' +
      '<textarea class="tinp" id="meta-output" rows="14" readonly spellcheck="false" ' +
      'aria-labelledby="meta-output-title"></textarea>' +
      "</div>" +

      '<div class="note">Paste the output inside the <head> of your HTML document.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="meta-download">download meta-tags.html</button>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      title: root.querySelector("#meta-title"),
      description: root.querySelector("#meta-description"),
      author: root.querySelector("#meta-author"),
      robots: root.querySelector("#meta-robots"),
      robotsCustom: root.querySelector("#meta-robots-custom"),
      robotsCustomField: root.querySelector("#meta-robots-custom-field"),
      theme: root.querySelector("#meta-theme"),
      themeV: root.querySelector("#meta-theme-v"),
      charset: root.querySelector("#meta-charset"),
      viewport: root.querySelector("#meta-viewport"),
      themeColor: root.querySelector("#meta-theme-color"),
      output: root.querySelector("#meta-output"),
      statCount: root.querySelector("#meta-stat-count"),
      statBytes: root.querySelector("#meta-stat-bytes"),
      copy: root.querySelector("#meta-copy"),
      download: root.querySelector("#meta-download")
    };

    var missing = [];
    Object.keys(el).forEach(function (key) {
      if (!el[key]) missing.push(key);
    });
    if (missing.length) {
      throw new Error("Missing elements: " + missing.join(", "));
    }

    var state = { text: "" };

    function build() {
      var lines = [];
      var count = 0;

      if (el.charset.checked) {
        lines.push("  <meta charset=\"utf-8\">");
        count++;
      }
      if (el.viewport.checked) {
        lines.push("  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">");
        count++;
      }

      var title = el.title.value.trim();
      if (title) {
        lines.push("  <title>" + escText(title) + "</title>");
        count++;
      }

      var desc = el.description.value.trim();
      if (desc) {
        lines.push("  <meta name=\"description\" content=\"" + escAttr(desc) + "\">");
        count++;
      }

      var author = el.author.value.trim();
      if (author) {
        lines.push("  <meta name=\"author\" content=\"" + escAttr(author) + "\">");
        count++;
      }

      if (el.themeColor.checked) {
        lines.push("  <meta name=\"theme-color\" content=\"" + escAttr(el.theme.value) + "\">");
        count++;
      }

      var robots = el.robots.value;
      if (robots === "custom") {
        var custom = el.robotsCustom.value.trim();
        if (custom) {
          lines.push("  <meta name=\"robots\" content=\"" + escAttr(custom) + "\">");
          count++;
        }
      } else if (robots !== "index, follow") {
        lines.push("  <meta name=\"robots\" content=\"" + escAttr(robots) + "\">");
        count++;
      }

      var text = lines.join("\n") + (lines.length ? "\n" : "");
      state.text = text;
      el.output.value = text;

      var bytes = new TextEncoder().encode(text).length;
      el.statCount.textContent = TK.fmt(count);
      el.statBytes.textContent = TK.fmt(bytes);
    }

    var update = TK.debounce(build, 80);

    [el.title, el.description, el.author, el.robotsCustom, el.theme].forEach(function (node) {
      node.addEventListener("input", update);
    });

    [el.robots, el.charset, el.viewport, el.themeColor].forEach(function (node) {
      node.addEventListener("change", update);
    });

    el.theme.addEventListener("input", function () {
      el.themeV.textContent = el.theme.value;
      update();
    });

    el.robots.addEventListener("change", function () {
      el.robotsCustomField.style.display = el.robots.value === "custom" ? "" : "none";
      update();
    });

    TK.$$("[data-meta-sample]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var s = btn.getAttribute("data-meta-sample");
        el.title.value = "";
        el.description.value = "";
        el.author.value = "";
        el.robots.value = "index, follow";
        el.robotsCustomField.style.display = "none";
        el.theme.value = "#f77f00";
        el.themeV.textContent = "#f77f00";
        el.charset.checked = true;
        el.viewport.checked = true;
        el.themeColor.checked = true;

        if (s === "noindex") {
          el.title.value = "Private page — Northwind Studio";
          el.description.value = "This page is not indexed by search engines.";
          el.robots.value = "noindex, nofollow";
        } else if (s === "minimal") {
          el.title.value = "Hello";
          el.description.value = "";
          el.author.value = "";
          el.robots.value = "index, follow";
          el.theme.value = "#111111";
          el.themeV.textContent = "#111111";
          el.charset.checked = true;
          el.viewport.checked = true;
          el.themeColor.checked = false;
        } else {
          el.title.value = "Northwind Studio";
          el.description.value = "A small design studio building calm, useful interfaces.";
          el.author.value = "";
          el.charset.checked = true;
          el.viewport.checked = true;
          el.themeColor.checked = true;
        }
        build();
      });
    });

    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, state.text);
    });

    el.download.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to download yet");
      TK.download("meta-tags.html", state.text, "text/html;charset=utf-8");
    });

    build();
  }

  render.about =
    "<p><b>What these tags do.</b> The <title> names the page in browser tabs "
    + "and search results. The description meta tag is the usual source for the "
    + "search-result snippet. The robots tag tells crawlers whether to index the "
    + "page and follow its links. The theme-color tag sets the browser toolbar "
    + "colour on supporting mobile browsers.</p>"
    + "<p><b>Escaping.</b> The title, description, author and custom robots "
    + "values are escaped for attribute context, so quotes and angle brackets "
    + "cannot break out of the tag.</p>"
    + "<p><b>Privacy.</b> The tags are assembled in this tab. Nothing is "
    + "uploaded or stored.</p>";

  TK.mount("meta-tags", render);
})();
