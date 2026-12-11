/* ==========================================================================
   DevstackIO Tools — Regex Tester
   Run a pattern against a subject, list every match with its groups, break
   the pattern down part by part and apply a replacement template.
   ========================================================================== */

(function () {
  "use strict";

  var FLAGS = ["g", "i", "m", "s", "u", "y"];

  var FLAG_TEXT = {
    g: "global: find every match, not just the first",
    i: "ignore case",
    m: "multiline: ^ and $ match at the end of each line",
    s: "dot all: . also matches a line break",
    u: "unicode: the pattern is read as a sequence of code points",
    y: "sticky: the match must start exactly where the last one ended"
  };

  var CLASS_NAMES = {
    d: "any digit, 0 to 9",
    D: "anything that is not a digit",
    w: "a word character: a letter, a digit or an underscore",
    W: "anything that is not a word character",
    s: "whitespace: space, tab, line break and friends",
    S: "anything that is not whitespace",
    b: "a word boundary, the edge between a word character and a non word one",
    B: "anything that is not a word boundary",
    n: "a line feed",
    r: "a carriage return",
    t: "a tab",
    v: "a vertical tab",
    f: "a form feed",
    0: "a null character",
    x: "a character written as two hex digits",
    u: "a character written as four hex digits",
    p: "a named unicode block or script, for example \\p{L}"
  };

  /* --------------------------------------------------------------- the parts */

  function findGroupEnd(pattern, open) {
    var depth = 0;
    var inClass = false;
    for (var i = open; i < pattern.length; i++) {
      var c = pattern[i];
      if (c === "\\") {
        i++;
        continue;
      }
      if (inClass) {
        if (c === "]") inClass = false;
        continue;
      }
      if (c === "[") {
        inClass = true;
        continue;
      }
      if (c === "(") depth++;
      else if (c === ")") {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  function classText(body) {
    var negated = body.charAt(0) === "^";
    var inner = negated ? body.slice(1) : body;
    var items = inner.split("");
    var parts = [];
    for (var i = 0; i < items.length; i++) {
      var c = items[i];
      if (c === "\\" && i + 1 < items.length) {
        i++;
        var e = items[i];
        parts.push("\\" + e + " (" + (CLASS_NAMES[e] || "an escape") + ")");
        continue;
      }
      if (c === "-" && i > 0 && i < items.length - 1) {
        parts.push("to " + items[i + 1]);
        i++;
        continue;
      }
      parts.push(c === " " ? "space" : c);
    }
    var name = negated ? "any character except " : "one of ";
    return name + (parts.join(", ") || "nothing");
  }

  /* Split a pattern into parts and explain each one. */
  function explain(pattern, depth, out, groups, counter) {
    depth = depth || 0;
    out = out || [];
    groups = groups || [];
    counter = counter || { n: 0 };
    var parts = out;
    var i = 0;
    var literal = "";

    function flush() {
      if (!literal) return;
      parts.push({
        kind: "literal",
        depth: depth,
        text: literal,
        note:
          literal.length === 1
            ? "the character " + JSON.stringify(literal)
            : "the text " + JSON.stringify(literal)
      });
      literal = "";
    }

    while (i < pattern.length) {
      var c = pattern[i];

      if (c === "(") {
        flush();
        var head = "";
        var j = i + 1;
        if (pattern[j] === "?") {
          if (pattern[j + 1] === ":") {
            head = "?:";
            j += 2;
          } else if (pattern[j + 1] === "=" || pattern[j + 1] === "!") {
            head = "?" + pattern[j + 1];
            j += 2;
          } else if (pattern[j + 1] === "<" && pattern[j + 2] !== "=" && pattern[j + 2] !== "!") {
            var close = pattern.indexOf(">", j + 2);
            if (close > 0) {
              head = "?<" + pattern.slice(j + 2, close) + ">";
              j = close + 1;
            }
          }
        }
        var end = findGroupEnd(pattern, i);
        var body = end < 0 ? pattern.slice(i + 1) : pattern.slice(i + 1, end);
        var note;
        if (head === "?:") {
          note = "a group that is not captured, used to group the alternatives";
        } else if (head === "?=") {
          note = "a look ahead: the text has to match, but it is not consumed";
        } else if (head === "?!") {
          note = "a negative look ahead: the text must not match";
        } else if (head.indexOf("?<") === 0 && head.length > 3) {
          counter.n++;
          var name = head.slice(2, head.length - 1);
          groups.push({ index: counter.n, name: name });
          note = "a named group, captured as group " + counter.n + " and as " + name;
        } else {
          counter.n++;
          groups.push({ index: counter.n, name: null });
          note = "a capturing group, captured as group " + counter.n;
        }
        parts.push({
          kind: "group",
          depth: depth,
          text: pattern.slice(i, end < 0 ? pattern.length : end + 1),
          note: note
        });
        if (body) explain(body, depth + 1, parts, groups, counter);
        i = end < 0 ? pattern.length : end + 1;
        continue;
      }

      if (c === "[") {
        flush();
        var close2 = pattern.indexOf("]", i + 1);
        if (close2 < 0) {
          literal += c;
          i++;
          continue;
        }
        var bodyText = pattern.slice(i + 1, close2);
        parts.push({
          kind: "class",
          depth: depth,
          text: pattern.slice(i, close2 + 1),
          note: "a character class: " + classText(bodyText)
        });
        i = close2 + 1;
        continue;
      }

      if (c === "\\") {
        flush();
        var next = pattern[i + 1];
        if (next === undefined) {
          parts.push({ kind: "escape", depth: depth, text: "\\", note: "a trailing backslash, which is an error" });
          i++;
          continue;
        }
        if (/[1-9]/.test(next)) {
          var back = "";
          var k = i + 1;
          while (k < pattern.length && /[0-9]/.test(pattern[k])) {
            back += pattern[k];
            k++;
          }
          parts.push({
            kind: "escape",
            depth: depth,
            text: "\\" + back,
            note: "a back reference: the same text as group " + back
          });
          i = k;
          continue;
        }
        if (next === "k" && pattern[i + 2] === "<") {
          var gt = pattern.indexOf(">", i + 3);
          var gname = gt > 0 ? pattern.slice(i + 3, gt) : "";
          parts.push({
            kind: "escape",
            depth: depth,
            text: pattern.slice(i, gt > 0 ? gt + 1 : pattern.length),
            note: "a back reference to the named group " + gname
          });
          i = gt > 0 ? gt + 1 : pattern.length;
          continue;
        }
        parts.push({
          kind: "escape",
          depth: depth,
          text: "\\" + next,
          note: CLASS_NAMES[next] ? "an escape for " + CLASS_NAMES[next] : "the escape \\" + next
        });
        i += 2;
        continue;
      }

      if (c === "^" || c === "$") {
        flush();
        parts.push({
          kind: "anchor",
          depth: depth,
          text: c,
          note:
            c === "^"
              ? "an anchor: the start of the text, or of a line when the m flag is on"
              : "an anchor: the end of the text, or of a line when the m flag is on"
        });
        i++;
        continue;
      }

      if (c === ".") {
        flush();
        parts.push({
          kind: "class",
          depth: depth,
          text: ".",
          note: "any single character except a line break, unless the s flag is on"
        });
        i++;
        continue;
      }

      if (c === "|") {
        flush();
        parts.push({
          kind: "operator",
          depth: depth,
          text: "|",
          note: "an alternative: match the left side or the right side"
        });
        i++;
        continue;
      }

      if (c === "*" || c === "+" || c === "?") {
        flush();
        var what =
          c === "*"
            ? "zero or more times"
            : c === "+"
            ? "one or more times"
            : "zero or one time, so it is optional";
        var lazy = pattern[i + 1] === "?";
        parts.push({
          kind: "quantifier",
          depth: depth,
          text: c + (lazy ? "?" : ""),
          note: "a quantifier: the previous part repeats " + what + (lazy ? ", as few times as possible" : "")
        });
        i += lazy ? 2 : 1;
        continue;
      }

      if (c === "{") {
        var brace = pattern.indexOf("}", i);
        if (brace > 0 && /^\{\d+(,\d*)?\}$/.test(pattern.slice(i, brace + 1))) {
          flush();
          var inner = pattern.slice(i + 1, brace);
          var count =
            inner.indexOf(",") < 0
              ? inner + " time" + (inner === "1" ? "" : "s")
              : inner === ","
              ? "any number of times"
              : "between " + inner.split(",")[0] + " and " + inner.split(",")[1] + " times";
          parts.push({
            kind: "quantifier",
            depth: depth,
            text: pattern.slice(i, brace + 1),
            note: "a quantifier: the previous part repeats " + count
          });
          i = brace + 1;
          continue;
        }
      }

      literal += c;
      i++;
    }
    flush();
    return { parts: parts, groups: groups, count: counter.n };
  }

  /* ------------------------------------------------------------- the matcher */

  function runMatches(re, subject, flags) {
    var out = [];
    var m;
    if (flags.indexOf("g") >= 0) {
      re.lastIndex = 0;
      while ((m = re.exec(subject)) !== null) {
        out.push({
          index: m.index,
          text: m[0],
          groups: m.slice(1),
          named: m.groups ? m.groups : null
        });
        if (m[0].length === 0) re.lastIndex++;
      }
    } else if (flags.indexOf("y") >= 0) {
      for (var pos = 0; pos <= subject.length; pos++) {
        re.lastIndex = pos;
        m = re.exec(subject);
        if (m) {
          out.push({
            index: m.index,
            text: m[0],
            groups: m.slice(1),
            named: m.groups ? m.groups : null
          });
          if (m[0].length === 0) pos++;
        }
      }
    } else {
      m = re.exec(subject);
      if (m) {
        out.push({
          index: m.index,
          text: m[0],
          groups: m.slice(1),
          named: m.groups ? m.groups : null
        });
      }
    }
    return out;
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Pattern</b><span id="rx-state" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="rx-pattern"><span>regular expression</span></label>' +
      '<input class="inp" id="rx-pattern" type="text" value="(\\w+)@(\\w+)\\.(\\w+)" spellcheck="false" ' +
      'autocomplete="off" placeholder="(\\w+)@(\\w+)">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>flags</span></div>' +
      '<div class="chips" id="rx-flags">' +
      FLAGS.map(function (f) {
        return (
          '<label class="chip" for="rx-flag-' + f + '"><input type="checkbox" id="rx-flag-' + f +
          '" data-flag="' + f + '"' + (f === "g" ? " checked" : "") + "> " + f + "</label>"
        );
      }).join("") +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="rx-subject"><span>subject</span><b id="rx-len">0 chars</b></label>' +
      '<textarea class="tinp" id="rx-subject" spellcheck="false" ' +
      'placeholder="text to search">mail me at ada@example.com or grace@example.org</textarea>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="rx-replace"><span>replacement template</span></label>' +
      '<input class="inp" id="rx-replace" type="text" value="$1 at $2.$3" spellcheck="false" ' +
      'autocomplete="off" placeholder="$1 at $2.$3">' +
      '<p class="hint">Use $1 for a group, $&amp; for the whole match, $` for the text before it ' +
      "and $' for the text after it.</p>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Matches</b><span id="rx-count" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div id="rx-error"></div>' +
      '<div class="tbl-wrap" id="rx-table-wrap"><table class="tbl tbl--tight" id="rx-table">' +
      "<thead><tr><th>#</th><th>index</th><th>length</th><th>match</th></tr></thead>" +
      '<tbody id="rx-rows"></tbody></table></div>' +
      '<div id="rx-groups-pane" style="margin-top:14px"></div>' +
      "</div>" +
      '<div class="pane-h"><b>Replacement</b><button class="copy" type="button" id="rx-copy-out">copy</button></div>' +
      '<div class="pane-b"><div class="out" id="rx-out">—</div></div>' +
      '<div class="pane-h"><b>Pattern breakdown</b></div>' +
      '<div class="pane-b"><ul class="fb" id="rx-parts"></ul></div>' +
      "</div>" +
      "</div>";

    var el = {
      pattern: root.querySelector("#rx-pattern"),
      flags: root.querySelector("#rx-flags"),
      subject: root.querySelector("#rx-subject"),
      replace: root.querySelector("#rx-replace"),
      state: root.querySelector("#rx-state"),
      len: root.querySelector("#rx-len"),
      count: root.querySelector("#rx-count"),
      error: root.querySelector("#rx-error"),
      rows: root.querySelector("#rx-rows"),
      groups: root.querySelector("#rx-groups-pane"),
      out: root.querySelector("#rx-out"),
      parts: root.querySelector("#rx-parts")
    };

    function flagString() {
      var out = "";
      for (var i = 0; i < FLAGS.length; i++) {
        var box = root.querySelector("#rx-flag-" + FLAGS[i]);
        if (box && box.checked) out += FLAGS[i];
      }
      return out;
    }

    /* Find where the pattern stops compiling, so an error can point at a spot. */
    function errorPosition(pattern, flags) {
      var lo = 0;
      var hi = pattern.length;
      while (lo < hi) {
        var mid = Math.ceil((lo + hi) / 2);
        var ok = true;
        try {
          new RegExp(pattern.slice(0, mid), flags);
        } catch (e) {
          ok = false;
        }
        if (ok) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    }

    function paint() {
      var pattern = el.pattern.value;
      var subject = el.subject.value;
      var flags = flagString();
      el.len.textContent = subject.length + " chars";
      el.state.textContent = "/" + pattern + "/" + flags;

      var re;
      try {
        re = new RegExp(pattern, flags);
      } catch (err) {
        el.error.innerHTML =
          '<div class="callout" data-tone="bad"><b>That pattern does not compile.</b><br>' +
          escapeHtml(err && err.message ? err.message : String(err)) +
          "<br>near character " + errorPosition(pattern, flags) + " of the pattern.</div>";
        el.rows.innerHTML = "";
        el.count.textContent = "pattern error";
        el.out.textContent = "—";
        el.parts.innerHTML = "";
        el.groups.innerHTML = "";
        return;
      }

      el.error.innerHTML = "";
      var matches = runMatches(re, subject, flags);
      el.count.textContent = matches.length + (matches.length === 1 ? " match" : " matches");

      var info = explain(pattern);

      /* the matches table */
      var body = matches
        .map(function (m, i) {
          return (
            "<tr><td>" + (i + 1) + "</td><td>" + m.index + "</td><td>" + m.text.length +
            "</td><td>" + escapeHtml(m.text) + "</td></tr>"
          );
        })
        .join("");
      el.rows.innerHTML = body || '<tr><td colspan="4">no matches</td></tr>';

      /* the group values, one row per match */
      if (info.count > 0) {
        var groupHead = "<tr><th>#</th>";
        for (var g = 1; g <= info.count; g++) {
          var gname = null;
          for (var gi = 0; gi < info.groups.length; gi++) {
            if (info.groups[gi].index === g && info.groups[gi].name) gname = info.groups[gi].name;
          }
          groupHead += "<th>group " + g + (gname ? " (" + gname + ")" : "") + "</th>";
        }
        groupHead += "</tr>";
        var groupBody = matches
          .map(function (m, i) {
            var row = "<tr><td>" + (i + 1) + "</td>";
            for (var g2 = 1; g2 <= info.count; g2++) {
              row += "<td>" + escapeHtml(m.groups[g2 - 1] === undefined ? "—" : m.groups[g2 - 1]) + "</td>";
            }
            return row + "</tr>";
          })
          .join("");
        el.groups.innerHTML =
          '<div class="lbl"><span>capture groups</span></div>' +
          '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead>' + groupHead +
          "</thead><tbody>" + (groupBody || "<tr><td>no matches</td></tr>") + "</tbody></table></div>";
      } else {
        el.groups.innerHTML = '<p class="hint">This pattern has no capture groups.</p>';
      }

      /* the replacement */
      try {
        var replaced = subject.replace(new RegExp(pattern, flags), el.replace.value);
        el.out.textContent = replaced;
      } catch (e2) {
        el.out.textContent = "The replacement could not be applied.";
      }

      /* the breakdown */
      var kinds = {
        literal: "",
        class: "",
        quantifier: "",
        group: "",
        anchor: "",
        escape: "",
        operator: ""
      };
      el.parts.innerHTML = info.parts
        .map(function (p) {
          var tone = kinds[p.kind] === undefined ? "" : kinds[p.kind];
          var pad = p.depth ? "padding-left:" + (p.depth * 18) + "px;" : "";
          return (
            '<li data-tone="' + tone + '" style="' + pad + '"><b class="mono">' +
            escapeHtml(p.text) + "</b> " +
            '<span class="dim">' + escapeHtml(p.note) + "</span></li>"
          );
        })
        .join("");
      if (!info.parts.length) {
        el.parts.innerHTML = '<li data-tone="ok">The pattern is empty.</li>';
      }
    }

    var update = TK.debounce(paint, 90);
    el.pattern.addEventListener("input", update);
    el.subject.addEventListener("input", update);
    el.replace.addEventListener("input", update);
    el.flags.addEventListener("change", paint);

    root.querySelector("#rx-copy-out").addEventListener("click", function () {
      TK.copyFrom(this, el.out.textContent);
    });

    paint();
  }

  render.about =
    "<p><b>How a pattern is read.</b> A regular expression is a small program " +
    "for a finite automaton. The engine walks the subject from left to right " +
    "and at every position tries the pattern; a quantifier such as a star " +
    "makes the engine backtrack and try a shorter match when the rest of the " +
    "pattern fails. That backtracking is why a pattern with two stars over the " +
    "same text can be slow.</p>" +
    "<p><b>Groups.</b> Parentheses capture part of a match. Group zero is the " +
    "whole match, the first pair of parentheses is group one, and a name " +
    "written as <code>(?&lt;name&gt;...)</code> gives a group a second label. " +
    "A group written as <code>(?:...)</code> only groups, it does not capture. " +
    "In the replacement template <code>$1</code> is the first group and " +
    "<code>$&amp;</code> is the whole match.</p>" +
    "<p><b>Flags.</b> The <code>g</code> flag finds every match instead of " +
    "the first, <code>i</code> ignores case, <code>m</code> lets the anchors " +
    "match at the end of every line, <code>s</code> lets the dot cross a line " +
    "break, <code>u</code> reads the pattern as unicode code points and " +
    "<code>y</code> pins each match to the spot where the last one finished. " +
    "A pattern that does not compile is reported with the browser's own " +
    "message and the character where the reading stopped.</p>" +
    "<p><b>Privacy.</b> The subject never leaves this tab.</p>";

  TK.mount("regex", render);
})();
