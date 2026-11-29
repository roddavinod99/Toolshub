/* ==========================================================================
   Devstackio Tools — Random Team Maker
   Split a list of names into random teams of a chosen size. Uses
   cryptographic randomness for fair, unbiased team assignments.
   Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  /* -------------------------------------------------------------- crypto */

  function randomU32() {
    var a = new Uint32Array(1);
    window.crypto.getRandomValues(a);
    return a[0];
  }

  function escText(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /* Fisher-Yates shuffle using crypto-grade randomness */
  function shuffle(arr) {
    var result = arr.slice();
    for (var i = result.length - 1; i > 0; i--) {
      var j = randomU32() % (i + 1);
      var tmp = result[i];
      result[i] = result[j];
      result[j] = tmp;
    }
    return result;
  }

  /* -------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Names</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="rt-names"><span>names (one per line)</span></label>' +
      '<textarea class="tinp" id="rt-names" rows="10" spellcheck="false" ' +
      'placeholder="Alice\nBob\nCharlie\nDiana">' +
      '</textarea>' +
      '<p class="hint">Enter one name per line. Empty lines are ignored.</p>' +
      '</div>' +

      '<div class="field">' +
      '<label class="lbl" for="rt-team-size"><span>team size</span></label>' +
      '<input class="inp" id="rt-team-size" type="number" min="1" max="50" step="1" value="2">' +
      '<p class="hint">Number of people per team. Leftover names form a smaller final team.</p>' +
      '</div>' +

      '<div class="btn-row" style="margin-top:14px">' +
      '<button class="btn btn--primary" type="button" id="rt-shuffle">shuffle teams</button>' +
      '</div>' +

      '</div>' +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Teams</b><span id="rt-stat" class="dat">—</span></div>' +
      '<div class="pane-b">' +

      '<div id="rt-teams"></div>' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="rt-stat-names">0</b><span>names</span></div>' +
      '<div class="stat"><b id="rt-stat-teams">0</b><span>teams</span></div>' +
      '<div class="stat"><b id="rt-stat-size">0</b><span>avg size</span></div>' +
      '</div>' +

      '<div class="note">Teams are shuffled using cryptographic randomness. Click shuffle teams to re-randomise.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="rt-copy">copy teams</button>' +
      '</div>' +

      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      names: root.querySelector("#rt-names"),
      teamSize: root.querySelector("#rt-team-size"),
      teams: root.querySelector("#rt-teams"),
      stat: root.querySelector("#rt-stat"),
      statNames: root.querySelector("#rt-stat-names"),
      statTeams: root.querySelector("#rt-stat-teams"),
      statSize: root.querySelector("#rt-stat-size"),
      shuffle: root.querySelector("#rt-shuffle"),
      copy: root.querySelector("#rt-copy")
    };

    /* ------------------------------------------------------------- state */

    var state = {
      names: [],
      teamSize: 2,
      teams: []
    };

    function parseNames(text) {
      return String(text)
        .split("\n")
        .map(function (s) { return s.trim(); })
        .filter(function (s) { return s.length > 0; });
    }

    function makeTeams(names, teamSize) {
      var shuffled = shuffle(names);
      var teams = [];
      for (var i = 0; i < shuffled.length; i += teamSize) {
        teams.push(shuffled.slice(i, i + teamSize));
      }
      return teams;
    }

    function renderTeams() {
      var html = "";
      state.teams.forEach(function (team, index) {
        var letter = String.fromCharCode(65 + index);
        html +=
          '<div class="field" id="rt-team-' + index + '" style="margin-top:14px">' +
          '<div class="lbl"><span>team ' + letter + ' (' + team.length + ')</span></div>' +
          '<div style="margin-left:16px">' +
          team.map(function (name) {
            return '<div style="margin:4px 0;padding:8px;background:var(--panel);border-radius:var(--radius);border:1px solid var(--rule);">' +
                   escText(name) + '</div>';
          }).join("") +
          '</div>' +
          '</div>';
      });
      el.teams.innerHTML = html;

      var totalNames = state.names.length;
      var numTeams = state.teams.length;
      var avgSize = numTeams > 0 ? Math.round(totalNames / numTeams * 10) / 10 : 0;

      el.statNames.textContent = totalNames;
      el.statTeams.textContent = numTeams;
      el.statSize.textContent = avgSize;
      el.stat.textContent = numTeams + " teams";
    }

    /* ------------------------------------------------------------- events */

    el.names.addEventListener("input", function () {
      state.names = parseNames(el.names.value);
      state.teams = makeTeams(state.names, state.teamSize);
      renderTeams();
    });

    el.teamSize.addEventListener("input", function () {
      state.teamSize = Number(el.teamSize.value) || 1;
      if (state.teamSize < 1) state.teamSize = 1;
      state.teams = makeTeams(state.names, state.teamSize);
      renderTeams();
    });

    el.shuffle.addEventListener("click", function () {
      state.teams = makeTeams(state.names, state.teamSize);
      renderTeams();
    });

    el.copy.addEventListener("click", function () {
      if (state.teams.length === 0) {
        TK.toast("No teams to copy");
        return;
      }
      var lines = ["Random Teams", "==========", ""];
      state.teams.forEach(function (team, index) {
        var letter = String.fromCharCode(65 + index);
        lines.push("Team " + letter + ":");
        team.forEach(function (name) {
          lines.push("  - " + name);
        });
        lines.push("");
      });
      TK.copyFrom(el.copy, lines.join("\n"));
    });

    /* Initialise */
    state.names = parseNames(el.names.value);
    state.teams = makeTeams(state.names, state.teamSize);
    renderTeams();
  }

  render.about =
    "<p><b>What it does.</b> Paste a list of names, choose a team size, and "
    + "the tool splits them into random teams using cryptographic randomness "
    + "for fair, unbiased assignments.</p>"
    + "<p><b>How it works.</b> Names are shuffled using the Fisher-Yates "
    + "algorithm with crypto-grade randomness from the browser, then dealt "
    + "into teams of the requested size. Any remainder forms a smaller final "
    + "team.</p>"
    + "<p><b>Privacy.</b> The shuffling happens entirely in this tab. Nothing "
    + "is uploaded or stored.</p>";

  TK.mount("random-team", render);
})();
