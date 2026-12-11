/* ==========================================================================
   DevstackIO Tools — Schema Markup Generator
   Generates JSON-LD structured data: organisation, person, product, article
   and breadcrumb. Output is copyable and downloadable as a .json-ld file.
   Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  function escAttr(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function cleanUrl(s) {
    var u = String(s).trim();
    if (!u) return "";
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    return u;
  }

  var SCHEMAS = {
    Organisation: {
      label: "Organisation",
      fields: [
        { id: "schema-org-name", property: "name", type: "text", label: "organisation name", required: true },
        { id: "schema-org-url", property: "url", type: "url", label: "URL", required: false },
        { id: "schema-org-logo", property: "logo", type: "url", label: "logo URL", required: false },
        { id: "schema-org-description", property: "description", type: "textarea", label: "description", required: false }
      ]
    },
    Person: {
      label: "Person",
      fields: [
        { id: "schema-person-name", property: "name", type: "text", label: "name", required: true },
        { id: "schema-person-job", property: "jobTitle", type: "text", label: "job title", required: false },
        { id: "schema-person-url", property: "url", type: "url", label: "URL", required: false },
        { id: "schema-person-email", property: "email", type: "text", label: "email", required: false }
      ]
    },
    Product: {
      label: "Product",
      fields: [
        { id: "schema-product-name", property: "name", type: "text", label: "product name", required: true },
        { id: "schema-product-price", property: "price", type: "text", label: "price", required: false },
        { id: "schema-product-currency", property: "priceCurrency", type: "text", label: "currency", required: false },
        { id: "schema-product-description", property: "description", type: "textarea", label: "description", required: false }
      ]
    },
    Article: {
      label: "Article",
      fields: [
        { id: "schema-article-headline", property: "headline", type: "text", label: "headline", required: true },
        { id: "schema-article-url", property: "url", type: "url", label: "URL", required: false },
        { id: "schema-article-date", property: "datePublished", type: "text", label: "date published", required: false },
        { id: "schema-article-author", property: "author", type: "text", label: "author", required: false }
      ]
    },
    BreadcrumbList: {
      label: "Breadcrumb List",
      fields: [
        { id: "schema-breadcrumb-links", property: null, type: "textarea", label: "links (title | URL, one per line)", required: true }
      ]
    }
  };

  function render(root) {
    var schemaHtml = Object.keys(SCHEMAS).map(function (key) {
      var s = SCHEMAS[key];
      var fieldsHtml = s.fields.map(function (f) {
        var input;
        if (f.type === "textarea") {
          input = '<textarea class="tinp" id="' + f.id + '" rows="3" spellcheck="false" placeholder="enter ' + f.label + '"></textarea>';
        } else {
          input = '<input class="inp" id="' + f.id + '" type="' + f.type + '" spellcheck="false" autocomplete="off" placeholder="enter ' + f.label + '">';
        }
        return (
          '<div class="field">' +
          '<label class="lbl" for="' + f.id + '"><span>' + f.label + '</span></label>' +
          input +
          '</div>'
        );
      }).join("");
      return (
        '<div id="schema-' + key + '" class="schema-panel" style="display:none">' +
        fieldsHtml +
        '</div>'
      );
    }).join("");

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Schema</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="schema-type"><span>schema type</span></label>' +
      '<select class="sel" id="schema-type">' +
      '<option value="Organisation">Organisation</option>' +
      '<option value="Person">Person</option>' +
      '<option value="Product">Product</option>' +
      '<option value="Article">Article</option>' +
      '<option value="BreadcrumbList">Breadcrumb List</option>' +
      "</select>" +
      "</div>" +

      schemaHtml +

      '<div class="field" id="schema-extra-field" style="margin-top:14px">' +
      '<label class="lbl" for="schema-extra"><span>custom properties</span></label>' +
      '<textarea class="tinp" id="schema-extra" rows="4" spellcheck="false" ' +
      'placeholder="{\n  \"sameAs\": [\"https://twitter.com/example\"]\n}">' +
      '</textarea>' +
      '<p class="hint">Extra JSON-LD properties, merged into the schema object.</p>' +
      "</div>" +

      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Output</b></div>' +
      '<div class="pane-b">' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="schema-stat-type">—</b><span>type</span></div>' +
      '<div class="stat"><b id="schema-stat-bytes">—</b><span>bytes</span></div>' +
      "</div>" +

      '<div class="field" style="margin-top:14px">' +
      '<div class="lbl"><span id="schema-output-title">schema.json-ld</span>' +
      '<button class="copy" type="button" id="schema-copy">copy</button></div>' +
      '<textarea class="tinp" id="schema-output" rows="14" readonly spellcheck="false" ' +
      'aria-labelledby="schema-output-title"></textarea>' +
      "</div>" +

      '<div class="note">Paste the output inside a &lt;script type="application/ld+json"&gt; block in your page head.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="schema-download">download schema.json-ld</button>' +
      '</div>' +

      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      type: root.querySelector("#schema-type"),
      extra: root.querySelector("#schema-extra"),
      output: root.querySelector("#schema-output"),
      statType: root.querySelector("#schema-stat-type"),
      statBytes: root.querySelector("#schema-stat-bytes"),
      copy: root.querySelector("#schema-copy"),
      download: root.querySelector("#schema-download")
    };

    var missing = [];
    Object.keys(el).forEach(function (key) {
      if (!el[key]) missing.push(key);
    });
    if (missing.length) {
      throw new Error("Missing elements: " + missing.join(", "));
    }

    var state = { text: "" };

    function build() {
      var type = el.type.value;
      var schema = SCHEMAS[type];
      var obj = { "@context": "https://schema.org", "@type": type };

      schema.fields.forEach(function (f) {
        var node = document.getElementById(f.id);
        if (!node) return;
        var val = node.value.trim();
        if (!val) return;

        if (f.id === "schema-breadcrumb-links") {
          var items = [];
          val.split("\n").forEach(function (line) {
            var parts = line.split("|");
            if (parts.length >= 2) {
              items.push({
                "@type": "ListItem",
                position: items.length + 1,
                name: escAttr(parts[0].trim()),
                item: escAttr(cleanUrl(parts[1].trim()))
              });
            }
          });
          if (items.length) {
            obj.itemListElement = items;
          }
        } else if (f.property) {
          obj[f.property] = escAttr(val);
        }
      });

      /* Custom extra properties */
      var extra = el.extra.value.trim();
      if (extra) {
        try {
          var extraObj = JSON.parse(extra);
          Object.keys(extraObj).forEach(function (k) {
            obj[k] = extraObj[k];
          });
        } catch (e) {
          /* Ignore invalid JSON in extra properties */
        }
      }

      var text = JSON.stringify(obj, null, 2) + "\n";
      state.text = text;
      el.output.value = text;

      el.statType.textContent = type;
      var bytes = new TextEncoder().encode(text).length;
      el.statBytes.textContent = TK.fmt(bytes);
    }

    var update = TK.debounce(build, 80);

    TK.$$("[id^=schema-]").forEach(function (node) {
      node.addEventListener("input", update);
    });

    el.type.addEventListener("change", function () {
      Object.keys(SCHEMAS).forEach(function (key) {
        var panel = document.getElementById("schema-" + key);
        if (panel) panel.style.display = "none";
      });
      var selected = document.getElementById("schema-" + el.type.value);
      if (selected) selected.style.display = "";
      build();
    });

    el.copy.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to copy yet");
      TK.copyFrom(el.copy, state.text);
    });

    el.download.addEventListener("click", function () {
      if (!state.text) return TK.toast("Nothing to download yet");
      TK.download("schema.json-ld", state.text, "application/ld+json;charset=utf-8");
    });

    /* Show the first schema panel by default */
    Object.keys(SCHEMAS).forEach(function (key) {
      var panel = document.getElementById("schema-" + key);
      if (panel) panel.style.display = key === "Organisation" ? "" : "none";
    });

    build();
  }

  render.about =
    "<p><b>Schema.org.</b> JSON-LD structured data helps search engines "
    + "understand your page content. It is embedded in a "
    + "&lt;script type=\"application/ld+json\"&gt; block in the page head.</p>"
    + "<p><b>Types.</b> Organisation describes a company or institution. "
    + "Person describes an individual. Product describes an item for sale. "
    + "Article describes a news or blog article. Breadcrumb List describes "
    + "the navigation path to the current page.</p>"
    + "<p><b>Custom properties.</b> Extra JSON-LD properties can be pasted "
    + "as raw JSON and will be merged into the output object.</p>"
    + "<p><b>Privacy.</b> The schema is assembled in this tab. Nothing is "
    + "uploaded or stored.</p>";

  TK.mount("schema-markup", render);
})();
