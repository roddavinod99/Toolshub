/* ==========================================================================
   Devstackio Tools — password policy builder
   Turn a set of requirements into three things a team can actually use:
   copy for the sign-up screen, a structured policy object, and a regular
   expression that enforces the parts a regular expression can enforce.
   ========================================================================== */

(function () {
  "use strict";

  var CLASSES = [
    { id: "lower", label: "lower-case letters", short: "a-z", re: "[a-z]", size: 26 },
    { id: "upper", label: "upper-case letters", short: "A-Z", re: "[A-Z]", size: 26 },
    { id: "digit", label: "digits", short: "0-9", re: "[0-9]", size: 10 },
    { id: "symbol", label: "symbols", short: "!@#", re: "[^A-Za-z0-9\\s]", size: 33 },
    { id: "unicode", label: "non-ascii characters", short: "é→", re: "[^\\x00-\\x7F]", size: 100 }
  ];

  function combos(list, n) {
    var out = [];
    (function rec(start, acc) {
      if (acc.length === n) {
        out.push(acc.slice());
        return;
      }
      for (var i = start; i < list.length; i++) {
        acc.push(list[i]);
        rec(i + 1, acc);
        acc.pop();
      }
    })(0, []);
    return out;
  }

  function seqAlternation() {
    var alts = [];
    var groups = ["0123456789", "abcdefghijklmnopqrstuvwxyz"];
    groups.forEach(function (g) {
      for (var i = 0; i + 4 <= g.length; i++) {
        var run = g.substr(i, 4);
        alts.push(run);
        alts.push(run.split("").reverse().join(""));
      }
    });
    return alts.join("|");
  }

  function buildRegex(p) {
    var parts = [];
    parts.push("^");
    if (p.min > 0) parts.push("(?=[\\s\\S]{" + p.min + ",}$)");
    if (p.max > 0) parts.push("(?=[\\s\\S]{1," + p.max + "}$)");
    if (p.minClasses > 0 && p.classes.length >= p.minClasses) {
      var set = combos(p.classes, p.minClasses)
        .map(function (c) {
          return c
            .map(function (k) {
              return "(?=[\\s\\S]*" + k.re + ")";
            })
            .join("");
        })
        .join("|");
      parts.push("(?:" + set + ")");
    } else {
      p.classes.forEach(function (c) {
        parts.push("(?=[\\s\\S]*" + c.re + ")");
      });
    }
    if (p.noRepeat) parts.push("(?![\\s\\S]*(.)\\1{2})");
    if (p.noSequence) parts.push("(?![\\s\\S]*(?:" + seqAlternation() + "))");
    parts.push("[\\s\\S]+$");
    return parts.join("");
  }

  function listWords(arr) {
    if (!arr.length) return "nothing";
    if (arr.length === 1) return arr[0];
    return arr.slice(0, -1).join(", ") + " and " + arr[arr.length - 1];
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Requirements</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="ac-name"><span>policy name</span></label>' +
      '<input class="inp" id="ac-name" type="text" autocomplete="off" ' +
      'spellcheck="false" value="Account password policy">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ac-min"><span>minimum length</span>' +
      '<b id="ac-min-label">12</b></label>' +
      '<input class="inp inp--sm" id="ac-min" type="number" min="1" max="256" step="1" value="12">' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ac-max"><span>maximum length</span>' +
      '<b id="ac-max-label">128</b></label>' +
      '<input class="inp inp--sm" id="ac-max" type="number" min="0" max="1024" step="1" value="128">' +
      '<p class="hint">0 means no limit. Keep a ceiling so a password cannot ' +
      "be used to push the hash function into a corner.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>character classes required</span></div>' +
      CLASSES.map(function (c) {
        return (
          '<label class="chk"><input type="checkbox" id="ac-cls-' +
          c.id +
          '"' +
          (c.id === "unicode" ? "" : " checked ") +
          "/> <span>" +
          TK.esc(c.label) +
          ' <span class="faint">' +
          TK.esc(c.short) +
          "</span></span></label>"
        );
      }).join("") +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="ac-mincls"><span>minimum classes</span>' +
      '<b id="ac-mincls-label">all of them</b></label>' +
      '<input class="inp inp--sm" id="ac-mincls" type="number" min="0" max="5" step="1" value="0">' +
      '<p class="hint">0 means every class ticked above is required. Set it to ' +
        "3 to ask for any three of them.</p>" +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>reject these</span></div>' +
      '<label class="chk"><input type="checkbox" id="ac-common" checked /> ' +
        "<span>common passwords<small>a list of the most used passwords in the world</small></span></label>" +
      '<label class="chk"><input type="checkbox" id="ac-repeat" checked /> ' +
        "<span>repeated characters<small>the same character three times in a row</small></span></label>" +
      '<label class="chk"><input type="checkbox" id="ac-sequence" checked /> ' +
        "<span>sequences<small>runs of four characters, like abcd or 4321</small></span></label>" +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="ac-expiry" /> ' +
        "<span>passwords expire<small>the user is asked for a new one after a set time</small></span></label>" +
      '<label class="lbl" for="ac-expiry-days" style="margin-top:8px"><span>expiry, days</span>' +
        '<b id="ac-expiry-label">90</b></label>' +
      '<input class="inp inp--sm" id="ac-expiry-days" type="number" min="1" max="3650" step="1" value="90">' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk"><input type="checkbox" id="ac-breach" checked /> ' +
        "<span>reject breached passwords<small>anything that shows up in a leak of the top passwords</small></span></label>" +
      '<label class="lbl" for="ac-breach-rank" style="margin-top:8px"><span>reject up to rank</span>' +
        '<b id="ac-breach-label">10,000</b></label>' +
      '<input class="inp inp--sm" id="ac-breach-rank" type="number" min="1" max="1000000" step="1" value="10000">' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Policy</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ac-copy-all">copy all</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>for your users</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ac-copy-text">copy</button></div>' +
      '<div class="out" id="ac-text">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>structured policy</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ac-copy-json">copy</button></div>' +
      '<div class="out" id="ac-json">—</div>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>regular expression</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="ac-copy-regex">copy</button></div>' +
      '<div class="out" id="ac-regex">—</div>' +
      '<p class="hint" id="ac-regex-note">A regular expression cannot check a ' +
        "common password list. Keep the list check on the server.</p>" +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>Checklist</b><span id="ac-score" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<ul class="fb" id="ac-check"></ul>' +
      '<div class="note">Expiry is a blunt instrument. Forced rotation pushes ' +
        "people towards short variations of the password they already have, " +
        "which is worse than one long password that never changes. Prefer a " +
        "password manager, screen against breached passwords, and store the " +
        "result with Argon2id or bcrypt.</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      name: root.querySelector("#ac-name"),
      min: root.querySelector("#ac-min"),
      minLabel: root.querySelector("#ac-min-label"),
      max: root.querySelector("#ac-max"),
      maxLabel: root.querySelector("#ac-max-label"),
      mincls: root.querySelector("#ac-mincls"),
      minclsLabel: root.querySelector("#ac-mincls-label"),
      common: root.querySelector("#ac-common"),
      repeat: root.querySelector("#ac-repeat"),
      sequence: root.querySelector("#ac-sequence"),
      expiry: root.querySelector("#ac-expiry"),
      expiryDays: root.querySelector("#ac-expiry-days"),
      expiryLabel: root.querySelector("#ac-expiry-label"),
      breach: root.querySelector("#ac-breach"),
      breachRank: root.querySelector("#ac-breach-rank"),
      breachLabel: root.querySelector("#ac-breach-label"),
      text: root.querySelector("#ac-text"),
      json: root.querySelector("#ac-json"),
      regex: root.querySelector("#ac-regex"),
      regexNote: root.querySelector("#ac-regex-note"),
      check: root.querySelector("#ac-check"),
      score: root.querySelector("#ac-score"),
      copyAll: root.querySelector("#ac-copy-all"),
      copyText: root.querySelector("#ac-copy-text"),
      copyJson: root.querySelector("#ac-copy-json"),
      copyRegex: root.querySelector("#ac-copy-regex")
    };

    CLASSES.forEach(function (c) {
      el["cls" + c.id] = root.querySelector("#ac-cls-" + c.id);
    });

    function read() {
      var min = parseInt(el.min.value, 10);
      if (!isFinite(min) || min < 1) min = 1;
      if (min > 256) min = 256;
      var max = parseInt(el.max.value, 10);
      if (!isFinite(max) || max < 0) max = 0;
      if (max > 0 && max < min) max = min;
      var mincls = parseInt(el.mincls.value, 10);
      if (!isFinite(mincls) || mincls < 0) mincls = 0;
      if (mincls > 5) mincls = 5;

      var classes = [];
      CLASSES.forEach(function (c) {
        if (el["cls" + c.id].checked) classes.push(c);
      });

      var expiryDays = parseInt(el.expiryDays.value, 10);
      if (!isFinite(expiryDays) || expiryDays < 1) expiryDays = 1;
      var breachRank = parseInt(el.breachRank.value, 10);
      if (!isFinite(breachRank) || breachRank < 1) breachRank = 1;

      return {
        name: el.name.value || "Password policy",
        min: min,
        max: max,
        classes: classes,
        minClasses: mincls,
        common: el.common.checked,
        noRepeat: el.repeat.checked,
        noSequence: el.sequence.checked,
        expiry: el.expiry.checked,
        expiryDays: expiryDays,
        breach: el.breach.checked,
        breachRank: breachRank
      };
  }

    function plainText(p) {
      var lines = [];
      lines.push(
        "Your password must be at least " +
          p.min +
          " characters long" +
          (p.max > 0 ? " and no more than " + p.max + "." : ".")
      );

      if (p.minClasses > 0 && p.classes.length >= p.minClasses) {
        lines.push(
          "It must contain at least " +
            p.minClasses +
            " of these kinds of character: " +
            listWords(
              p.classes.map(function (c) {
                return c.label;
              })
            ) +
            "."
        );
      } else if (p.classes.length) {
        lines.push(
          "It must contain " +
            listWords(
              p.classes.map(function (c) {
                return c.label;
              })
            ) +
            "."
        );
      } else {
        lines.push("No particular mix of characters is required.");
      }
      if (p.noRepeat) {
        lines.push(
          "The same character cannot appear three times in a row."
        );
      }
      if (p.noSequence) {
        lines.push(
          "Runs of four characters in a row, such as abcd or 4321, are not allowed."
        );
      }
      if (p.noRepeat) {
        lines.push(
          "The same character cannot appear three times in a row."
        );
      }
      if (p.noSequence) {
        lines.push(
          "Runs of four characters in a row, such as abcd or 4321, are not allowed."
        );
      }

      if (p.common) {
        lines.push(
          "Passwords that appear in lists of the most used passwords in the " +
            "world are not allowed."
        );
      }
      if (p.breach) {
        lines.push(
          "Passwords that appear in a published list of breached passwords are " +
            "not allowed. We check the password against that list without " +
            "sending it anywhere."
        );
      }
      if (p.repeat) {
        lines.push("The same character cannot appear three times in a row.");
      }
      if (p.sequence) {
        lines.push(
          "Runs of four characters in a row, such as abcd or 4321, are not " +
            "allowed."
        );
      }
      if (p.expiry) {
        lines.push(
          "Your password expires after " +
            p.expiryDays +
            " days and you will be asked to choose a new one."
        );
      } else {
        lines.push(
          "Your password does not expire. Use a different one for every " +
            "account, and let a password manager remember them."
        );
      }
      return lines.join(" ");
    }

    function jsonPolicy(p, regex) {
      return {
        name: p.name,
        minLength: p.min,
        maxLength: p.max > 0 ? p.max : null,
        requiredCharacterClasses: p.classes.map(function (c) {
          return c.id;
        }),
        minimumCharacterClasses:
          p.minClasses > 0 && p.classes.length >= p.minClasses ? p.minClasses : null,
        rejectCommonPasswords: p.common,
        rejectRepeatedCharacters: p.noRepeat,
        rejectSequences: p.noSequence,
        expires: p.expiry,
        expiryDays: p.expiry ? p.expiryDays : null,
        rejectBelowBreachRank: p.breach ? p.breachRank : null,
        enforcedBy: [
          "server side check of the value against a common password list",
          "server side check of the value against a breached password list",
          "argon2id or bcrypt with a per user salt"
        ],
        regex: regex
      };
    }

    function checklist(p) {
      var out = [];

      /* length */
      if (p.min >= 12) {
        out.push({
          tone: "ok",
          title: "Length",
          body:
            "At least " +
            p.min +
            " characters. That is past the point where an offline attack on a " +
            "fast hash gets interesting."
        });
      } else if (p.min >= 8) {
        out.push({
          tone: "warn",
          title: "Length",
          body:
            p.min +
            " characters is the bare minimum and still falls to a single GPU " +
            "in hours. Twelve is the floor worth holding."
        });
      } else {
        out.push({
          tone: "bad",
          title: "Length",
          body:
            p.min +
            " characters is too short to survive an offline attack, whatever " +
            "the character rules say."
        });
      }

      /* diversity */
      var count = p.minClasses > 0 && p.classes.length >= p.minClasses
        ? p.minClasses
        : p.classes.length;
      if (count >= 4) {
        out.push({
          tone: "ok",
          title: "Diversity",
          body:
            "Four kinds of character are required, so a single guess has to " +
            "satisfy several rules at once."
        });
      } else if (count === 3) {
        out.push({
          tone: "ok",
          title: "Diversity",
          body:
            "Three kinds of character. Enough, provided the length rule is " +
            "there as well."
        });
      } else if (count === 2) {
        out.push({
          tone: "warn",
          title: "Diversity",
          body:
            "Only two kinds of character. The rules are doing little work; " +
            "length and the password list do the real work."
        });
      } else {
        out.push({
          tone: "bad",
          title: "Diversity",
          body: "Almost nothing is required of the characters themselves."
        });
      }

      /* entropy */
      var pool = 0;
      p.classes.forEach(function (c) {
        pool += c.size;
      });
      var bits = p.min * (pool > 1 ? Math.log(pool) / Math.LN2 : 0);
      if (bits >= 72) {
        out.push({
          tone: "ok",
          title: "Entropy",
          body:
            "A random value of this length from this alphabet carries about " +
            TK.fmt(bits, 0) +
            " bits. That is a comfortable margin."
        });
      } else if (bits >= 56) {
        out.push({
          tone: "warn",
          title: "Entropy",
          body:
            "About " +
            TK.fmt(bits, 0) +
            " bits for a random value. Fine against online guessing, thin " +
            "against an offline attack."
        });
      } else {
        out.push({
          tone: "bad",
          title: "Entropy",
          body:
            "Only about " +
            TK.fmt(bits, 0) +
            " bits. A machine trying every combination gets through that in " +
            "a workable time."
        });
      }

      /* storage guidance */
      if (p.expiry && !p.breach) {
        out.push({
          tone: "bad",
          title: "Storage guidance",
          body:
            "Passwords expire but nothing screens them against the breach " +
            "lists. People will vary a leaked password and call it new."
        });
      } else if (p.expiry) {
        out.push({
          tone: "warn",
          title: "Storage guidance",
          body:
            "Breached passwords are screened, which is the useful half. Forced " +
            "expiry still pushes people towards small variations of the " +
            "password they already have."
        });
      } else if (!p.breach) {
        out.push({
          tone: "warn",
          title: "Storage guidance",
          body:
            "Nothing is screened against the breach lists, so a password from " +
            "a leak will be accepted. Turn that on before anything else."
        });
      } else {
        out.push({
          tone: "ok",
          title: "Storage guidance",
          body:
            "Breached passwords are screened, common passwords are rejected, " +
            "and there is no forced expiry. Store the result with Argon2id or " +
            "bcrypt and a per user salt."
        });
      }

      return out;
  }

    function paint() {
      var p = read();
      var regex = buildRegex(p);

      el.minLabel.textContent = String(p.min);
      el.maxLabel.textContent = p.max > 0 ? String(p.max) : "none";
      el.minclsLabel.textContent =
        p.minClasses > 0 && p.classes.length >= p.minClasses
          ? "any " + p.minClasses + " of them"
          : "all of them";
      el.expiryLabel.textContent = String(p.expiryDays);
      el.breachLabel.textContent = TK.fmt(p.breachRank);

      el.text.textContent = plainText(p);
      el.json.textContent = JSON.stringify(jsonPolicy(p, regex), null, 2);
      el.regex.textContent = regex;

      var list = checklist(p);
      el.check.innerHTML = list
        .map(function (c) {
          return (
            '<li data-tone="' +
            c.tone +
            '"><b>' +
            TK.esc(c.title) +
            ".</b> " +
            TK.esc(c.body) +
            "</li>"
          );
        })
        .join("");

      var bad = list.filter(function (c) {
        return c.tone === "bad";
      }).length;
      var warn = list.filter(function (c) {
        return c.tone === "warn";
      }).length;
      var ok = list.filter(function (c) {
        return c.tone === "ok";
      }).length;
      el.score.textContent = ok + " pass · " + warn + " warn · " + bad + " fail";
    }

    ["#ac-min", "#ac-max", "#ac-mincls", "#ac-expiry-days", "#ac-breach-rank"].forEach(
      function (sel) {
        root.querySelector(sel).addEventListener(
          "input",
          TK.debounce(paint, 120)
        );
      }
    );
    el.name.addEventListener("input", TK.debounce(paint, 200));

    root.addEventListener("change", function (e) {
      if (e.target && e.target.type === "checkbox") paint();
    });

    el.copyText.addEventListener("click", function () {
      TK.copyFrom(el.copyText, el.text.textContent);
    });
    el.copyJson.addEventListener("click", function () {
      TK.copyFrom(el.copyJson, el.json.textContent);
    });
    el.copyRegex.addEventListener("click", function () {
      TK.copyFrom(el.copyRegex, el.regex.textContent);
    });
    el.copyAll.addEventListener("click", function () {
      var text =
        "User-facing copy\n" +
        el.text.textContent +
        "\n\nPolicy (JSON)\n" +
        el.json.textContent +
        "\n\nRegular expression\n" +
        el.regex.textContent;
      TK.copyFrom(el.copyAll, text);
    });

    paint();
  }

  render.about =
    "<p><b>Three forms of one policy.</b> The copy is what a user reads on the " +
    "sign-up screen. The JSON is what you hand to the people who build the " +
    "form, so the rules are written down once. The regular expression is the " +
    "part that can be enforced with a pattern match.</p>" +
    "<p><b>What a regular expression can and cannot do.</b> A pattern can " +
    "check length, the character classes, runs of identical characters and " +
    "sequences like <code>abcd</code>. It cannot know that a password is in " +
    "the ten thousand commonest ones, or that it turned up in a breach. " +
    "Those checks need a list on the server, and the list should be the one " +
    "your users' passwords are actually in.</p>" +
    "<p><b>Length is the lever.</b> Every extra character multiplies the " +
    "work an attacker has to do, while each extra rule adds only a little. " +
    "The checklist scores the policy on length, diversity, the entropy of a " +
    "random value under it, and how it should be stored. Nothing is sent " +
    "anywhere; the page is a calculator, not a service.</p>";

  TK.mount("auth-check", render);
})();
