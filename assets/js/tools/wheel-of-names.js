/* ==========================================================================
   Devstackio Tools — Wheel of Names
   Spin a wheel to pick a random name from a list. The winner is drawn with
   crypto.getRandomValues, then the wheel is rotated so that the winning
   slice really sits under the pointer. Ticks, a settling flapper and a
   confetti burst are drawn in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  var DEFAULT_NAMES = [
    "Asha", "Ben", "Clara", "Diego", "Elena", "Felix", "Grace", "Hugo",
    "Iris", "Jonas", "Kai", "Leila", "Maya", "Nina", "Omar", "Pia",
    "Quinn", "Ravi", "Sofia", "Theo", "Uma", "Victor", "Wen", "Xavi",
    "Yara", "Zara"
  ];

  var MAX_NAMES = 500;
  var LABEL_LIMIT = 60;      /* above this the labels are too small to read */
  var HISTORY_LIMIT = 50;

  /* four fills, cycled. Adjacent slices always differ. The fallback fill on
     the attribute is used by any browser without color-mix(). */
  var SLICE_FILLS = [
    "color-mix(in srgb, var(--signal) 62%, var(--panel))",
    "color-mix(in srgb, var(--signal) 32%, var(--panel))",
    "color-mix(in srgb, var(--accent) 46%, var(--panel))",
    "color-mix(in srgb, var(--accent) 24%, var(--panel))"
  ];

  /* ------------------------------------------------------------- helpers */

  function normalize(deg) {
    return ((deg % 360) + 360) % 360;
  }

  function reducedMotion() {
    try {
      return !!(window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) {
      return false;
    }
  }

  function parseNames(text) {
    var lines = String(text == null ? "" : text).split(/\r?\n/);
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var name = lines[i].trim();
      if (name) out.push(name);
      if (out.length >= MAX_NAMES) break;
    }
    return out;
  }

  /* ---------------------------------------------------------------- audio */

  var AC = null;

  function audio() {
    if (AC) return AC;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      AC = new Ctx();
    } catch (e) {
      AC = null;
    }
    return AC;
  }

  /* one short wooden tick, level 0..1 */
  function tick(level) {
    var ctx = audio();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    var t = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(820, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.05);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  function fanfare() {
    var ctx = audio();
    if (!ctx) return;
    var notes = [523.25, 659.25, 783.99];
    notes.forEach(function (freq, i) {
      setTimeout(function () {
        if (!AC) return;
        var t = AC.currentTime;
        var osc = AC.createOscillator();
        var gain = AC.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        osc.connect(gain);
        gain.connect(AC.destination);
        osc.start(t);
        osc.stop(t + 0.32);
      }, i * 110);
    });
  }

  /* --------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      "<style>" +
      "#wo-stage{position:relative;width:100%;max-width:440px;margin:0 auto;aspect-ratio:1/1;touch-action:manipulation}" +
      "#wo-stage.is-spinning{cursor:default}" +
      "#wo-stage:not(.is-spinning){cursor:pointer}" +
      "#wo-wheel{width:100%;height:100%}" +
      "#wo-wheel svg{display:block;width:100%;height:100%;overflow:visible}" +
      "#wo-canvas{position:absolute;top:0;left:0;pointer-events:none}" +
      "#wo-pointer{transform-box:fill-box;transform-origin:50% 0%;transition:transform 70ms ease-out}" +
      ".wo-slice{stroke:var(--panel);stroke-width:1;transition:stroke 140ms ease,stroke-width 140ms ease}" +
      ".wo-slice--win{stroke:var(--signal);stroke-width:4}" +
      ".wo-label{font-family:var(--ff-mono);fill:var(--ink);fill-opacity:.92}" +
      ".wo-empty{display:flex;align-items:center;justify-content:center;height:100%;min-height:180px;color:var(--ink-faint);font-size:13px;border:1px dashed var(--rule);border-radius:var(--radius)}" +
      ".wo-name{font-family:var(--ff-ui);font-weight:650;font-size:clamp(26px,4.6vw,42px);line-height:1.1;letter-spacing:-.02em;color:var(--ink);overflow-wrap:anywhere}" +
      ".wo-name--spin{color:var(--ink-faint);font-weight:400;font-size:clamp(18px,3vw,24px)}" +
      ".wo-name--pop{animation:wo-pop 460ms cubic-bezier(.2,1.4,.4,1) both}" +
      "@keyframes wo-pop{0%{transform:scale(.88);opacity:.35}100%{transform:scale(1);opacity:1}}" +
      ".wo-result{margin-top:16px;padding-top:14px;border-top:1px solid var(--rule)}" +
      ".wo-hist{display:flex;flex-wrap:wrap;gap:6px}" +
      "@media (prefers-reduced-motion:reduce){.wo-name--pop{animation:none}#wo-pointer{transition:none}}" +
      "</style>" +

      '<div class="wb wb--split">' +

      '<div class="pane">' +
      '<div class="pane-h"><b>Names</b><span class="chip" id="wo-count">0</span></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="wo-names"><span>one name per line</span></label>' +
      '<textarea class="tinp" id="wo-names" rows="9" spellcheck="false" ' +
      'placeholder="Asha&#10;Ben&#10;Clara&#10;Diego"></textarea>' +
      '<p class="hint">Paste a comma-separated list and it is split for you. ' +
      "Up to " + MAX_NAMES + " names.</p>" +
      "</div>" +

      '<div class="samples" style="margin-top:10px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="wo-sample-numbers">1 to 10</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="wo-sample-yesno">yes or no</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="wo-shuffle">shuffle</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="wo-reset">clear</button>' +
      "</div>" +

      '<div class="field" style="margin-top:14px">' +
      '<label class="chk"><input type="checkbox" id="wo-eliminate"> ' +
      "remove the winner after the spin</label>" +
      '<label class="chk"><input type="checkbox" id="wo-sound"> sound</label>' +
      "</div>" +

      '<button class="btn btn--primary" type="button" id="wo-spin" ' +
      'style="width:100%;margin-top:12px">spin the wheel</button>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>The wheel</b><span class="chip" id="wo-stat-spins">0 spins</span></div>' +
      '<div class="pane-b">' +

      '<div id="wo-stage" data-rotation="0" data-winner-index="-1">' +
      '<div id="wo-wheel"></div>' +
      '<canvas id="wo-canvas"></canvas>' +
      "</div>" +

      '<div class="wo-result">' +
      '<div class="lbl"><span>winner</span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="wo-copy">copy</button></div>' +
      '<div class="wo-name" id="wo-winner" aria-live="polite" aria-atomic="true">—</div>' +
      '<div class="btn-row" style="margin-top:10px">' +
      '<button class="btn btn--primary btn--sm" type="button" id="wo-again">spin again</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="wo-remove" disabled>remove winner</button>' +
      "</div>" +
      "</div>" +

      '<div id="wo-hist-wrap" style="margin-top:16px;display:none">' +
      '<div class="lbl"><span>history</span><span>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="wo-hist-copy">copy</button> ' +
      '<button class="btn btn--quiet btn--sm" type="button" id="wo-hist-clear">clear</button>' +
      "</span></div>" +
      '<div class="wo-hist" id="wo-hist"></div>' +
      "</div>" +

      '<div class="note" style="margin-top:14px">The winner is drawn with ' +
      "<code>crypto.getRandomValues</code>, then the wheel is rotated to match. " +
      "Nothing leaves this tab.</div>" +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      names: root.querySelector("#wo-names"),
      stage: root.querySelector("#wo-stage"),
      wheel: root.querySelector("#wo-wheel"),
      canvas: root.querySelector("#wo-canvas"),
      spin: root.querySelector("#wo-spin"),
      again: root.querySelector("#wo-again"),
      reset: root.querySelector("#wo-reset"),
      shuffle: root.querySelector("#wo-shuffle"),
      copy: root.querySelector("#wo-copy"),
      remove: root.querySelector("#wo-remove"),
      winner: root.querySelector("#wo-winner"),
      count: root.querySelector("#wo-count"),
      spins: root.querySelector("#wo-stat-spins"),
      eliminate: root.querySelector("#wo-eliminate"),
      sound: root.querySelector("#wo-sound"),
      histWrap: root.querySelector("#wo-hist-wrap"),
      hist: root.querySelector("#wo-hist"),
      histCopy: root.querySelector("#wo-hist-copy"),
      histClear: root.querySelector("#wo-hist-clear"),
      sampleNumbers: root.querySelector("#wo-sample-numbers"),
      sampleYesNo: root.querySelector("#wo-sample-yesno")
    };

    /* ------------------------------------------------------------- state */

    var state = {
      names: [],
      rotation: 0,
      winner: null,
      winnerIdx: -1,
      spinning: false,
      dirty: false,
      spins: 0,
      history: [],
      eliminate: false,
      sound: false
    };

    var rotGroup = null;
    var pointer = null;
    var raf = 0;
    var flapTimer = 0;
    var confettiRaf = 0;
    var lastTick = 0;

    /* ---------------------------------------------------------- persistence */

    function save() {
      TK.save("wo.names", state.names);
      TK.save("wo.settings", { eliminate: state.eliminate, sound: state.sound });
      TK.save("wo.history", state.history);
    }

    function load() {
      var savedNames = TK.load("wo.names", null);
      var settings = TK.load("wo.settings", null) || {};
      var history = TK.load("wo.history", null);

      state.names = Array.isArray(savedNames)
        ? savedNames.slice(0, MAX_NAMES)
        : DEFAULT_NAMES.slice();
      state.eliminate = !!settings.eliminate;
      state.sound = !!settings.sound;
      state.history = Array.isArray(history) ? history.slice(0, HISTORY_LIMIT) : [];

      el.names.value = state.names.join("\n");
      el.eliminate.checked = state.eliminate;
      el.sound.checked = state.sound;
    }

    /* ------------------------------------------------------------- drawing */

    function polar(deg) {
      var rad = (deg * Math.PI) / 180;
      return {
        x: Math.round((200 + 194 * Math.sin(rad)) * 100) / 100,
        y: Math.round((200 - 194 * Math.cos(rad)) * 100) / 100
      };
    }

    function truncate(name, maxChars) {
      var s = String(name);
      if (s.length <= maxChars) return s;
      return s.slice(0, Math.max(1, maxChars - 1)) + "\u2026";
    }

    function wheelSvg(names) {
      var n = names.length;
      var slice = 360 / n;
      var out = [];

      out.push('<svg viewBox="0 0 400 400" role="img" aria-label="' +
        TK.esc(n + (n === 1 ? " name on the wheel" : " names on the wheel")) +
        '"><g id="wo-rot">');

      for (var i = 0; i < n; i++) {
        var fill = SLICE_FILLS[i % SLICE_FILLS.length];
        var style = ' style="fill:' + fill + '"';

        if (n === 1) {
          out.push('<circle class="wo-slice" cx="200" cy="200" r="194" ' +
            'fill="var(--panel-3)"' + style + "></circle>");
        } else {
          var a0 = i * slice;
          var a1 = (i + 1) * slice;
          var p0 = polar(a0);
          var p1 = polar(a1);
          var large = slice > 180 ? 1 : 0;
          out.push('<path class="wo-slice" d="M200 200 L' + p0.x + " " + p0.y +
            " A194 194 0 " + large + " 1 " + p1.x + " " + p1.y + ' Z" ' +
            'fill="var(--panel-3)"' + style + "></path>");
        }
      }

      if (n <= LABEL_LIMIT) {
        var rMid = 120;
        var fs = TK.clamp(((2 * Math.PI * rMid) / n) * 0.45, 7, 13.5);
        var rIn = TK.clamp((fs * 1.25 * n) / (2 * Math.PI), 58, 104);
        var maxLen = Math.max(40, 2 * (rMid - rIn));
        var maxChars = Math.max(3, Math.floor(maxLen / (fs * 0.6)));

        for (i = 0; i < n; i++) {
          var mid = (i + 0.5) * slice;
          var rad = (mid * Math.PI) / 180;
          var lx = 200 + rMid * Math.sin(rad);
          var ly = 200 - rMid * Math.cos(rad);
          /* radial: the baseline runs along the radius, flipped on the left
             half so the glyphs never read upside down */
          var rot = mid - 90;
          if (mid > 180) rot += 180;
          out.push('<text class="wo-label" x="' + lx.toFixed(2) + '" y="' +
            ly.toFixed(2) + '" transform="rotate(' + rot.toFixed(2) + " " +
            lx.toFixed(2) + " " + ly.toFixed(2) + ')" ' +
            'text-anchor="middle" dominant-baseline="middle" ' +
            'font-size="' + fs.toFixed(1) + '">' +
            TK.esc(truncate(names[i], maxChars)) + "</text>");
        }
      }

      out.push("</g>");
      out.push('<circle cx="200" cy="200" r="197" fill="none" ' +
        'stroke="var(--rule-strong)" stroke-width="5"></circle>');
      out.push('<circle cx="200" cy="200" r="37" fill="var(--panel)" ' +
        'stroke="var(--rule-strong)" stroke-width="2"></circle>');
      out.push('<circle cx="200" cy="200" r="6.5" fill="var(--signal)"></circle>');
      out.push('<g id="wo-pointer"><path d="M200 2 L213 42 L187 42 Z" ' +
        'fill="var(--signal)" stroke="var(--panel)" stroke-width="2"></path></g>');
      out.push("</svg>");

      return out.join("");
    }

    function paintWheel() {
      el.count.textContent = String(state.names.length);

      if (!state.names.length) {
        el.wheel.innerHTML =
          '<div class="wo-empty">Add names to spin the wheel.</div>';
        rotGroup = null;
        pointer = null;
        el.stage.setAttribute("data-rotation", "0");
        el.stage.setAttribute("data-winner-index", "-1");
        return;
      }

      el.wheel.innerHTML = wheelSvg(state.names);
      rotGroup = el.wheel.querySelector("#wo-rot");
      pointer = el.wheel.querySelector("#wo-pointer");
      rotGroup.setAttribute("transform",
        "rotate(" + state.rotation + " 200 200)");
      el.stage.setAttribute("data-rotation", String(state.rotation));
      el.stage.setAttribute("data-winner-index", "-1");
    }

    function highlight(idx) {
      if (!rotGroup) return;
      var slices = rotGroup.querySelectorAll(".wo-slice");
      for (var i = 0; i < slices.length; i++) {
        slices[i].classList.remove("wo-slice--win");
      }
      if (idx >= 0 && slices[idx]) slices[idx].classList.add("wo-slice--win");
    }

    function clearHighlight() {
      highlight(-1);
    }

    /* -------------------------------------------------------------- confetti */

    function tokenColour(name, fallback) {
      var v = "";
      try {
        v = getComputedStyle(document.documentElement)
          .getPropertyValue(name).trim();
      } catch (e) {
        v = "";
      }
      return v || fallback;
    }

    function burst() {
      if (reducedMotion()) return;
      if (confettiRaf) {
        cancelAnimationFrame(confettiRaf);
        confettiRaf = 0;
      }

      var w = el.stage.clientWidth;
      var h = el.stage.clientHeight;
      if (!w || !h) return;

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      el.canvas.width = Math.round(w * dpr);
      el.canvas.height = Math.round(h * dpr);
      el.canvas.style.width = w + "px";
      el.canvas.style.height = h + "px";

      var ctx = el.canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var colours = [
        tokenColour("--signal", "#f77f00"),
        tokenColour("--accent", "#fcc85b"),
        tokenColour("--ink", "#f1faee")
      ];

      var parts = [];
      for (var i = 0; i < 110; i++) {
        var ang = (TK.rndInt(3600) / 10) * Math.PI / 180;
        var spd = 2.4 + TK.rndInt(900) / 100;
        parts.push({
          x: w / 2,
          y: h / 2,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 2.2,
          pw: 3 + TK.rndInt(5),
          ph: 4 + TK.rndInt(7),
          rot: (TK.rndInt(360) * Math.PI) / 180,
          spin: ((TK.rndInt(200) - 100) / 100) * 0.25,
          colour: colours[TK.rndInt(colours.length)],
          life: 1
        });
      }

      var started = 0;
      var last = 0;

      function frame(ts) {
        if (!started) {
          started = ts;
          last = ts;
        }
        var dt = Math.min((ts - last) || 16, 40) / 16.67;
        last = ts;

        ctx.clearRect(0, 0, w, h);
        var alive = 0;

        for (var j = 0; j < parts.length; j++) {
          var p = parts[j];
          p.vy += 0.26 * dt;
          p.vx *= 0.992;
          p.vy *= 0.992;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.spin * dt;
          p.life -= 0.011 * dt;
          if (p.life <= 0 || p.y > h + 30) continue;
          alive++;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.colour;
          ctx.fillRect(-p.pw / 2, -p.ph / 2, p.pw, p.ph);
          ctx.restore();
        }

        if (alive > 0 && ts - started < 3000) {
          confettiRaf = requestAnimationFrame(frame);
        } else {
          ctx.clearRect(0, 0, w, h);
          confettiRaf = 0;
        }
      }

      confettiRaf = requestAnimationFrame(frame);
    }

    /* ---------------------------------------------------------------- spin */

    function flap() {
      if (!pointer) return;
      pointer.style.transform = "rotate(-13deg)";
      clearTimeout(flapTimer);
      flapTimer = setTimeout(function () {
        if (pointer) pointer.style.transform = "rotate(0deg)";
      }, 70);
    }

    function spin() {
      if (state.spinning) return;
      if (!state.names.length) {
        TK.toast("Add names first");
        return;
      }

      var names = state.names.slice();
      var n = names.length;
      var slice = 360 / n;

      /* unbiased draw: TK.rndInt uses rejection sampling over crypto */
      var winnerIdx = TK.rndInt(n);
      var sliceMid = (winnerIdx + 0.5) * slice;

      var from = state.rotation;
      var delta = normalize(-sliceMid - from);
      var turns = 3 + TK.rndInt(3);
      var total = turns * 360 + delta;
      var duration = reducedMotion() ? 600 : 4200 + TK.rndInt(900);

      /* a small settle, capped so it never leaves the winning slice */
      var settleFrac = Math.min(2.2, slice * 0.18) / total;

      function ease(t) {
        var base = 1 - Math.pow(1 - t, 5);
        if (t > 0.88) {
          var u = (t - 0.88) / 0.12;
          base += Math.sin(u * Math.PI * 2) * settleFrac * (1 - u);
        }
        return base;
      }

      state.spinning = true;
      state.dirty = false;
      state.winner = null;
      state.winnerIdx = -1;
      state.rotation = from;

      clearHighlight();
      el.spin.disabled = true;
      el.again.disabled = true;
      el.remove.disabled = true;
      el.stage.classList.add("is-spinning");
      el.winner.textContent = "spinning";
      el.winner.className = "wo-name wo-name--spin";

      var started = 0;
      var lastPass = 0;
      lastTick = 0;

      function frame(ts) {
        if (!started) started = ts;
        var t = Math.min((ts - started) / duration, 1);
        var rot = from + total * ease(t);

        state.rotation = rot;
        if (rotGroup) {
          rotGroup.setAttribute("transform", "rotate(" + rot.toFixed(3) + " 200 200)");
        }
        el.stage.setAttribute("data-rotation", rot.toFixed(3));

        if (state.sound) {
          var pass = Math.floor((rot - from) / slice);
          if (pass > lastPass) {
            lastPass = pass;
            if (!lastTick || ts - lastTick > 55) {
              lastTick = ts;
              tick(0.05 + 0.09 * (1 - t));
              flap();
            }
          }
        }

        if (t < 1) {
          raf = requestAnimationFrame(frame);
        } else {
          state.rotation = from + total;
          finish(winnerIdx, names[winnerIdx], names.length);
        }
      }

      raf = requestAnimationFrame(frame);
    }

    function finish(idx, name, n) {
      state.spinning = false;
      state.winner = name;
      state.winnerIdx = idx;
      state.spins += 1;

      el.spin.disabled = false;
      el.again.disabled = false;
      el.remove.disabled = false;
      el.stage.classList.remove("is-spinning");
      el.stage.setAttribute("data-winner-index", String(idx));
      el.spins.textContent = state.spins + (state.spins === 1 ? " spin" : " spins");

      el.winner.textContent = name;
      el.winner.className = "wo-name wo-name--pop";

      if (state.dirty) {
        /* the list changed mid-spin; the wheel is rebuilt from the new list */
        state.dirty = false;
        paintWheel();
      } else {
        highlight(idx);
      }

      state.history.unshift({ name: name });
      if (state.history.length > HISTORY_LIMIT) state.history.length = HISTORY_LIMIT;
      paintHistory();
      save();

      if (state.sound) fanfare();
      burst();

      if (state.eliminate) {
        setTimeout(removeWinner, 1100);
      }
    }

    /* ------------------------------------------------------------- history */

    function paintHistory() {
      if (!state.history.length) {
        el.histWrap.style.display = "none";
        el.hist.innerHTML = "";
        return;
      }

      var out = [];
      for (var i = 0; i < state.history.length; i++) {
        out.push('<span class="chip">' + (i + 1) + ". " +
          TK.esc(state.history[i].name) + "</span>");
      }
      el.hist.innerHTML = out.join("");
      el.histWrap.style.display = "";
    }

    function historyText() {
      var lines = [];
      for (var i = 0; i < state.history.length; i++) {
        lines.push(i + 1 + ". " + state.history[i].name);
      }
      return lines.join("\n");
    }

    /* -------------------------------------------------------------- actions */

    function removeWinner() {
      if (state.winner == null) return;

      var name = state.winner;
      var idx = state.winnerIdx >= 0 && state.names[state.winnerIdx] === name
        ? state.winnerIdx
        : state.names.indexOf(name);
      if (idx < 0) return;

      state.names.splice(idx, 1);
      state.winnerIdx = -1;
      el.names.value = state.names.join("\n");
      paintWheel();
      save();

      el.remove.disabled = true;
      TK.toast("Removed " + name);
    }

    function setNames(list) {
      state.names = list.slice(0, MAX_NAMES);
      el.names.value = state.names.join("\n");
      state.winnerIdx = -1;
      paintWheel();
      save();
    }

    /* --------------------------------------------------------------- events */

    var onNames = TK.debounce(function () {
      state.names = parseNames(el.names.value);
      if (state.names.length >= MAX_NAMES) {
        TK.toast("Only the first " + MAX_NAMES + " names are used");
      }
      state.winnerIdx = -1;

      if (state.spinning) {
        state.dirty = true;
      } else {
        paintWheel();
      }
      el.count.textContent = String(state.names.length);
      save();
    }, 140);

    el.names.addEventListener("input", onNames);

    el.names.addEventListener("paste", function (e) {
      var clip = e.clipboardData || window.clipboardData;
      if (!clip) return;
      var text = clip.getData("text");
      if (!text) return;
      if (/\n/.test(text.trim())) return;
      if (!/[\t,;]/.test(text)) return;

      var parts = text.split(/[\t,;]+/).map(function (s) {
        return s.trim();
      }).filter(function (s) {
        return s.length > 0;
      });
      if (!parts.length) return;

      e.preventDefault();
      var existing = el.names.value.trim();
      setNames(existing ? parseNames(existing).concat(parts) : parts);
      TK.toast("Split into " + parts.length + " names");
    });

    el.spin.addEventListener("click", spin);
    el.again.addEventListener("click", spin);

    el.stage.addEventListener("click", function () {
      if (!state.spinning) spin();
    });

    el.reset.addEventListener("click", function () {
      state.rotation = 0;
      state.winner = null;
      state.winnerIdx = -1;
      state.spins = 0;
      state.history = [];
      el.winner.textContent = "—";
      el.winner.className = "wo-name";
      el.spins.textContent = "0 spins";
      el.remove.disabled = true;
      setNames([]);
      paintHistory();
      save();
    });

    el.shuffle.addEventListener("click", function () {
      if (state.names.length < 2) {
        TK.toast("Nothing to shuffle");
        return;
      }
      setNames(TK.shuffle(state.names));
      TK.toast("Order shuffled");
    });

    el.sampleNumbers.addEventListener("click", function () {
      var list = [];
      for (var i = 1; i <= 10; i++) list.push(String(i));
      setNames(list);
    });

    el.sampleYesNo.addEventListener("click", function () {
      setNames(["Yes", "No"]);
    });

    el.copy.addEventListener("click", function () {
      if (state.winner == null) {
        TK.toast("Spin the wheel first");
        return;
      }
      TK.copyFrom(el.copy, state.winner);
    });

    el.remove.addEventListener("click", removeWinner);

    el.histCopy.addEventListener("click", function () {
      if (!state.history.length) return;
      TK.copyFrom(el.histCopy, historyText());
    });

    el.histClear.addEventListener("click", function () {
      state.history = [];
      paintHistory();
      save();
      TK.toast("History cleared");
    });

    el.eliminate.addEventListener("change", function () {
      state.eliminate = el.eliminate.checked;
      save();
    });

    el.sound.addEventListener("change", function () {
      state.sound = el.sound.checked;
      save();
      if (state.sound) {
        tick(0.09);
        TK.toast("Sound on");
      }
    });

    /* Space or Enter anywhere outside a control spins the wheel */
    document.addEventListener("keydown", function (e) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key !== " " && e.key !== "Enter") return;
      var t = e.target;
      var tag = t && t.tagName ? t.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select" ||
          tag === "button" || tag === "a") return;
      if (t && t.isContentEditable) return;
      e.preventDefault();
      spin();
    });

    /* ------------------------------------------------------------- boot */

    load();
    paintWheel();
    paintHistory();
    el.spins.textContent = "0 spins";
  }

  render.about =
    "<p><b>What it does.</b> Spin a wheel to pick a name from a list. " +
    "Use it for a giveaway, a classroom, or a decision that needs a fair " +
    "answer and a bit of theatre.</p>" +
    "<p><b>How the pick is made.</b> The index is drawn with " +
    "<code>crypto.getRandomValues</code> and rejection sampling, so every " +
    "name has exactly the same chance. The winner is chosen first; the " +
    "animation then rotates that slice to the pointer. The wheel cannot " +
    "land somewhere else.</p>" +
    "<p><b>The maths on the wheel.</b> Each slice is <code>360 / n</code> " +
    "degrees, measured clockwise from twelve o'clock. If the winning " +
    "slice's centre is at <code>(i + 0.5) * 360 / n</code>, the wheel turns " +
    "by the angle that puts that centre under the pointer, plus three to " +
    "five full turns. The deceleration is <code>1 - (1 - t)^5</code> with a " +
    "small settle at the end.</p>" +
    "<p><b>Accessibility.</b> Space or Enter spins the wheel. The result is " +
    "announced politely, the winner is written out in text, and reduced " +
    "motion turns off the confetti and shortens the spin.</p>" +
    "<p><b>Privacy.</b> The list and the history are stored in this " +
    "browser's local storage so they survive a reload. Nothing is uploaded.</p>";

  TK.mount("wheel-of-names", render);
})();
