/* ==========================================================================
   Devstackio Tools — Code Formatter
   Format JavaScript, CSS and HTML with Prettier in this tab.
   ========================================================================== */

(function () {
  "use strict";

  var MODES = [
    { id: "js", label: "JavaScript", ext: "js", parser: "babel", desc: "Format JavaScript syntax." },
    { id: "css", label: "CSS", ext: "css", parser: "css", desc: "Format CSS rules and declarations." },
    { id: "html", label: "HTML", ext: "html", parser: "html", desc: "Format HTML while preserving text." }
  ];

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="cf-clear">clear</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="cf-in"><span>code</span>' +
      '<b id="cf-count">0 characters</b></label>' +
      '<textarea class="tinp" id="cf-in" rows="12" spellcheck="false" ' +
      'placeholder="Paste JavaScript, CSS or HTML to format."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>language</span></div>' +
      '<div class="seg" id="cf-modes"></div>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="cf-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Result</b><span id="cf-mode-name" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="out" id="cf-out" style="margin-top:14px;max-height:440px;overflow:auto"></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--sm" type="button" id="cf-copy">copy result</button>' +
      '<button class="btn btn--sm" type="button" id="cf-apply">use as source</button>' +
      '<button class="btn btn--sm" type="button" id="cf-download">download</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#cf-in"),
      count: root.querySelector("#cf-count"),
      modes: root.querySelector("#cf-modes"),
      modeName: root.querySelector("#cf-mode-name"),
      samples: root.querySelector("#cf-samples"),
      out: root.querySelector("#cf-out")
    };

    var mode = "js";
    var renderId = 0;
    var lastFormatted = null;
    var SAMPLES = [
      {
        label: "JavaScript",
        text: "function add(a,b){return a+b;}\nvar x=add(1,2);console.log(x);"
      },
      {
        label: "CSS",
        text: ".button{display:flex;align-items:center;padding:8px 12px;background:#f77f00;color:#fff;border-radius:6px;}"
      },
      {
        label: "HTML",
        text: "<div><h1>Title</h1><p>Paragraph with <strong>bold</strong> text.</p></div>"
      }
    ];

    el.modes.innerHTML = MODES.map(function (item) {
      return (
        '<button type="button" id="cf-mode-' +
        item.id +
        '" data-mode="' +
        item.id +
        '" aria-pressed="' +
        (item.id === mode ? "true" : "false") +
        '">' +
        TK.esc(item.label) +
        "</button>"
      );
    }).join("");

    el.samples.innerHTML = SAMPLES.map(function (sample, index) {
      return (
        '<button type="button" data-sample="' +
        index +
        '">' +
        TK.esc(sample.label) +
        "</button>"
      );
    }).join("");

    function currentMode() {
      for (var i = 0; i < MODES.length; i++) {
        if (MODES[i].id === mode) return MODES[i];
      }
      return MODES[0];
    }

    function markActive() {
      TK.$$("[data-mode]", el.modes).forEach(function (button) {
        var active = button.getAttribute("data-mode") === mode;
        button.setAttribute("aria-pressed", active ? "true" : "false");
        button.style.background = active ? "var(--signal-soft)" : "transparent";
        button.style.color = active ? "var(--signal-text)" : "var(--ink-dim)";
        button.style.borderColor = active ? "var(--signal-line)" : "var(--rule)";
      });
      el.modeName.textContent = currentMode().label;
      el.modeName.title = currentMode().desc;
    }

    function showFormatError(error, id) {
      if (id !== renderId) return;
      lastFormatted = null;
      var message = error && error.message ? error.message : "Unknown formatting error.";
      el.out.innerHTML =
        '<div class="callout" data-tone="bad">Could not format this input. Check its syntax and try again. ' +
        TK.esc(message) +
        "</div>";
    }

    function paint() {
      var id = ++renderId;
      var text = el.input.value;
      var selectedMode = currentMode();
      lastFormatted = null;
      el.out.textContent = "Formatting…";
      el.count.textContent = TK.fmt(text.length, 0) + " characters";
      markActive();

      try {
        var plugins = selectedMode.parser === "babel"
          ? [window.prettierPlugins.babel, window.prettierPlugins.estree]
          : selectedMode.parser === "css"
            ? [window.prettierPlugins.postcss]
            : [window.prettierPlugins.html];
        var result = window.prettier.format(text, {
          parser: selectedMode.parser,
          plugins: plugins
        });
        Promise.resolve(result)
          .then(function (formatted) {
            if (id !== renderId) return;
            lastFormatted = formatted;
            el.out.textContent = formatted;
          })
          .catch(function (error) {
            showFormatError(error, id);
          });
      } catch (error) {
        showFormatError(error, id);
      }
    }

    el.input.addEventListener("input", TK.debounce(paint, 80));

    el.modes.addEventListener("click", function (event) {
      var button = event.target.closest("[data-mode]");
      if (!button) return;
      mode = button.getAttribute("data-mode");
      paint();
    });

    el.samples.addEventListener("click", function (event) {
      var button = event.target.closest("[data-sample]");
      if (!button) return;
      el.input.value = SAMPLES[parseInt(button.getAttribute("data-sample"), 10)].text;
      paint();
    });

    root.querySelector("#cf-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });

    root.querySelector("#cf-copy").addEventListener("click", function () {
      if (lastFormatted === null) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, lastFormatted);
    });

    root.querySelector("#cf-apply").addEventListener("click", function () {
      if (lastFormatted === null) return TK.toast("Nothing to apply yet");
      el.input.value = lastFormatted;
      paint();
      TK.toast("Source replaced");
    });

    root.querySelector("#cf-download").addEventListener("click", function () {
      if (lastFormatted === null) return TK.toast("Nothing to download yet");
      TK.download(currentMode().id + ".txt", lastFormatted, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Formats JavaScript, CSS and HTML with the " +
    "syntax-aware Prettier formatter. Select a language, paste code and " +
    "copy, download or reuse the result.</p>" +
    "<p><b>Errors.</b> Invalid input is reported instead of returning " +
    "output that could silently change the meaning of your code.</p>" +
    "<p><b>Privacy.</b> Formatting runs locally in this tab. The formatter " +
    "library is served with the page; your input is not uploaded.</p>";

  TK.mount("code-format", render);
})();
