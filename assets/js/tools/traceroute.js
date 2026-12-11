/* ==========================================================================
   DevstackIO Tools — Traceroute visualiser
   A browser cannot run traceroute, so the page parses output that was pasted
   in: the Windows tracert layout and the Linux and macOS traceroute layout,
   with timeouts and the !X error codes.
   ========================================================================== */

(function () {
  "use strict";

  var SAMPLE_WIN =
    "Tracing route to example.com [93.184.216.34] over a maximum of 30 hops:\r\n" +
    "  1     1 ms    <1 ms  <1 ms  192.168.1.1\r\n" +
    "  2     9 ms     8 ms     9 ms  10.0.0.1\r\n" +
    "  3     *        *        *     Request timed out.\r\n" +
    "  4    11 ms    10 ms    12 ms  203.0.113.5\r\n" +
    "  5    14 ms    13 ms    15 ms  example.com [93.184.216.34]\r\n";

  var SAMPLE_NIX =
    "traceroute to example.com (93.184.216.34), 30 hops max, 60 byte packets\r\n" +
    " 1  gateway (192.168.1.1)  1.204 ms  1.098 ms  1.051 ms\r\n" +
    " 2  10.0.0.1 (10.0.0.1)  8.412 ms  8.233 ms  8.101 ms\r\n" +
    " 3  * * *\r\n" +
    " 4  203.0.113.5 (203.0.113.5)  11.902 ms  11.744 ms  11.655 ms\r\n" +
    " 5  example.com (93.184.216.34)  87.021 ms  86.888 ms  86.744 ms\r\n";

  var ERRORS = {
    H: "the host could not be reached",
    N: "no route to that network",
    P: "the protocol was unreachable",
    S: "the source route failed",
    F: "fragmentation was needed but could not be done",
    A: "the administrator blocked it",
    X: "an unknown error",
    T: "the probes timed out"
  };

  function extractHost(text) {
    var t = String(text == null ? "" : text)
      .replace(/[<>]/g, "")
      .replace(/Request timed out\.?/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!t) return null;
    var bare = t.replace(/\*/g, " ").replace(/\s+/g, " ").trim();
    if (!bare) return null;

    var mm = /^([^\s\(\[]+)\s*[\(\[]([^\)\]]+)[\)\]]/.exec(bare);
    if (mm) {
      return { name: mm[1], ip: mm[2] };
    }
    var first = bare.split(" ")[0];
    if (!first) return null;
    return { name: first, ip: "" };
  }

  function looksLikeIp(text) {
    return /^\d{1,3}(\.\d{1,3}){3}$/.test(text) || text.indexOf(":") > -1;
  }

  function parseTraceroute(text) {
    var lines = String(text == null ? "" : text).split(/\r?\n/);
    var hops = [];
    var i;

    for (i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line || !/\S/.test(line)) continue;
      var m = /^\s*(\d{1,3})\s+(.*)$/.exec(line);
      if (!m) continue;
      var hopNo = parseInt(m[1], 10);
      var rest = m[2];

      var rtts = [];
      var re = /(\d+(?:\.\d+)?)\s*ms/gi;
      var mm;
      while ((mm = re.exec(rest))) {
        var v = parseFloat(mm[1]);
        if (isFinite(v)) rtts.push(v);
      }

      var stars = (rest.match(/\*/g) || []).length;
      var errM = /!([A-Za-z])/.exec(rest);
      var error = errM ? errM[1].toUpperCase() : null;
      if (!error && /Request timed out/i.test(rest)) error = "T";

      var host = null;
      if (rtts.length) {
        var firstIdx = rest.search(/(\d+(?:\.\d+)?)\s*ms/i);
        var lastIdx = 0;
        re.lastIndex = 0;
        while ((mm = re.exec(rest))) lastIdx = mm.index + mm[0].length;
        host = extractHost(rest.slice(0, firstIdx));
        if (!host) host = extractHost(rest.slice(lastIdx));
      } else {
        host = extractHost(rest);
      }

      var avg = 0;
      var min = 0;
      var max = 0;
      if (rtts.length) {
        min = rtts[0];
        max = rtts[0];
        var sum = 0;
        for (var k = 0; k < rtts.length; k++) {
          sum += rtts[k];
          if (rtts[k] < min) min = rtts[k];
          if (rtts[k] > max) max = rtts[k];
        }
        avg = sum / rtts.length;
      }

      hops.push({
        n: hopNo,
        name: host ? host.name : "",
        ip: host ? host.ip : "",
        rtts: rtts,
        stars: stars,
        error: error,
        min: min,
        max: max,
        avg: avg,
        answered: rtts.length > 0
      });
    }

    return hops;
  }

  function analyse(hops) {
    var answered = hops.filter(function (h) {
      return h.answered;
    });
    var min = Infinity;
    var max = 0;
    var sum = 0;
    var i;
    var k;
    for (i = 0; i < answered.length; i++) {
      for (k = 0; k < answered[i].rtts.length; k++) {
        if (answered[i].rtts[k] < min) min = answered[i].rtts[k];
        if (answered[i].rtts[k] > max) max = answered[i].rtts[k];
      }
      sum += answered[i].avg;
    }
    var avg = answered.length ? sum / answered.length : 0;

    var sorted = answered
      .map(function (h) {
        return h.avg;
      })
      .sort(function (a, b) {
        return a - b;
      });
    var median = sorted.length
      ? sorted.length % 2
        ? sorted[(sorted.length - 1) / 2]
        : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
      : 0;

    var prev = null;
    for (i = 0; i < hops.length; i++) {
      var h = hops[i];
      h.jump = false;
      h.note = "";
      if (!h.answered) {
        h.note = h.error
          ? "!" + h.error + " " + (ERRORS[h.error] || "error")
          : "no reply, the probes timed out";
        if (!h.error) h.error = "T";
      } else {
        if (prev !== null) {
          var rise = h.avg - prev;
          if (rise > 5 && h.avg > prev * 2) {
            h.jump = true;
            h.note = "round trip up " + rise.toFixed(1) + " ms on this hop";
          }
        }
        if (median > 0 && h.avg > median * 2 && h.avg - median > 5) {
          h.jump = true;
          if (!h.note) h.note = "the slowest hop, more than twice the median";
        }
        prev = h.avg;
      }
    }

    return {
      hops: hops,
      answered: answered.length,
      min: min === Infinity ? 0 : min,
      max: max,
      avg: avg,
      median: median,
      total: sum
    };
  }

  function fmtMs(v) {
    if (!isFinite(v)) return "—";
    if (v >= 100) return v.toFixed(0) + " ms";
    if (v >= 10) return v.toFixed(1) + " ms";
    return v.toFixed(2) + " ms";
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Traceroute output</b></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="tro-input"><span>pasted output</span><b id="tro-state">—</b></label>' +
      '<textarea class="tinp" id="tro-input" spellcheck="false" ' +
      'style="min-height:200px" placeholder="paste the result of tracert or traceroute"></textarea>' +
      '<p class="hint">A browser cannot send traceroute probes, so the output has to ' +
      "come from a terminal. Both the Windows <code>tracert</code> layout and the " +
      "Linux and macOS <code>traceroute</code> layout are read.</p>" +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--sm" type="button" id="tro-sample-win">windows sample</button>' +
      '<button class="btn btn--sm" type="button" id="tro-sample-nix">linux sample</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="tro-clear">clear</button>' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>what the marks mean</span></div>' +
      '<ul class="fb">' +
      "<li><b>*</b> the probe to that hop got no answer at all</li>" +
      "<li><b>!H</b> host unreachable, <b>!N</b> network unreachable</li>" +
      "<li><b>!P</b> protocol unreachable, <b>!A</b> blocked by an administrator</li>" +
      "<li><b>&lt;1 ms</b> the reply came back in under a millisecond</li>" +
      "</ul>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Route</b>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="tro-copy">copy</button>' +
      "</div>" +
      '<div class="pane-b">' +
      '<div class="statgrid" id="tro-stats">' +
      '<div class="stat stat--sig"><span>hops</span><b id="tro-s-hops">—</b></div>' +
      '<div class="stat"><span>fastest</span><b id="tro-s-min">—</b></div>' +
      '<div class="stat"><span>average</span><b id="tro-s-avg">—</b></div>' +
      '<div class="stat"><span>slowest</span><b id="tro-s-max">—</b></div>' +
      '<div class="stat"><span>path time</span><b id="tro-s-total">—</b></div>' +
      "</div>" +
      '<div id="tro-ladder-wrap" style="margin-top:14px">' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      "<th>hop</th><th>host</th><th class=\"num\">rtt</th><th>time</th><th>note</th>" +
      "</tr></thead><tbody id=\"tro-ladder\"></tbody></table></div></div>" +
      '<div id="tro-notes" style="margin-top:12px"></div>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      input: root.querySelector("#tro-input"),
      state: root.querySelector("#tro-state"),
      sampleWin: root.querySelector("#tro-sample-win"),
      sampleNix: root.querySelector("#tro-sample-nix"),
      clear: root.querySelector("#tro-clear"),
      sHops: root.querySelector("#tro-s-hops"),
      sMin: root.querySelector("#tro-s-min"),
      sAvg: root.querySelector("#tro-s-avg"),
      sMax: root.querySelector("#tro-s-max"),
      sTotal: root.querySelector("#tro-s-total"),
      ladder: root.querySelector("#tro-ladder"),
      notes: root.querySelector("#tro-notes"),
      copy: root.querySelector("#tro-copy")
    };

    var last = null;

    function paint() {
      var text = el.input.value;
      var hops = parseTraceroute(text);

      if (!hops.length) {
        last = null;
        el.state.textContent = text.trim() ? "no hops found" : "empty";
        el.state.style.color = text.trim() ? "var(--bad)" : "var(--ink-faint)";
        el.sHops.textContent = el.sMin.textContent = el.sAvg.textContent =
          el.sMax.textContent = el.sTotal.textContent = "—";
        el.ladder.innerHTML = "";
        el.notes.innerHTML =
          '<div class="callout">Nothing that looks like a hop yet. Each line should ' +
          "start with a hop number, then the times and the host.</div>";
        return;
      }

      var a = analyse(hops);
      last = a;

      el.state.textContent = hops.length + " hops";
      el.state.style.color = "var(--ok)";
      el.sHops.textContent = hops.length + " / " + a.answered;
      el.sMin.textContent = fmtMs(a.min);
      el.sAvg.textContent = fmtMs(a.avg);
      el.sMax.textContent = fmtMs(a.max);
      el.sTotal.textContent = fmtMs(a.total);

      var scale = a.max > 0 ? a.max : 1;
      el.ladder.innerHTML = a.hops
        .map(function (h) {
          var host = h.name || (h.answered ? "unknown" : "no reply");
          if (h.ip && h.ip !== h.name) host += " (" + h.ip + ")";
          var pct = h.answered ? Math.max(2, Math.round((h.avg / scale) * 100)) : 0;
          var tone = h.jump ? "bad" : h.answered ? "ok" : "warn";
          return (
            "<tr><td>" + h.n + "</td><td>" + TK.esc(host) + "</td>" +
            '<td class="num">' + (h.answered ? fmtMs(h.avg) : "—") + "</td>" +
            '<td style="min-width:120px"><div class="meter" data-tone="' + tone +
            '"><i style="width:' + pct + '%"></i></div></td>' +
            "<td>" + (h.note ? TK.esc(h.note) : "") + "</td></tr>"
          );
        })
        .join("");

      var notes = [];
      var slow = a.hops.filter(function (h) {
        return h.jump;
      });
      if (slow.length) {
        notes.push(
          '<div class="callout" data-tone="bad"><b>' + slow.length + " hop" +
          (slow.length === 1 ? "" : "s") + " jumped.</b> " +
          slow
            .map(function (h) {
              return "hop " + h.n + " (" + (h.name || "no reply") + ")";
            })
            .join(", ") +
          ". A jump like that usually means a slow link, a congested router or a " +
          "rate limit on the way, rather than the destination itself.</div>"
        );
      }
      var noReply = a.hops.filter(function (h) {
        return !h.answered;
      });
      if (noReply.length) {
        notes.push(
          '<div class="callout"><b>' + noReply.length + " hop" +
          (noReply.length === 1 ? "" : "s") + " did not answer.</b> " +
          "A router that drops the probes but still forwards traffic is common; " +
          "it is not a sign that the path is broken.</div>"
        );
      }
      notes.push(
        '<div class="note">The bar is the round trip time of that hop against the ' +
        "slowest hop on the path. The path time is the sum of the hop averages, " +
        "which is the delay the traffic meets on the way there and back.</div>"
      );
      el.notes.innerHTML = notes.join("");
    }

    el.input.addEventListener("input", TK.debounce(paint, 120));

    el.sampleWin.addEventListener("click", function () {
      el.input.value = SAMPLE_WIN;
      paint();
    });
    el.sampleNix.addEventListener("click", function () {
      el.input.value = SAMPLE_NIX;
      paint();
    });
    el.clear.addEventListener("click", function () {
      el.input.value = "";
      paint();
    });

    el.copy.addEventListener("click", function () {
      if (!last) return TK.toast("Nothing to copy yet");
      var text = last.hops
        .map(function (h) {
          return h.n + "  " + (h.name || "no reply") + "  " + (h.answered ? fmtMs(h.avg) : "*");
        })
        .join("\n");
      TK.copy(text).then(
        function () {
          TK.toast("Route copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    });

    paint();
  }

  render.about =
    "<p><b>Why this parses instead of probes.</b> Traceroute needs raw " +
    "sockets and control over the time to live field, and a page in a browser " +
    "has neither. So the tool reads the output of a command you ran in a " +
    "terminal and draws it.</p>" +
    "<p><b>What it reads.</b> The Windows layout puts the times first and the " +
    "host last, so the parser looks after the last timing for the host name. " +
    "The Unix layout puts the host first, with its address in brackets or " +
    "parentheses, so the parser looks before the first timing. A hop with no " +
    "answer is either three stars or the words Request timed out, and the " +
    "error codes such as <code>!H</code> and <code>!N</code> are read too.</p>" +
    "<p><b>Reading the ladder.</b> The bar is the round trip time of that hop " +
    "against the slowest hop on the path. The average is the mean of the " +
    "probes that came back, not the lowest one, because a single fast " +
    "probe hides a queue. The path time is the sum of the hop averages. " +
    "A hop that more than doubles the time of the hop before it is flagged, " +
    "because that is where the delay is being added.</p>" +
    "<p><b>Privacy.</b> Nothing leaves the page. The text you paste is read in " +
    "your browser and never sent anywhere.</p>";

  TK.mount("traceroute", render);
})();
