/* ==========================================================================
   Devstackio Tools — Reading & Write Stats
   The shape of a piece of text: long and short lines, the length of the
   words and sentences, repeated phrases, and a reading level from the
   Flesch formulas.
   ========================================================================== */

(function () {
  "use strict";

  var STOPWORDS = {};
  (
    "a about after all also an and any are as at be because been but by can " +
    "come could did do even first for from get give go good have he her him " +
    "his how i if in into is it its just know like look make man many me " +
    "more my new no not now of on one only or other our out over people say " +
    "see she so some take than that the their them then there these they " +
    "think this time to two up us use want way we well what when which who " +
    "will with work would year you your"
  )
    .split(" ")
    .forEach(function (w) {
      if (w) STOPWORDS[w] = true;
    });

  var SAMPLE = [
    "The report opens with a warning. It says the numbers are provisional.",
    "",
    "Readers who want the short version should read the summary; readers",
    "who want to argue about methodology should read the appendix.",
    "",
    "Most of the difficulty in this dataset comes from three places: the",
    "missing fields, the inconsistent spelling of region names, and the",
    "two rows that carry a timestamp from a different calendar entirely."
  ].join("\n");

  /* ------------------------------------------------------------- helpers */

  function stripEdges(w) {
    return String(w)
      .replace(/^[^\wÀ-￿]+/, "")
      .replace(/[^\wÀ-￿]+$/, "")
      .replace(/^['’]+|['’]+$/g, "");
  }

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

  function splitLines(text) {
    var t = String(text).replace(/\r\n|\r|\n$/, "");
    if (t === "") return [];
    return t.split(/\r\n|\r|\n/);
  }

  function splitParagraphs(text) {
    var t = String(text).trim();
    if (!t) return [];
    var blocks = t.split(/\n[ \t]*\n+/);
    var out = [];
    for (var i = 0; i < blocks.length; i++) {
      if (blocks[i].trim()) out.push(blocks[i]);
    }
    return out;
  }

  function splitSentences(text) {
    var t = String(text).replace(/\s+/g, " ").trim();
    if (!t) return [];
    var out = [];
    var start = 0;
    var seen = false;
    var n = t.length;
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
          var piece = t.slice(start, i + 1).trim();
          if (piece) out.push(piece);
          start = j;
          seen = false;
          i = j;
          continue;
        }
      }
      i++;
    }
    var tail = t.slice(start).trim();
    if (tail && seen) out.push(tail);
    else if (tail && out.length === 0) out.push(tail);
    return out;
  }

  /* Syllable count by vowel groups, with the usual adjustments for a
     silent e, an es ending and a consonant plus ed. */
  function syllables(word) {
    var w = String(word).toLowerCase().replace(/[^a-z]/g, "");
    if (!w) return 0;
    if (w.length <= 3) return 1;
    var s = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
    var groups = s.match(/[aeiouy]+/g);
    return Math.max(1, groups ? groups.length : 1);
  }

  function fleschEase(words, sentences, syll) {
    if (!words || !sentences) return null;
    return 206.835 - 1.015 * (words / sentences) - 84.6 * (syll / words);
  }

  function fkGrade(words, sentences, syll) {
    if (!words || !sentences) return null;
    return 0.39 * (words / sentences) + 11.8 * (syll / words) - 15.59;
  }

  function easeLabel(score) {
    if (score >= 90) return "very easy, about a 5th grade reader";
    if (score >= 80) return "easy, about a 6th grade reader";
    if (score >= 70) return "fairly easy, about a 7th grade reader";
    if (score >= 60) return "plain English, about an 8th or 9th grade reader";
    if (score >= 50) return "fairly difficult, about a 10th to 12th grade reader";
    if (score >= 30) return "difficult, college level";
    return "very difficult, graduate level";
  }

  function gradeLabel(grade) {
    if (grade <= 5) return "elementary school";
    if (grade <= 8) return "middle school";
    if (grade <= 12) return "high school";
    if (grade <= 16) return "college";
    return "graduate";
  }

  var BUCKETS = [20, 40, 60, 80, 100, 120, 160, 200];

  function bucketOf(len) {
    for (var i = 0; i < BUCKETS.length; i++) {
      if (len <= BUCKETS[i]) return i;
    }
    return BUCKETS.length;
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      "<style>" +
      ".ts-chart{display:flex;gap:5px;align-items:flex-end;height:132px;" +
      "padding-top:10px;border-bottom:1px solid var(--rule)}" +
      ".ts-col{flex:1 1 0;min-width:0;height:100%;display:flex;" +
      "flex-direction:column;justify-content:flex-end;align-items:center}" +
      ".ts-col-bar{width:100%;min-height:2px;background:var(--signal);" +
      "border-radius:2px 2px 0 0}" +
      ".ts-col-lbl{font-family:var(--ff-mono);font-size:10px;color:var(--ink-faint);" +
      "margin-top:5px;line-height:1.1;text-align:center}" +
      ".ts-col-n{font-family:var(--ff-mono);font-size:10px;color:var(--ink-mid);" +
      "margin-top:2px;line-height:1.1}" +
      ".ts-long{font-family:var(--ff-mono);font-size:var(--step--1);" +
      "line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere;" +
      "max-height:120px;overflow:auto}" +
      "</style>" +
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Text</b>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="ts-sample">sample</button><button class="btn btn--quiet btn--sm" type="button" id="ts-clear">clear</button></div>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ts-in"><span>your text</span>' +
      '<b id="ts-size">0 B</b></label>' +
      '<textarea class="tinp" id="ts-in" rows="14" spellcheck="false"></textarea>' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="ts-ci" checked> ' +
      "ignore letter case in phrases</label>" +
      '<label class="chk"><input type="checkbox" id="ts-stop"> ' +
      "leave common words out of the phrases</label>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Counts</b>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="ts-copy-stats">copy stats</button></div>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="statgrid">' +
      '<div class="stat"><span>lines</span><b id="ts-lines">0</b></div>' +
      '<div class="stat"><span>words</span><b id="ts-words">0</b></div>' +
      '<div class="stat"><span>characters</span><b id="ts-chars">0</b></div>' +
      '<div class="stat"><span>sentences</span><b id="ts-sentences">0</b></div>' +
      '<div class="stat"><span>paragraphs</span><b id="ts-paragraphs">0</b></div>' +
      '<div class="stat"><span>unique words</span><b id="ts-unique">0</b></div>' +
      '<div class="stat"><span>avg line</span><b id="ts-avg-line">0</b></div>' +
      '<div class="stat"><span>avg word</span><b id="ts-avg-word">0</b></div>' +
      '<div class="stat"><span>syllables</span><b id="ts-syllables">0</b></div>' +
      "</div>" +
      '<div class="pane-h"><b>Reading level</b></div>' +
      '<div class="out-line"><span>Flesch reading ease</span>' +
      '<b id="ts-flesch">—</b></div>' +
      '<p class="hint" id="ts-flesch-label">—</p>' +
      '<div class="out-line"><span>Flesch-Kincaid grade</span>' +
      '<b id="ts-fk">—</b></div>' +
      '<p class="hint" id="ts-fk-label">—</p>' +
      '<div class="pane-h"><b>Longest and shortest</b></div>' +
      '<div class="out-line"><span>longest line</span>' +
      '<b id="ts-longest-line-n">—</b>' +
      '<button class="copy" type="button" data-copy-from="ts-longest-line">copy</button></div>' +
      '<div class="out ts-long" id="ts-longest-line">—</div>' +
      '<div class="out-line"><span>shortest line</span>' +
      '<b id="ts-shortest-line-n">—</b>' +
      '<button class="copy" type="button" data-copy-from="ts-shortest-line">copy</button></div>' +
      '<div class="out ts-long" id="ts-shortest-line">—</div>' +
      '<div class="out-line"><span>longest word</span>' +
      '<b id="ts-longest-word-n">—</b>' +
      '<button class="copy" type="button" data-copy-from="ts-longest-word">copy</button></div>' +
      '<div class="out ts-long" id="ts-longest-word">—</div>' +
      '<div class="out-line"><span>longest sentence</span>' +
      '<b id="ts-longest-sentence-n">—</b>' +
      '<button class="copy" type="button" data-copy-from="ts-longest-sentence">copy</button></div>' +
      '<div class="out ts-long" id="ts-longest-sentence">—</div>' +
      '<div class="pane-h"><b>Line length distribution</b>' +
      '<span class="faint">lines up to each length</span></div>' +
      '<div class="pane-b"><div class="ts-chart" id="ts-chart"></div>' +
      '<p class="hint" id="ts-chart-note">—</p></div>' +
      '<div class="pane-h"><b>Repeated phrases</b>' +
      '<span class="faint">bigrams and trigrams</span></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl">' +
      "<thead><tr><th>phrase</th><th class=\"num\">count</th>" +
      '<th class="num">share</th></tr></thead>' +
      '<tbody id="ts-ngrams"></tbody></table></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#ts-in"),
      ci: root.querySelector("#ts-ci"),
      stop: root.querySelector("#ts-stop"),
      size: root.querySelector("#ts-size"),
      lines: root.querySelector("#ts-lines"),
      words: root.querySelector("#ts-words"),
      chars: root.querySelector("#ts-chars"),
      sentences: root.querySelector("#ts-sentences"),
      paragraphs: root.querySelector("#ts-paragraphs"),
      unique: root.querySelector("#ts-unique"),
      avgLine: root.querySelector("#ts-avg-line"),
      avgWord: root.querySelector("#ts-avg-word"),
      syllables: root.querySelector("#ts-syllables"),
      flesch: root.querySelector("#ts-flesch"),
      fleschLabel: root.querySelector("#ts-flesch-label"),
      fk: root.querySelector("#ts-fk"),
      fkLabel: root.querySelector("#ts-fk-label"),
      longestLine: root.querySelector("#ts-longest-line"),
      longestLineN: root.querySelector("#ts-longest-line-n"),
      shortestLine: root.querySelector("#ts-shortest-line"),
      shortestLineN: root.querySelector("#ts-shortest-line-n"),
      longestWord: root.querySelector("#ts-longest-word"),
      longestWordN: root.querySelector("#ts-longest-word-n"),
      longestSentence: root.querySelector("#ts-longest-sentence"),
      longestSentenceN: root.querySelector("#ts-longest-sentence-n"),
      chart: root.querySelector("#ts-chart"),
      chartNote: root.querySelector("#ts-chart-note"),
      ngrams: root.querySelector("#ts-ngrams")
    };

    el.input.value = SAMPLE;

    function statsText() {
      return [
        "lines: " + el.lines.textContent,
        "words: " + el.words.textContent,
        "characters: " + el.chars.textContent,
        "sentences: " + el.sentences.textContent,
        "paragraphs: " + el.paragraphs.textContent,
        "unique words: " + el.unique.textContent,
        "average line length: " + el.avgLine.textContent,
        "average word length: " + el.avgWord.textContent,
        "syllables: " + el.syllables.textContent,
        "Flesch reading ease: " + el.flesch.textContent,
        "Flesch-Kincaid grade: " + el.fk.textContent
      ].join("\n");
    }

    function paint() {
      var text = el.input.value;
      el.size.textContent = TK.fmt(TK.utf8(text).length, 0) + " B";

      var lines = splitLines(text);
      var paras = splitParagraphs(text);
      var rawWords = text.trim() ? text.trim().split(/\s+/) : [];
      var words = [];
      for (var i = 0; i < rawWords.length; i++) {
        var w = stripEdges(rawWords[i]);
        if (w) words.push(w);
      }
      var sents = splitSentences(text);

      var uniq = {};
      var uniqCount = 0;
      var wordChars = 0;
      var syllTotal = 0;
      var longestWord = "";
      var longestWordLen = 0;
      for (var j = 0; j < words.length; j++) {
        var key = words[j].toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(uniq, key)) {
          uniq[key] = true;
          uniqCount++;
        }
        wordChars += words[j].length;
        syllTotal += syllables(words[j]);
        if (words[j].length > longestWordLen) {
          longestWordLen = words[j].length;
          longestWord = words[j];
        }
      }

      var lineChars = 0;
      var longestLine = "";
      var longestLineNo = 0;
      var shortestLine = "";
      var shortestLineNo = 0;
      var shortestLineLen = Infinity;
      var buckets = [];
      for (var b = 0; b <= BUCKETS.length; b++) buckets.push(0);
      for (var k = 0; k < lines.length; k++) {
        var len = lines[k].length;
        lineChars += len;
        if (len > longestLine.length) {
          longestLine = lines[k];
          longestLineNo = k + 1;
        }
        if (len < shortestLineLen) {
          shortestLineLen = len;
          shortestLine = lines[k];
          shortestLineNo = k + 1;
        }
        buckets[bucketOf(len)]++;
      }

      var longestSentence = "";
      for (var s = 0; s < sents.length; s++) {
        if (sents[s].length > longestSentence.length) longestSentence = sents[s];
      }

      el.lines.textContent = TK.fmt(lines.length, 0);
      el.words.textContent = TK.fmt(words.length, 0);
      el.chars.textContent = TK.fmt(codePointLength(text), 0);
      el.sentences.textContent = TK.fmt(sents.length, 0);
      el.paragraphs.textContent = TK.fmt(paras.length, 0);
      el.unique.textContent = TK.fmt(uniqCount, 0);
      el.avgLine.textContent = lines.length
        ? TK.fmt(lineChars / lines.length, 1)
        : "0";
      el.avgWord.textContent = words.length
        ? TK.fmt(wordChars / words.length, 1)
        : "0";
      el.syllables.textContent = TK.fmt(syllTotal, 0);

      var ease = fleschEase(words.length, sents.length, syllTotal);
      var grade = fkGrade(words.length, sents.length, syllTotal);
      if (ease === null) {
        el.flesch.textContent = "—";
        el.fleschLabel.textContent = "There is not enough text to score.";
        el.fk.textContent = "—";
        el.fkLabel.textContent = "There is not enough text to score.";
      } else {
        el.flesch.textContent = TK.fmt(ease, 1);
        el.fleschLabel.textContent =
          easeLabel(ease) +
          ". " +
          TK.fmt(words.length / sents.length, 1) +
          " words a sentence, " +
          TK.fmt(syllTotal / words.length, 1) +
          " syllables a word.";
        el.fk.textContent = TK.fmt(grade, 1);
        el.fkLabel.textContent =
          "A " +
          TK.fmt(grade, 1) +
          " grade reading level, which is " +
          gradeLabel(grade) +
          ".";
      }

      el.longestLine.textContent = longestLine || "—";
      el.longestLineN.textContent = longestLine
        ? "line " + longestLineNo + ", " + longestLine.length + " characters"
        : "—";
      el.shortestLine.textContent = lines.length ? shortestLine : "—";
      el.shortestLineN.textContent = lines.length
        ? "line " + shortestLineNo + ", " + shortestLine.length + " characters"
        : "—";
      el.longestWord.textContent = longestWord || "—";
      el.longestWordN.textContent = longestWord
        ? longestWordLen + " characters"
        : "—";
      el.longestSentence.textContent = longestSentence || "—";
      el.longestSentenceN.textContent = longestSentence
        ? longestSentence.length + " characters"
        : "—";

      var maxBucket = 0;
      for (var c = 0; c < buckets.length; c++) {
        if (buckets[c] > maxBucket) maxBucket = buckets[c];
      }
      var labels = [];
      for (var d = 0; d < BUCKETS.length; d++) labels.push(String(BUCKETS[d]));
      labels.push("+");
      el.chart.innerHTML = buckets
        .map(function (count, i) {
          var h = maxBucket ? Math.round((count / maxBucket) * 100) : 0;
          var range =
            i === 0
              ? "1 to " + BUCKETS[0]
              : i < BUCKETS.length
              ? BUCKETS[i - 1] + 1 + " to " + BUCKETS[i]
              : "over " + BUCKETS[BUCKETS.length - 1];
          return (
            '<div class="ts-col" title="' +
            range +
            " characters: " +
            count +
            ' line' +
            (count === 1 ? "" : "s") +
            '"><div class="ts-col-bar" style="height:' +
            (count ? Math.max(2, h) : 0) +
            '%"></div><span class="ts-col-n">' +
            count +
            '</span><span class="ts-col-lbl">' +
            labels[i] +
            "</span></div>"
          );
        })
        .join("");
      el.chartNote.textContent = lines.length
        ? TK.fmt(lines.length, 0) +
          " lines, the longest is " +
          longestLine.length +
          " characters and the shortest is " +
          shortestLineLen +
          "."
        : "No lines yet.";

      var grams = ngrams(words);
      el.ngrams.innerHTML = grams.length
        ? grams
            .map(function (g) {
              return (
                "<tr><td>" +
                TK.esc(g.text) +
                '</td><td class="num">' +
                TK.fmt(g.count, 0) +
                '</td><td class="num">' +
                TK.fmt(g.share, 1) +
                "%</td></tr>"
              );
            })
            .join("")
        : '<tr><td colspan="3" class="faint">Not enough words for a phrase.</td></tr>';
    }

    function ngrams(words) {
      var ci = el.ci.checked;
      var skipStop = el.stop.checked;
      var list = [];
      for (var i = 0; i < words.length; i++) {
        var w = ci ? words[i].toLowerCase() : words[i];
        if (skipStop && STOPWORDS[w.toLowerCase()]) continue;
        list.push(w);
      }
      var counts = {};
      var order = [];
      var total = 0;
      for (var n = 2; n <= 3; n++) {
        for (var j = 0; j + n <= list.length; j++) {
          var key = list.slice(j, j + n).join(" ");
          if (!Object.prototype.hasOwnProperty.call(counts, key)) {
            counts[key] = 0;
            order.push(key);
          }
          counts[key]++;
          total++;
        }
      }
      var arr = order.map(function (k) {
        return { text: k, count: counts[k], share: total ? (counts[k] / total) * 100 : 0 };
      });
      arr.sort(function (a, b) {
        if (b.count !== a.count) return b.count - a.count;
        if (a.text.length !== b.text.length) return b.text.length - a.text.length;
        return a.text < b.text ? -1 : a.text > b.text ? 1 : 0;
      });
      return arr.slice(0, 18);
    }

    el.input.addEventListener("input", TK.debounce(paint, 120));
    el.ci.addEventListener("change", paint);
    el.stop.addEventListener("change", paint);

    root.querySelector("#ts-sample").addEventListener("click", function () {
      el.input.value = SAMPLE;
      paint();
    });
    root.querySelector("#ts-clear").addEventListener("click", function () {
      el.input.value = "";
      paint();
      el.input.focus();
    });
    root.querySelector("#ts-copy-stats").addEventListener("click", function () {
      TK.copyFrom(this, statsText());
    });

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy-from]");
      if (!btn) return;
      var src = root.querySelector("#" + btn.getAttribute("data-copy-from"));
      if (!src) return;
      TK.copyFrom(btn, src.textContent);
    });

    paint();
  }

  render.about =
    "<p><b>What is measured.</b> The average line length is the mean of " +
    "the line lengths in characters. The average word length is the mean " +
    "of the word lengths, with the punctuation stripped off the ends. The " +
    "line length histogram puts every line in the bucket of its length, " +
    "and the repeated phrases table counts the bigrams and trigrams that " +
    "appear in the text, so you can see which phrases you lean on.</p>" +
    "<p><b>The reading level.</b> The Flesch reading ease score is " +
    "<code>206.835 − 1.015 × (words ÷ sentences) − 84.6 × (syllables ÷ " +
    "words)</code>, and the Flesch-Kincaid grade is " +
    "<code>0.39 × (words ÷ sentences) + 11.8 × (syllables ÷ words) − " +
    "15.59</code>. Syllables are counted with a vowel group heuristic: a " +
    "run of vowels is one syllable, a silent trailing e is not counted, " +
    "and any word of three letters or fewer counts as one. It is a " +
    "measurement, not a language model, so treat the grade as a guide " +
    "rather than a verdict.</p>" +
    "<p><b>Privacy.</b> The text stays in this tab. Nothing is sent " +
    "anywhere.</p>";

  TK.mount("text-stats", render);
})();
