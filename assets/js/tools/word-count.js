/* ==========================================================================
   DevstackIO Tools — Word Counter
   Live counts for words, characters, sentences, paragraphs, lines and
   unique words, then the word count turned into reading time, speaking
   time and the time left before a deadline.
   ========================================================================== */

(function () {
  "use strict";

  var STOPWORDS = [
    "a", "about", "above", "after", "again", "against", "all", "also", "am",
    "an", "and", "any", "are", "as", "at", "be", "because", "been", "before",
    "being", "below", "between", "both", "but", "by", "can", "could", "did",
    "do", "does", "doing", "down", "during", "each", "few", "for", "from",
    "further", "had", "has", "have", "having", "he", "her", "here", "hers",
    "herself", "him", "himself", "his", "how", "i", "if", "in", "into", "is",
    "it", "its", "itself", "just", "me", "more", "most", "my", "myself", "no",
    "nor", "not", "now", "of", "off", "on", "once", "only", "or", "other",
    "our", "ours", "ourselves", "out", "over", "own", "same", "she", "should",
    "so", "some", "such", "than", "that", "the", "their", "theirs", "them",
    "themselves", "then", "there", "these", "they", "this", "those", "through",
    "to", "too", "under", "until", "up", "very", "was", "we", "were", "what",
    "when", "where", "which", "while", "who", "whom", "why", "will", "with",
    "would", "you", "your", "yours", "yourself", "yourselves"
  ];

  var STOP = {};
  STOPWORDS.forEach(function (w) {
    STOP[w] = true;
  });

  var SAMPLES = [
    {
      label: "one line",
      text:
        "The quick brown fox jumps over the lazy dog. Pack my box with five " +
        "dozen liquor jugs."
    },
    {
      label: "a paragraph",
      text:
        "Text has a rhythm before it has a meaning. Good prose leans on the " +
        "ear: short sentences when the argument is sharp, long ones when it " +
        "needs room to turn. Counting words is the least interesting thing " +
        "you can do with a paragraph, but it is the number that decides " +
        "whether the paragraph will fit, and fit is most of writing."
    },
    {
      label: "several paragraphs",
      text:
        "A first paragraph.\n\nA second one, a little longer, so that the " +
        "counts have something to chew on.\n\nAnd a third.\n\n\nThe blank " +
        "line matters. It is what makes a paragraph a paragraph."
    }
  ];

  /* ------------------------------------------------------------- helpers */

  /* Characters are counted as code points, so an emoji is one character
     rather than the two UTF-16 units it occupies in memory. */
  function codePointLength(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      n++;
      var c = s.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
        var d = s.charCodeAt(i + 1);
        if (d >= 0xdc00 && d <= 0xdfff) i++;
      }
    }
    return n;
  }

  function wordList(text) {
    var t = String(text).trim();
    if (!t) return [];
    return t.split(/\s+/);
  }

  /* Trim punctuation off both ends, keeping apostrophes inside a word
     so that "don't" stays one word. */
  function stripEdges(w) {
    return String(w)
      .replace(/^[^\wÀ-￿]+/, "")
      .replace(/[^\wÀ-￿]+$/, "")
      .replace(/^['’]+|['’]+$/g, "");
  }

  function keyOf(w) {
    var s = stripEdges(w).toLowerCase();
    return s;
  }

  /* A sentence ends at . ! ? or the ellipsis, followed by whitespace or the
     end of the text. A full stop between two digits is a decimal point,
     not a sentence end. */
  function countSentences(text) {
    var t = String(text).replace(/\s+/g, " ").trim();
    if (!t) return 0;
    var n = t.length;
    var count = 0;
    var seen = false;
    var i = 0;
    while (i < n) {
      var ch = t.charAt(i);
      if (!/\s/.test(ch)) seen = true;
      if (ch === "." || ch === "!" || ch === "?" || ch === "…") {
        if (
          ch === "." &&
          i > 0 &&
          i + 1 < n &&
          /\d/.test(t.charAt(i - 1)) &&
          /\d/.test(t.charAt(i + 1))
        ) {
          i++;
          continue;
        }
        var j = i + 1;
        while (j < n && /[.!?…]/.test(t.charAt(j))) j++;
        while (j < n && /["'”’)\]]/.test(t.charAt(j))) j++;
        if (j >= n || /\s/.test(t.charAt(j))) {
          if (seen) {
            count++;
            seen = false;
          }
          i = j;
          continue;
        }
      }
      i++;
    }
    if (seen) count++;
    return count;
  }

  function paragraphList(text) {
    var t = String(text).trim();
    if (!t) return [];
    var blocks = t.split(/\n[ \t]*\n+/);
    var out = [];
    for (var i = 0; i < blocks.length; i++) {
      if (blocks[i].trim()) out.push(blocks[i]);
    }
    return out;
  }

  function lineList(text) {
    var t = String(text);
    if (!t) return [];
    return t.replace(/\r\n|\r|\n$/, "").split(/\r\n|\r|\n/);
  }

  function fmtDur(mins) {
    if (!isFinite(mins)) return "—";
    if (mins < 0) mins = 0;
    var total = Math.round(mins * 60);
    if (total < 60) return total + " sec";
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    if (h > 0) return h + " h" + (m > 0 ? " " + m + " min" : "");
    return m + " min" + (s > 0 ? " " + s + " sec" : "");
  }

  function clockNow() {
    var d = new Date();
    return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  }

  /* Minutes from now until the next occurrence of hh:mm today. */
  function minutesToDeadline(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "").trim());
    if (!m) return null;
    var h = parseInt(m[1], 10);
    var mm = parseInt(m[2], 10);
    if (h > 23 || mm > 59) return null;
    var target = h * 60 + mm;
    var now = clockNow();
    var diff = target - now;
    if (diff <= 0) diff += 24 * 60;
    return diff;
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Text</b>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="wc-clear">clear</button></div>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="wc-text"><span>your text</span>' +
      '<b id="wc-live">0 words</b></label>' +
      '<textarea class="tinp" id="wc-text" rows="10" spellcheck="false" ' +
      'placeholder="Paste or type here. Nothing leaves the page."></textarea>' +
      '<p class="hint">Every count updates as you type.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>try one</span></div>' +
      '<div class="samples" id="wc-samples"></div>' +
      "</div>" +
      '<div class="field grid2">' +
      "<div>" +
      '<label class="lbl" for="wc-wpm"><span>reading pace</span></label>' +
      '<input class="inp" id="wc-wpm" type="number" min="50" max="2000" step="10" value="200">' +
      '<p class="hint">words per minute</p>' +
      "</div>" +
      "<div>" +
      '<label class="lbl" for="wc-spwpm"><span>speaking pace</span></label>' +
      '<input class="inp" id="wc-spwpm" type="number" min="50" max="600" step="10" value="130">' +
      '<p class="hint">words per minute</p>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="wc-deadline"><span>deadline</span>' +
      '<b id="wc-left">—</b></label>' +
      '<input class="inp" id="wc-deadline" type="time" value="17:00">' +
      "<p class=\"hint\">How long you have left to read it.</p>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Counts</b>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="wc-copy-stats">copy stats</button></div>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="statgrid" id="wc-stats">' +
      '<div class="stat"><span>words</span><b id="wc-words">0</b></div>' +
      '<div class="stat"><span>characters</span><b id="wc-chars">0</b></div>' +
      '<div class="stat"><span>no spaces</span><b id="wc-chars-ns">0</b></div>' +
      '<div class="stat"><span>sentences</span><b id="wc-sentences">0</b></div>' +
      '<div class="stat"><span>paragraphs</span><b id="wc-paragraphs">0</b></div>' +
      '<div class="stat"><span>lines</span><b id="wc-lines">0</b></div>' +
      '<div class="stat"><span>unique words</span><b id="wc-unique">0</b></div>' +
      '<div class="stat"><span>reading time</span><b id="wc-read">—</b></div>' +
      '<div class="stat"><span>speaking time</span><b id="wc-speak">—</b></div>' +
      '<div class="stat"><span>time to deadline</span><b id="wc-until">—</b></div>' +
      "</div>" +
      '<div class="meter" id="wc-meter" data-tone="ok" style="margin-top:12px">' +
      '<i id="wc-meter-fill" style="width:0%"></i></div>' +
      '<p class="hint" id="wc-verdict">—</p>' +
      '<div class="pane-h"><b>Frequent words</b><span id="wc-top-note" class="faint">—</span></div>' +
      '<div class="pane-b">' +
      '<label class="chk"><input type="checkbox" id="wc-stopwords"> skip common words</label>' +
      '<div class="chips" id="wc-top"></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      text: root.querySelector("#wc-text"),
      wpm: root.querySelector("#wc-wpm"),
      spwpm: root.querySelector("#wc-spwpm"),
      deadline: root.querySelector("#wc-deadline"),
      samples: root.querySelector("#wc-samples"),
      live: root.querySelector("#wc-live"),
      words: root.querySelector("#wc-words"),
      chars: root.querySelector("#wc-chars"),
      charsNs: root.querySelector("#wc-chars-ns"),
      sentences: root.querySelector("#wc-sentences"),
      paragraphs: root.querySelector("#wc-paragraphs"),
      lines: root.querySelector("#wc-lines"),
      unique: root.querySelector("#wc-unique"),
      read: root.querySelector("#wc-read"),
      speak: root.querySelector("#wc-speak"),
      until: root.querySelector("#wc-until"),
      left: root.querySelector("#wc-left"),
      meter: root.querySelector("#wc-meter"),
      fill: root.querySelector("#wc-meter-fill"),
      verdict: root.querySelector("#wc-verdict"),
      stopwords: root.querySelector("#wc-stopwords"),
      top: root.querySelector("#wc-top"),
      topNote: root.querySelector("#wc-top-note")
    };

    el.samples.innerHTML = SAMPLES.map(function (s, i) {
      return (
        '<button type="button" data-sample="' +
        i +
        '">' +
        TK.esc(s.label) +
        "</button>"
      );
    }).join("");

    function topWords(list) {
      var map = {};
      var order = [];
      for (var i = 0; i < list.length; i++) {
        var raw = list[i];
        var k = keyOf(raw);
        if (!k) continue;
        if (el.stopwords.checked && STOP[k]) continue;
        if (!map[k]) {
          map[k] = { count: 0, forms: {}, first: raw };
          order.push(k);
        }
        map[k].count++;
        map[k].forms[raw] = (map[k].forms[raw] || 0) + 1;
      }
      var arr = order.map(function (k) {
        var best = "";
        var bestN = -1;
        for (var f in map[k].forms) {
          if (map[k].forms[f] > bestN) {
            bestN = map[k].forms[f];
            best = f;
          }
        }
        return { word: best || k, key: k, count: map[k].count };
      });
      arr.sort(function (a, b) {
        if (b.count !== a.count) return b.count - a.count;
        return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
      });
      return arr;
    }

    function statsText() {
      return [
        "words: " + el.words.textContent,
        "characters: " + el.chars.textContent,
        "characters without spaces: " + el.charsNs.textContent,
        "sentences: " + el.sentences.textContent,
        "paragraphs: " + el.paragraphs.textContent,
        "lines: " + el.lines.textContent,
        "unique words: " + el.unique.textContent,
        "reading time: " + el.read.textContent,
        "speaking time: " + el.speak.textContent
      ].join("\n");
    }

    function paint() {
      var text = el.text.value;
      var list = wordList(text);
      var paras = paragraphList(text);
      var lns = lineList(text);

      var chars = codePointLength(text);
      var noSpace = 0;
      for (var i = 0; i < text.length; i++) {
        if (!/\s/.test(text.charAt(i))) noSpace++;
      }

      var uniq = {};
      var uniqCount = 0;
      for (var j = 0; j < list.length; j++) {
        var k = keyOf(list[j]);
        if (!k) continue;
        if (!uniq[k]) {
          uniq[k] = true;
          uniqCount++;
        }
      }

      var sentences = countSentences(text);

      el.words.textContent = TK.fmt(list.length, 0);
      el.chars.textContent = TK.fmt(chars, 0);
      el.charsNs.textContent = TK.fmt(noSpace, 0);
      el.sentences.textContent = TK.fmt(sentences, 0);
      el.paragraphs.textContent = TK.fmt(paras.length, 0);
      el.lines.textContent = TK.fmt(lns.length, 0);
      el.unique.textContent = TK.fmt(uniqCount, 0);
      el.live.textContent =
        TK.fmt(list.length, 0) + (list.length === 1 ? " word" : " words");

      var wpm = TK.clamp(TK.num(el.wpm.value, 200), 10, 5000);
      var spwpm = TK.clamp(TK.num(el.spwpm.value, 130), 10, 5000);
      var readMin = list.length / wpm;
      var speakMin = list.length / spwpm;
      el.read.textContent = fmtDur(readMin) + " at " + wpm + " wpm";
      el.speak.textContent = fmtDur(speakMin) + " at " + spwpm + " wpm";

      var leftMin = minutesToDeadline(el.deadline.value);
      if (leftMin === null) {
        el.until.textContent = "no deadline";
        el.left.textContent = "—";
        el.fill.style.width = "0%";
        el.meter.setAttribute("data-tone", "ok");
        el.verdict.textContent = "Set a deadline time to see how long you have left.";
      } else {
        el.until.textContent = fmtDur(leftMin);
        el.left.textContent = fmtDur(leftMin);
        var pct = readMin > 0 ? (readMin / leftMin) * 100 : 0;
        el.fill.style.width = Math.min(100, pct).toFixed(1) + "%";
        if (readMin <= leftMin) {
          el.meter.setAttribute("data-tone", "ok");
          el.verdict.textContent =
            "Fits. " +
            fmtDur(readMin) +
            " of reading, " +
            fmtDur(leftMin) +
            " left, so you finish with " +
            fmtDur(leftMin - readMin) +
            " to spare.";
        } else {
          el.meter.setAttribute("data-tone", "bad");
          el.verdict.textContent =
            "Over. You need " +
            fmtDur(readMin) +
            " but only have " +
            fmtDur(leftMin) +
            ". Cut about " +
            TK.fmt(Math.round(wpm * (readMin - leftMin)), 0) +
            " words to make the deadline.";
        }
      }

      var top = topWords(list);
      var shown = top.slice(0, 18);
      el.top.innerHTML = shown.length
        ? shown
            .map(function (t) {
              return (
                '<button class="chip" type="button" data-copy="' +
                TK.esc(t.word) +
                '" title="copy ' +
                TK.esc(t.word) +
                '">' +
                TK.esc(t.word) +
                ' <b class="mono">' +
                TK.fmt(t.count, 0) +
                "</b></button>"
              );
            })
            .join("")
        : '<span class="faint">Nothing to rank yet.</span>';
      el.topNote.textContent = top.length
        ? "top " + shown.length + " of " + TK.fmt(top.length, 0)
        : "—";
    }

    el.text.addEventListener("input", TK.debounce(paint, 90));
    el.wpm.addEventListener("input", TK.debounce(paint, 90));
    el.spwpm.addEventListener("input", TK.debounce(paint, 90));
    el.deadline.addEventListener("input", paint);
    el.deadline.addEventListener("change", paint);
    el.stopwords.addEventListener("change", paint);

    el.samples.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sample]");
      if (!btn) return;
      el.text.value = SAMPLES[parseInt(btn.getAttribute("data-sample"), 10)].text;
      paint();
    });

    root.querySelector("#wc-clear").addEventListener("click", function () {
      el.text.value = "";
      paint();
      el.text.focus();
    });

    root.querySelector("#wc-copy-stats").addEventListener("click", function () {
      TK.copyFrom(this, statsText());
    });

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      TK.copyFrom(btn, btn.getAttribute("data-copy"));
    });

    paint();
  }

  render.about =
    "<p><b>What is counted.</b> Words are runs of text separated by " +
    "whitespace, the convention every word processor uses. Characters are " +
    "counted as code points, so an emoji counts as one character rather than " +
    "the two UTF-16 units it occupies in memory. A sentence ends at a full " +
    "stop, question mark, exclamation mark or ellipsis followed by " +
    "whitespace, and a full stop between two digits is read as a decimal " +
    "point instead. Paragraphs are blocks separated by a blank line.</p>" +
    "<p><b>Reading time.</b> Reading time is the word count divided by the " +
    "pace you set. Two hundred words per minute is a fairly brisk adult " +
    "silently reading prose; a hundred and thirty is about right for " +
    "speaking aloud. The deadline panel compares the reading time against " +
    "the time left before the clock time you chose and says how many words " +
    "you would need to cut to make it.</p>" +
    "<p><b>Privacy.</b> The text stays in this tab. Nothing is sent " +
    "anywhere, and nothing is stored.</p>";

  TK.mount("word-count", render);
})();
