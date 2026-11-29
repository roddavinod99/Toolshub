/* ==========================================================================
   Devstackio Tools — Placeholder Image Generator
   Build a sized SVG placeholder with your own text and colours, hand back the
   source, a data URI and a CSS rule.
   ========================================================================== */

(function () {
  "use strict";

  var FONTS = [
    { id: "sans", label: "Sans serif", value: "Helvetica, Arial, sans-serif" },
    { id: "system", label: "System UI", value: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
    { id: "serif", label: "Serif", value: "Georgia, 'Times New Roman', serif" },
    { id: "mono", label: "Monospace", value: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace" }
  ];

  var ALIGN = [
    { id: "left", label: "Left", anchor: "start" },
    { id: "center", label: "Centre", anchor: "middle" },
    { id: "right", label: "Right", anchor: "end" }
  ];

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Placeholder</b><span id="placeholder-src" class="dat">live</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<div class="lbl"><span>kind</span></div>' +
      '<div class="seg" id="placeholder-mode">' +
      '<button type="button" data-mode="text" aria-pressed="true">Text</button>' +
      '<button type="button" data-mode="picture" aria-pressed="false">Picture</button>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<div class="grid2">' +
      '<div><label class="lbl" for="placeholder-w"><span>width</span></label>' +
      '<input class="inp" id="placeholder-w" type="number" min="1" max="4000" step="1" value="300"></div>' +
      '<div><label class="lbl" for="placeholder-h"><span>height</span></label>' +
      '<input class="inp" id="placeholder-h" type="number" min="1" max="4000" step="1" value="200"></div>' +
      "</div>" +
      "</div>" +
      '<div class="field" id="placeholder-text-field">' +
      '<label class="lbl" for="placeholder-text"><span>text</span></label>' +
      '<input class="inp" id="placeholder-text" type="text" value="300 × 200">' +
      "</div>" +
      '<div class="field" id="placeholder-align-field">' +
      '<label class="lbl" for="placeholder-align"><span>alignment</span></label>' +
      '<select class="sel" id="placeholder-align">' +
      ALIGN.map(function (a) {
        return '<option value="' + a.id + '">' + a.label + "</option>";
      }).join("") +
      "</select>" +
      "</div>" +
      '<div class="field" id="placeholder-size-field">' +
      '<label class="lbl" for="placeholder-size"><span>font size</span><b id="placeholder-size-value">auto</b></label>' +
      '<input class="rng" id="placeholder-size" type="range" min="0" max="200" step="1" value="0">' +
      '<p class="hint">At zero the size is fitted to the width of the box.</p>' +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="placeholder-font"><span>font</span></label>' +
      '<select class="sel" id="placeholder-font">' +
      FONTS.map(function (f) {
        return '<option value="' + f.id + '">' + f.label + "</option>";
      }).join("") +
      "</select>" +
      "</div>" +
      '<div class="field">' +
      '<div class="grid2">' +
      '<div><label class="lbl" for="placeholder-bg"><span>background</span></label>' +
      '<input class="inp" id="placeholder-bg" type="color" value="#e9edf2" style="height:38px;padding:3px"></div>' +
      '<div><label class="lbl" for="placeholder-fg"><span>text</span></label>' +
      '<input class="inp" id="placeholder-fg" type="color" value="#6b7683" style="height:38px;padding:3px"></div>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="placeholder-radius"><span>corner radius</span><b id="placeholder-radius-value">0</b></label>' +
      '<input class="rng" id="placeholder-radius" type="range" min="0" max="200" step="1" value="0">' +
      "</div>" +
      '<div class="field">' +
      '<label class="chk" for="placeholder-border"><input type="checkbox" id="placeholder-border">' +
      "<span>Add a border</span></label>" +
      '<div class="grid2" id="placeholder-border-colour" style="display:none">' +
      '<div><label class="lbl" for="placeholder-border-colour-input"><span>border colour</span></label>' +
      '<input class="inp" id="placeholder-border-colour-input" type="color" value="#c3ccd6" style="height:38px;padding:3px"></div>' +
      '<div><label class="lbl" for="placeholder-border-width"><span>width</span></label>' +
      '<input class="inp" id="placeholder-border-width" type="number" min="1" max="20" step="1" value="1"></div>' +
      "</div>" +
      "</div>" +
      '<div class="field">' +
      '<label class="lbl" for="placeholder-encoding"><span>data uri encoding</span></label>' +
      '<select class="sel" id="placeholder-encoding">' +
      '<option value="base64">base64</option>' +
      '<option value="percent">percent encoded</option>' +
      "</select>" +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="placeholder-copy-svg-top">copy svg</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="placeholder-download">download svg</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span id="placeholder-size-label" class="dat">300 × 200</span></div>' +
      '<div class="pane-b">' +
      '<div style="display:grid;place-items:center;padding:18px;border:1px dashed var(--rule-strong);border-radius:var(--radius);background:var(--panel)">' +
      '<img id="placeholder-preview" alt="placeholder preview" style="max-width:100%;height:auto;display:block">' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><span>svg size</span><b id="placeholder-bytes">—</b></div>' +
      '<div class="stat"><span>data uri</span><b id="placeholder-uri-bytes">—</b></div>' +
      '<div class="stat"><span>font size</span><b id="placeholder-font-size">—</b></div>' +
      '<div class="stat"><span>padding</span><b id="placeholder-pad">—</b></div>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>SVG source</b></div>' +
      '<div class="pane-b">' +
      '<div class="out-line" style="margin-bottom:8px"><span>markup</span>' +
      '<button class="copy" type="button" id="placeholder-copy-svg">copy</button></div>' +
      '<pre class="out" id="placeholder-svg">—</pre>' +
      '<div class="out-line" style="margin:12px 0 8px"><span>data uri</span>' +
      '<button class="copy" type="button" id="placeholder-copy-uri">copy</button></div>' +
      '<pre class="out out--muted" id="placeholder-uri">—</pre>' +
      '<div class="out-line" style="margin:12px 0 8px"><span>css rule</span>' +
      '<button class="copy" type="button" id="placeholder-copy-css">copy</button></div>' +
      '<pre class="out" id="placeholder-css">—</pre>' +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      mode: root.querySelector("#placeholder-mode"),
      w: root.querySelector("#placeholder-w"),
      h: root.querySelector("#placeholder-h"),
      text: root.querySelector("#placeholder-text"),
      textField: root.querySelector("#placeholder-text-field"),
      align: root.querySelector("#placeholder-align"),
      alignField: root.querySelector("#placeholder-align-field"),
      size: root.querySelector("#placeholder-size"),
      sizeValue: root.querySelector("#placeholder-size-value"),
      sizeField: root.querySelector("#placeholder-size-field"),
      font: root.querySelector("#placeholder-font"),
      bg: root.querySelector("#placeholder-bg"),
      fg: root.querySelector("#placeholder-fg"),
      radius: root.querySelector("#placeholder-radius"),
      radiusValue: root.querySelector("#placeholder-radius-value"),
      border: root.querySelector("#placeholder-border"),
      borderColour: root.querySelector("#placeholder-border-colour"),
      borderColourInput: root.querySelector("#placeholder-border-colour-input"),
      borderWidth: root.querySelector("#placeholder-border-width"),
      encoding: root.querySelector("#placeholder-encoding"),
      copySvgTop: root.querySelector("#placeholder-copy-svg-top"),
      download: root.querySelector("#placeholder-download"),
      preview: root.querySelector("#placeholder-preview"),
      sizeLabel: root.querySelector("#placeholder-size-label"),
      bytes: root.querySelector("#placeholder-bytes"),
      uriBytes: root.querySelector("#placeholder-uri-bytes"),
      fontSize: root.querySelector("#placeholder-font-size"),
      pad: root.querySelector("#placeholder-pad"),
      svg: root.querySelector("#placeholder-svg"),
      uri: root.querySelector("#placeholder-uri"),
      css: root.querySelector("#placeholder-css"),
      copySvg: root.querySelector("#placeholder-copy-svg"),
      copyUri: root.querySelector("#placeholder-copy-uri"),
      copyCss: root.querySelector("#placeholder-copy-css")
    };

    var state = { mode: "text", svg: "", uri: "", css: "" };

    var measure = document.createElement("canvas").getContext("2d");

    function fontValue() {
      var f = FONTS.filter(function (x) {
        return x.id === el.font.value;
      });
      return (f[0] || FONTS[0]).value;
    }

    function alignValue() {
      var a = ALIGN.filter(function (x) {
        return x.id === el.align.value;
      });
      return (a[0] || ALIGN[1]).anchor;
    }

    function dims() {
      var w = Math.round(TK.clamp(TK.num(el.w.value, 300), 1, 4000));
      var h = Math.round(TK.clamp(TK.num(el.h.value, 200), 1, 4000));
      return { w: w, h: h };
    }

    /* the padding the text is kept away from the edge */
    function padding(d) {
      return Math.max(8, Math.round(Math.min(d.w, d.h) * 0.08));
    }

    function fittedSize(text, font, d, pad) {
      var max = Math.max(8, Math.round(Math.min(d.w, d.h) * 0.22));
      measure.font = max + "px " + font;
      var wide = measure.measureText(text).width;
      var room = d.w - pad * 2;
      if (!wide || wide <= room) return max;
      return Math.max(8, Math.floor(max * (room / wide)));
    }

    function buildSvg() {
      var d = dims();
      var pad = padding(d);
      var radius = Math.round(TK.clamp(TK.num(el.radius.value, 0), 0, Math.floor(Math.min(d.w, d.h) / 2)));
      var bg = el.bg.value;
      var fg = el.fg.value;
      var parts = [];
      parts.push(
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
          d.w +
          '" height="' +
          d.h +
          '" viewBox="0 0 ' +
          d.w +
          " " +
          d.h +
          '" role="img" aria-label="' +
          esc(state.mode === "picture" ? "placeholder image" : el.text.value) +
          '">'
      );
      parts.push('<rect width="' + d.w + '" height="' + d.h + '" rx="' + radius + '" fill="' + bg + '"/>');

      if (state.mode === "picture") {
        var s = Math.min(d.w, d.h) * 0.42;
        var cx = d.w / 2;
        var cy = d.h / 2;
        var stroke = Math.max(1, Math.round(s * 0.11));
        parts.push(
          '<g fill="none" stroke="' +
            fg +
            '" stroke-width="' +
            stroke +
            '" stroke-linejoin="round" stroke-linecap="round">'
        );
        parts.push(
          '<circle cx="' +
            (cx - s * 0.5).toFixed(1) +
            '" cy="' +
            (cy - s * 0.48).toFixed(1) +
            '" r="' +
            (s * 0.2).toFixed(1) +
            '"/>'
        );
        parts.push(
          '<path d="M ' +
            (cx - s * 0.9).toFixed(1) +
            " " +
            (cy + s * 0.72).toFixed(1) +
            " L " +
            (cx - s * 0.18).toFixed(1) +
            " " +
            (cy - s * 0.12).toFixed(1) +
            " L " +
            (cx + s * 0.3).toFixed(1) +
            " " +
            (cy + s * 0.72).toFixed(1) +
            ' Z"/>'
        );
        parts.push(
          '<path d="M ' +
            (cx - s * 0.05).toFixed(1) +
            " " +
            (cy + s * 0.72).toFixed(1) +
            " L " +
            (cx + s * 0.42).toFixed(1) +
            " " +
            (cy - s * 0.42).toFixed(1) +
            " L " +
            (cx + s * 0.9).toFixed(1) +
            " " +
            (cy + s * 0.72).toFixed(1) +
            ' Z"/>'
        );
        parts.push("</g>");
      } else {
        var text = el.text.value;
        if (text) {
          var font = fontValue();
          var chosen = Math.round(TK.num(el.size.value, 0));
          var fs = chosen > 0 ? Math.min(chosen, 400) : fittedSize(text, font, d, pad);
          var anchor = alignValue();
          var tx = anchor === "start" ? pad : anchor === "end" ? d.w - pad : d.w / 2;
          parts.push(
            '<text x="' +
              tx +
              '" y="' +
              (d.h / 2).toFixed(1) +
              '" font-family="' +
              esc(font) +
              '" font-size="' +
              fs +
              '" fill="' +
              fg +
              '" text-anchor="' +
              anchor +
              '" dominant-baseline="middle">' +
              esc(text) +
              "</text>"
          );
          state.fontSize = fs;
        } else {
          state.fontSize = 0;
        }
      }

      if (el.border.checked) {
        var bw = Math.round(TK.clamp(TK.num(el.borderWidth.value, 1), 1, 20));
        parts.push(
          '<rect x="' +
            bw / 2 +
            '" y="' +
            bw / 2 +
            '" width="' +
            (d.w - bw) +
            '" height="' +
            (d.h - bw) +
            '" rx="' +
            Math.max(0, radius - bw / 2) +
            '" fill="none" stroke="' +
            el.borderColourInput.value +
            '" stroke-width="' +
            bw +
            '"/>'
        );
      }

      parts.push("</svg>");
      return parts.join("");
    }

    function dataUri(svg) {
      if (el.encoding.value === "percent") {
        return "data:image/svg+xml," + encodeURIComponent(svg);
      }
      return "data:image/svg+xml;base64," + TK.b64utf8(svg);
    }

    function update() {
      var d = dims();
      var svg = buildSvg();
      var uri = dataUri(svg);
      state.svg = svg;
      state.uri = uri;
      state.css =
        ".placeholder {\n" +
        "  width: " +
        d.w +
        "px;\n" +
        "  height: " +
        d.h +
        "px;\n" +
        '  background-image: url("' +
        uri +
        '");\n' +
        "  background-repeat: no-repeat;\n" +
        "  background-size: cover;\n" +
        "}";

      el.preview.src = uri;
      el.svg.textContent = svg;
      el.uri.textContent = uri;
      el.css.textContent = state.css;
      el.sizeLabel.textContent = d.w + " × " + d.h;
      el.bytes.textContent = TK.bytes(new Blob([svg]).size);
      el.uriBytes.textContent = TK.bytes(new Blob([uri]).size);
      el.fontSize.textContent = state.mode === "picture" ? "—" : state.fontSize + " px";
      el.pad.textContent = padding(d) + " px";
      state.dims = d;
    }

    /* ------------------------------------------------------------ events */

    el.mode.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-mode]");
      if (!b) return;
      state.mode = b.getAttribute("data-mode");
      TK.$$("#placeholder-mode button", el.mode).forEach(function (x) {
        x.setAttribute(
          "aria-pressed",
          x.getAttribute("data-mode") === state.mode ? "true" : "false"
        );
      });
      el.textField.style.display = state.mode === "picture" ? "none" : "";
      el.alignField.style.display = state.mode === "picture" ? "none" : "";
      el.sizeField.style.display = state.mode === "picture" ? "none" : "";
      update();
    });

    ["input", "change"].forEach(function (ev) {
      [el.w, el.h, el.text, el.size, el.radius, el.bg, el.fg, el.borderWidth, el.borderColourInput].forEach(
        function (input) {
          input.addEventListener(ev, update);
        }
      );
    });

    el.align.addEventListener("change", update);
    el.font.addEventListener("change", update);
    el.encoding.addEventListener("change", update);
    el.border.addEventListener("change", function () {
      el.borderColour.style.display = el.border.checked ? "" : "none";
      update();
    });

    el.size.addEventListener("input", function () {
      var v = Math.round(TK.num(el.size.value, 0));
      el.sizeValue.textContent = v > 0 ? v + " px" : "auto";
    });
    el.radius.addEventListener("input", function () {
      el.radiusValue.textContent = String(Math.round(TK.num(el.radius.value, 0)));
    });

    function copyTo(text, what) {
      TK.copy(text).then(
        function () {
          TK.toast(what + " copied");
        },
        function () {
          TK.toast("Copy blocked by the browser");
        }
      );
    }

    el.copySvg.addEventListener("click", function () {
      copyTo(state.svg, "SVG");
    });
    el.copySvgTop.addEventListener("click", function () {
      copyTo(state.svg, "SVG");
    });
    el.copyUri.addEventListener("click", function () {
      copyTo(state.uri, "Data URI");
    });
    el.copyCss.addEventListener("click", function () {
      copyTo(state.css, "CSS rule");
    });

    el.download.addEventListener("click", function () {
      TK.download("placeholder.svg", state.svg, "image/svg+xml");
    });

    update();
  }

  render.about =
    "<p><b>What it does.</b> The placeholder is built as an SVG: a rounded " +
    "rectangle for the background, optional text in the middle and an optional " +
    "stroke round the edge. The font size is either what you set or the largest " +
    "size that still fits the text inside the box, measured with the canvas text " +
    "metrics so the result does not overflow.</p>" +
    "<p><b>Two encodings.</b> The data URI can be base64 or percent encoded. " +
    "Base64 is shorter for a long SVG and survives being pasted into a " +
    "stylesheet, but it is unreadable. Percent encoded text is longer and can be " +
    "edited by hand. Both point at exactly the same picture.</p>" +
    "<p><b>Picture mode.</b> The picture variant drops the text and draws a sun " +
    "and two peaks instead, which is the usual stand-in for an image that has not " +
    "loaded yet.</p>" +
    "<p><b>Privacy.</b> Everything is built in this tab. Nothing is uploaded.</p>";

  TK.mount("placeholder", render);
})();
