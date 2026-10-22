(function () {
  "use strict";

  function toSet(text) {
    var out = {};
    text.split(/\s+/).forEach(function (w) {
      if (w) out[w] = true;
    });
    return out;
  }

  var COMMON = toSet(
    "password 123456 123456789 12345678 1234567 12345 1234 111111 000000 " +
    "qwerty qwerty123 qwertyuiop abc123 abcd1234 123123 112233 121212 " +
    "password1 password12 password123 password1234 passw0rd p@ssw0rd p@ssword " +
    "letmein letmein1 welcome welcome1 admin admin123 administrator root toor " +
    "login guest master monkey dragon shadow sunshine princess football " +
    "baseball basketball soccer hockey golfer charlie donald superman batman " +
    "iloveyou trustno1 whatever freedom starwars pokemon naruto minecraft " +
    "fortnite roblox blink182 metallica slipknot linkinpark greenday " +
    "summer winter spring autumn january february march april may june july " +
    "august september october november december monday friday sunday " +
    "secret secrets default changeme change_me test testing test123 " +
    "qazwsx qazwsxedc zaq12wsx 1q2w3e4r 1qaz2wsx 1qaz2wsx3edc asdfgh asdfghjkl " +
    "zxcvbn zxcvbnm qwe123 qweasd qweasdzxc 987654321 654321 666666 777777 " +
    "888888 999999 159753 147258 2580 852456 987654 123321 102030 102938 " +
    "google facebook amazon apple microsoft yahoo hotmail gmail aol " +
    "michael jennifer jessica ashley michelle daniel jordan andrew joshua " +
    "matthew thomas robert richard william anthony david james john " +
    "samantha nicole elizabeth stephanie christopher nicholas jonathan " +
    "lovely lovely1 flower butterfly angel angels hello hello123 helloworld " +
    "goodluck fuckyou fuckoff asshole bitch biteme mustang harley davidson " +
    "ferrari porsche mercedes corvette chevrolet toyota honda yamaha " +
    "spiderman ironman avengers matrix neo trinity yoda chewbacca " +
    "qwerty1 qwerty12 qwerty1234 1q2w3e 1q2w3e4r5t password! password123! " +
    "abc12345 abcd123 abcdef abcdefg abcdefgh 11111111 22222222 33333333 " +
    "aaaaaa aaaaaa123 aaaaaaaa q1w2e3r4 q1w2e3r4t5 z1x2c3v4 " +
    "access access14 pass pass123 pass1234 temp temp123 user user123 " +
    "letmein123 welcome123 adminadmin superuser system oracle " +
    "internet computer samsung iphone android windows linux ubuntu " +
    "cricket football1 baseball1 soccer1 hockey1 tennis1 golf1 " +
    "ncc1701 thx1138 killer raiders wandr hooters " +
    "trinity finalmatrix starwars1 startrek enterprise " +
    "chocolate cookie cookies banana orange purple yellow silver golden " +
    "diamond princess1 sunshine1 moonlight rainbow " +
    "river road stone water fire earth wind storm thunder lightning " +
    "money money1 cash rich banker business company office work jobs " +
    "school student teacher college university grade class study " +
    "family mother father brother sister baby honey sweetheart darling " +
    "friend friends love love123 lover forever loveyou " +
    "god jesus christ heaven bless faith hope peace " +
    "ninja pirate viking wizard knight warrior hunter killer1 " +
    "maggie molly sophie buddy max rocky lucky tiger bear eagle falcon " +
    "mustang1 cobra viper phantom ghost demon devil angel1 " +
    "zx91g9 seinfeld newyork california florida texas london paris " +
    "canada america england australia india china japan brazil mexico " +
    "monkey1 dragon1 master1 shadow1 phoenix raven crow wolf lion shark " +
    "summer2024 summer2023 summer2022 winter2024 spring2024 " +
    "password2023 password2024 password2025 qwerty2024 abc123! " +
    "letmein! welcome1! admin1234 root1234 test1234 demo1234 " +
    "asdf1234 asdfghjk zxcvbnm1 poiuytre lkjhgfds mnbvcxz"
  );

  var WORDS = toSet(
    "love time money people water world music house family friend summer " +
    "winter spring autumn secret shadow dragon master hunter warrior knight " +
    "wizard magic power glory honor freedom justice truth light dark night " +
    "morning evening today tomorrow yesterday forever always never " +
    "happy lucky sunny cloud storm rain snow wind fire earth metal stone " +
    "river ocean beach forest mountain desert island valley garden " +
    "apple orange banana cherry lemon grape melon peach berry mango " +
    "coffee tea juice water beer wine whisky vodka soda " +
    "bread cheese butter sugar honey pepper salt chocolate cookie cake " +
    "dragon tiger lion wolf bear eagle hawk shark whale dolphin monkey " +
    "rabbit horse donkey camel snake cobra spider falcon raven phoenix " +
    "super man woman boy girl child baby mother father sister brother " +
    "doctor nurse teacher student driver pilot sailor soldier captain " +
    "computer laptop mobile phone camera music guitar piano drum violin " +
    "football soccer cricket tennis hockey golf rugby boxing cycling " +
    "google yahoo apple microsoft amazon facebook twitter netflix youtube " +
    "internet email server network system windows linux android " +
    "gaming game player level score winner champion legend hero villain " +
    "star moon sun sky sea land sand gold silver bronze copper iron " +
    "north south east west city town village country nation state " +
    "president king queen prince princess castle palace tower bridge " +
    "engine wheel speed power turbo nitro racing driver motor bike " +
    "summer winter january february march april june july august " +
    "september october november december monday tuesday friday sunday " +
    "red blue green black white yellow purple orange pink brown grey " +
    "happy sad angry crazy funny clever smart strong weak fast slow " +
    "big small long short high low good bad best worst new old " +
    "open close start stop begin end first last next back " +
    "alpha bravo charlie delta echo foxtrot golf hotel india juliet " +
    "kilo lima mike november oscar papa quebec romeo sierra tango " +
    "united states america canada england london paris berlin madrid " +
    "tokyo china japan india brazil mexico africa europe asia " +
    "michael jennifer jessica ashley daniel andrew joshua matthew " +
    "thomas robert richard william anthony david james john mary patricia " +
    "nicole samantha elizabeth stephanie christopher nicholas jonathan " +
    "pokemon naruto minecraft fortnite roblox starwars marvel " +
    "matrix avatar titanic rocky rambo terminator predator alien " +
    "batman superman spiderman ironman avengers thor loki joker " +
    "harry potter hogwarts gandalf frodo hobbit sherlock watson " +
    "secret garden diamond crystal silver golden platinum " +
    "angel devil demon ghost spirit soul mind heart brain body " +
    "health fitness muscle weight height size shape color style " +
    "work office business company market money bank account " +
    "school college university library science math physics history " +
    "poetry story novel movie cinema theatre concert festival " +
    "travel flight hotel holiday vacation journey adventure " +
    "password login access secure safety private public"
  );

  var ROWS = [
    "qwertyuiop",
    "asdfghjkl",
    "zxcvbnm",
    "1234567890",
    "qazwsxedcrfvtgbyhnujmikolp",
    "1qaz2wsx3edc",
    "zaq12wsx"
  ];

  var SEQS = ["abcdefghijklmnopqrstuvwxyz", "0123456789"];

  var COST = { walk: 2, sequence: 2.2, date: 3, repeat: 1.2 };

  var RATES = [
    { name: "Online, throttled", short: "10", rate: 10 },
    { name: "Slow hash, one GPU", short: "10k", rate: 1e4 },
    { name: "Fast hash, one GPU", short: "10B", rate: 1e10 },
    { name: "Fast hash, 100 GPUs", short: "1T", rate: 1e12 }
  ];

  var DEMO = "Summer2024!";

  function band(bits) {
    if (bits < 28) return { score: 0, label: "very weak", tone: "bad" };
    if (bits < 40) return { score: 1, label: "weak", tone: "bad" };
    if (bits < 60) return { score: 2, label: "fair", tone: "warn" };
    if (bits < 80) return { score: 3, label: "strong", tone: "ok" };
    return { score: 4, label: "very strong", tone: "ok" };
  }

  function pow2(n) {
    return Math.exp(n * Math.LN2);
  }

  function analyze(pw, personal) {
    var len = pw.length;
    var has = { lower: false, upper: false, digit: false, symbol: false, other: false };
    var seen = {};
    var unique = 0;
    var i;

    for (i = 0; i < len; i++) {
      var ch = pw.charAt(i);
      if (!seen[ch]) {
        seen[ch] = true;
        unique++;
      }
      if (ch >= "a" && ch <= "z") has.lower = true;
      else if (ch >= "A" && ch <= "Z") has.upper = true;
      else if (ch >= "0" && ch <= "9") has.digit = true;
      else if (ch.charCodeAt(0) > 126) has.other = true;
      else has.symbol = true;
    }

    var pool =
      (has.lower ? 26 : 0) +
      (has.upper ? 26 : 0) +
      (has.digit ? 10 : 0) +
      (has.symbol ? 33 : 0) +
      (has.other ? 100 : 0);

    var bpc = pool > 1 ? Math.log(pool) / Math.LN2 : 0;
    var naive = len * bpc;
    var bits = naive;
    var low = pw.toLowerCase();
    var flags = {
      common: false,
      walk: false,
      sequence: false,
      date: false,
      repeat: false,
      dictionary: false,
      personal: []
    };
    var hits = [];
    var mask = [];

    if (!len) {
      return {
        len: 0,
        bits: 0,
        naive: 0,
        pool: 0,
        unique: 0,
        classCount: 0,
        has: has,
        flags: flags,
        hits: hits,
        dictWord: "",
        score: 0,
        label: "empty",
        tone: "bad"
      };
    }

    function mark(start, end, kind) {
      var fresh = 0;
      var j;
      for (j = start; j < end; j++) {
        if (!mask[j]) {
          mask[j] = true;
          fresh++;
        }
      }
      if (!fresh) return;
      bits -= fresh * bpc;
      bits += (end - start) * COST[kind];
      flags[kind] = true;
      hits.push({ kind: kind, text: pw.slice(start, end), start: start });
    }

    var a;
    for (a = 0; a < len; a++) {
      if (mask[a]) continue;
      var walkLen = 0;
      for (var r = 0; r < ROWS.length; r++) {
        var row = ROWS[r];
        var rev = row.split("").reverse().join("");
        for (var wl = Math.min(len - a, row.length); wl >= 4; wl--) {
          var piece = low.substr(a, wl);
          if (row.indexOf(piece) !== -1 || rev.indexOf(piece) !== -1) {
            walkLen = wl;
            break;
          }
        }
        if (walkLen) break;
      }
      if (walkLen) {
        mark(a, a + walkLen, "walk");
        a += walkLen - 1;
      }
    }

    var b;
    for (b = 0; b < len; b++) {
      if (mask[b]) continue;
      var seqLen = 0;
      for (var s = 0; s < SEQS.length; s++) {
        var seq = SEQS[s];
        if (seq.indexOf(low.charAt(b)) < 0) continue;
        var dir = 0;
        var end = b + 1;
        while (end < len) {
          var prev = seq.indexOf(low.charAt(end - 1));
          var next = seq.indexOf(low.charAt(end));
          if (next < 0) break;
          var delta = next - prev;
          if (dir === 0) {
            if (Math.abs(delta) !== 1) break;
            dir = delta;
          } else if (delta !== dir) break;
          end++;
        }
        if (end - b > seqLen) seqLen = end - b;
      }
      if (seqLen >= 3) {
        mark(b, b + seqLen, "sequence");
        b += seqLen - 1;
      }
    }

    var dateRe = /(?:19|20)\d{2}|\b\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}\b/g;
    var dm;
    while ((dm = dateRe.exec(pw))) {
      mark(dm.index, dm.index + dm[0].length, "date");
    }

    var runStart = 0;
    for (var c = 1; c < len; c++) {
      if (pw.charAt(c) !== pw.charAt(c - 1)) {
        if (c - runStart >= 3) mark(runStart, c, "repeat");
        runStart = c;
      }
    }
    if (len - runStart >= 3) mark(runStart, len, "repeat");

    if (/^(.{2,64}?)\1+$/.test(pw)) mark(0, len, "repeat");

    var repRe = /(.{2,64})\1+/g;
    var rm;
    while ((rm = repRe.exec(pw))) {
      if (rm[0].length >= 4) mark(rm.index, rm.index + rm[0].length, "repeat");
    }

    var compact = low.replace(/[^a-z0-9]/g, "");
    if (COMMON[low] || COMMON[compact]) {
      flags.common = true;
      bits = Math.min(bits, 8);
    }

    var dictWord = "";
    var chunks = low.match(/[a-z]{4,}/g) || [];
    for (var d = 0; d < chunks.length; d++) {
      var chunk = chunks[d];
      if (COMMON[chunk] || WORDS[chunk]) {
        flags.dictionary = true;
        dictWord = chunk;
        break;
      }
    }
    if (flags.dictionary && !flags.common) bits *= 0.6;

    var found = [];
    (personal || []).forEach(function (word) {
      if (word.length >= 2 && low.indexOf(word) !== -1 && found.indexOf(word) < 0) {
        found.push(word);
      }
    });
    if (found.length) {
      flags.personal = found;
      bits *= Math.pow(0.4, Math.min(found.length, 3));
    }

    if (bits < 1) bits = 1;

    var verdict = band(bits);

    return {
      len: len,
      bits: bits,
      naive: naive,
      pool: pool,
      unique: unique,
      classCount:
        (has.lower ? 1 : 0) +
        (has.upper ? 1 : 0) +
        (has.digit ? 1 : 0) +
        (has.symbol ? 1 : 0) +
        (has.other ? 1 : 0),
      has: has,
      flags: flags,
      hits: hits,
      dictWord: dictWord,
      score: verdict.score,
      label: verdict.label,
      tone: verdict.tone
    };
  }

  function feedback(a) {
    if (!a.len) {
      return [
        {
          tone: "",
          html: "Type or paste a password to rate it. The check runs entirely in this tab."
        }
      ];
    }

    var out = [];
    var bpc = a.pool > 1 ? (Math.log(a.pool) / Math.LN2).toFixed(1) : "0";

    if (a.flags.common) {
      out.push({
        tone: "bad",
        html:
          "<b>On every common-password list.</b> This value is tried first, " +
          "so its effective search space is close to zero however long it looks."
      });
    }

    if (a.flags.personal.length) {
      out.push({
        tone: "bad",
        html:
          "<b>Contains your own word" +
          (a.flags.personal.length > 1 ? "s" : "") +
          " (" +
          TK.esc(a.flags.personal.join(", ")) +
          ").</b> Names, teams and places are the first thing a targeted attack tries."
      });
    }

    if (a.len < 8) {
      out.push({
        tone: "bad",
        html:
          "<b>Only " +
          a.len +
          " characters.</b> Even a mixed pool that short falls to a single GPU in minutes."
      });
    } else if (a.len < 12) {
      var add = 12 - a.len;
      out.push({
        tone: "warn",
        html:
          "<b>Add " +
          add +
          " character" +
          (add > 1 ? "s" : "") +
          ".</b> Each extra character multiplies the work by the pool (" +
          a.pool +
          "×, " +
          bpc +
          " bits each)."
      });
    }

    if (a.flags.walk) {
      out.push({
        tone: "bad",
        html:
          "<b>Keyboard walk.</b> Runs such as <code>qwerty</code> or " +
          "<code>1qaz</code> are enumerated before any other pattern."
      });
    }

    if (a.flags.sequence) {
      out.push({
        tone: "warn",
        html:
          "<b>Sequence.</b> Runs of <code>abc</code> or <code>123</code> add " +
          "length without adding proportional uncertainty."
      });
    }

    if (a.flags.date) {
      out.push({
        tone: "warn",
        html:
          "<b>Year or date.</b> Birthdays and years sit in every rule-based attack " +
          "dictionary — the model charges about 3 bits per date found."
      });
    }

    if (a.flags.repeat) {
      out.push({
        tone: "warn",
        html:
          "<b>Repetition.</b> Repeated characters or blocks are compressed by the " +
          "attacker, so <code>aaaa</code> is not worth four characters."
      });
    }

    if (a.flags.dictionary) {
      out.push({
        tone: "warn",
        html:
          "<b>Built on a dictionary word" +
          (a.dictWord ? " (<code>" + TK.esc(a.dictWord) + "</code>)" : "") +
          ".</b> Substitutions such as <code>@</code> for <code>a</code> are undone " +
          "by mangling rules before the search starts."
      });
    }

    if (a.classCount <= 2) {
      out.push({
        tone: "warn",
        html:
          "<b>Narrow character set (" +
          a.pool +
          ").</b> Adding upper case, digits and symbols takes each character from " +
          bpc +
          " bits to about 6.6."
      });
    }

    if (a.score >= 3) {
      out.push({
        tone: "ok",
        html:
          "<b>Good to use.</b> Long enough to survive an offline attack on a fast GPU. " +
          "Give it to one account only and let a password manager remember it."
      });
    } else {
      out.push({
        tone: "warn",
        html:
          "<b>Length is the lever.</b> Four random words beat a short jumble of symbols, " +
          "and a passphrase is easier to actually type from memory."
      });
    }

    var rank = { bad: 0, warn: 1, ok: 2 };
    out.sort(function (x, y) {
      return rank[x.tone] - rank[y.tone];
    });

    return out;
  }

  function chips(a) {
    var list = [
      { name: "lowercase", unit: 26, on: a.has.lower },
      { name: "uppercase", unit: 26, on: a.has.upper },
      { name: "digits", unit: 10, on: a.has.digit },
      { name: "symbols", unit: 33, on: a.has.symbol },
      { name: "unicode", unit: 100, on: a.has.other }
    ];
    return list
      .map(function (c) {
        var dead = c.on ? "" : " chip--dead";
        return (
          '<span class="chip' +
          dead +
          '">' +
          c.name +
          ' <b class="mono">' +
          c.unit +
          "</b></span>"
        );
      })
      .join("");
  }

  function render(root) {
    var visible = true;

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Password</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ps-clear">clear</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ps-in"><span>value to test</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ps-show" ' +
      'aria-pressed="true">hide</button></label>' +
      '<input class="inp" id="ps-in" type="text" value="' +
      DEMO +
      '" maxlength="256" autocomplete="off" autocapitalize="off" ' +
      'autocorrect="off" spellcheck="false" placeholder="Type or paste a password">' +
      '<p class="hint">Checked locally. Nothing is sent, stored or logged.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ps-words"><span>personal words</span>' +
      '<b id="ps-word-count">0</b></label>' +
      '<input class="inp" id="ps-words" type="text" autocomplete="off" ' +
      'spellcheck="false" placeholder="your name, team, pet, company, town">' +
      '<p class="hint">Optional. Comma or space separated. Used only in this tab.</p>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>character set</span><b id="ps-pool-lbl">95</b></div>' +
      '<div class="chips" id="ps-classes"></div>' +
      "</div>" +
      '<div class="btn-row">' +
      '<a class="btn btn--quiet btn--sm" href="pw-gen.html">Generate a strong one →</a>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Assessment</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ps-copy">copy report</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>strength</span><b id="ps-score-label">— / 4</b></div>' +
      '<div class="meter" id="ps-meter" data-tone="bad"><i></i></div>' +
      '<p class="hint" id="ps-verdict">—</p>' +
      "</div>" +
      '<div class="statgrid" id="ps-stats">' +
      '<div class="stat"><span>bits of entropy</span><b id="ps-bits">—</b></div>' +
      '<div class="stat"><span>characters</span><b id="ps-len">—</b></div>' +
      '<div class="stat"><span>character pool</span><b id="ps-pool">—</b></div>' +
      '<div class="stat"><span>unique characters</span><b id="ps-unique">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Crack time</b><span id="ps-issues">—</span></div>' +
      '<div class="pane-b pane-b--flush">' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>attacker</th><th class="num">guesses/s</th><th class="num">time</th>' +
      '</tr></thead><tbody id="ps-crack">' +
      RATES.map(function (r, ix) {
        return (
          "<tr><td>" +
          r.name +
          '</td><td class="num">' +
          r.short +
          '</td><td class="num" id="ps-rate-' +
          ix +
          '">—</td></tr>'
        );
      }).join("") +
      "</tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>What to change</b></div>' +
      '<div class="pane-b">' +
      '<ul class="fb" id="ps-fb"><li>Type or paste a password to rate it.</li></ul>' +
      '<p class="note" style="margin-top:14px">Average case assumes the attacker ' +
      "searches half the keyspace. Entropy is a model, not a guarantee — a leaked " +
      "password is broken whatever it scores.</p>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#ps-in"),
      words: root.querySelector("#ps-words"),
      wordCount: root.querySelector("#ps-word-count"),
      show: root.querySelector("#ps-show"),
      clear: root.querySelector("#ps-clear"),
      classes: root.querySelector("#ps-classes"),
      pool: root.querySelector("#ps-pool"),
      poolLbl: root.querySelector("#ps-pool-lbl"),
      bits: root.querySelector("#ps-bits"),
      len: root.querySelector("#ps-len"),
      unique: root.querySelector("#ps-unique"),
      label: root.querySelector("#ps-score-label"),
      meter: root.querySelector("#ps-meter"),
      verdict: root.querySelector("#ps-verdict"),
      issues: root.querySelector("#ps-issues"),
      fb: root.querySelector("#ps-fb"),
      copy: root.querySelector("#ps-copy")
    };

    var rates = RATES.map(function (r, ix) {
      return root.querySelector("#ps-rate-" + ix);
    });

    var state = { analysis: null };

    function personal() {
      return (el.words.value || "")
        .toLowerCase()
        .split(/[\s,;]+/)
        .filter(function (w) {
          return w.length >= 2;
        });
    }

    function paint() {
      var a = analyze(el.input.value, personal());
      state.analysis = a;

      el.classes.innerHTML = chips(a);
      el.wordCount.textContent = personal().length;

      el.poolLbl.textContent = a.pool || 95;

      if (!a.len) {
        el.bits.textContent = "—";
        el.len.textContent = "0";
        el.pool.textContent = "—";
        el.unique.textContent = "0";
        el.label.textContent = "— / 4";
        el.meter.setAttribute("data-tone", "bad");
        el.meter.firstElementChild.style.width = "0%";
        el.verdict.textContent = "Nothing to rate yet.";
        el.issues.textContent = "—";
        rates.forEach(function (r) {
          r.textContent = "—";
        });
      } else {
        el.bits.textContent = TK.fmt(a.bits, 1);
        el.len.textContent = String(a.len);
        el.pool.textContent = String(a.pool);
        el.unique.textContent = String(a.unique);
        el.label.textContent = a.score + " / 4 · " + a.label;
        el.meter.setAttribute("data-tone", a.tone);
        el.meter.firstElementChild.style.width = Math.max(4, (a.score / 4) * 100) + "%";
        el.verdict.textContent =
          a.bits < 28
            ? "Cracked in seconds by a machine that never sleeps."
            : a.bits < 40
            ? "A consumer GPU walks through this."
            : a.bits < 60
            ? "Survives casual attacks, not a determined one."
            : a.bits < 80
            ? "Solid against offline attacks for now."
            : "Well beyond brute-force reach at today's speeds.";

        rates.forEach(function (r, ix) {
          r.textContent = TK.duration(pow2(a.bits - 1) / RATES[ix].rate);
        });

        var count = feedback(a).filter(function (f) {
          return f.tone === "bad";
        }).length;
        el.issues.textContent = count
          ? count + (count === 1 ? " critical issue" : " critical issues")
          : "no critical issues";
      }

      el.fb.innerHTML = feedback(a)
        .map(function (f) {
          return (
            "<li" + (f.tone ? ' data-tone="' + f.tone + '"' : "") + ">" + f.html + "</li>"
          );
        })
        .join("");
    }

    function report() {
      var a = state.analysis;
      if (!a || !a.len) return "";
      var lines = [
        "Password strength report",
        "Bits of entropy: " + TK.fmt(a.bits, 1) + " (naive " + TK.fmt(a.naive, 1) + ")",
        "Score: " + a.score + " / 4 (" + a.label + ")",
        "Length: " + a.len + " · pool " + a.pool + " · unique " + a.unique,
        "Crack time:"
      ];
      RATES.forEach(function (r, ix) {
        lines.push("  " + r.name + " (" + r.short + "/s): " + TK.duration(pow2(a.bits - 1) / r.rate));
      });
      lines.push("Findings:");
      feedback(a).forEach(function (f) {
        lines.push("  - " + f.html.replace(/<[^>]+>/g, ""));
      });
      return lines.join("\n");
    }

    el.input.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 120)
    );

    el.words.addEventListener(
      "input",
      TK.debounce(function () {
        paint();
      }, 120)
    );

    el.show.addEventListener("click", function () {
      visible = !visible;
      el.input.type = visible ? "text" : "password";
      el.show.textContent = visible ? "hide" : "show";
      el.show.setAttribute("aria-pressed", visible ? "true" : "false");
    });

    el.clear.addEventListener("click", function () {
      el.input.value = "";
      el.input.focus();
      paint();
    });

    el.copy.addEventListener("click", function () {
      var text = report();
      if (!text) return TK.toast("Nothing to copy yet");
      TK.copy(text).then(
        function () {
          TK.toast("Report copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    el.input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) e.preventDefault();
    });

    el.input.focus();
    el.input.select();
    paint();
  }

  render.about =
    "<p><b>Nothing leaves the page.</b> The password is measured in the browser, in " +
    "memory, and is never written to storage, a URL or a network request. That is also " +
    "why there is no breach lookup here: checking a real dump means sending the value " +
    "(or a hash of it) to somebody else's server.</p>" +
    "<p>The estimate starts from naive search space — length times log2 of the " +
    "character pool — then subtracts for structure a cracking tool understands: " +
    "keyboard walks, sequences, years and dates, repetition, dictionary words. " +
    "Each detected pattern is charged a few bits per character instead of the full " +
    "pool, because an attacker who tries <code>Summer2024!</code> tries " +
    "<code>Winter2025!</code> in the same pass.</p>" +
    "<p>Crack times use the average case (half the keyspace) at four speeds: an " +
    "online service throttled to ten guesses a second, a slow hash such as bcrypt on " +
    "one GPU, and a fast hash such as MD5 or SHA-1 on one and on a hundred GPUs. " +
    "Entropy is a model, not a guarantee; a leaked password is broken at any score.</p>";

  TK.mount("pw-strength", render);
})();
