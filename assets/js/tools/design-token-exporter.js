/* ==========================================================================
   DevstackIO Tools — Design Token Exporter
   Export color palettes, spacing, typography as JSON, CSS custom properties,
   Figma tokens, Style Dictionary, and Theme UI formats.
   ========================================================================== */

(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var FORMATS = {
    "json": { name: "JSON", ext: "json", mime: "application/json" },
    "css": { name: "CSS Custom Properties", ext: "css", mime: "text/css" },
    "scss": { name: "SCSS Variables", ext: "scss", mime: "text/x-scss" },
    "figma": { name: "Figma Tokens (JSON)", ext: "json", mime: "application/json" },
    "style-dictionary": { name: "Style Dictionary (JSON)", ext: "json", mime: "application/json" },
    "theme-ui": { name: "Theme UI (JS)", ext: "js", mime: "application/javascript" },
    "tailwind": { name: "Tailwind Config (JS)", ext: "js", mime: "application/javascript" },
    "chakra": { name: "Chakra UI Theme (JS)", ext: "js", mime: "application/javascript" }
  };

  var CATEGORIES = [
    { id: "colors", name: "Colors", icon: "🎨", fields: [
      { key: "primary", label: "Primary", type: "color", default: "#0066cc" },
      { key: "secondary", label: "Secondary", type: "color", default: "#6c757d" },
      { key: "success", label: "Success", type: "color", default: "#28a745" },
      { key: "warning", label: "Warning", type: "color", default: "#ffc107" },
      { key: "danger", label: "Danger", type: "color", default: "#dc3545" },
      { key: "info", label: "Info", type: "color", default: "#17a2b8" },
      { key: "light", label: "Light", type: "color", default: "#f8f9fa" },
      { key: "dark", label: "Dark", type: "color", default: "#343a40" },
      { key: "background", label: "Background", type: "color", default: "#ffffff" },
      { key: "surface", label: "Surface", type: "color", default: "#f8f9fa" },
      { key: "text", label: "Text", type: "color", default: "#212529" },
      { key: "text-muted", label: "Text Muted", type: "color", default: "#6c757d" },
      { key: "border", label: "Border", type: "color", default: "#dee2e6" },
      { key: "focus", label: "Focus Ring", type: "color", default: "#0066cc" }
    ]},
    { id: "spacing", name: "Spacing", icon: "📏", fields: [
      { key: "0", label: "0", type: "number", default: "0", unit: "rem" },
      { key: "1", label: "1 (0.25rem)", type: "number", default: "0.25", unit: "rem" },
      { key: "2", label: "2 (0.5rem)", type: "number", default: "0.5", unit: "rem" },
      { key: "3", label: "3 (0.75rem)", type: "number", default: "0.75", unit: "rem" },
      { key: "4", label: "4 (1rem)", type: "number", default: "1", unit: "rem" },
      { key: "5", label: "5 (1.25rem)", type: "number", default: "1.25", unit: "rem" },
      { key: "6", label: "6 (1.5rem)", type: "number", default: "1.5", unit: "rem" },
      { key: "8", label: "8 (2rem)", type: "number", default: "2", unit: "rem" },
      { key: "10", label: "10 (2.5rem)", type: "number", default: "2.5", unit: "rem" },
      { key: "12", label: "12 (3rem)", type: "number", default: "3", unit: "rem" },
      { key: "16", label: "16 (4rem)", type: "number", default: "4", unit: "rem" },
      { key: "20", label: "20 (5rem)", type: "number", default: "5", unit: "rem" },
      { key: "24", label: "24 (6rem)", type: "number", default: "6", unit: "rem" }
    ]},
    { id: "typography", name: "Typography", icon: "🔤", fields: [
      { key: "font-family-base", label: "Base Font", type: "text", default: "system-ui, -apple-system, sans-serif" },
      { key: "font-family-mono", label: "Monospace Font", type: "text", default: "ui-monospace, SFMono-Regular, monospace" },
      { key: "font-weight-normal", label: "Normal Weight", type: "number", default: "400" },
      { key: "font-weight-medium", label: "Medium Weight", type: "number", default: "500" },
      { key: "font-weight-bold", label: "Bold Weight", type: "number", default: "700" },
      { key: "font-size-xs", label: "XS (0.75rem)", type: "number", default: "0.75", unit: "rem" },
      { key: "font-size-sm", label: "SM (0.875rem)", type: "number", default: "0.875", unit: "rem" },
      { key: "font-size-base", label: "Base (1rem)", type: "number", default: "1", unit: "rem" },
      { key: "font-size-lg", label: "LG (1.125rem)", type: "number", default: "1.125", unit: "rem" },
      { key: "font-size-xl", label: "XL (1.25rem)", type: "number", default: "1.25", unit: "rem" },
      { key: "font-size-2xl", label: "2XL (1.5rem)", type: "number", default: "1.5", unit: "rem" },
      { key: "font-size-3xl", label: "3XL (1.875rem)", type: "number", default: "1.875", unit: "rem" },
      { key: "font-size-4xl", label: "4XL (2.25rem)", type: "number", default: "2.25", unit: "rem" },
      { key: "line-height-tight", label: "Tight (1.25)", type: "number", default: "1.25" },
      { key: "line-height-normal", label: "Normal (1.5)", type: "number", default: "1.5" },
      { key: "line-height-relaxed", label: "Relaxed (1.75)", type: "number", default: "1.75" },
      { key: "letter-spacing-tight", label: "Tight (-0.02em)", type: "number", default: "-0.02", unit: "em" },
      { key: "letter-spacing-normal", label: "Normal (0)", type: "number", default: "0", unit: "em" },
      { key: "letter-spacing-wide", label: "Wide (0.02em)", type: "number", default: "0.02", unit: "em" }
    ]},
    { id: "border-radius", name: "Border Radius", icon: "🔘", fields: [
      { key: "none", label: "None", type: "number", default: "0", unit: "rem" },
      { key: "sm", label: "SM (0.125rem)", type: "number", default: "0.125", unit: "rem" },
      { key: "md", label: "MD (0.375rem)", type: "number", default: "0.375", unit: "rem" },
      { key: "lg", label: "LG (0.5rem)", type: "number", default: "0.5", unit: "rem" },
      { key: "xl", label: "XL (0.75rem)", type: "number", default: "0.75", unit: "rem" },
      { key: "2xl", label: "2XL (1rem)", type: "number", default: "1", unit: "rem" },
      { key: "full", label: "Full (9999px)", type: "text", default: "9999px" }
    ]},
    { id: "shadows", name: "Shadows", icon: "🌫️", fields: [
      { key: "none", label: "None", type: "text", default: "none" },
      { key: "sm", label: "SM", type: "text", default: "0 1px 2px 0 rgba(0, 0, 0, 0.05)" },
      { key: "md", label: "MD", type: "text", default: "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)" },
      { key: "lg", label: "LG", type: "text", default: "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)" },
      { key: "xl", label: "XL", type: "text", default: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)" },
      { key: "2xl", label: "2XL", type: "text", default: "0 25px 50px -12px rgba(0, 0, 0, 0.25)" },
      { key: "inner", label: "Inner", type: "text", default: "inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)" }
    ]},
    { id: "z-index", name: "Z-Index", icon: "📐", fields: [
      { key: "hide", label: "Hide", type: "number", default: "-1" },
      { key: "base", label: "Base", type: "number", default: "0" },
      { key: "dropdown", label: "Dropdown", type: "number", default: "1000" },
      { key: "sticky", label: "Sticky", type: "number", default: "1100" },
      { key: "modal", label: "Modal", type: "number", default: "1200" },
      { key: "popover", label: "Popover", type: "number", default: "1300" },
      { key: "tooltip", label: "Tooltip", type: "number", default: "1400" },
      { key: "toast", label: "Toast", type: "number", default: "1500" }
    ]}
  ];

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function collectTokens(root) {
    var tokens = {};
    CATEGORIES.forEach(function(cat) {
      tokens[cat.id] = {};
      cat.fields.forEach(function(f) {
        var el = root.querySelector("#dte-" + cat.id + "-" + f.key);
        if (el) {
          var val = el.value;
          if (f.unit && val && !isNaN(val)) val = val + f.unit;
          tokens[cat.id][f.key] = val || f.default || "";
        }
      });
    });
    return tokens;
  }

  function exportJSON(tokens) {
    var out = {};
    Object.keys(tokens).forEach(function(cat) {
      out[cat] = tokens[cat];
    });
    return JSON.stringify(out, null, 2);
  }

  function exportCSS(tokens) {
    var lines = [":root {"];
    Object.keys(tokens).forEach(function(cat) {
      Object.keys(tokens[cat]).forEach(function(key) {
        var val = tokens[cat][key];
        var name = "--" + cat + "-" + key;
        lines.push("  " + name + ": " + val + ";");
      });
    });
    lines.push("}");
    return lines.join("\n");
  }

  function exportSCSS(tokens) {
    var lines = [];
    Object.keys(tokens).forEach(function(cat) {
      Object.keys(tokens[cat]).forEach(function(key) {
        var val = tokens[cat][key];
        var name = "$" + cat + "-" + key.replace(/-/g, "-");
        lines.push(name + ": " + val + ";");
      });
    });
    return lines.join("\n");
  }

  function exportFigma(tokens) {
    var figma = { global: {}, themes: { light: {}, dark: {} } };
    Object.keys(tokens).forEach(function(cat) {
      figma.global[cat] = {};
      Object.keys(tokens[cat]).forEach(function(key) {
        figma.global[cat][key] = { value: tokens[cat][key], type: getFigmaType(cat) };
      });
    });
    return JSON.stringify(figma, null, 2);
  }

  function getFigmaType(cat) {
    if (cat === "colors") return "color";
    if (cat === "spacing") return "dimension";
    if (cat === "typography") return "typography";
    if (cat === "border-radius") return "borderRadius";
    if (cat === "shadows") return "shadow";
    if (cat === "z-index") return "number";
    return "other";
  }

  function exportStyleDictionary(tokens) {
    var sd = { properties: {} };
    Object.keys(tokens).forEach(function(cat) {
      sd.properties[cat] = {};
      Object.keys(tokens[cat]).forEach(function(key) {
        sd.properties[cat][key] = {
          value: tokens[cat][key],
          type: getSDType(cat)
        };
      });
    });
    return JSON.stringify(sd, null, 2);
  }

  function getSDType(cat) {
    if (cat === "colors") return "color";
    if (cat === "spacing") return "dimension";
    if (cat === "typography") return "fontSizes";
    if (cat === "border-radius") return "borderRadius";
    if (cat === "shadows") return "shadow";
    if (cat === "z-index") return "zIndex";
    return "other";
  }

  function exportThemeUI(tokens) {
    var lines = ["export default {"];
    Object.keys(tokens).forEach(function(cat) {
      lines.push("  " + cat + ": {");
      Object.keys(tokens[cat]).forEach(function(key) {
        lines.push("    " + key + ": '" + tokens[cat][key] + "',");
      });
      lines.push("  },");
    });
    lines.push("}");
    return lines.join("\n");
  }

  function exportTailwind(tokens) {
    var lines = ["/** @type {import('tailwindcss').Config} */", "module.exports = {", "  theme: {", "    extend: {"];
    if (tokens.colors) {
      lines.push("      colors: {");
      Object.keys(tokens.colors).forEach(function(key) {
        lines.push("        " + key + ": '" + tokens.colors[key] + "',");
      });
      lines.push("      },");
    }
    if (tokens.spacing) {
      lines.push("      spacing: {");
      Object.keys(tokens.spacing).forEach(function(key) {
        lines.push("        " + key + ": '" + tokens.spacing[key] + "',");
      });
      lines.push("      },");
    }
    if (tokens.typography) {
      lines.push("      fontSize: {");
      Object.keys(tokens.typography).filter(function(k) { return k.startsWith("font-size-"); }).forEach(function(key) {
        var name = key.replace("font-size-", "");
        lines.push("        " + name + ": '" + tokens.typography[key] + "',");
      });
      lines.push("      },");
      lines.push("      fontFamily: {");
      lines.push("        base: '" + (tokens.typography["font-family-base"] || "system-ui") + "',");
      lines.push("        mono: '" + (tokens.typography["font-family-mono"] || "monospace") + "',");
      lines.push("      },");
    }
    if (tokens["border-radius"]) {
      lines.push("      borderRadius: {");
      Object.keys(tokens["border-radius"]).forEach(function(key) {
        lines.push("        " + key + ": '" + tokens["border-radius"][key] + "',");
      });
      lines.push("      },");
    }
    if (tokens.shadows) {
      lines.push("      boxShadow: {");
      Object.keys(tokens.shadows).forEach(function(key) {
        lines.push("        " + key + ": '" + tokens.shadows[key] + "',");
      });
      lines.push("      },");
    }
    if (tokens["z-index"]) {
      lines.push("      zIndex: {");
      Object.keys(tokens["z-index"]).forEach(function(key) {
        lines.push("        " + key + ": " + tokens["z-index"][key] + ",");
      });
      lines.push("      },");
    }
    lines.push("    }", "  }", "};");
    return lines.join("\n");
  }

  function exportChakra(tokens) {
    var lines = ["import { extendTheme } from '@chakra-ui/react'", "", "export default extendTheme({"];
    if (tokens.colors) {
      lines.push("  colors: {");
      Object.keys(tokens.colors).forEach(function(key) {
        lines.push("    " + key + ": '" + tokens.colors[key] + "',");
      });
      lines.push("  },");
    }
    if (tokens.spacing) {
      lines.push("  space: {");
      Object.keys(tokens.spacing).forEach(function(key) {
        lines.push("    " + key + ": '" + tokens.spacing[key] + "',");
      });
      lines.push("  },");
    }
    if (tokens.typography) {
      lines.push("  fontSizes: {");
      Object.keys(tokens.typography).filter(function(k) { return k.startsWith("font-size-"); }).forEach(function(key) {
        var name = key.replace("font-size-", "");
        lines.push("    " + name + ": '" + tokens.typography[key] + "',");
      });
      lines.push("  },");
      lines.push("  fonts: {");
      lines.push("    body: '" + (tokens.typography["font-family-base"] || "system-ui") + "',");
      lines.push("    mono: '" + (tokens.typography["font-family-mono"] || "monospace") + "',");
      lines.push("  },");
    }
    lines.push("})");
    return lines.join("\n");
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function render(root, tool) {
    var categoryHtml = "";
    CATEGORIES.forEach(function(cat) {
      categoryHtml += '<div class="field" style="margin-top:14px"><label class="lbl"><span>' + cat.icon + ' ' + cat.name + '</span></label></div>';
      cat.fields.forEach(function(f) {
        var type = f.type === "color" ? "color" : (f.type === "number" ? "number" : "text");
        var step = f.type === "number" ? ' step="0.01"' : "";
        var min = f.type === "number" ? ' min="0"' : "";
        var unit = f.unit ? ' <span class="hint" style="margin-left:8px">' + f.unit + '</span>' : "";
        categoryHtml += '<div class="grid2" style="margin-top:8px">' +
          '<div class="field" style="flex:1"><label class="lbl" for="dte-' + cat.id + '-' + f.key + '"><span>' + f.label + '</span></label><input class="inp" id="dte-' + cat.id + '-' + f.key + '" type="' + type + '"' + step + min + ' value="' + esc(f.default) + '"' + unit + '></div>' +
          '</div>';
      });
    });

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Design Tokens</b></div>' +
      '<div class="pane-b" style="max-height:70vh;overflow:auto">' +

      categoryHtml +

      '<div class="btn-row" style="margin-top:16px">' +
      '<button class="btn btn--primary" type="button" id="dte-load-preset">Load Preset</button>' +
      '<button class="btn" type="button" id="dte-reset">Reset</button>' +
      '</div>' +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Export</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="dte-format"><span>format</span></label>' +
      '<select class="sel" id="dte-format">' +
      Object.keys(FORMATS).map(function(k) { return '<option value="' + k + '">' + FORMATS[k].name + '</option>'; }).join('') +
      '</select>' +
      '</div>' +

      '<div class="btn-row">' +
       '<button class="btn btn--primary" type="button" id="dte-export">Generate Export</button>' +
       '<button class="btn" type="button" id="dte-copy">Copy</button>' +
       '<button class="btn" type="button" id="dte-download">Download</button>' +
       '</div>' +

      '<div class="callout" data-tone="warn" id="dte-disclaimer" hidden>' +
      '<strong>Disclaimer:</strong> Exported tokens are raw values. Adapt naming conventions to your project conventions.' +
      '</div>' +

      '<div class="out" id="dte-output" style="margin-top:14px;max-height:50vh;overflow:auto"></div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      format: root.querySelector("#dte-format"),
      export: root.querySelector("#dte-export"),
      copy: root.querySelector("#dte-copy"),
      download: root.querySelector("#dte-download"),
      reset: root.querySelector("#dte-reset"),
      disclaimer: root.querySelector("#dte-disclaimer"),
      output: root.querySelector("#dte-output")
    };

    function generateExport() {
      var tokens = collectTokens(root);
      var format = el.format.value;
      var output = "";

      switch (format) {
        case "json": output = exportJSON(tokens); break;
        case "css": output = exportCSS(tokens); break;
        case "scss": output = exportSCSS(tokens); break;
        case "figma": output = exportFigma(tokens); break;
        case "style-dictionary": output = exportStyleDictionary(tokens); break;
        case "theme-ui": output = exportThemeUI(tokens); break;
        case "tailwind": output = exportTailwind(tokens); break;
        case "chakra": output = exportChakra(tokens); break;
      }

      el.output.textContent = output;
      el.output.hidden = false;
      el.disclaimer.hidden = false;
      TK.toast("Export generated (" + format + ")");
    }

    function copyExport() {
      if (el.output.textContent) TK.copyFrom(el.copy, el.output.textContent);
    }

    function downloadExport() {
      var format = el.format.value;
      var ext = FORMATS[format].ext;
      var mime = FORMATS[format].mime;
      var blob = new Blob([el.output.textContent], { type: mime });
      TK.download("design-tokens." + ext, blob, mime);
    }

    function loadPreset() {
      // Could add preset loading logic here
      TK.toast("Preset loading not implemented yet");
    }

    function reset() {
      CATEGORIES.forEach(function(cat) {
        cat.fields.forEach(function(f) {
          var el = root.querySelector("#dte-" + cat.id + "-" + f.key);
          if (el) el.value = f.default;
        });
      });
      el.output.textContent = "";
      el.output.hidden = true;
      el.disclaimer.hidden = true;
    }

    el.export.addEventListener("click", generateExport);
    el.copy.addEventListener("click", function() { TK.copyFrom(el.copy, el.output.textContent); });
    el.download.addEventListener("click", function() {
      var format = el.format.value;
      var ext = FORMATS[format].ext;
      var mime = FORMATS[format].mime;
      var blob = new Blob([el.output.textContent], { type: mime });
      TK.download("design-tokens." + ext, blob, mime);
    });
    el.reset.addEventListener("click", reset);
    document.querySelector("#dte-load-preset").addEventListener("click", loadPreset);

    el.disclaimer.hidden = true;
  }

  TK.mount("design-token-exporter", render);
})();
