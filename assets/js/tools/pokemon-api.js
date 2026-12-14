/* ==========================================================================
   DevstackIO Tools — Pokédex Lookup
   Pokémon data by name or Pokédex number. The data comes from
   /api/pokemon on this site's own server, which calls the PokéAPI.
   ========================================================================== */

(function () {
  "use strict";

  var API_BASE = (document.body.getAttribute("data-root") || "") + "api";

  var EXAMPLES = ["pikachu", "charizard", "bulbasaur", "mewtwo", "eevee"];

  var STAT_LABELS = {
    hp: "HP",
    attack: "Attack",
    defense: "Defense",
    "special-attack": "Special attack",
    "special-defense": "Special defence",
    speed: "Speed"
  };

  function titleCase(name) {
    return String(name)
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  /* The API reports height in decimetres and weight in hectograms, so the
     numbers are ten times larger than the metres and kilograms a reader
     expects. They are converted here rather than shown raw. */
  function metres(decimetres) {
    if (!isFinite(decimetres)) return "—";
    return (decimetres / 10).toFixed(1) + " m";
  }

  function kilograms(hectograms) {
    if (!isFinite(hectograms)) return "—";
    return (hectograms / 10).toFixed(1) + " kg";
  }

  function render(root) {
    var state = {
      pokemon: null,
      busy: false
    };

    root.innerHTML =
      '<div class="wb wb--split">' +
        /* ---- input pane ---- */
        '<div class="pane">' +
          '<div class="pane-h"><b>Look up</b></div>' +
          '<div class="pane-b">' +
            '<div class="field">' +
              '<label class="lbl" for="pk-name"><span>name or number</span></label>' +
              '<input class="inp" id="pk-name" type="text" value="pikachu" ' +
              'autocapitalize="off" autocorrect="off" spellcheck="false" ' +
              'aria-label="Pokémon name or Pokédex number">' +
            "</div>" +
            '<div class="btn-row">' +
              '<button class="btn btn--primary" type="button" id="pk-lookup">look up</button>' +
            "</div>" +
            '<div class="chips" id="pk-examples" style="margin-top:12px"></div>' +
            '<p class="hint">Type a name such as pikachu, or a Pokédex ' +
            "number such as 25. Names are not case sensitive.</p>" +
          "</div>" +
        "</div>" +
        /* ---- result pane ---- */
        '<div class="pane">' +
          '<div class="pane-h"><b>Pokédex entry</b><span id="pk-id" class="faint"></span></div>' +
          '<div class="pane-b">' +
            '<div class="out out--big" id="pk-name-out">—</div>' +
            '<div class="statgrid" style="margin-top:12px">' +
              '<div class="stat stat--sig"><span>types</span><b id="pk-types">—</b></div>' +
              '<div class="stat"><span>height</span><b id="pk-height">—</b></div>' +
              '<div class="stat"><span>weight</span><b id="pk-weight">—</b></div>' +
              '<div class="stat"><span>base experience</span><b id="pk-exp">—</b></div>' +
            "</div>" +
            '<div class="field" id="pk-error" hidden style="margin-top:14px">' +
              '<div class="callout" data-tone="bad" id="pk-error-text"></div>' +
            "</div>" +
            '<div class="field" style="margin-top:16px">' +
              '<div class="lbl"><span>base stats</span></div>' +
              '<div class="tbl-wrap"><table class="tbl tbl--tight">' +
                "<thead><tr><th>stat</th><th class=\"num\">value</th></tr></thead>" +
                '<tbody id="pk-stats"></tbody>' +
              "</table></div>" +
            "</div>" +
            '<div class="field" style="margin-top:16px">' +
              '<div class="lbl"><span>artwork</span></div>' +
              '<div id="pk-artwork"></div>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    var el = {
      name: root.querySelector("#pk-name"),
      lookup: root.querySelector("#pk-lookup"),
      examples: root.querySelector("#pk-examples"),
      id: root.querySelector("#pk-id"),
      nameOut: root.querySelector("#pk-name-out"),
      types: root.querySelector("#pk-types"),
      height: root.querySelector("#pk-height"),
      weight: root.querySelector("#pk-weight"),
      exp: root.querySelector("#pk-exp"),
      error: root.querySelector("#pk-error"),
      errorText: root.querySelector("#pk-error-text"),
      stats: root.querySelector("#pk-stats"),
      artwork: root.querySelector("#pk-artwork")
    };

    function showError(message) {
      el.error.hidden = false;
      el.errorText.textContent = message;
    }

    function clearError() {
      el.error.hidden = true;
      el.errorText.textContent = "";
    }

    function busy(on) {
      state.busy = on;
      el.lookup.disabled = on;
      el.name.disabled = on;
    }

    function paintExamples() {
      var html = "";
      for (var i = 0; i < EXAMPLES.length; i++) {
        html +=
          '<button class="chip" type="button" data-name="' + TK.esc(EXAMPLES[i]) + '">' +
          TK.esc(titleCase(EXAMPLES[i])) + "</button>";
      }
      el.examples.innerHTML = html;
      var buttons = el.examples.querySelectorAll("button[data-name]");
      for (var j = 0; j < buttons.length; j++) {
        TK.on(buttons[j], "click", function () {
          el.name.value = this.getAttribute("data-name");
          lookup();
        });
      }
    }

    function artworkUrl(pokemon) {
      var sprites = pokemon.sprites || {};
      var other = sprites.other || {};
      var artwork = other["official-artwork"] || other["official-artwork-front"] || {};
      return artwork.front_default || sprites.front_default || "";
    }

    function paint(pokemon) {
      state.pokemon = pokemon;
      el.id.textContent = "#" + pokemon.id;
      el.nameOut.textContent = titleCase(pokemon.name);
      el.types.textContent = pokemon.types && pokemon.types.length
        ? pokemon.types.map(titleCase).join(", ")
        : "—";
      el.height.textContent = metres(pokemon.height);
      el.weight.textContent = kilograms(pokemon.weight);
      el.exp.textContent = pokemon.baseExperience === null || pokemon.baseExperience === undefined
        ? "—"
        : String(pokemon.baseExperience);

      var html = "";
      var stats = pokemon.stats || [];
      for (var i = 0; i < stats.length; i++) {
        var s = stats[i];
        html +=
          "<tr><td>" + TK.esc(STAT_LABELS[s.name] || titleCase(s.name)) + "</td>" +
          '<td class="num">' + TK.esc(String(s.value)) + "</td></tr>";
      }
      el.stats.innerHTML = html ||
        '<tr><td colspan="2" class="faint">No stats were returned.</td></tr>';

      var url = artworkUrl(pokemon);
      if (url) {
        /* The artwork is served by the PokéAPI's own CDN. If it cannot be
           loaded, the box is removed rather than left showing a broken
           image glyph. */
        el.artwork.innerHTML =
          '<img id="pk-image" alt="Official artwork of ' + TK.esc(titleCase(pokemon.name)) +
          '" style="max-width:180px;height:auto;display:block">' +
          '<p class="hint" id="pk-image-hint">Official artwork, loaded from the ' +
          "PokéAPI image host.</p>";
        var img = el.artwork.querySelector("#pk-image");
        img.addEventListener("error", function () {
          el.artwork.innerHTML =
            '<p class="hint">The artwork could not be loaded from the image host.</p>';
        });
        img.src = url;
      } else {
        el.artwork.innerHTML =
          '<p class="hint">No artwork is published for this entry.</p>';
      }
    }

    function lookup() {
      var query = (el.name.value || "").trim();
      if (!query) {
        clearError();
        showError("Enter a Pokémon name or a Pokédex number.");
        return;
      }
      if (!/^[A-Za-z0-9-]+$/.test(query)) {
        clearError();
        showError("A Pokémon name uses letters and hyphens only.");
        return;
      }
      clearError();
      busy(true);
      el.nameOut.textContent = "Looking up…";
      el.stats.innerHTML = "";

      fetch(API_BASE + "/pokemon/" + encodeURIComponent(query))
        .then(function (r) {
          return r.json().then(function (data) {
            return { ok: r.ok, status: r.status, data: data };
          });
        })
        .then(function (res) {
          if (!res.ok) {
            if (res.status === 404) {
              throw new Error("No Pokémon is filed under “" + query + "”.");
            }
            if (res.status === 400) {
              throw new Error("“" + query + "” is not a name or a Pokédex number.");
            }
            throw new Error("The PokéAPI did not answer with an entry.");
          }
          paint(res.data);
        })
        .catch(function (err) {
          el.nameOut.textContent = "—";
          el.id.textContent = "";
          el.types.textContent = "—";
          el.height.textContent = "—";
          el.weight.textContent = "—";
          el.exp.textContent = "—";
          el.stats.innerHTML = "";
          el.artwork.innerHTML = "";
          showError(
            err && err.message
              ? err.message
              : "Could not reach the PokéAPI. Try again in a moment."
          );
        })
        .then(function () {
          busy(false);
        });
    }

    TK.on(el.lookup, "click", lookup);
    TK.on(el.name, "keydown", function (e) {
      if (e.key === "Enter") lookup();
    });

    paintExamples();
    lookup();
  }

  render.about =
    "<p><b>What the numbers are.</b> Height and weight are the measurements " +
    "the PokéAPI holds. It records height in decimetres and weight in " +
    "hectograms, so this tool shows Pikachu as 0.4 m and 6.0 kg rather " +
    "than the raw 4 and 60. Base experience is the value used for that " +
    "Pokémon when it is not traded.</p>" +
    "<p><b>What the stats mean.</b> The six base stats are the floors the " +
    "individual values are built on: HP, attack, defence, special attack, " +
    "special defence and speed. They do not change with level, moves, " +
    "natures, held items or effort points, so two Pokémon of the same " +
    "species can be very different in a battle even though these numbers " +
    "are identical.</p>" +
    "<p><b>The artwork.</b> The picture is loaded from the PokéAPI image " +
    "host and belongs to its respective rights holders. It is shown for " +
    "identification, not as a redistribution.</p>" +
    "<p><b>Privacy.</b> The request leaves this page through our own " +
    "server, which then calls the PokéAPI. Nothing you type is stored, and " +
    "no personal data is sent.</p>";

  TK.mount("pokemon-api", render);
})();
