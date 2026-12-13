/* ==========================================================================
   Devstackio Tools — GST Invoice Generator
   A tax invoice for an Indian supplier: line items with HSN and rate, the
   CGST/SGST split for a sale inside the state, IGST for a sale across it, a
   rate-wise summary and the amount in words. Prints A4 or saves as a
   standalone page.
   ========================================================================== */

(function () {
  "use strict";

  var GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
  var GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  /* GSTIN carries a check character: the first 14 characters weighted 1 and
     2 in turn, each product split into its base-36 digits. A typo in the
     number is caught here rather than by the portal. */
  function gstinChecksum(gstin) {
    var sum = 0;
    for (var i = 0; i < 14; i++) {
      var v = GSTIN_CHARS.indexOf(gstin.charAt(i));
      if (v < 0) return null;
      var p = v * (i % 2 === 0 ? 1 : 2);
      sum += Math.floor(p / 36) + (p % 36);
    }
    return GSTIN_CHARS.charAt((36 - (sum % 36)) % 36);
  }

  var money = DevSheet.money;
  var rupeesInWords = DevSheet.rupees;

  function esc(s) {
    return TK.esc(String(s == null ? "" : s));
  }

  function render(root) {
    var state = {
      items: [newItem()],
      mode: "intra",
      roundOff: true
    };

    function newItem() {
      return { desc: "", hsn: "", qty: 1, rate: 0, gst: 18 };
    }

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Invoice</b><span class="faint">nothing is uploaded</span></div>' +
      '<div class="pane-b">' +
      '<div class="field"><label class="lbl" for="gi-seller"><span>your business</span></label>' +
      '<input class="inp" id="gi-seller" placeholder="Registered name" autocomplete="organization"></div>' +
      '<div class="field"><label class="lbl" for="gi-seller-addr"><span>your address</span></label>' +
      '<textarea class="tinp" id="gi-seller-addr" style="min-height:64px" placeholder="Street, city, state, PIN"></textarea></div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="gi-gstin"><span>your GSTIN</span></label>' +
      '<input class="inp" id="gi-gstin" maxlength="15" placeholder="27ABCDE1234F1Z5"></div>' +
      '<div class="field"><label class="lbl" for="gi-state"><span>state / UT</span></label>' +
      '<input class="inp" id="gi-state" placeholder="Maharashtra"></div>' +
      "</div>" +
      '<div class="field"><label class="lbl" for="gi-buyer"><span>billed to</span></label>' +
      '<input class="inp" id="gi-buyer" placeholder="Customer name" autocomplete="organization"></div>' +
      '<div class="field"><label class="lbl" for="gi-buyer-addr"><span>customer address</span></label>' +
      '<textarea class="tinp" id="gi-buyer-addr" style="min-height:64px" placeholder="Street, city, state, PIN"></textarea></div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="gi-buyer-gstin"><span>customer GSTIN</span></label>' +
      '<input class="inp" id="gi-buyer-gstin" maxlength="15" placeholder="optional"></div>' +
      '<div class="field"><label class="lbl" for="gi-supply"><span>place of supply</span></label>' +
      '<input class="inp" id="gi-supply" placeholder="Maharashtra"></div>' +
      "</div>" +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="gi-no"><span>invoice number</span></label>' +
      '<input class="inp" id="gi-no" placeholder="INV-001"></div>' +
      '<div class="field"><label class="lbl" for="gi-date"><span>date</span></label>' +
      '<input class="inp" id="gi-date" type="date"></div>' +
      "</div>" +
      '<div class="field"><div class="lbl"><span>the sale</span></div>' +
      '<div class="seg" id="gi-mode">' +
      '<button type="button" data-mode="intra" aria-pressed="true">within the state</button>' +
      '<button type="button" data-mode="inter" aria-pressed="false">across states</button>' +
      "</div>" +
      '<p class="hint">Inside the state the tax splits into CGST and SGST. Across states it is charged as IGST once.</p>' +
      "</div>" +
      '<label class="chk" for="gi-round"><input type="checkbox" id="gi-round" checked>' +
      "<span>Round the total to the nearest rupee and show the round-off</span></label>" +
      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Items and totals</b><span id="gi-warn" class="faint"></span></div>' +
      '<div class="pane-b">' +
      '<div id="gi-items"></div>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="gi-add">add a line</button></div>' +
      '<div class="statgrid" style="margin-top:16px">' +
      '<div class="stat"><span>taxable value</span><b id="gi-taxable">—</b></div>' +
      '<div class="stat"><span>tax</span><b id="gi-tax">—</b></div>' +
      '<div class="stat stat--sig"><span>invoice total</span><b id="gi-total">—</b></div>' +
      "</div>" +
      '<div class="tbl-wrap" style="margin-top:14px"><table class="tbl">' +
      '<thead><tr><th>rate</th><th class="num">taxable</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">IGST</th></tr></thead>' +
      '<tbody id="gi-rows"></tbody></table></div>' +
      '<div class="field" style="margin-top:14px"><div class="out" id="gi-words">—</div></div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="gi-print">save as PDF</button>' +
      '<button class="btn" type="button" id="gi-html">download the page</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      seller: root.querySelector("#gi-seller"),
      sellerAddr: root.querySelector("#gi-seller-addr"),
      gstin: root.querySelector("#gi-gstin"),
      state: root.querySelector("#gi-state"),
      buyer: root.querySelector("#gi-buyer"),
      buyerAddr: root.querySelector("#gi-buyer-addr"),
      buyerGstin: root.querySelector("#gi-buyer-gstin"),
      supply: root.querySelector("#gi-supply"),
      no: root.querySelector("#gi-no"),
      date: root.querySelector("#gi-date"),
      mode: root.querySelector("#gi-mode"),
      round: root.querySelector("#gi-round"),
      items: root.querySelector("#gi-items"),
      add: root.querySelector("#gi-add"),
      warn: root.querySelector("#gi-warn"),
      taxable: root.querySelector("#gi-taxable"),
      tax: root.querySelector("#gi-tax"),
      total: root.querySelector("#gi-total"),
      rows: root.querySelector("#gi-rows"),
      words: root.querySelector("#gi-words"),
      print: root.querySelector("#gi-print"),
      html: root.querySelector("#gi-html")
    };

    if (!el.date.value) {
      var d = new Date();
      el.date.value = d.toISOString().slice(0, 10);
    }

    /* --------------------------------------------------------- the lines */

    function paintItems() {
      var html = "";
      for (var i = 0; i < state.items.length; i++) {
        var it = state.items[i];
        html +=
          '<div class="field" data-item="' + i + '">' +
          '<div class="lbl"><span>item ' + (i + 1) + "</span>" +
          (state.items.length > 1
            ? '<button class="copy" type="button" data-del="' + i + '">remove</button>'
            : "") +
          "</div>" +
          '<div class="grid3">' +
          '<div class="field"><label class="lbl" for="gi-d' + i + '"><span>description</span></label>' +
          '<input class="inp" id="gi-d' + i + '" data-k="desc" data-i="' + i + '" value="' + esc(it.desc) + '" placeholder="Service or goods"></div>' +
          '<div class="field"><label class="lbl" for="gi-h' + i + '"><span>HSN / SAC</span></label>' +
          '<input class="inp" id="gi-h' + i + '" data-k="hsn" data-i="' + i + '" value="' + esc(it.hsn) + '" placeholder="9983"></div>' +
          '<div class="field"><label class="lbl" for="gi-q' + i + '"><span>quantity</span></label>' +
          '<input class="inp" id="gi-q' + i + '" type="number" min="0" step="0.01" data-k="qty" data-i="' + i + '" value="' + esc(it.qty) + '"></div>' +
          "</div>" +
          '<div class="grid3" style="margin-top:10px">' +
          '<div class="field"><label class="lbl" for="gi-r' + i + '"><span>rate</span></label>' +
          '<input class="inp" id="gi-r' + i + '" type="number" min="0" step="0.01" data-k="rate" data-i="' + i + '" value="' + esc(it.rate) + '"></div>' +
          '<div class="field"><label class="lbl" for="gi-g' + i + '"><span>GST %</span></label>' +
          '<select class="sel" id="gi-g' + i + '" data-k="gst" data-i="' + i + '">' +
          [0, 0.25, 3, 5, 12, 18, 28]
            .map(function (r) {
              return (
                '<option value="' + r + '"' + (Number(it.gst) === r ? " selected" : "") + ">" +
                (r === 0 ? "exempt" : r + "%") + "</option>"
              );
            })
            .join("") +
          "</select></div>" +
          '<div class="field"><label class="lbl"><span>line total</span><b data-line="' + i + '">—</b></label></div>' +
          "</div>" +
          "</div>";
      }
      el.items.innerHTML = html;
    }

    /* ------------------------------------------------------------ totals */

    function compute() {
      var buckets = {};
      var taxable = 0;
      var tax = 0;
      var lines = [];

      for (var i = 0; i < state.items.length; i++) {
        var it = state.items[i];
        var base = Math.max(0, (Number(it.qty) || 0) * (Number(it.rate) || 0));
        var rate = Number(it.gst) || 0;
        var lineTax = (base * rate) / 100;
        taxable += base;
        tax += lineTax;
        lines.push({ base: base, tax: lineTax });
        if (!buckets[rate]) buckets[rate] = { rate: rate, base: 0, tax: 0 };
        buckets[rate].base += base;
        buckets[rate].tax += lineTax;
      }

      var gross = taxable + tax;
      var roundOff = 0;
      if (el.round.checked) {
        roundOff = Math.round(gross) - gross;
      }
      var total = gross + roundOff;

      return {
        taxable: taxable,
        tax: tax,
        gross: gross,
        roundOff: roundOff,
        total: total,
        buckets: buckets,
        lines: lines
      };
    }

    function paint() {
      var t = compute();

      var rows = "";
      var rates = Object.keys(t.buckets).sort(function (a, b) {
        return Number(a) - Number(b);
      });
      for (var i = 0; i < rates.length; i++) {
        var b = t.buckets[rates[i]];
        var half = state.mode === "intra" ? b.tax / 2 : 0;
        rows +=
          "<tr>" +
          "<td>" + (Number(b.rate) === 0 ? "exempt" : Number(b.rate) + "%") + "</td>" +
          '<td class="num">' + money(b.base) + "</td>" +
          '<td class="num">' + (state.mode === "intra" ? money(half) : "—") + "</td>" +
          '<td class="num">' + (state.mode === "intra" ? money(half) : "—") + "</td>" +
          '<td class="num">' + (state.mode === "intra" ? "—" : money(b.tax)) + "</td>" +
          "</tr>";
      }
      if (!rates.length) rows = '<tr><td colspan="5" class="faint">No lines yet.</td></tr>';
      el.rows.innerHTML = rows;

      el.taxable.textContent = "₹" + money(t.taxable);
      el.tax.textContent = "₹" + money(t.tax);
      el.total.textContent = "₹" + money(t.total);
      el.words.textContent =
        "Rupees " + rupeesInWords(t.total) + " only";

      var nodes = el.items.querySelectorAll("[data-line]");
      for (var j = 0; j < nodes.length; j++) {
        var n = Number(nodes[j].getAttribute("data-line"));
        nodes[j].textContent = "₹" + money(t.lines[n] ? t.lines[n].base + t.lines[n].tax : 0);
      }

      /* GSTIN check: a warning, never a block, because the reader may be
         invoicing a customer who has not registered yet */
      var g = (el.gstin.value || "").trim().toUpperCase();
      var msgs = [];
      if (g) {
        if (!GSTIN_RE.test(g)) {
          msgs.push("That GSTIN is not 15 characters in the standard shape.");
        } else if (gstinChecksum(g) !== g.charAt(14)) {
          msgs.push("That GSTIN's check character does not match — likely a typo.");
        }
      }
      if (state.mode === "intra" && el.supply.value && el.state.value) {
        var a = el.state.value.trim().toLowerCase();
        var b2 = el.supply.value.trim().toLowerCase();
        if (a && b2 && a !== b2) {
          msgs.push("The place of supply differs from your state, so this is an inter-state sale.");
        }
      }
      el.warn.textContent = msgs.length ? "check" : "";
      el.warn.className = msgs.length ? "sig" : "faint";
      return { totals: t, warn: msgs };
    }

    /* ------------------------------------------------------------ the sheet */

    function sheetHtml() {
      var built = paint();
      var t = built.totals;
      var mode = state.mode;

      var itemRows = "";
      for (var i = 0; i < state.items.length; i++) {
        var it = state.items[i];
        var line = t.lines[i];
        itemRows +=
          "<tr>" +
          "<td>" + esc(it.desc || "—") + (it.hsn ? "<br><span style=\"font-size:9px;color:#666\">HSN " + esc(it.hsn) + "</span>" : "") + "</td>" +
          '<td class="n">' + esc(it.qty) + "</td>" +
          '<td class="n">' + money(Number(it.rate) || 0) + "</td>" +
          '<td class="n">' + money(line.base) + "</td>" +
          '<td class="n">' + (Number(it.gst) || 0) + "%</td>" +
          '<td class="n">' + money(line.base + line.tax) + "</td>" +
          "</tr>";
      }

      var taxRows = "";
      var rates = Object.keys(t.buckets).sort(function (a, b) {
        return Number(a) - Number(b);
      });
      for (var k = 0; k < rates.length; k++) {
        var b = t.buckets[rates[k]];
        taxRows +=
          "<tr><td>" + (Number(b.rate) === 0 ? "Exempt" : Number(b.rate) + "%") + "</td>" +
          '<td class="n">' + money(b.base) + "</td>" +
          '<td class="n">' + money(mode === "intra" ? b.tax / 2 : 0) + "</td>" +
          '<td class="n">' + money(mode === "intra" ? b.tax / 2 : 0) + "</td>" +
          '<td class="n">' + money(mode === "inter" ? b.tax : 0) + "</td></tr>";
      }

      var css =
        ".hd{display:flex;justify-content:space-between;gap:18px;border-bottom:2px solid #111;padding-bottom:10px}" +
        ".hd h1{font-size:19px}.hd .meta{text-align:right;font-size:10px;color:#444;line-height:1.6}" +
        ".parties{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}" +
        ".party b{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#666;margin-bottom:4px}" +
        ".party div{white-space:pre-line;font-size:11px}" +
        ".items{margin-top:16px}" +
        ".sum{display:grid;grid-template-columns:1fr 62mm;gap:14px;margin-top:14px}" +
        ".tot{font-size:11px}.tot td{border:0;padding:3px 0}.tot .k{color:#555}" +
        ".tot .grand{border-top:1px solid #111;font-weight:600;font-size:12.5px}" +
        ".words{margin-top:12px;font-size:10.5px;padding:7px 9px;background:#f4f4f4;border:1px solid #ddd}" +
        ".sign{margin-top:22px;display:flex;justify-content:flex-end}" +
        ".sign div{width:60mm;border-top:1px solid #111;padding-top:5px;font-size:10px;text-align:center}";

      var body =
        '<div class="sheet">' +
        '<div class="hd"><div><h1>' + esc(el.seller.value || "Your business") + "</h1>" +
        '<div style="font-size:10.5px;color:#444;white-space:pre-line;margin-top:4px">' + esc(el.sellerAddr.value) + "</div>" +
        (el.gstin.value ? '<div style="font-size:10.5px;margin-top:3px">GSTIN: <b>' + esc(el.gstin.value.toUpperCase()) + "</b></div>" : "") +
        "</div>" +
        '<div class="meta"><h2 style="font-size:13px;letter-spacing:.1em;text-transform:uppercase">Tax invoice</h2>' +
        "<div>No. <b>" + esc(el.no.value || "—") + "</b></div>" +
        "<div>Date: " + esc(el.date.value || "—") + "</div>" +
        "<div>Place of supply: " + esc(el.supply.value || el.state.value || "—") + "</div></div></div>" +

        '<div class="parties">' +
        '<div class="party"><b>Billed to</b><div>' + esc(el.buyer.value || "—") + "\n" + esc(el.buyerAddr.value) + "</div>" +
        (el.buyerGstin.value ? '<div style="margin-top:3px">GSTIN: ' + esc(el.buyerGstin.value.toUpperCase()) + "</div>" : "") +
        "</div>" +
        '<div class="party"><b>Tax type</b><div>' +
        (mode === "intra" ? "CGST + SGST (supply within " + esc(el.state.value || "the state") + ")" : "IGST (inter-state supply)") +
        "</div></div></div>" +

        '<div class="items"><table><thead><tr><th>Description</th><th class="n">Qty</th>' +
        '<th class="n">Rate</th><th class="n">Taxable</th><th class="n">GST</th><th class="n">Amount</th></tr></thead>' +
        "<tbody>" + itemRows + "</tbody></table></div>" +

        '<div class="sum"><div><table style="font-size:10.5px"><thead><tr><th>Rate</th>' +
        '<th class="n">Taxable</th><th class="n">CGST</th><th class="n">SGST</th><th class="n">IGST</th>' +
        "</tr></thead><tbody>" + taxRows + "</tbody></table></div>" +
        '<table class="tot"><tr><td class="k">Taxable value</td><td class="n">₹' + money(t.taxable) + "</td></tr>" +
        '<tr><td class="k">' + (mode === "intra" ? "CGST + SGST" : "IGST") + '</td><td class="n">₹' + money(t.tax) + "</td></tr>" +
        (t.roundOff ? '<tr><td class="k">Round off</td><td class="n">₹' + money(t.roundOff) + "</td></tr>" : "") +
        '<tr class="grand"><td>Total</td><td class="n">₹' + money(t.total) + "</td></tr></table></div>" +

        '<div class="words"><b>Amount in words:</b> Rupees ' + rupeesInWords(t.total) + " only</div>" +
        '<div class="sign"><div>Authorised signatory</div></div>' +
        "</div>";

      return DevSheet.page(
        "Tax invoice " + (el.no.value || ""),
        css,
        body
      );
    }

    /* ------------------------------------------------------------- events */

    TK.on(el.items, "input", function (e) {
      var t = e.target;
      var k = t.getAttribute("data-k");
      if (!k) return;
      var i = Number(t.getAttribute("data-i"));
      if (!state.items[i]) return;
      state.items[i][k] = t.value;
      paint();
    });
    TK.on(el.items, "change", function (e) {
      var t = e.target;
      if (t.getAttribute("data-k") !== "gst") return;
      var i = Number(t.getAttribute("data-i"));
      if (state.items[i]) state.items[i].gst = t.value;
      paint();
    });
    TK.on(el.items, "click", function (e) {
      var btn = e.target.closest("[data-del]");
      if (!btn) return;
      state.items.splice(Number(btn.getAttribute("data-del")), 1);
      if (!state.items.length) state.items.push(newItem());
      paintItems();
      paint();
    });

    TK.on(el.add, "click", function () {
      state.items.push(newItem());
      paintItems();
      paint();
    });

    TK.on(el.mode, "click", function (e) {
      var btn = e.target.closest("button[data-mode]");
      if (!btn) return;
      state.mode = btn.getAttribute("data-mode");
      TK.$$("button", el.mode).forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      paint();
    });

    ["seller", "sellerAddr", "gstin", "state", "buyer", "buyerAddr", "buyerGstin", "supply", "no", "date"].forEach(function (k) {
      TK.on(el[k], "input", paint);
      TK.on(el[k], "change", paint);
    });
    TK.on(el.round, "change", paint);

    TK.on(el.print, "click", function () {
      DevSheet.print(sheetHtml());
    });
    TK.on(el.html, "click", function () {
      DevSheet.download(sheetHtml(), "invoice-" + (el.no.value || "001") + ".html");
      TK.toast("Downloaded a standalone page");
    });

    paintItems();
    paint();
  }

  render.about =
    "<p><b>What it makes.</b> A tax invoice with the parts a GST invoice has " +
    "to carry: supplier and recipient details with GSTIN, a serial number and " +
    "date, HSN or SAC codes, the taxable value and the rate at which tax is " +
    "charged, a rate-wise summary of tax, the total, and the amount in words.</p>" +
    "<p><b>CGST and SGST or IGST.</b> A supply inside one state is charged " +
    "half the rate as CGST and half as SGST. A supply across states is charged " +
    "the whole rate once, as IGST. The toggle decides which; the rate-wise " +
    "table follows it.</p>" +
    "<p><b>GSTIN check.</b> The 15-character GSTIN carries a check character. " +
    "The tool recomputes it and warns when the last character does not match, " +
    "which catches most typing mistakes. It is a warning, not a block.</p>" +
    "<p><b>What it is not.</b> This is not an e-invoice. Registering the " +
    "invoice with the Invoice Registration Portal and obtaining an IRN is a " +
    "separate integration that needs credentials on the GST portal. Nothing " +
    "here is filed, and the invoice is not signed digitally.</p>" +
    "<p><b>Privacy.</b> Everything is computed in this tab. The PDF comes from " +
    "your browser's own print dialogue, not from a server.</p>";

  TK.mount("gst-invoice", render);
})();
