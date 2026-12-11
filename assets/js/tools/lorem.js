/* ==========================================================================
   DevstackIO Tools — Lorem Ipsum Generator
   Placeholder copy from the classic Cicero derived passage, plus a wider
   Latin and English vocabulary when you want less obvious filler.
   ========================================================================== */

(function () {
  "use strict";

  /* The passage every lorem generator starts from. The word list is taken
     straight out of it, so the classic mode can only produce words that
     really occur in the original. */
  var CLASSIC_TEXT =
    "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do " +
    "eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim " +
    "ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut " +
    "aliquip ex ea commodo consequat. Duis aute irure dolor in " +
    "reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla " +
    "pariatur. Excepteur sint occaecat cupidatat non proident, sunt in " +
    "culpa qui officia deserunt mollit anim id est laborum. Sed ut " +
    "perspiciatis unde omnis iste natus error sit voluptatem accusantium " +
    "doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo " +
    "inventore veritatis et quasi architecto beatae vitae dicta sunt " +
    "explicabo. Nemo enim ipsam voluptatem quia voluptas sit aspernatur " +
    "aut odit aut fugit, sed quia consequuntur magni dolores eos qui " +
    "ratione voluptatem sequi nesciunt. Neque porro quisquam est, qui " +
    "dolorem ipsum quia dolor sit amet, consectetur, adipisci velit, sed " +
    "quia non numquam eius modi tempora incidunt ut labore et dolore " +
    "magnam aliquam quaerat voluptatem. Ut enim ad minima veniam, quis " +
    "nostrum exercitationem ullam corporis suscipit laboriosam, nisi ut " +
    "aliquid ex ea commodi consequatur. Quis autem vel eum iure " +
    "reprehenderit qui in ea voluptate velit esse quam nihil molestiae " +
    "consequatur, vel illum qui dolorem eum fugiat quo voluptas nulla " +
    "pariatur? At vero eos et accusamus et iusto odio dignissimos ducimus " +
    "qui blanditiis praesentium voluptatum deleniti atque corrupti quos " +
    "dolores et quas molestias excepturi sint occaecati cupiditate non " +
    "provident, similique sunt in culpa qui officia deserunt mollitia " +
    "animi, id est laborum et dolorum fuga. Et harum quidem rerum facilis " +
    "est et expedita distinctio. Nam libero tempore, cum soluta nobis est " +
    "eligendi optio cumque nihil impedit quo minus id quod maxime placeat " +
    "facere possimus, omnis voluptas assumenda est, omnis dolor " +
    "repellendus. Temporibus autem quibusdam et aut officiis debitis aut " +
    "rerum necessitatibus saepe eveniet ut et voluptates repudiandae sint " +
    "et molestiae non recusandae. Itaque earum rerum hic tenetur a sapiente " +
    "delectus, ut aut reiciendis voluptatibus maiores alias consequatur aut " +
    "perferendis doloribus asperiores repellat.";

  /* A wider pool: common Latin, and the plain English words that come with
     it, so the filler does not repeat itself after two sentences. */
  var EXTRA_TEXT =
    "aqua terra ignis ventus lumen umbra sol luna stella caelum nubes " +
    "pluvia flumen mare mons silva arbor herba flos fructus semen radix " +
    "folium avis piscis quadruped serpent vermis bestia homo mulier puer " +
    "vir senex pueritia iuventus senectus mors vita anima corpus caput " +
    "oculus auris nasus os manus pes cor sanguis nervus panis vinum oleum " +
    "sal mel lac ovum caro frumentum hordeum uva ficus olea palma mensa " +
    "sella porta murus tectum domus via pons navis remus velum miles " +
    "gladius scutum galea castrum urbs villa rus ager messis grex pastor " +
    "taberna nummus mercator artifex opus labor otium somnus cena " +
    "prandium ludus theatrum poena laus virtus sapientia scientia oratio " +
    "verbum littera nomen causa pax bellum victoria hostis provincia " +
    "regnum lex iudex crimen libertas fama memoria annus mensis dies hora " +
    "tempus aetas natura elementum materia forma motus calor frigus odor " +
    "sapor sonus tactus vox silentium numerus locus gradus altitudo " +
    "pondus mensura apple table chair window garden market letter friend " +
    "family morning evening night winter summer spring autumn river " +
    "mountain city village school office paper pencil book story question " +
    "answer reason result change growth quiet simple gentle bright early " +
    "late first last long short great small hard soft warm cool dry wet " +
    "open closed clear safe true real whole half many few more less best " +
    "worse happen become remain appear believe remember forget understand " +
    "decide promise hope carry bring hold keep move turn walk watch listen " +
    "speak write read learn teach build break grow fall rise drive ride " +
    "fly sleep wake eat drink cook bake buy sell pay cost price money work " +
    "play sing dance draw paint colour light shadow tree flower grass leaf " +
    "seed bird fish horse cat dog fox wolf bear lion mouse bee ant rain " +
    "snow wind storm cloud sky earth world home door wall floor roof stair " +
    "key lock box bag cup plate spoon knife bread cheese milk fruit orange " +
    "meat egg sugar honey jam soup rice pasta potato tomato lemon carrot " +
    "onion garlic pepper vinegar tea coffee beer water fire smoke ash coal " +
    "iron steel gold silver copper glass cloth wool cotton silk leather " +
    "thread needle scissors brush comb mirror clock bell drum flute piano " +
    "violin phone radio camera calendar stamp postcard parcel train plane " +
    "boat ship bus bike taxi street corner bridge tunnel station airport " +
    "harbour farm field barn stable mill mine quarry forest desert island " +
    "valley hill plain beach coast cliff cave pond pool brook path road " +
    "track fence gate hedge bush branch root trunk thorn nut berry plum " +
    "peach pear cherry grape melon";

  var LOREM_START = ["lorem", "ipsum", "dolor", "sit", "amet"];

  function uniqueWords(text) {
    var seen = {};
    var out = [];
    var parts = text.toLowerCase().split(/[^a-z]+/);
    for (var i = 0; i < parts.length; i++) {
      var w = parts[i];
      if (!w) continue;
      if (Object.prototype.hasOwnProperty.call(seen, w)) continue;
      seen[w] = true;
      out.push(w);
    }
    return out;
  }

  var CLASSIC = uniqueWords(CLASSIC_TEXT);
  var EXTENDED = uniqueWords(CLASSIC_TEXT + " " + EXTRA_TEXT);

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Options</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="lm-regen">regenerate</button></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="lm-unit"><span>unit</span></label>' +
      '<select class="sel" id="lm-unit">' +
      '<option value="paragraphs">paragraphs</option>' +
      '<option value="sentences">sentences</option>' +
      '<option value="words">words</option>' +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="lm-count"><span>count</span></label>' +
      '<input class="inp" id="lm-count" type="number" min="1" max="2000" step="1" value="3">' +
      '<p class="hint">How many paragraphs, sentences or words to make.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="lm-paras"><span>paragraphs</span></label>' +
      '<input class="inp" id="lm-paras" type="number" min="1" max="200" step="1" value="2">' +
      '<p class="hint">How many paragraphs to spread the words or ' +
      "sentences over.</p>" +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="lm-lorem" checked> ' +
      "start with Lorem ipsum dolor sit amet</label>" +
      '<label class="chk"><input type="checkbox" id="lm-extended"> ' +
      "use the extended vocabulary</label>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>vocabulary</span></div>' +
      '<p class="hint" id="lm-pool">—</p>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Text</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="lm-copy">copy</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="lm-download">download</button></div>' +
      '<div class="pane-b">' +
      '<div class="statgrid" style="margin-bottom:14px">' +
      '<div class="stat"><span>words</span><b id="lm-words">0</b></div>' +
      '<div class="stat"><span>characters</span><b id="lm-chars">0</b></div>' +
      '<div class="stat"><span>paragraphs</span><b id="lm-paras-out">0</b></div>' +
      '<div class="stat"><span>sentences</span><b id="lm-sentences">0</b></div>' +
      "</div>" +
      '<textarea class="tinp" id="lm-out" rows="16" readonly spellcheck="false" aria-label="generated text"></textarea>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      unit: root.querySelector("#lm-unit"),
      count: root.querySelector("#lm-count"),
      paras: root.querySelector("#lm-paras"),
      lorem: root.querySelector("#lm-lorem"),
      extended: root.querySelector("#lm-extended"),
      pool: root.querySelector("#lm-pool"),
      out: root.querySelector("#lm-out"),
      words: root.querySelector("#lm-words"),
      chars: root.querySelector("#lm-chars"),
      parasOut: root.querySelector("#lm-paras-out"),
      sentences: root.querySelector("#lm-sentences")
    };

    function pick(pool) {
      return pool[TK.rndInt(pool.length)];
    }

    function sentenceFrom(words, first) {
      var s = words.join(" ");
      if (first && el.lorem.checked) s = LOREM_START.join(" ") + ", " + s;
      return s.charAt(0).toUpperCase() + s.slice(1);
    }

    /* Split a total into a number of paragraphs, as evenly as possible. */
    function spread(total, parts) {
      var out = [];
      var base = Math.floor(total / parts);
      var extra = total % parts;
      for (var i = 0; i < parts; i++) {
        out.push(base + (i < extra ? 1 : 0));
      }
      return out;
    }

    function buildParagraphs(sentenceCount, pool) {
      var out = [];
      for (var i = 0; i < sentenceCount; i++) {
        var len = 6 + TK.rndInt(12);
        var words = [];
        for (var j = 0; j < len; j++) words.push(pick(pool));
        out.push(sentenceFrom(words, i === 0));
      }
      return out;
    }

    /* Sentences inside a paragraph are separated by commas, the way the
       original passage is, and the paragraph ends with a full stop. */
    function paragraphText(sents) {
      if (!sents.length) return "";
      return sents.join(", ") + ".";
    }

    function paint() {
      var unit = el.unit.value;
      var count = Math.max(1, Math.min(2000, Math.round(TK.num(el.count.value, 3))));
      var paras = Math.max(1, Math.min(200, Math.round(TK.num(el.paras.value, 2))));
      var pool = el.extended.checked ? EXTENDED : CLASSIC;

      el.pool.textContent =
        pool.length +
        " words in the " +
        (el.extended.checked ? "extended" : "classic") +
        " pool.";

      var text = "";
      var sentenceTotal = 0;

      if (unit === "paragraphs") {
        var blocks = [];
        for (var p = 0; p < count; p++) {
          var n = 3 + TK.rndInt(5);
          var sents = buildParagraphs(n, pool);
          sentenceTotal += n;
          blocks.push(paragraphText(sents));
        }
        text = blocks.join("\n\n");
      } else if (unit === "sentences") {
        var counts = spread(count, paras);
        var parasOut = [];
        for (var q = 0; q < counts.length; q++) {
          if (counts[q] <= 0) continue;
          var s2 = buildParagraphs(counts[q], pool);
          sentenceTotal += counts[q];
          parasOut.push(paragraphText(s2));
        }
        text = parasOut.join("\n\n");
      } else {
        var wordCounts = spread(count, paras);
        var blocks2 = [];
        for (var w = 0; w < wordCounts.length; w++) {
          if (wordCounts[w] <= 0) continue;
          var words = [];
          for (var x = 0; x < wordCounts[w]; x++) words.push(pick(pool));
          if (w === 0 && el.lorem.checked && words.length >= LOREM_START.length) {
            words = LOREM_START.concat(words.slice(LOREM_START.length));
          }
          var chunk = words.join(" ");
          chunk = chunk.charAt(0).toUpperCase() + chunk.slice(1);
          blocks2.push(chunk + ".");
          sentenceTotal++;
        }
        text = blocks2.join("\n\n");
      }

      el.out.value = text;
      var wc = text.trim() ? text.trim().split(/\s+/).length : 0;
      el.words.textContent = TK.fmt(wc, 0);
      el.chars.textContent = TK.fmt(text.length, 0);
      el.parasOut.textContent = TK.fmt(
        text ? text.split(/\n[ \t]*\n+/).length : 0,
        0
      );
      el.sentences.textContent = TK.fmt(sentenceTotal, 0);
    }

    var update = TK.debounce(paint, 60);
    el.unit.addEventListener("change", paint);
    el.count.addEventListener("input", update);
    el.paras.addEventListener("input", update);
    el.lorem.addEventListener("change", paint);
    el.extended.addEventListener("change", paint);

    root.querySelector("#lm-regen").addEventListener("click", function () {
      paint();
      TK.toast("Regenerated");
    });

    root.querySelector("#lm-copy").addEventListener("click", function () {
      if (!el.out.value) return TK.toast("Nothing to copy yet");
      TK.copyFrom(this, el.out.value);
    });

    root.querySelector("#lm-download").addEventListener("click", function () {
      if (!el.out.value) return TK.toast("Nothing to download yet");
      TK.download("lorem.txt", el.out.value, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>Where the words come from.</b> The classic pool is the word " +
    "list of the Cicero derived passage that every typesetting dummy text " +
    "has used since the fifteenth century, so the classic mode can only " +
    "produce words that really appear in the original. The extended pool " +
    "adds common Latin words and the plain English that goes with them, " +
    "which keeps the filler from repeating itself after a paragraph.</p>" +
    "<p><b>How the text is built.</b> A paragraph holds between three and " +
    "seven sentences. A sentence holds between six and seventeen words, and " +
    "the sentences inside a paragraph are separated by commas the way the " +
    "original passage is, with a full stop at the end of the paragraph. " +
    "With <b>start with Lorem ipsum dolor sit amet</b> on, the very first " +
    "sentence opens with those five words and they count towards the " +
    "total.</p>" +
    "<p><b>The unit.</b> Paragraphs means the count is the number of " +
    "paragraphs. Sentences means the count is the number of sentences and " +
    "the paragraph setting decides how many paragraphs they are spread " +
    "over. Words means the count is the number of words and the paragraph " +
    "setting decides how many paragraphs they are spread over.</p>" +
    "<p><b>Privacy.</b> The generator runs in this tab and the words are " +
    "picked with the browser's cryptographic random source. Nothing is " +
    "sent anywhere.</p>";

  TK.mount("lorem", render);
})();
