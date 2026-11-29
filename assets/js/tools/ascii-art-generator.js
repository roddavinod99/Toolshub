/* ==========================================================================
   Devstackio Tools — ASCII Art Generator
   Converts text into ASCII art using a built-in block font. Everything runs
   in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* 5x5 block font for A-Z, 0-9, space and some punctuation. Each char is
     5 lines of 5 cells (# = filled, space = empty). */
  var FONT = {
    " ": ["     ", "     ", "     ", "     ", "     "],
    A: ["  #  ", " # # ", "#   #", "#####", "#   #"],
    B: ["#### ", "#   #", "#### ", "#   #", "#### "],
    C: [" ### ", "#    ", "#    ", "#    ", " ### "],
    D: ["#### ", "#   #", "#   #", "#   #", "#### "],
    E: ["#####", "#    ", "###  ", "#    ", "#####"],
    F: ["#####", "#    ", "###  ", "#    ", "#    "],
    G: [" ### ", "#    ", "# ## ", "#   #", " ### "],
    H: ["#   #", "#   #", "#####", "#   #", "#   #"],
    I: ["#####", "  #  ", "  #  ", "  #  ", "#####"],
    J: ["    #", "    #", "    #", "#   #", " ### "],
    K: ["#   #", "#  # ", "# #  ", "#  # ", "#   #"],
    L: ["#    ", "#    ", "#    ", "#    ", "#####"],
    M: ["#   #", "## ##", "# # #", "#   #", "#   #"],
    N: ["#   #", "##  #", "# # #", "#  ##", "#   #"],
    O: [" ### ", "#   #", "#   #", "#   #", " ### "],
    P: ["#### ", "#   #", "#### ", "#    ", "#    "],
    Q: [" ### ", "#   #", "# # #", "#  # #", " ### #"],
    R: ["#### ", "#   #", "#### ", "#  # ", "#   #"],
    S: [" ### ", "#    ", " ### ", "    #", " ### "],
    T: ["#####", "  #  ", "  #  ", "  #  ", "  #  "],
    U: ["#   #", "#   #", "#   #", "#   #", " ### "],
    V: ["#   #", "#   #", "#   #", " # # ", "  #  "],
    W: ["#   #", "#   #", "# # #", "# # #", "# # #"],
    X: ["#   #", " # # ", "  #  ", " # # ", "#   #"],
    Y: ["#   #", " # # ", "  #  ", "  #  ", "  #  "],
    Z: ["#####", "   # ", "  #  ", " #   ", "#####"],
    "0": [" ### ", "#   #", "# # #", "# # #", " ### "],
    "1": ["  #  ", " ##  ", "# #  ", "  #  ", "#####"],
    "2": [" ### ", "    #", " ### ", "#    ", " ### "],
    "3": [" ### ", "    #", " ### ", "    #", " ### "],
    "4": ["#   #", "#   #", "#####", "    #", "    #"],
    "5": ["#####", "#    ", "###  ", "    #", "### #"],
    "6": [" ### ", "#    ", "###  ", "#   #", " ### "],
    "7": ["#####", "    #", "   # ", "  #  ", " #   "],
    "8": [" ### ", "#   #", " ### ", "#   #", " ### "],
    "9": [" ### ", "#   #", " ####", "    #", " ### "],
    ".": ["     ", "     ", "     ", "     ", "  #  "],
    ",": ["     ", "     ", "     ", "  #  ", " #   "],
    "!": ["  #  ", "  #  ", "  #  ", "     ", "  #  "],
    "?": [" ### ", "    #", "  #  ", "     ", "  #  "],
    "-": ["     ", "     ", "#####", "     ", "     "],
    ":": ["     ", "  #  ", "     ", "  #  ", "     "],
    ";": ["     ", "  #  ", "     ", "  #  ", " #   "],
    "@": [" ### ", "#   #", "# # #", "#   #", " ### #"]
  };

  function charArt(ch) {
    var key = ch.toUpperCase();
    return FONT[key] || ["     ", "     ", "     ", "     ", "     "];
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split"><style>' +
  '.btn:active, .seg button:active, .copy:active {' +
  '  transform: scale(0.96);' +
  '}' +
  '.copy.is-copied {' +
  '  background: var(--signal);' +
  '  color: var(--ink-faint);' +
  '  border-color: var(--signal);' +
  '  animation: anim-pop 220ms var(--ease);' +
  '}' +
  '@keyframes anim-pop {' +
  '  0% { transform: scale(1); }' +
  '  50% { transform: scale(0.92); opacity: 1; }' +
  '  100% { transform: scale(1); opacity: 1; }' +
  '}' +
  '.out.is-popping {' +
  '  animation: anim-result-pop 300ms var(--ease);' +
  '}' +
  '@keyframes anim-result-pop {' +
  '  0% { transform: scale(1); opacity: 0.85; }' +
  '  50% { transform: scale(1.06); opacity: 1; }' +
  '  100% { transform: scale(1); opacity: 1; }' +
  '}' +
  '.out.is-entering {' +
  '  animation: anim-result-enter 350ms var(--ease);' +
  '}' +
  '@keyframes anim-result-enter {' +
  '  0% { transform: translateY(8px); opacity: 0.6; }' +
  '  100% { transform: translateY(0); opacity: 1; }' +
  '}' +
  '.callout.is-shaking {' +
  '  animation: anim-shake 400ms var(--ease);' +
  '}' +
  '@keyframes anim-shake {' +
  '  0%, 100% { transform: translateX(0); }' +
  '  25% { transform: translateX(-5px); }' +
  '  75% { transform: translateX(5px); }' +
  '}' +
  '.callout.is-success {' +
  '  background: var(--ok);' +
  '  color: #ffffff;' +
  '  animation: anim-success 400ms var(--ease);' +
  '}' +
  '@keyframes anim-success {' +
  '  0% { background: var(--panel-2); }' +
  '  50% { background: var(--ok); }' +
  '  100% { background: var(--panel-2); }' +
  '}' +
  '@media (prefers-reduced-motion: reduce) {' +
  '  .btn:active, .seg button:active, .copy:active,' +
  '  .copy.is-copied, .out.is-popping, .out.is-entering,' +
  '  .callout.is-shaking, .callout.is-success {' +
  '    animation: none !important;' +
  '    transform: none !important;' +
  '    opacity: 1 !important;' +
  '  }' +
  '}' +
  '</style>' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Source</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="aa-text"><span>text</span><b id="aa-count">0 characters</b></label>' +
      '<textarea class="tinp" id="aa-text" rows="10" spellcheck="false" ' +
      'placeholder="Type text to convert to ASCII art."></textarea>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>style</span></div>' +
      '<label class="chk"><input type="radio" id="aa-style-block" name="aa-style" value="block" checked> block</label>' +
      '<label class="chk" style="margin-left:14px"><input type="radio" id="aa-style-outline" name="aa-style" value="outline"> outline</label>' +
      "</div>" +
      '<div class="field" style="margin-top:10px">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="aa-samples"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>ASCII art</b></div>' +
      '<div class="pane-b">' +
      '<pre id="aa-art" style="font-family:monospace;white-space:pre;line-height:1.2;margin:0"></pre>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="aa-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="aa-download">download .txt</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      text: root.querySelector("#aa-text"),
      count: root.querySelector("#aa-count"),
      styleBlock: root.querySelector("#aa-style-block"),
      styleOutline: root.querySelector("#aa-style-outline"),
      art: root.querySelector("#aa-art"),
      samples: root.querySelector("#aa-samples"),
      copy: root.querySelector("#aa-copy"),
      download: root.querySelector("#aa-download")
    };

    var SAMPLES = [
      { label: "hello", text: "HELLO" },
      { label: "ascii", text: "ASCII" },
      { label: "1984", text: "1984" }
    ];

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return (
        '<button type="button" data-sample="' + i + '">' +
        TK.esc(s.label) + "</button>"
      );
    }).join("");

    function paint() {
      var text = el.text.value;
      el.count.textContent = text.length + " characters";
      var outline = el.styleOutline.checked;
      var lines = ["", "", "", "", ""];

      for (var i = 0; i < text.length; i++) {
        var ch = text.charAt(i);
        var art = charArt(ch);
        for (var r = 0; r < 5; r++) {
          var row = art[r];
          if (outline) {
            row = row.replace(/#/g, "#").replace(/ /g, ".");
          }
          lines[r] += row + " ";
        }
      }

      el.art.textContent = lines.join("\n");
    }

    el.text.addEventListener("input", TK.debounce(paint, 140));
    el.styleBlock.addEventListener("change", paint);
    el.styleOutline.addEventListener("change", paint);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      var idx = Number(btn.getAttribute("data-sample"));
      el.text.value = SAMPLES[idx].text;
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!el.art.textContent) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, el.art.textContent);
    });

    el.download.addEventListener("click", function () {
      if (!el.art.textContent) return TK.toast("Nothing to download yet");
      TK.download("ascii-art.txt", el.art.textContent, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>What it does.</b> Converts text into ASCII art using a built-in " +
    "5×5 block font. Supports letters A–Z, digits 0–9 and basic punctuation.</p>" +
    "<p><b>Privacy.</b> Your text stays in this tab. Nothing is uploaded or " +
    "stored.</p>";

  
    /* add a class briefly, then remove it; forces reflow so it restarts */
    function tempClass(el, className, ms) {
      if (!el) return;
      el.classList.remove(className);
      void el.offsetHeight;
      el.classList.add(className);
      setTimeout(function () {
        el.classList.remove(className);
      }, ms);
    }

  /* copy-button flash: fires on every .copy click, alongside existing
     copy handlers (event listeners are additive). */
  function copyFlash(root) {
    function tempClass(el, className, ms) {
      if (!el) return;
      el.classList.remove(className);
      void el.offsetHeight;
      el.classList.add(className);
      setTimeout(function () {
        el.classList.remove(className);
      }, ms);
    }
    TK.$$("button.copy", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        tempClass(btn, "is-copied", 600);
      });
    });
  }

  var mount = function (root, tool) {
    render(root, tool);
    copyFlash(root);
  };
  mount.about = render.about;
  TK.mount("ascii-art-generator", mount);
})();
