/* ==========================================================================
   Regex Debugger — Tool
   Enhanced regex tester with step-by-step explanation, capture groups, and common patterns.
   ========================================================================== */

(function () {
  "use strict";

  // Tokenize regex into explainable parts
  function explainRegex(pattern, flags) {
    var parts = [];
    var i = 0;
    var len = pattern.length;
    var inCharClass = false;
    var inGroup = false;
    var groupDepth = 0;

    function addPart(type, text, explanation) {
      parts.push({ type: type, text: text, explanation: explanation });
    }

    while (i < len) {
      var ch = pattern[i];

      if (ch === '\\' && i + 1 < len) {
        var next = pattern[i + 1];
        var escapeMap = {
          'd': '\\d - Digit (0-9)',
          'D': '\\D - Non-digit',
          'w': '\\w - Word character (a-z, A-Z, 0-9, _)',
          'W': '\\W - Non-word character',
          's': '\\s - Whitespace (space, tab, newline)',
          'S': '\\S - Non-whitespace',
          'b': '\\b - Word boundary',
          'B': '\\B - Non-word boundary',
          't': '\\t - Tab',
          'n': '\\n - Newline',
          'r': '\\r - Carriage return',
          'f': '\\f - Form feed',
          'v': '\\v - Vertical tab',
          '0': '\\0 - Null character',
          'x': '\\xNN - Hex character (2 digits)',
          'u': '\\uNNNN - Unicode character (4 hex digits)',
          'c': '\\cX - Control character',
          '.': '\\. - Literal dot',
          '*': '\\* - Literal asterisk',
          '+': '\\+ - Literal plus',
          '?': '\\? - Literal question mark',
          '^': '\\^ - Literal caret',
          '$': '\\$ - Literal dollar',
          '(': '\\( - Literal parenthesis',
          ')': '\\) - Literal parenthesis',
          '[': '\\[ - Literal bracket',
          ']': '\\] - Literal bracket',
          '{': '\\{ - Literal brace',
          '}': '\\} - Literal brace',
          '|': '\\| - Literal pipe',
          '/': '\\/ - Literal slash'
        };
        var exp = escapeMap[next] || ('\\' + next + ' - Escaped ' + next);
        addPart('escape', '\\' + next, exp);
        i += 2;
      } else if (ch === '[' && !inCharClass) {
        inCharClass = true;
        var end = pattern.indexOf(']', i + 1);
        if (end === -1) end = len - 1;
        var content = pattern.slice(i + 1, end);
        var negated = content.startsWith('^');
        var displayContent = negated ? content.slice(1) : content;
        addPart('charset', pattern.slice(i, end + 1),
          (negated ? 'NOT ' : '') + 'Character class: [' + displayContent + ']');
        i = end + 1;
        inCharClass = false;
      } else if (ch === '(' && !inCharClass) {
        if (i + 1 < len && pattern[i + 1] === '?') {
          // Special groups
          var groupType = pattern[i + 2];
          if (groupType === ':') {
            addPart('group', '(?:', 'Non-capturing group');
            i += 3;
            groupDepth++;
          } else if (groupType === '=') {
            addPart('group', '(?=', 'Positive lookahead');
            i += 3;
            groupDepth++;
          } else if (groupType === '!') {
            addPart('group', '(?!', 'Negative lookahead');
            i += 3;
            groupDepth++;
          } else if (groupType === '<') {
            var nextChar = pattern[i + 3];
            if (nextChar === '=') {
              addPart('group', '(?<=', 'Positive lookbehind');
              i += 4;
              groupDepth++;
            } else if (nextChar === '!') {
              addPart('group', '(?<!', 'Negative lookbehind');
              i += 4;
              groupDepth++;
            } else {
              addPart('group', '(' + pattern[i + 1] + pattern[i + 2], 'Group');
              i += 3;
              groupDepth++;
            }
          } else {
            addPart('group', '(' + pattern[i + 1], 'Group');
            i += 2;
            groupDepth++;
          }
        } else {
          groupDepth++;
          addPart('group', '(', 'Capturing group #' + groupDepth);
          i++;
        }
      } else if (ch === ')' && !inCharClass) {
        addPart('group', ')', 'End of group');
        groupDepth = Math.max(0, groupDepth - 1);
        i++;
      } else if (ch === '|' && !inCharClass) {
        addPart('operator', '|', 'Alternation (OR)');
        i++;
      } else if ('*+?'.indexOf(ch) !== -1 && !inCharClass) {
        var quantMap = {
          '*': 'Zero or more (greedy)',
          '+': 'One or more (greedy)',
          '?': 'Zero or one (greedy)'
        };
        var lazy = (i + 1 < len && pattern[i + 1] === '?');
        if (lazy) {
          addPart('quantifier', ch + '?', quantMap[ch].replace('greedy', 'lazy (non-greedy)'));
          i += 2;
        } else {
          addPart('quantifier', ch, quantMap[ch]);
          i++;
        }
      } else if (ch === '{' && !inCharClass) {
        var end = pattern.indexOf('}', i + 1);
        if (end !== -1) {
          var content = pattern.slice(i + 1, end);
          var lazy = (end + 1 < len && pattern[end + 1] === '?');
          var text = pattern.slice(i, end + (lazy ? 1 : 0) + 1);
          var exp = '{' + content + '} - ' + (content.includes(',') ? 'Range quantifier' : 'Exact quantifier');
          if (lazy) exp += ' (lazy)';
          addPart('quantifier', text, exp);
          i = end + (lazy ? 2 : 1);
        } else {
          addPart('literal', ch, 'Literal {');
          i++;
        }
      } else if (ch === '^' && !inCharClass) {
        addPart('anchor', '^', 'Start of string (or line with multiline flag)');
        i++;
      } else if (ch === '$' && !inCharClass) {
        addPart('anchor', '$', 'End of string (or line with multiline flag)');
        i++;
      } else if (ch === '.' && !inCharClass) {
        addPart('wildcard', '.', 'Any character except newline');
        i++;
      } else {
        addPart('literal', ch, 'Literal character: ' + ch);
        i++;
      }
    }
    return parts;
  }

  function testRegex(pattern, flags, testString) {
    try {
      var regex = new RegExp(pattern, flags);
      var matches = [];
      var match;
      var global = flags.includes('g');
      var lastIndex = 0;

      while ((match = regex.exec(testString)) !== null) {
        var matchObj = {
          full: match[0],
          index: match.index,
          groups: match.slice(1),
          namedGroups: match.groups || {}
        };
        matches.push(matchObj);

        if (!global) break;
        if (match[0].length === 0) {
          regex.lastIndex++;
        }
      }

      return { success: true, matches: matches, regex: regex };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  function esc(str) {
    if (window.TK && typeof window.TK.esc === "function") return window.TK.esc(str);
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightMatches(text, matches) {
    if (!matches.length) return esc(text);

    var result = '';
    var lastIndex = 0;

    matches.forEach(function (m) {
      result += esc(text.slice(lastIndex, m.index));
      result += '<mark>' + esc(m.full) + '</mark>';
      lastIndex = m.index + m.full.length;
    });
    result += esc(text.slice(lastIndex));

    return result;
  }

  function render(root, tool) {
    var html = (
      '<div class="wb">' +
        '<div class="pane">' +
          '<div class="field">' +
            '<label class="lbl" for="regex-pattern">Pattern</label>' +
            '<input class="inp" type="text" id="regex-pattern" placeholder="Enter regex pattern (e.g. \\d{3}-\\d{2}-\\d{4})" aria-label="Regex pattern">' +
          '</div>' +
          '<div class="field">' +
            '<label class="lbl">Flags</label>' +
            '<div class="seg" id="regex-flags">' +
              '<button class="seg-btn" data-flag="g" aria-pressed="false">g (global)</button>' +
              '<button class="seg-btn" data-flag="i" aria-pressed="false">i (ignore case)</button>' +
              '<button class="seg-btn" data-flag="m" aria-pressed="false">m (multiline)</button>' +
              '<button class="seg-btn" data-flag="s" aria-pressed="false">s (dotAll)</button>' +
              '<button class="seg-btn" data-flag="u" aria-pressed="false">u (unicode)</button>' +
              '<button class="seg-btn" data-flag="y" aria-pressed="false">y (sticky)</button>' +
            '</div>' +
          '</div>' +
          '<div class="field">' +
            '<label class="lbl" for="regex-test">Test String</label>' +
            '<textarea class="tinp" id="regex-test" rows="6" placeholder="Enter text to test against..." aria-label="Test string"></textarea>' +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn--primary" id="regex-run">Test</button>' +
            '<button class="btn" id="regex-copy-result" disabled>Copy result</button>' +
            '<button class="btn" id="regex-clear">Clear</button>' +
          '</div>' +
          '<div class="hint" id="regex-status"></div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Results</b></div>' +
          '<div class="pane-b">' +
            '<div class="out" id="regex-output"></div>' +
          '</div>' +
        '</div>' +
        '<div class="pane">' +
          '<div class="pane-h"><b>Pattern Explanation</b></div>' +
          '<div class="pane-b" id="regex-explanation"></div>' +
        '</div>' +
      '</div>'
    );
    root.innerHTML = html;

    var patternInput = document.getElementById("regex-pattern");
    var testInput = document.getElementById("regex-test");
    var runBtn = document.getElementById("regex-run");
    var clearBtn = document.getElementById("regex-clear");
    var status = document.getElementById("regex-status");
    var output = document.getElementById("regex-output");
    var explanation = document.getElementById("regex-explanation");
    var flagBtns = document.querySelectorAll("#regex-flags .seg-btn");

    var currentFlags = '';

    function getFlags() {
      return currentFlags;
    }

    flagBtns.forEach(function (btn) {
      btn.onclick = function () {
        var flag = btn.dataset.flag;
        if (btn.getAttribute('aria-pressed') === 'true') {
          btn.setAttribute('aria-pressed', 'false');
          currentFlags = currentFlags.replace(flag, '');
        } else {
          btn.setAttribute('aria-pressed', 'true');
          currentFlags += flag;
        }
      };
    });

    function doRun() {
      var pattern = patternInput.value;
      var flags = getFlags();
      var testString = testInput.value;

      if (!pattern) {
        status.textContent = "Please enter a pattern";
        return;
      }

      var explanationParts = explainRegex(pattern, flags);
      var testResult = testRegex(pattern, flags, testString);

      // Render explanation
      var expHtml = explanationParts.map(function (part) {
        var cls = 'exp-' + part.type;
        return (
          '<div class="exp-part ' + cls + '">' +
            '<span class="exp-token">' + esc(part.text) + '</span>' +
            '<span class="exp-desc">' + esc(part.explanation) + '</span>' +
          '</div>'
        );
      }).join('');
      explanation.innerHTML = expHtml || '<div class="hint">No pattern entered</div>';

      // Render matches
      if (!testResult.success) {
        output.innerHTML = '<div class="result bad"><span class="icon">✗</span><span class="details">Error: ' + esc(testResult.error) + '</span></div>';
        status.textContent = "Error: " + testResult.error;
        return;
      }

      if (!testString) {
        output.innerHTML = '<div class="hint">Enter a test string to see matches</div>';
        status.textContent = "No test string";
        return;
      }

      var matches = testResult.matches;
      if (matches.length === 0) {
        output.innerHTML = '<div class="result bad"><span class="icon">✗</span><span class="details">No matches found</span></div>';
        status.textContent = "No matches";
        return;
      }

      // Highlight matches in test string
      var highlighted = highlightMatches(testString, matches);

      var matchHtml = matches.map(function (m, idx) {
        var groupsHtml = m.groups.length > 0
          ? '<div class="match-groups"><b>Groups:</b> ' + m.groups.map(function (g, i) {
              return '<code>$' + (i + 1) + '</code> = ' + esc(JSON.stringify(g));
            }).join(', ') + '</div>'
          : '';
        var namedGroupsHtml = Object.keys(m.namedGroups).length > 0
          ? '<div class="match-groups"><b>Named Groups:</b> ' + Object.entries(m.namedGroups).map(function (e) {
              return '<code>' + esc(e[0]) + '</code> = ' + esc(JSON.stringify(e[1]));
            }).join(', ') + '</div>'
          : '';

        return (
          '<div class="match-result">' +
            '<div class="match-header"><span class="match-idx">Match ' + (idx + 1) + '</span> at index ' + m.index + '</div>' +
            '<div class="match-full"><b>Match:</b> <code>' + esc(m.full) + '</code></div>' +
            groupsHtml + namedGroupsHtml +
          '</div>'
        );
      }).join('');

      output.innerHTML = '<div class="match-highlight"><b>Highlighted:</b><br>' + highlighted + '</div><hr>' + matchHtml;
      status.textContent = matches.length + ' match(es) found';
      var copyResultBtn = document.getElementById("regex-copy-result");
      copyResultBtn.disabled = false;
      copyResultBtn.onclick = function () {
        var text = output.innerText;
        navigator.clipboard.writeText(text);
        TK.toast("Copied results!");
      };
    }

    function doClear() {
      patternInput.value = '';
      testInput.value = '';
      currentFlags = '';
      flagBtns.forEach(function (btn) { btn.setAttribute('aria-pressed', 'false'); });
      output.innerHTML = '';
      explanation.innerHTML = '';
      status.textContent = '';
      var copyResultBtn = document.getElementById("regex-copy-result");
      copyResultBtn.disabled = true;
    }

    runBtn.onclick = doRun;
    clearBtn.onclick = doClear;

    patternInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        doRun();
      }
    });
  }

  render.about =
    "<p><b>Features:</b> Test regex patterns with real-time matching, capture group extraction, and detailed pattern explanation.</p>" +
    "<p><b>Flags:</b> <code>g</code> global, <code>i</code> case-insensitive, <code>m</code> multiline (^/$ match lines), <code>s</code> dotAll (. matches newline), <code>u</code> unicode, <code>y</code> sticky.</p>" +
    "<p><b>Explanation:</b> Each part of your pattern is broken down with plain-English descriptions: quantifiers, character classes, anchors, groups, lookaheads/lookbehinds, and escapes.</p>" +
    "<p><b>Capture groups:</b> Numbered groups (<code>$1</code>, <code>$2</code>, ...) and named groups (<code>(?<name>...)</code>) are displayed separately.</p>" +
    "<p><b>Highlighting:</b> Matches are highlighted in the test string for visual verification.</p>" +
    "<p><b>Common patterns (click to insert):</b></p>" +
    "<ul>" +
    "<li>Email: <code>[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}</code></li>" +
    "<li>URL: <code>https?://[\\w.-]+\\.[a-zA-Z]{2,}(?:/[\\w.-]*)*</code></li>" +
    "<li>IPv4: <code>\\b(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(?:\\.(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)){3}\\b</code></li>" +
    "<li>Date (YYYY-MM-DD): <code>\\d{4}-\\d{2}-\\d{2}</code></li>" +
    "<li>Credit card: <code>\\b\\d{4}[- ]?\\d{4}[- ]?\\d{4}[- ]?\\d{4}\\b</code></li>" +
    "<li>UUID: <code>[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}</code></li>" +
    "</ul>" +
    "<p><b>Offline.</b> All processing runs in your browser. No data is sent anywhere.</p>";

  if (window.TK) {
    TK.mount("regex-debugger", render);
  }
})();