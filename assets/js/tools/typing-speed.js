/* ==========================================================================
   Devstackio Tools — Typing Speed Test
   Measure typing speed in words per minute with accuracy tracking.
   Type the displayed passage as quickly and accurately as possible.
   Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var PASSAGES = [
    "The quick brown fox jumps over the lazy dog. This pangram contains every letter of the alphabet at least once and is commonly used for touch-typing practice.",
    "To be or not to be, that is the question: whether it is nobler in the mind to suffer the slings and arrows of outrageous fortune, or to take arms against a sea of troubles.",
    "It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness.",
    "Call me Ishmael. Some years ago, never mind how long precisely, having little or no money in my purse.",
    "In the beginning God created the heaven and the earth.",
    "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.",
    "All happy families are alike; each unhappy family is unhappy in its own way.",
    "Mr. and Mrs. Dursley, of number four, Privet Drive, were proud to say that they were perfectly normal.",
    "Alice was beginning to get very tired of sitting by her sister on the bank.",
    "Marley was dead, to begin with. There is no doubt whatever about that."
  ];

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

  function wordCount(text) {
    return String(text).trim().split(/\s+/).filter(function (w) { return w.length > 0; }).length;
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Test</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="ts-passage"><span>passage</span></label>' +
      '<select class="sel" id="ts-passage">' +
      PASSAGES.map(function (p, i) {
        return '<option value="' + i + '">' + escAttr(p.slice(0, 60)) + (p.length > 60 ? "..." : "") + '</option>';
      }).join("") +
      '</select>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="ts-input"><span>type here</span></label>' +
      '<textarea class="tinp" id="ts-input" rows="8" spellcheck="false" autocomplete="off" ' +
      'placeholder="Start typing the passage above..." disabled></textarea>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:14px">' +
      '<button class="btn btn--primary" type="button" id="ts-start">start test</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ts-reset" disabled>reset</button>' +
      '</div>' +

      '</div>' +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Results</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="ts-stat-wpm">0</b><span>wpm</span></div>' +
      '<div class="stat"><b id="ts-stat-cpm">0</b><span>cpm</span></div>' +
      '<div class="stat"><b id="ts-stat-accuracy">0%</b><span>accuracy</span></div>' +
      '<div class="stat"><b id="ts-stat-time">0s</b><span>elapsed</span></div>' +
      '</div>' +

      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span>target passage</span></label>' +
      '<div class="tinp" id="ts-display" style="white-space:pre-wrap;padding:16px;background:var(--panel-2);border:1px solid var(--rule);border-radius:var(--radius);font-family:var(--ff-mono);font-size:14px;line-height:1.6;"></div>' +
      '</div>' +

      '<div class="note">Type the passage as shown above. Your typing speed is calculated in words per minute (WPM), with accuracy based on character matches.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ts-copy">copy results</button>' +
      '</div>' +

      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      passage: root.querySelector("#ts-passage"),
      input: root.querySelector("#ts-input"),
      start: root.querySelector("#ts-start"),
      reset: root.querySelector("#ts-reset"),
      copy: root.querySelector("#ts-copy"),
      display: root.querySelector("#ts-display"),
      statWpm: root.querySelector("#ts-stat-wpm"),
      statCpm: root.querySelector("#ts-stat-cpm"),
      statAccuracy: root.querySelector("#ts-stat-accuracy"),
      statTime: root.querySelector("#ts-stat-time")
    };

    var state = {
      passageText: "",
      typedText: "",
      started: false,
      finished: false,
      startTime: null,
      intervalId: null
    };

    function renderPassage() {
      var text = state.passageText;
      var typed = state.typedText;
      var html = "";
      var correct = 0;
      var total = text.length;

      for (var i = 0; i < text.length; i++) {
        var ch = text.charAt(i);
        var typedCh = typed.charAt(i);
        var cls = "";
        if (typedCh === ch) {
          cls = " cl-correct";
          correct++;
        } else if (typedCh !== undefined) {
          cls = " cl-wrong";
        }
        html += '<span class="cl-char' + cls + '">' + escAttr(ch) + '</span>';
      }

      el.display.innerHTML = html;
    }

    function computeStats() {
      var typed = state.typedText;
      var target = state.passageText;
      var correctChars = 0;
      for (var i = 0; i < Math.min(typed.length, target.length); i++) {
        if (typed.charAt(i) === target.charAt(i)) correctChars++;
      }

      var elapsed = state.startTime ? (Date.now() - state.startTime) / 1000 : 0;
      var minutes = elapsed / 60;
      var wpm = minutes > 0 ? Math.round((typed.length / 5) / minutes) : 0;
      var cpm = minutes > 0 ? Math.round(typed.length / minutes) : 0;
      var accuracy = typed.length > 0 ? Math.round((correctChars / typed.length) * 100) : 0;

      el.statWpm.textContent = wpm;
      el.statCpm.textContent = cpm;
      el.statAccuracy.textContent = accuracy + "%";
      el.statTime.textContent = Math.round(elapsed) + "s";
    }

    function startTest() {
      if (state.finished) {
        resetTest();
        return;
      }

      var passageIndex = Number(el.passage.value);
      state.passageText = PASSAGES[passageIndex];
      state.typedText = "";
      state.started = true;
      state.finished = false;
      state.startTime = Date.now();

      el.input.disabled = false;
      el.input.focus();
      el.start.disabled = true;
      el.reset.disabled = false;
      el.passage.disabled = true;

      el.display.innerHTML = "";
      renderPassage();

      if (state.intervalId) clearInterval(state.intervalId);
      state.intervalId = setInterval(computeStats, 100);
    }

    function resetTest() {
      if (state.intervalId) clearInterval(state.intervalId);
      state.passageText = "";
      state.typedText = "";
      state.started = false;
      state.finished = false;
      state.startTime = null;
      state.intervalId = null;

      el.input.disabled = true;
      el.input.value = "";
      el.start.disabled = false;
      el.reset.disabled = true;
      el.passage.disabled = false;

      el.display.innerHTML = "";
      el.statWpm.textContent = "0";
      el.statCpm.textContent = "0";
      el.statAccuracy.textContent = "0%";
      el.statTime.textContent = "0s";
    }

    function finishTest() {
      state.finished = true;
      if (state.intervalId) clearInterval(state.intervalId);
      el.input.disabled = true;
      el.start.disabled = false;
      el.reset.disabled = false;
      computeStats();
    }

    el.input.addEventListener("input", function () {
      if (!state.started || state.finished) return;
      if (!state.startTime) {
        state.startTime = Date.now();
        state.intervalId = setInterval(computeStats, 100);
      }
      state.typedText = el.input.value;
      renderPassage();
      computeStats();

      if (state.typedText === state.passageText) {
        finishTest();
      }
    });

    el.start.addEventListener("click", function () {
      startTest();
    });

    el.reset.addEventListener("click", function () {
      resetTest();
    });

    el.passage.addEventListener("change", function () {
      if (state.started && !state.finished) return;
      state.passageText = PASSAGES[Number(el.passage.value)];
      state.typedText = "";
      el.input.value = "";
      el.input.disabled = false;
      el.input.focus();
      el.start.disabled = true;
      el.reset.disabled = false;
      renderPassage();
      computeStats();
    });

    el.copy.addEventListener("click", function () {
      if (!state.finished) {
        TK.toast("Complete the test first");
        return;
      }
      var lines = ["Typing Speed Test", "============", ""];
      lines.push("WPM: " + el.statWpm.textContent);
      lines.push("CPM: " + el.statCpm.textContent);
      lines.push("Accuracy: " + el.statAccuracy.textContent);
      lines.push("Time: " + el.statTime.textContent);
      TK.copyFrom(el.copy, lines.join("\n"));
    });

    el.input.disabled = true;
    el.reset.disabled = true;
    renderPassage();
    computeStats();
  }

  render.about =
    "<p><b>What it does.</b> Measure typing speed in words per minute " +
    "(WPM) and characters per minute (CPM). Type the displayed passage as " +
    "quickly and accurately as you can. Speed, accuracy, and elapsed time " +
    "are calculated in real time.</p>" +
    "<p><b>How scoring works.</b> WPM is calculated as characters typed " +
    "divided by 5 (average word length), divided by minutes elapsed. " +
    "Accuracy is the percentage of characters typed correctly compared " +
    "to the target passage.</p>" +
    "<p><b>Privacy.</b> The test runs entirely in this tab. Nothing is " +
    "uploaded or stored.</p>";

  TK.mount("typing-speed", render);
})();
