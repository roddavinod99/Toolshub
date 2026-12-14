/* ==========================================================================
   DevstackIO Tools — Invoice Generator
   Builds invoices, quotes, proformas, credit notes and receipts with
   per-line tax, discounts applied before tax, multi-currency totals, a
   deposit/balance and payment details with a SEPA QR. One HTML document is
   the preview, the print sheet and the download, so the PDF cannot drift
   from what is on screen. Everything runs in this tab.
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------ documents */

  var DOCS = {
    invoice: { title: "INVOICE", note: "" },
    quote: { title: "QUOTE", note: "This is a quotation, not a tax invoice." },
    proforma: { title: "PROFORMA INVOICE", note: "Proforma only. Not a demand for payment." },
    credit: { title: "CREDIT NOTE", note: "Credit note. Not a request for payment." },
    receipt: { title: "RECEIPT", note: "Paid in full. Thank you." }
  };

  var TAX_MODES = [
    ["per-line", "per line"],
    ["single", "one rate"],
    ["inclusive", "prices include tax"]
  ];

  var TEMPLATES = [
    ["modern", "modern"],
    ["classic", "classic"],
    ["minimal", "minimal"]
  ];

  /* code, locale, decimals, symbol, unit, units, subunit, subunits.
     Symbols are plain printable characters so the preview, the printed
     sheet and the HTML file all show the same string; a currency whose real
     symbol is not printable here carries its ISO code instead. */  var CURRENCIES = [
    { code: "USD", loc: "en-US", dp: 2, sym: "$", one: "dollar", many: "dollars", sub: "cent", subs: "cents" },
    { code: "EUR", loc: "en-IE", dp: 2, sym: "\u20ac", one: "euro", many: "euros", sub: "cent", subs: "cents" },
    { code: "GBP", loc: "en-GB", dp: 2, sym: "\u00a3", one: "pound", many: "pounds", sub: "penny", subs: "pence" },
    { code: "INR", loc: "en-IN", dp: 2, sym: "INR ", one: "rupee", many: "rupees", sub: "paisa", subs: "paise" },
    { code: "CAD", loc: "en-CA", dp: 2, sym: "CA$", one: "dollar", many: "dollars", sub: "cent", subs: "cents" },
    { code: "AUD", loc: "en-AU", dp: 2, sym: "A$", one: "dollar", many: "dollars", sub: "cent", subs: "cents" },
    { code: "NZD", loc: "en-NZ", dp: 2, sym: "NZ$", one: "dollar", many: "dollars", sub: "cent", subs: "cents" },
    { code: "JPY", loc: "ja-JP", dp: 0, sym: "\u00a5", one: "yen", many: "yen", sub: "", subs: "" },
    { code: "CNY", loc: "zh-CN", dp: 2, sym: "\u00a5", one: "yuan", many: "yuan", sub: "fen", subs: "fen" },
    { code: "CHF", loc: "de-CH", dp: 2, sym: "CHF ", one: "franc", many: "francs", sub: "rappen", subs: "rappen" },
    { code: "SEK", loc: "sv-SE", dp: 2, sym: "kr", one: "krona", many: "kronor", sub: "ore", subs: "ore" },
    { code: "NOK", loc: "nb-NO", dp: 2, sym: "kr", one: "krone", many: "kroner", sub: "ore", subs: "ore" },
    { code: "DKK", loc: "da-DK", dp: 2, sym: "kr", one: "krone", many: "kroner", sub: "ore", subs: "ore" },
    { code: "PLN", loc: "pl-PL", dp: 2, sym: "PLN ", one: "zloty", many: "zlotys", sub: "grosz", subs: "grosze" },
    { code: "CZK", loc: "cs-CZ", dp: 2, sym: "CZK ", one: "koruna", many: "korunas", sub: "haler", subs: "halere" },
    { code: "HUF", loc: "hu-HU", dp: 0, sym: "Ft", one: "forint", many: "forints", sub: "", subs: "" },
    { code: "RON", loc: "ro-RO", dp: 2, sym: "RON ", one: "leu", many: "lei", sub: "ban", subs: "bani" },
    { code: "TRY", loc: "tr-TR", dp: 2, sym: "TRY ", one: "lira", many: "liras", sub: "kurus", subs: "kurus" },
    { code: "ZAR", loc: "en-ZA", dp: 2, sym: "R", one: "rand", many: "rand", sub: "cent", subs: "cents" },
    { code: "BRL", loc: "pt-BR", dp: 2, sym: "R$", one: "real", many: "reais", sub: "centavo", subs: "centavos" },
    { code: "MXN", loc: "es-MX", dp: 2, sym: "MX$", one: "peso", many: "pesos", sub: "centavo", subs: "centavos" },
    { code: "SGD", loc: "en-SG", dp: 2, sym: "S$", one: "dollar", many: "dollars", sub: "cent", subs: "cents" },
    { code: "HKD", loc: "en-HK", dp: 2, sym: "HK$", one: "dollar", many: "dollars", sub: "cent", subs: "cents" },
    { code: "KRW", loc: "ko-KR", dp: 0, sym: "KRW ", one: "won", many: "won", sub: "", subs: "" },
    { code: "AED", loc: "en-AE", dp: 2, sym: "AED ", one: "dirham", many: "dirhams", sub: "fils", subs: "fils" },
    { code: "SAR", loc: "en-SA", dp: 2, sym: "SAR ", one: "riyal", many: "riyals", sub: "halala", subs: "halalas" },
    { code: "ILS", loc: "he-IL", dp: 2, sym: "ILS ", one: "shekel", many: "shekels", sub: "agora", subs: "agorot" },
    { code: "NGN", loc: "en-NG", dp: 2, sym: "NGN ", one: "naira", many: "naira", sub: "kobo", subs: "kobo" },
    { code: "KES", loc: "en-KE", dp: 2, sym: "KSh", one: "shilling", many: "shillings", sub: "cent", subs: "cents" },
    { code: "PKR", loc: "en-PK", dp: 2, sym: "PKR ", one: "rupee", many: "rupees", sub: "paisa", subs: "paise" },
    { code: "BDT", loc: "en-BD", dp: 2, sym: "BDT ", one: "taka", many: "taka", sub: "poisha", subs: "poisha" },
    { code: "IDR", loc: "id-ID", dp: 0, sym: "Rp", one: "rupiah", many: "rupiah", sub: "", subs: "" },
    { code: "PHP", loc: "en-PH", dp: 2, sym: "PHP ", one: "peso", many: "pesos", sub: "centavo", subs: "centavos" },
    { code: "THB", loc: "th-TH", dp: 2, sym: "THB ", one: "baht", many: "baht", sub: "satang", subs: "satang" },
    { code: "VND", loc: "vi-VN", dp: 0, sym: "VND ", one: "dong", many: "dong", sub: "", subs: "" },
    { code: "EGP", loc: "en-EG", dp: 2, sym: "EGP ", one: "pound", many: "pounds", sub: "piastre", subs: "piastres" }
  ];

  var CURRENCY_BY_CODE = {};
  CURRENCIES.forEach(function (c) {
    CURRENCY_BY_CODE[c.code] = c;
  });

  function currency(code) {
    return CURRENCY_BY_CODE[code] || CURRENCY_BY_CODE.USD;
  }

  /* ------------------------------------------------------------- helpers */

  function escAttr(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function escText(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /* round half away from zero, the way a till rounds. 1.005 * 100 is
     100.49999999999999 in binary, hence the epsilon. */
  function round2(n) {
    if (!isFinite(n)) return 0;
    var sign = n < 0 ? -1 : 1;
    return sign * Math.round(Math.abs(n) * 100 + 1e-9) / 100;
  }

  function roundTo(n, step) {
    if (!step) return round2(n);
    var sign = n < 0 ? -1 : 1;
    return sign * Math.round(Math.abs(n) / step + 1e-9) * step;
  }

  function num(v, fallback) {
    if (v === "" || v == null) return fallback == null ? 0 : fallback;
    var n = typeof v === "number" ? v : Number(String(v).replace(/,/g, "").trim());
    return isFinite(n) ? n : fallback == null ? 0 : fallback;
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function todayIso() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function addDays(iso, days) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return iso;
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    d.setUTCDate(d.getUTCDate() + (Number(days) || 0));
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  function longDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return iso || "";
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    var months = ["January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"];
    return d.getUTCDate() + " " + months[d.getUTCMonth()] + " " + d.getUTCFullYear();
  }

  function safeColor(v) {
    return /^#[0-9a-fA-F]{6}$/.test(String(v || "")) ? String(v).toLowerCase() : "#f77f00";
  }

  /* a display number with the locale's grouping, normalised to plain spaces
     so the preview and the PDF agree on every character */
  function fmtNum(n, dp, loc) {
    var v = isFinite(n) ? n : 0;
    var out;
    try {
      out = new Intl.NumberFormat(loc, {
        minimumFractionDigits: dp,
        maximumFractionDigits: dp
      }).format(Math.abs(v));
    } catch (e) {
      out = Math.abs(v).toFixed(dp);
    }
    out = out.replace(/\u00a0|\u202f/g, " ");
    return (v < 0 ? "-" : "") + out;
  }

  /* quantities and rates: up to four decimals, no trailing zeros */
  function fmtPlain(n, loc) {
    var v = isFinite(n) ? n : 0;
    var out;
    try {
      out = new Intl.NumberFormat(loc, { maximumFractionDigits: 4 }).format(Math.abs(v));
    } catch (e) {
      out = String(Math.abs(v));
    }
    out = out.replace(/\u00a0|\u202f/g, " ");
    return (v < 0 ? "-" : "") + out;
  }

  function money(n, s) {
    var c = currency(s.currency);
    return c.sym + fmtNum(n, c.dp, c.loc);
  }

  /* ------------------------------------------------------- amount in words */

  var ONES = ["", "one", "two", "three", "four", "five", "six", "seven",
    "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen",
    "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  var TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty",
    "seventy", "eighty", "ninety"];
  var SCALES = ["", "thousand", "million", "billion", "trillion"];

  function below1000(n) {
    var out = [];
    if (n >= 100) {
      out.push(ONES[Math.floor(n / 100)] + " hundred");
      n = n % 100;
      if (n) out.push("and");
    }
    if (n >= 20) {
      out.push(TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : ""));
    } else if (n > 0) {
      out.push(ONES[n]);
    }
    return out.join(" ");
  }

  function words(n) {
    n = Math.floor(Math.abs(n));
    if (n === 0) return "zero";
    var groups = [];
    while (n > 0) {
      groups.push(n % 1000);
      n = Math.floor(n / 1000);
    }
    if (groups.length > SCALES.length) return "too large to write out";
    var parts = [];
    for (var i = groups.length - 1; i >= 0; i--) {
      if (!groups[i]) continue;
      var chunk = below1000(groups[i]);
      parts.push(chunk + (SCALES[i] ? " " + SCALES[i] : ""));
    }
    /* "one thousand and five": keep the and only before the last small group */
    if (parts.length > 1 && groups[0] > 0 && groups[0] < 100) {
      var last = parts.pop();
      parts.push("and " + last);
    }
    return parts.join(", ").replace(", and ", " and ");
  }

  function amountInWords(total, s) {
    var c = currency(s.currency);
    var sign = total < 0 ? "minus " : "";
    var abs = Math.abs(total);
    var whole = Math.floor(abs + 1e-9);
    var minor = Math.round((abs - whole) * Math.pow(10, c.dp));
    if (minor >= Math.pow(10, c.dp)) {
      whole += 1;
      minor = 0;
    }
    var out = sign + words(whole) + " " + (whole === 1 ? c.one : c.many);
    if (c.dp > 0) {
      out += " and " + words(minor) + " " + (minor === 1 ? c.sub : c.subs);
    }
    return out.charAt(0).toUpperCase() + out.slice(1);
  }

  /* --------------------------------------------------------------- totals */

  /* Every figure the tool shows or prints comes from here. The invoice-level
     discount is spread across the lines in proportion to their value, before
     tax, because subtracting it from the total afterwards charges the wrong
     tax whenever more than one rate is in play. */
  function compute(s) {
    var mode = s.tax.mode;
    var singleRate = clamp(num(s.tax.rate, 0), 0, 100);
    var grossSum = 0;
    var discSum = 0;
    var netSum = 0;

    var lines = (s.items || []).map(function (item) {
      var qty = num(item.qty, 0);
      var rate = num(item.rate, 0);
      var disc = clamp(num(item.disc, 0), 0, 100);
      var taxRate = mode === "per-line" ? clamp(num(item.tax, 0), 0, 100) : singleRate;

      var gross = qty * rate;
      var discAmt = gross * disc / 100;
      var net = gross - discAmt;
      var base, tax;
      if (mode === "inclusive" && taxRate > 0) {
        base = net / (1 + taxRate / 100);
        tax = net - base;
      } else {
        base = net;
        tax = net * taxRate / 100;
      }
      grossSum += gross;
      discSum += discAmt;
      netSum += net;
      return {
        desc: item.desc, qty: qty, unit: item.unit, rate: rate, disc: disc,
        taxRate: taxRate, gross: gross, discAmt: discAmt, net: net,
        base: base, tax: tax, taxable: base, taxAmt: tax, total: net
      };
    });

    var discValue = num(s.discount.value, 0);
    var discountAmt = s.discount.type === "amount"
      ? clamp(discValue, 0, Math.max(0, netSum))
      : clamp(discValue, 0, 100) * netSum / 100;
    discountAmt = round2(discountAmt);

    var factor = netSum > 0 ? (netSum - discountAmt) / netSum : 0;
    if (netSum > 0 && factor < 0) factor = 0;

    var taxTotal = 0;
    var taxableTotal = 0;
    var groups = {};
    var groupOrder = [];

    lines.forEach(function (l) {
      l.taxable = l.base * factor;
      l.taxAmt = l.tax * factor;
      l.total = l.net * factor;
      taxTotal += l.taxAmt;
      taxableTotal += l.taxable;
      if (l.taxRate > 0 || l.taxAmt) {
        var key = l.taxRate.toFixed(3);
        if (!groups[key]) {
          groups[key] = { rate: l.taxRate, base: 0, tax: 0 };
          groupOrder.push(key);
        }
        groups[key].base += l.taxable;
        groups[key].tax += l.taxAmt;
      }
    });

    var shipBase = Math.max(0, num(s.shipping.amount, 0));
    var shipRate = clamp(num(s.shipping.taxRate, 0), 0, 100);
    var shipTax = shipBase * shipRate / 100;
    if (shipBase > 0 && shipRate > 0) {
      var skey = shipRate.toFixed(3);
      if (!groups[skey]) {
        groups[skey] = { rate: shipRate, base: 0, tax: 0 };
        groupOrder.push(skey);
      }
      groups[skey].base += shipBase;
      groups[skey].tax += shipTax;
    }

    var untaxedTotal = taxableTotal + shipBase;
    taxTotal = round2(taxTotal + shipTax);
    var gross = untaxedTotal + taxTotal;

    var step = s.round === "0.05" ? 0.05 : s.round === "0.1" ? 0.1 : s.round === "1" ? 1 : 0;
    var rounded = roundTo(gross, step);
    var roundAdj = round2(rounded - gross);
    var total = round2(gross + roundAdj);

    var paid = s.doc === "receipt" ? total : round2(num(s.paid, 0));
    var balance = round2(total - paid);

    var taxGroups = groupOrder.map(function (k) {
      return {
        rate: groups[k].rate,
        base: round2(groups[k].base),
        tax: round2(groups[k].tax)
      };
    });

    return {
      lines: lines,
      subtotal: round2(grossSum),
      itemDiscount: round2(discSum),
      discountAmt: discountAmt,
      net: round2(netSum - discountAmt),
      taxable: round2(taxableTotal),
      taxGroups: taxGroups,
      taxTotal: taxTotal,
      shipping: round2(shipBase),
      shippingTax: round2(shipTax),
      roundAdj: roundAdj,
      total: total,
      paid: paid,
      balance: balance,
      words: amountInWords(total, s)
    };
  }

  /* -------------------------------------------------------- html document */

  function qrSvg(qr, size) {
    var n = qr.getModuleCount();
    var path = "";
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) path += "M" + c + " " + r + "h1v1h-1z";
      }
    }
    return '<svg class="qr" viewBox="0 0 ' + n + " " + n + '" width="' + size +
      '" height="' + size + '" role="img" aria-label="Payment QR code" ' +
      'shape-rendering="crispEdges"><rect width="' + n + '" height="' + n +
      '" fill="#fff"/><path d="' + path + '" fill="#000"/></svg>';
  }

  function buildHtml(s, c, qr) {
    var doc = DOCS[s.doc] || DOCS.invoice;
    var accent = safeColor(s.design.accent);
    var tpl = s.design.template;
    var paper = s.design.paper === "letter" ? "Letter" : "A4";
    var ccy = currency(s.currency);

    function lines(v) {
      return escText(v).split("\n").filter(function (x) { return x; })
        .map(function (x) { return "<div>" + x + "</div>"; }).join("");
    }

    var showUnit = c.lines.some(function (l) { return l.unit; });
    var showDisc = c.lines.some(function (l) { return l.disc > 0; });
    var showTax = c.lines.some(function (l) { return l.taxRate > 0; });

    var rows = c.lines.map(function (l) {
      return "<tr>" +
        '<td class="d">' + escText(l.desc || "-") + "</td>" +
        '<td class="n">' + fmtPlain(l.qty, ccy.loc) + "</td>" +
        (showUnit ? '<td class="u">' + escText(l.unit || "") + "</td>" : "") +
        '<td class="n">' + money(l.rate, s) + "</td>" +
        (showDisc ? '<td class="n">' + (l.disc ? fmtPlain(l.disc, ccy.loc) + "%" : "") + "</td>" : "") +
        (showTax ? '<td class="n">' + (l.taxRate ? fmtPlain(l.taxRate, ccy.loc) + "%" : "") + "</td>" : "") +
        '<td class="n b">' + money(l.total, s) + "</td>" +
        "</tr>";
    }).join("");

    var taxRows = c.taxGroups.map(function (g) {
      return '<tr><td class="lbl">' + escText(s.tax.label) + " " +
        fmtPlain(g.rate, ccy.loc) + "% on " + money(g.base, s) +
        '</td><td class="val">' + money(g.tax, s) + "</td></tr>";
    }).join("");

    /* When the prices already include tax, the tax is inside the subtotal
       rather than added to it, so it is disclosed under the total the way a
       tax invoice does it: the rows above still add up to the total. */
    var inclTax = s.tax.mode === "inclusive";
    var inclRows = inclTax ? c.taxGroups.map(function (g) {
      return '<tr class="incl"><td class="lbl">Includes ' + escText(s.tax.label) + " " +
        fmtPlain(g.rate, ccy.loc) + "% on " + money(g.base, s) +
        '</td><td class="val">' + money(g.tax, s) + "</td></tr>";
    }).join("") : "";

    var totalRows =
      '<tr><td class="lbl">Subtotal</td><td class="val">' + money(c.subtotal, s) + "</td></tr>" +
      (c.itemDiscount > 0 ? '<tr><td class="lbl">Line discounts</td><td class="val">-' +
        money(c.itemDiscount, s) + "</td></tr>" : "") +
      (c.discountAmt > 0 ? '<tr><td class="lbl">Discount' +
        (s.discount.type === "percent" ? " (" + fmtPlain(num(s.discount.value, 0), ccy.loc) + "%)" : "") +
        '</td><td class="val">-' + money(c.discountAmt, s) + "</td></tr>" : "") +
      (inclTax ? "" : taxRows) +
      (c.shipping > 0 ? '<tr><td class="lbl">Shipping</td><td class="val">' +
        money(c.shipping, s) + "</td></tr>" : "") +
      (c.shippingTax > 0 ? '<tr><td class="lbl">Tax on shipping</td><td class="val">' +
        money(c.shippingTax, s) + "</td></tr>" : "") +
      (Math.abs(c.roundAdj) > 0.004 ? '<tr><td class="lbl">Rounding</td><td class="val">' +
        money(c.roundAdj, s) + "</td></tr>" : "") +
      '<tr class="grand"><td class="lbl">Total</td><td class="val">' + money(c.total, s) + "</td></tr>" +
      (c.paid > 0 ? '<tr><td class="lbl">Paid</td><td class="val">-' + money(c.paid, s) + "</td></tr>" +
        '<tr class="due"><td class="lbl">Balance due</td><td class="val">' +
        money(c.balance, s) + "</td></tr>" : "") +
      inclRows;

    var pay = [];
    if (s.payment.bank) pay.push("Bank: " + s.payment.bank);
    if (s.payment.iban) pay.push("IBAN: " + s.payment.iban);
    if (s.payment.bic) pay.push("SWIFT/BIC: " + s.payment.bic);
    if (s.payment.account) pay.push("Account: " + s.payment.account);
    if (s.payment.paypal) pay.push("PayPal: " + s.payment.paypal);
    if (s.payment.ref) pay.push("Reference: " + s.payment.ref);

    var css = [
      ":root{--accent:" + accent + ";}",
      "*{box-sizing:border-box;}",
      "@page{size:" + paper + ";margin:14mm;}",
      "html,body{margin:0;padding:0;background:#fff;}",
      "body{font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#1c1c1c;line-height:1.5;font-size:12px;-webkit-print-color-adjust:exact;print-color-adjust:exact;}",
      /* The frame is the page: 794px is 210mm at 96dpi, so the preview and the
         printed sheet have the same content width (182mm after the 14mm
         page margin). One page is one 1122px page. */
      ".sheet{width:100%;min-height:1122px;padding:14mm;background:#fff;position:relative;overflow:hidden;display:flex;flex-direction:column;}",
      ".paper-letter .sheet{min-height:1056px;}",
      "h1,h2,h3,h4{margin:0;font-size:inherit;font-weight:inherit;}",
      ".head{display:flex;justify-content:space-between;align-items:flex-start;gap:16mm;padding-bottom:8mm;border-bottom:2px solid var(--accent);}",
      ".logo{max-width:55mm;max-height:18mm;object-fit:contain;display:block;margin-bottom:4mm;}",
      ".title{font-size:26px;font-weight:700;letter-spacing:-.02em;color:var(--accent);text-align:right;text-transform:uppercase;}",
      ".no{font-size:11px;color:#5a5a5a;text-align:right;margin-top:2px;}",
      ".parties{display:grid;grid-template-columns:1fr 1fr;gap:10mm;margin-top:8mm;}",
      ".lbl-sm{font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--accent);font-weight:700;margin-bottom:3px;}",
      ".party{font-size:11.5px;color:#1c1c1c;}",
      ".party .name{font-weight:650;}",
      ".party div{overflow-wrap:anywhere;}",
      ".meta{display:flex;flex-wrap:wrap;gap:6mm 10mm;margin-top:8mm;padding:4mm 0;border-top:1px solid #e3e3e3;border-bottom:1px solid #e3e3e3;}",
      ".meta div{font-size:10.5px;}",
      ".meta b{display:block;font-size:8.5px;letter-spacing:.07em;text-transform:uppercase;color:#5a5a5a;font-weight:700;}",
      "table{width:100%;border-collapse:collapse;margin-top:8mm;}",
      "thead{display:table-header-group;}",
      "thead th{font-size:9px;letter-spacing:.06em;text-transform:uppercase;color:#5a5a5a;text-align:left;padding:5px 6px;border-bottom:1.5px solid #1c1c1c;font-weight:700;}",
      "tbody td{padding:7px 6px;border-bottom:1px solid #e9e9e9;font-size:11.5px;vertical-align:top;}",
      "tbody tr{break-inside:avoid;page-break-inside:avoid;}",
      ".n{text-align:right;white-space:nowrap;}",
      ".u{color:#5a5a5a;white-space:nowrap;padding-left:10px;}",
      ".b{font-weight:650;}",
      ".d{width:auto;overflow-wrap:anywhere;}",
      ".lower{display:flex;justify-content:space-between;gap:10mm;margin-top:6mm;align-items:flex-start;break-inside:avoid;page-break-inside:avoid;}",
      ".aside{flex:1 1 auto;max-width:105mm;font-size:10.5px;color:#333;}",
      ".aside section{margin-bottom:5mm;}",
      ".aside h4{font-size:8.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--accent);font-weight:700;margin-bottom:2px;}",
      ".aside p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;}",
      ".totals{flex:0 0 66mm;font-size:11px;break-inside:avoid;}",
      ".totals table{margin:0;}",
      ".totals td{padding:4px 0;border:0;font-size:11px;vertical-align:top;}",
      ".totals .lbl{color:#5a5a5a;}",
      ".totals .val{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;}",
      ".totals tr.grand td{border-top:1.5px solid var(--accent);padding-top:6px;font-size:15px;font-weight:700;color:#111;}",
      ".totals tr.due td{font-weight:700;color:var(--accent);font-size:13px;}",
      ".totals tr.incl td{color:#777;font-size:9.5px;padding:3px 0 0;border:0;line-height:1.35;}",
      ".words{margin-top:5mm;font-size:10px;color:#5a5a5a;font-style:italic;}",
      ".foot{margin-top:auto;padding-top:3mm;border-top:1px solid #e3e3e3;font-size:9px;color:#777;display:flex;justify-content:space-between;gap:6mm;}",
      ".qr{display:block;background:#fff;}",
      ".paywith{display:flex;gap:4mm;align-items:flex-start;}",
      ".watermark{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;font-size:64px;font-weight:800;color:var(--accent);opacity:.10;transform:rotate(-32deg);letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;}",
      ".tpl-classic{font-family:Georgia,'Times New Roman',serif;}",
      ".tpl-classic .title{color:#111;letter-spacing:.02em;}",
      ".tpl-classic .head{border-bottom:3px double #111;}",
      ".tpl-classic thead th{color:#111;border-bottom:1px solid #111;}",
      ".tpl-classic .lbl-sm,.tpl-classic .aside h4{color:#111;}",
      ".tpl-minimal .head{border-bottom:1px solid #e3e3e3;}",
      ".tpl-minimal .title{font-size:18px;letter-spacing:.18em;color:#111;font-weight:600;}",
      ".tpl-minimal thead th{border-bottom:1px solid #e3e3e3;color:#777;}",
      ".tpl-minimal .lbl-sm,.tpl-minimal .aside h4{color:#777;}",
      /* print: the page margins come from @page, so the sheet gives its own
         padding back and the content box stays 182mm wide either way */
      "@media print{html,body{background:#fff;}.sheet{padding:0;min-height:0;width:auto;box-shadow:none;}}"
    ].join("\n");

    var body =
      '<div class="sheet">' +
      (s.design.watermark ? '<div class="watermark">' + escText(s.design.watermark) + "</div>" : "") +

      '<div class="head"><div>' +
      (s.design.logo && s.design.showLogo ? '<img class="logo" src="' + escAttr(s.design.logo) + '" alt="">' : "") +
      '<div class="party"><div class="name">' + escText(s.from.name) + "</div>" +
      lines(s.from.addr) + (s.from.email ? "<div>" + escText(s.from.email) + "</div>" : "") +
      (s.from.phone ? "<div>" + escText(s.from.phone) + "</div>" : "") +
      (s.from.taxId ? "<div>Tax ID " + escText(s.from.taxId) + "</div>" : "") +
      "</div></div>" +
      '<div><div class="title">' + escText(doc.title) + "</div>" +
      '<div class="no">No. ' + escText(s.number) + "</div></div></div>" +

      '<div class="parties">' +
      '<div><div class="lbl-sm">Bill to</div><div class="party">' +
      '<div class="name">' + escText(s.to.name) + "</div>" + lines(s.to.addr) +
      (s.to.email ? "<div>" + escText(s.to.email) + "</div>" : "") +
      (s.to.taxId ? "<div>Tax ID " + escText(s.to.taxId) + "</div>" : "") +
      "</div></div>" +
      '<div><div class="lbl-sm">Issued</div><div class="party">' + escText(longDate(s.date)) + "</div>" +
      '<div class="lbl-sm" style="margin-top:4mm">Due</div><div class="party">' + escText(longDate(s.due)) + "</div>" +
      "</div></div>" +

      '<div class="meta">' +
      "<div><b>Terms</b>" + (s.terms ? s.terms + " days" : "On receipt") + "</div>" +
      (s.po ? "<div><b>PO number</b>" + escText(s.po) + "</div>" : "") +
      (s.project ? "<div><b>Project</b>" + escText(s.project) + "</div>" : "") +
      "<div><b>Currency</b>" + escText(ccy.code) + "</div>" +
      "</div>" +

      "<table><thead><tr><th>Description</th><th class=\"n\">Qty</th>" +
      (showUnit ? '<th class="u">Unit</th>' : "") +
      '<th class="n">Rate</th>' +
      (showDisc ? '<th class="n">Disc</th>' : "") +
      (showTax ? '<th class="n">' + escText(s.tax.label) + "</th>" : "") +
      '<th class="n">Amount</th></tr></thead><tbody>' + rows + "</tbody></table>" +

      '<div class="lower"><div class="aside">' +
      (pay.length ? '<section><h4>Payment details</h4><div class="paywith">' +
        (qr && s.design.qr ? qrSvg(qr, 104) : "") +
        "<p>" + pay.map(escText).join("<br>") + "</p></div></section>" : "") +
      (s.notes ? "<section><h4>Notes</h4><p>" + escText(s.notes) + "</p></section>" : "") +
      (s.termsText ? "<section><h4>Terms</h4><p>" + escText(s.termsText) + "</p></section>" : "") +
      (doc.note ? '<section><p style="color:#777">' + escText(doc.note) + "</p></section>" : "") +
      "</div>" +
      '<div class="totals"><table><tbody>' + totalRows + "</tbody></table>" +
      (s.word && c.words ? '<div class="words">' + escText(c.words) + ".</div>" : "") +
      "</div></div>" +

      '<div class="foot"><span>' + escText(s.from.name) +
      (s.from.taxId ? " &middot; Tax ID " + escText(s.from.taxId) : "") +
      "</span><span>" + escText(s.number) + "</span></div>" +

      "</div>";

    return "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\">" +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      "<title>" + escText(doc.title + " " + s.number) + "</title>" +
      "<style>" + css + "</style></head>" +
      '<body class="tpl-' + escAttr(tpl) + (s.design.paper === "letter" ? " paper-letter" : "") +
      '">' + body + "</body></html>";
  }

  /* --------------------------------------------------------------- state */

  function defaultState() {
    var today = todayIso();
    return {
      doc: "invoice",
      number: "INV-2026-001",
      date: today,
      terms: 14,
      due: addDays(today, 14),
      po: "",
      project: "",
      currency: "USD",
      from: {
        name: "Northwind Studio",
        addr: "18 Harbour Lane\nBristol BS1 4RN\nUnited Kingdom",
        email: "hello@northwind.example",
        phone: "",
        taxId: ""
      },
      to: {
        name: "Acme Trading Ltd",
        addr: "4 Kingsway\nManchester M2 6AW",
        email: "accounts@acme.example",
        taxId: ""
      },
      items: [
        { desc: "Brand identity workshop", qty: 2, unit: "days", rate: 650, disc: 0, tax: 20 },
        { desc: "Logo design", qty: 1, unit: "project", rate: 1800, disc: 10, tax: 20 },
        { desc: "Print collateral", qty: 500, unit: "sheets", rate: 0.42, disc: 0, tax: 20 }
      ],
      tax: { mode: "per-line", label: "VAT", rate: 20 },
      discount: { type: "percent", value: 0 },
      shipping: { amount: 0, taxRate: 0 },
      paid: 0,
      round: "none",
      notes: "Thank you for your business.",
      termsText: "Payment due within 14 days of the invoice date.",
      payment: { bank: "", iban: "", bic: "", account: "", paypal: "", ref: "" },
      design: {
        accent: "#f77f00",
        template: "modern",
        paper: "a4",
        logo: "",
        showLogo: true,
        qr: true,
        watermark: ""
      },
      word: true,
      remember: false
    };
  }

  function mergeState(base, saved) {
    if (!saved || typeof saved !== "object") return base;
    var out = defaultState();
    Object.keys(out).forEach(function (k) {
      var v = saved[k];
      if (v == null) return;
      if (typeof out[k] === "object" && !Array.isArray(out[k])) {
        if (typeof v === "object" && !Array.isArray(v)) {
          Object.keys(out[k]).forEach(function (kk) {
            if (v[kk] != null) out[k][kk] = v[kk];
          });
        }
      } else if (Array.isArray(out[k])) {
        if (Array.isArray(v)) out[k] = v;
      } else if (typeof v === typeof out[k] || (typeof out[k] === "number" && isFinite(v))) {
        out[k] = v;
      }
    });
    return out;
  }

  /* The stored copy is removed, not replaced with the string "null", so a
     reader who turns remembering off is left with nothing to find. */
  function forget() {
    try {
      localStorage.removeItem("tb.invoice");
    } catch (e) {
      /* storage disabled; there was nothing to remove */
    }
  }

  /* -------------------------------------------------------------- render */

  function field(id, label, opts) {
    opts = opts || {};
    var tag = opts.area ? "textarea" : "input";
    var attrs =
      'class="' + (opts.area ? "tinp" : "inp") + '" id="' + id + '" data-k="' + opts.key + '"' +
      (opts.area ? ' rows="' + (opts.rows || 2) + '"' : ' type="' + (opts.type || "text") + '"') +
      (opts.type === "number" ? ' step="' + (opts.step || "0.01") + '"' : "") +
      (opts.min != null ? ' min="' + opts.min + '"' : "") +
      (opts.max != null ? ' max="' + opts.max + '"' : "") +
      (opts.ph ? ' placeholder="' + escAttr(opts.ph) + '"' : "") +
      ' spellcheck="false" autocomplete="off"';
    var value = opts.value == null ? "" : opts.value;
    return '<div class="field"><label class="lbl" for="' + id + '"><span>' + label +
      "</span></label>" +
      (tag === "textarea" ? "<textarea " + attrs + ">" + escText(value) + "</textarea>"
        : "<input " + attrs + ' value="' + escAttr(value) + '">') +
      (opts.hint ? '<p class="hint">' + opts.hint + "</p>" : "") +
      "</div>";
  }

  function render(root) {
    var saved = TK.load("invoice", null);
    var s = mergeState(defaultState(), saved && saved.remember ? saved : null);
    var c = compute(s);
    var qr = null;
    var lastHtml = "";

    function seg(name, items, value) {
      return '<div class="seg" id="inv-' + name + '" role="group" aria-label="' +
        name + '">' + items.map(function (pair) {
          return '<button type="button" data-' + name + '="' + pair[0] + '" aria-pressed="' +
            (pair[0] === value ? "true" : "false") + '">' + pair[1] + "</button>";
        }).join("") + "</div>";
    }

    var currencyOptions = CURRENCIES.map(function (cur) {
      return '<option value="' + cur.code + '"' + (cur.code === s.currency ? " selected" : "") +
        ">" + cur.code + " \u00b7 " + cur.sym.trim() + "</option>";
    }).join("");

    root.innerHTML =
      '<div class="wb wb--split">' +

      /* ------------------------------------------------------- editor */
      '<div class="pane">' +
      '<div class="pane-h"><b>Editor</b><span class="hint" id="inv-saved"></span></div>' +
      '<div class="pane-b">' +

      '<div class="seg inv-tabs" id="inv-tabs" role="group" aria-label="Editor sections">' +
      ["doc:document", "parties:parties", "items:items", "money:totals", "footer:payment", "design:design"]
        .map(function (pair) {
          var p = pair.split(":");
          return '<button type="button" data-tab="' + p[0] + '" aria-pressed="' +
            (p[0] === "doc" ? "true" : "false") + '">' + p[1] + "</button>";
        }).join("") + "</div>" +

      /* document */
      '<div class="inv-panel" data-panel="doc">' +
      '<div class="field"><span class="lbl"><span>document type</span></span>' +
      seg("doctype", [["invoice", "invoice"], ["quote", "quote"], ["proforma", "proforma"],
        ["credit", "credit note"], ["receipt", "receipt"]], s.doc) + "</div>" +
      '<div class="grid2">' +
      field("inv-number", "number", { key: "number", value: s.number, ph: "INV-2026-001" }) +
      field("inv-date", "issue date", { key: "date", type: "date", value: s.date }) +
      "</div>" +
      '<div class="grid2">' +
      field("inv-terms", "payment terms (days)", { key: "terms", type: "number", min: 0, max: 365, step: 1, value: s.terms }) +
      field("inv-due", "due date", { key: "due", type: "date", value: s.due }) +
      "</div>" +
      '<div class="grid2">' +
      field("inv-po", "PO number", { key: "po", value: s.po, ph: "optional" }) +
      field("inv-project", "project reference", { key: "project", value: s.project, ph: "optional" }) +
      "</div>" +
      '<div class="field"><label class="lbl" for="inv-currency"><span>currency</span></label>' +
      '<select class="sel" id="inv-currency" data-k="currency">' + currencyOptions + "</select>" +
      '<p class="hint">Amounts are formatted in the currency\u2019s own locale.</p></div>' +
      "</div>" +

      /* parties */
      '<div class="inv-panel" data-panel="parties" hidden>' +
      '<p class="inv-sub">Your details</p>' +
      field("inv-from", "business name", { key: "from.name", value: s.from.name }) +
      field("inv-from-addr", "address", { key: "from.addr", value: s.from.addr, area: true, rows: 3 }) +
      '<div class="grid2">' +
      field("inv-from-email", "email", { key: "from.email", type: "email", value: s.from.email }) +
      field("inv-from-phone", "phone", { key: "from.phone", value: s.from.phone, ph: "optional" }) +
      "</div>" +
      field("inv-from-tax", "tax / VAT number", { key: "from.taxId", value: s.from.taxId, ph: "optional" }) +
      '<p class="inv-sub">Client</p>' +
      field("inv-to", "client name", { key: "to.name", value: s.to.name }) +
      field("inv-to-addr", "address", { key: "to.addr", value: s.to.addr, area: true, rows: 3 }) +
      '<div class="grid2">' +
      field("inv-to-email", "email", { key: "to.email", type: "email", value: s.to.email }) +
      field("inv-to-tax", "tax / VAT number", { key: "to.taxId", value: s.to.taxId, ph: "optional" }) +
      "</div>" +
      "</div>" +

      /* items */
      '<div class="inv-panel" data-panel="items" hidden>' +
      '<div class="inv-table"><div class="inv-table-head" id="inv-items-head"></div>' +
      '<div id="inv-items"></div></div>' +
      '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" id="inv-add">add line</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="inv-sort">sort A\u2013Z</button></div>' +
      '<div class="samples" style="margin-top:14px">' +
      '<button class="chip" type="button" data-inv-sample="consulting">consulting</button>' +
      '<button class="chip" type="button" data-inv-sample="products">products</button>' +
      '<button class="chip" type="button" data-inv-sample="construction">construction</button>' +
      "</div>" +
      '<p class="hint" style="margin-top:10px">Quantity may be negative for a credit line. ' +
      "Tax and discount are percentages.</p>" +
      "</div>" +

      /* totals */
      '<div class="inv-panel" data-panel="money" hidden>' +
      '<div class="field"><span class="lbl"><span>tax mode</span></span>' +
      seg("taxmode", TAX_MODES, s.tax.mode) +
      '<p class="hint">Per line is for mixed rates. One rate applies a single rate to every line. ' +
      "Prices include tax takes the tax out of the price instead of adding it.</p></div>" +
      '<div class="grid2">' +
      field("inv-taxlabel", "tax label", { key: "tax.label", value: s.tax.label, ph: "VAT" }) +
      field("inv-taxrate", "single rate (%)", { key: "tax.rate", type: "number", min: 0, max: 100, value: s.tax.rate }) +
      "</div>" +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="inv-disc-type"><span>discount</span></label>' +
      '<select class="sel" id="inv-disc-type" data-k="discount.type">' +
      '<option value="percent"' + (s.discount.type === "percent" ? " selected" : "") + ">percent</option>" +
      '<option value="amount"' + (s.discount.type === "amount" ? " selected" : "") + ">amount</option></select></div>" +
      field("inv-disc-value", "discount value", { key: "discount.value", type: "number", min: 0, value: s.discount.value }) +
      "</div>" +
      '<p class="hint">The discount is taken off before tax and spread across the lines, ' +
      "so every tax band is charged the right amount.</p>" +
      '<div class="grid2">' +
      field("inv-ship", "shipping", { key: "shipping.amount", type: "number", min: 0, value: s.shipping.amount }) +
      field("inv-shiptax", "shipping tax (%)", { key: "shipping.taxRate", type: "number", min: 0, max: 100, value: s.shipping.taxRate }) +
      "</div>" +
      '<div class="grid2">' +
      field("inv-paid", "amount paid / deposit", { key: "paid", type: "number", value: s.paid }) +
      '<div class="field"><label class="lbl" for="inv-round"><span>round total</span></label>' +
      '<select class="sel" id="inv-round" data-k="round">' +
      ["none", "0.05", "0.1", "1"].map(function (v) {
        return '<option value="' + v + '"' + (s.round === v ? " selected" : "") + ">" +
          (v === "none" ? "no rounding" : "nearest " + v) + "</option>";
      }).join("") + "</select></div>" +
      "</div>" +
      "</div>" +

      /* payment */
      '<div class="inv-panel" data-panel="footer" hidden>' +
      field("inv-bank", "bank name", { key: "payment.bank", value: s.payment.bank, ph: "optional" }) +
      '<div class="grid2">' +
      field("inv-iban", "IBAN", { key: "payment.iban", value: s.payment.iban, ph: "optional" }) +
      field("inv-bic", "SWIFT / BIC", { key: "payment.bic", value: s.payment.bic, ph: "optional" }) +
      "</div>" +
      '<div class="grid2">' +
      field("inv-account", "account number", { key: "payment.account", value: s.payment.account, ph: "optional" }) +
      field("inv-paypal", "PayPal", { key: "payment.paypal", value: s.payment.paypal, ph: "optional" }) +
      "</div>" +
      field("inv-ref", "payment reference", { key: "payment.ref", value: s.payment.ref, ph: "optional" }) +
      field("inv-notes", "notes", { key: "notes", value: s.notes, area: true, rows: 2 }) +
      field("inv-termstext", "terms", { key: "termsText", value: s.termsText, area: true, rows: 2 }) +
      "</div>" +

      /* design */
      '<div class="inv-panel" data-panel="design" hidden>' +
      '<div class="field"><span class="lbl"><span>template</span></span>' +
      seg("template", TEMPLATES, s.design.template) + "</div>" +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="inv-accent"><span>accent colour</span></label>' +
      '<input class="inp" id="inv-accent" type="color" data-k="design.accent" value="' +
      escAttr(s.design.accent) + '"></div>' +
      '<div class="field"><label class="lbl" for="inv-paper"><span>paper</span></label>' +
      '<select class="sel" id="inv-paper" data-k="design.paper">' +
      '<option value="a4"' + (s.design.paper === "a4" ? " selected" : "") + ">A4</option>" +
      '<option value="letter"' + (s.design.paper === "letter" ? " selected" : "") + ">US Letter</option>" +
      "</select></div>" +
      "</div>" +
      '<div class="field"><label class="lbl" for="inv-logo"><span>logo</span></label>' +
      '<div class="file-row"><input class="inp" id="inv-logo" type="file" accept="image/png,image/jpeg,image/webp">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="inv-logo-clear">remove</button></div>' +
      '<p class="hint">PNG, JPEG or WebP. It is read in this tab and normalised to a JPEG ' +
      "so the same picture goes into the preview and the printed sheet.</p></div>" +
      '<label class="chk chk--block"><input type="checkbox" id="inv-showlogo" data-k="design.showLogo"' +
      (s.design.showLogo ? " checked" : "") + "><span>show the logo</span></label>" +
      field("inv-watermark", "watermark", { key: "design.watermark", value: s.design.watermark, ph: "DRAFT, QUOTE, PAID" }) +
      '<label class="chk chk--block"><input type="checkbox" id="inv-qr" data-k="design.qr"' +
      (s.design.qr ? " checked" : "") + "><span>payment QR on the document</span></label>" +
      '<label class="chk chk--block"><input type="checkbox" id="inv-word" data-k="word"' +
      (s.word ? " checked" : "") + "><span>amount in words</span></label>" +
      '<p class="inv-sub">On this device</p>' +
      '<label class="chk chk--block"><input type="checkbox" id="inv-remember" data-k="remember"' +
      (s.remember ? " checked" : "") + "><span>remember these details in this browser</span></label>" +
      '<p class="hint">Off by default. When on, the invoice is kept in this browser\u2019s local ' +
      'storage so it is there next time. Nothing is uploaded. <button class="linkish" type="button" ' +
      'id="inv-forget">Forget saved data</button></p>' +
      "</div>" +

      "</div></div>" +

      /* ------------------------------------------------------ preview */
      '<div class="pane">' +
      '<div class="pane-h"><b>Preview</b><span class="hint" id="inv-doclabel"></span></div>' +
      '<div class="pane-b">' +
      '<div class="preview-fit" id="inv-fit">' +
      '<iframe class="preview-frame" id="inv-preview" title="Document preview" ' +
      'sandbox="allow-same-origin allow-modals"></iframe>' +
      "</div>" +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="inv-stat-subtotal">0.00</b><span>subtotal</span></div>' +
      '<div class="stat"><b id="inv-stat-tax">0.00</b><span>tax</span></div>' +
      '<div class="stat"><b id="inv-stat-total">0.00</b><span>total</span></div>' +
      '<div class="stat"><b id="inv-stat-balance">0.00</b><span id="inv-stat-balance-label">balance due</span></div>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="inv-pdf">save as PDF</button>' +
      '<button class="btn btn--quiet" type="button" id="inv-html">download HTML</button>' +
      "</div>" +
      '<div class="btn-row">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="inv-copy-html">copy HTML</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="inv-copy-text">copy as text</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="inv-save">save data</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="inv-load">load data</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="inv-reset">reset</button>' +
      '<input id="inv-file" type="file" accept="application/json,.json" aria-label="Load invoice data" hidden>' +
      "</div>" +
      '<div class="note">Save as PDF opens the print sheet with the page already set to ' +
      "A4 and no extra margin. Pick <b>Save as PDF</b> as the destination and leave the " +
      "margins on <b>Default</b>: the file is this exact page, not a second drawing of it.</div>" +
      "</div></div></div>";

    /* --------------------------------------------------------- wiring */

    var $ = function (id) { return document.getElementById(id); };
    var el = {
      fit: $("inv-fit"),
      preview: $("inv-preview"),
      items: $("inv-items"),
      itemsHead: $("inv-items-head"),
      statSubtotal: $("inv-stat-subtotal"),
      statTax: $("inv-stat-tax"),
      statTotal: $("inv-stat-total"),
      statBalance: $("inv-stat-balance"),
      statBalanceLabel: $("inv-stat-balance-label"),
      doclabel: $("inv-doclabel"),
      saved: $("inv-saved"),
      file: $("inv-file")
    };

    /* one delegated handler for every data-k field */
    function setPath(obj, path, value) {
      var parts = path.split(".");
      var target = obj;
      for (var i = 0; i < parts.length - 1; i++) {
        if (!target[parts[i]]) target[parts[i]] = {};
        target = target[parts[i]];
      }
      target[parts[parts.length - 1]] = value;
    }

    function readField(node) {
      var key = node.getAttribute("data-k");
      if (!key) return;
      var value;
      if (node.type === "checkbox") value = node.checked;
      else if (node.type === "number") value = node.value === "" ? 0 : num(node.value, 0);
      else if (node.type === "color") value = safeColor(node.value);
      else value = node.value;

      setPath(s, key, value);

      if (key === "terms" || key === "date") {
        s.terms = clamp(num(s.terms, 0), 0, 365);
        s.due = addDays(s.date, s.terms);
        var due = document.getElementById("inv-due");
        if (due) due.value = s.due;
      }
      if (key === "remember" && !value) forget();
      schedule();
    }

    root.addEventListener("input", function (e) {
      var node = e.target;
      if (node && node.getAttribute && node.getAttribute("data-k")) readField(node);
    });
    root.addEventListener("change", function (e) {
      var node = e.target;
      if (node && node.tagName === "SELECT" && node.getAttribute("data-k")) readField(node);
      if (node && node.type === "file" && node.id === "inv-logo") {
        loadLogo(node.files && node.files[0]);
      }
    });

    /* tabs */
    var tabButtons = root.querySelectorAll("[data-tab]");
    Array.prototype.forEach.call(tabButtons, function (btn) {
      btn.addEventListener("click", function () {
        var name = btn.getAttribute("data-tab");
        Array.prototype.forEach.call(tabButtons, function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        Array.prototype.forEach.call(root.querySelectorAll("[data-panel]"), function (p) {
          p.hidden = p.getAttribute("data-panel") !== name;
        });
      });
    });

    /* segmented controls */
    Array.prototype.forEach.call(root.querySelectorAll("[data-doctype]"), function (btn) {
      btn.addEventListener("click", function () {
        s.doc = btn.getAttribute("data-doctype");
        Array.prototype.forEach.call(root.querySelectorAll("[data-doctype]"), function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        schedule();
      });
    });
    Array.prototype.forEach.call(root.querySelectorAll("[data-taxmode]"), function (btn) {
      btn.addEventListener("click", function () {
        s.tax.mode = btn.getAttribute("data-taxmode");
        Array.prototype.forEach.call(root.querySelectorAll("[data-taxmode]"), function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        renderItems();
        schedule();
      });
    });
    Array.prototype.forEach.call(root.querySelectorAll("[data-template]"), function (btn) {
      btn.addEventListener("click", function () {
        s.design.template = btn.getAttribute("data-template");
        Array.prototype.forEach.call(root.querySelectorAll("[data-template]"), function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        schedule();
      });
    });

    /* --------------------------------------------------------- items */

    function itemRow(item, i) {
      var showTax = s.tax.mode === "per-line";
      var id = "inv-line-" + i + "-";
      return '<div class="inv-row" data-row="' + i + '">' +
        '<div class="inv-cell"><input class="inp inp--sm" id="' + id + 'desc" data-f="desc" data-i="' + i +
        '" aria-label="Description for line ' + (i + 1) + '" value="' + escAttr(item.desc) +
        '" placeholder="Description"></div>' +
        '<div class="inv-cell"><input class="inp inp--sm" id="' + id + 'qty" type="number" step="any" data-f="qty" data-i="' + i +
        '" aria-label="Quantity for line ' + (i + 1) + '" value="' + escAttr(item.qty) + '"></div>' +
        '<div class="inv-cell"><input class="inp inp--sm" id="' + id + 'unit" data-f="unit" data-i="' + i +
        '" aria-label="Unit for line ' + (i + 1) + '" value="' + escAttr(item.unit) + '" placeholder="unit"></div>' +
        '<div class="inv-cell"><input class="inp inp--sm" id="' + id + 'rate" type="number" step="0.01" data-f="rate" data-i="' + i +
        '" aria-label="Rate for line ' + (i + 1) + '" value="' + escAttr(item.rate) + '"></div>' +
        '<div class="inv-cell"><input class="inp inp--sm" id="' + id + 'disc" type="number" step="0.01" min="0" max="100" data-f="disc" data-i="' + i +
        '" aria-label="Discount percent for line ' + (i + 1) + '" value="' + escAttr(item.disc) + '"></div>' +
        '<div class="inv-cell">' + (showTax
          ? '<input class="inp inp--sm" id="' + id + 'tax" type="number" step="0.01" min="0" max="100" data-f="tax" data-i="' +
            i + '" aria-label="Tax percent for line ' + (i + 1) + '" value="' + escAttr(item.tax) + '">'
          : '<span class="inv-fixed" title="One rate applies to every line">' +
            fmtPlain(s.tax.rate, currency(s.currency).loc) + "%</span>") + "</div>" +
        '<div class="inv-amt" data-amt="' + i + '">' + money(c.lines[i] ? c.lines[i].total : 0, s) + "</div>" +
        '<button class="inv-del" type="button" data-del="' + i + '" aria-label="Remove line ' +
        (i + 1) + '">\u00d7</button>' +
        "</div>";
    }

    function renderItems() {
      el.itemsHead.innerHTML =
        '<span>description</span><span class="n">qty</span><span>unit</span>' +
        '<span class="n">rate</span><span class="n">disc %</span>' +
        '<span class="n">tax %</span><span class="n">amount</span><span></span>';
      el.items.innerHTML = s.items.map(itemRow).join("");
      bindItems();
    }

    function bindItems() {
      Array.prototype.forEach.call(el.items.querySelectorAll("[data-f]"), function (node) {
        node.addEventListener("input", function () {
          var i = +node.getAttribute("data-i");
          var f = node.getAttribute("data-f");
          if (!s.items[i]) return;
          s.items[i][f] = (f === "desc" || f === "unit") ? node.value : num(node.value, 0);
          c = compute(s);
          paintStats();
          var amt = el.items.querySelector('[data-amt="' + i + '"]');
          if (amt) amt.textContent = money(c.lines[i] ? c.lines[i].total : 0, s);
          schedule();
        });
      });
      Array.prototype.forEach.call(el.items.querySelectorAll("[data-del]"), function (btn) {
        btn.addEventListener("click", function () {
          var i = +btn.getAttribute("data-del");
          s.items.splice(i, 1);
          if (!s.items.length) s.items.push({ desc: "", qty: 1, unit: "", rate: 0, disc: 0, tax: 0 });
          renderItems();
          schedule();
        });
      });
    }

    $("inv-add").addEventListener("click", function () {
      var last = s.items[s.items.length - 1];
      s.items.push({ desc: "", qty: 1, unit: "", rate: 0, disc: 0, tax: last ? last.tax : 0 });
      renderItems();
      schedule();
      var inputs = el.items.querySelectorAll('[data-f="desc"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });

    $("inv-sort").addEventListener("click", function () {
      s.items.sort(function (a, b) {
        return String(a.desc).localeCompare(String(b.desc));
      });
      renderItems();
      schedule();
    });

    /* samples */
    Array.prototype.forEach.call(root.querySelectorAll("[data-inv-sample]"), function (btn) {
      btn.addEventListener("click", function () {
        var name = btn.getAttribute("data-inv-sample");
        if (name === "consulting") {
          s.items = [
            { desc: "Brand identity workshop", qty: 2, unit: "days", rate: 650, disc: 0, tax: 20 },
            { desc: "Logo design", qty: 1, unit: "project", rate: 1800, disc: 10, tax: 20 },
            { desc: "Print collateral", qty: 500, unit: "sheets", rate: 0.42, disc: 0, tax: 20 }
          ];
        } else if (name === "products") {
          s.items = [
            { desc: "Walnut desk organiser", qty: 12, unit: "units", rate: 34.5, disc: 0, tax: 20 },
            { desc: "Felt desk mat", qty: 12, unit: "units", rate: 19, disc: 5, tax: 20 },
            { desc: "Delivery", qty: 1, unit: "job", rate: 45, disc: 0, tax: 0 }
          ];
        } else {
          s.items = [
            { desc: "Strip out and disposal", qty: 1, unit: "job", rate: 1250, disc: 0, tax: 20 },
            { desc: "First fix carpentry", qty: 34, unit: "hours", rate: 42, disc: 0, tax: 20 },
            { desc: "Materials at cost", qty: 1, unit: "lot", rate: 2870.45, disc: 0, tax: 20 }
          ];
        }
        renderItems();
        schedule();
      });
    });

    /* ---------------------------------------------------------- logo */

    function loadLogo(file) {
      if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
        TK.toast("Use a PNG, JPEG or WebP image");
        return;
      }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        /* normalise to a JPEG data URL so the PDF writer only needs one
           decoder, and cap the pixels so an 8 MB photo cannot bloat the tab */
        var max = 600;
        var scale = Math.min(1, max / Math.max(img.width, img.height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        try {
          s.design.logo = canvas.toDataURL("image/jpeg", 0.9);
        } catch (e) {
          TK.toast("That image could not be read");
        }
        URL.revokeObjectURL(url);
        schedule();
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        TK.toast("That image could not be read");
      };
      img.src = url;
    }

    $("inv-logo-clear").addEventListener("click", function () {
      s.design.logo = "";
      var input = document.getElementById("inv-logo");
      if (input) input.value = "";
      schedule();
    });

    /* --------------------------------------------------------- output */

    function qrPayload() {
      var iban = String(s.payment.iban || "").replace(/\s+/g, "").toUpperCase();
      var bic = String(s.payment.bic || "").replace(/\s+/g, "").toUpperCase();
      if (s.currency === "EUR" && /^[A-Z]{2}[0-9A-Z]{13,32}$/.test(iban)) {
        return ["BCD", "002", "1", "SCT", bic, String(s.from.name).slice(0, 70),
          iban, "EUR" + c.total.toFixed(2), "", ("Invoice " + s.number).slice(0, 140)].join("\n");
      }
      return "Invoice " + s.number + " \u00b7 " + s.from.name + " \u00b7 " +
        money(c.total, s) + " \u00b7 due " + s.due;
    }

    function makeQr() {
      if (!s.design.qr || typeof qrcode !== "function") return null;
      try {
        var q = qrcode(0, "M");
        q.addData(qrPayload());
        q.make();
        return q;
      } catch (e) {
        return null;
      }
    }

    function paintStats() {
      var cur = currency(s.currency);
      el.statSubtotal.textContent = money(c.subtotal, s);
      el.statTax.textContent = money(c.taxTotal, s);
      el.statTotal.textContent = money(c.total, s);
      el.statBalance.textContent = money(c.balance, s);
      el.statBalanceLabel.textContent = s.doc === "quote" ? "quote total"
        : s.doc === "receipt" ? "paid" : c.balance < 0 ? "credit" : "balance due";
      el.doclabel.textContent = (DOCS[s.doc] || DOCS.invoice).title + " \u00b7 " + cur.code;
    }

    function paint() {
      c = compute(s);
      qr = makeQr();
      lastHtml = buildHtml(s, c, qr);
      paintStats();

      el.preview.srcdoc = lastHtml;

      if (s.remember) {
        TK.save("invoice", s);
        el.saved.textContent = "saved";
      } else {
        el.saved.textContent = "";
      }
    }

    var timer = 0;
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(paint, 160);
    }

    /* The preview is one or more real pages, scaled to fit the pane. The
       document keeps its true width (794px = 210mm at 96dpi), so what is on
       screen is the same layout the print sheet produces, only smaller. */
    var pageH = 1122;

    function pageWidth() {
      return s.design.paper === "letter" ? 816 : 794;
    }

    function fitPreview() {
      var pw = pageWidth();
      var avail = el.fit.clientWidth;
      if (!avail) return;
      var k = Math.min(1, avail / pw);
      el.preview.style.transform = "scale(" + k + ")";
      el.fit.style.height = Math.ceil(pageH * k) + "px";
    }

    el.preview.addEventListener("load", function () {
      try {
        var doc = el.preview.contentDocument;
        if (doc && doc.documentElement) pageH = doc.documentElement.scrollHeight;
      } catch (e) {}
      el.preview.style.width = pageWidth() + "px";
      el.preview.style.height = (pageH || 1122) + "px";
      fitPreview();
    });

    window.addEventListener("resize", fitPreview);

    /* ------------------------------------------------------- downloads */

    function fileName(ext) {
      var base = (s.doc === "quote" ? "quote" : s.doc === "receipt" ? "receipt" : "invoice") +
        "-" + String(s.number || "draft").replace(/[^A-Za-z0-9._-]+/g, "-");
      return base + "." + ext;
    }

    $("inv-pdf").addEventListener("click", function () {
      /* The print sheet is the same document, at the same page size, so the
         PDF cannot drift from the preview: there is only one layout. */
      try {
        var win = el.preview.contentWindow;
        win.focus();
        win.print();
      } catch (e) {
        TK.toast("This browser blocked the print sheet");
      }
    });

    $("inv-html").addEventListener("click", function () {
      TK.download(fileName("html"), lastHtml, "text/html;charset=utf-8");
      TK.toast("HTML downloaded");
    });

    $("inv-copy-html").addEventListener("click", function () {
      TK.copyFrom(this, lastHtml);
    });

    function plainText() {
      var out = [];
      out.push((DOCS[s.doc] || DOCS.invoice).title + " " + s.number);
      out.push("From: " + s.from.name);
      out.push("To: " + s.to.name);
      out.push("Issued: " + longDate(s.date) + "   Due: " + longDate(s.due));
      out.push("");
      c.lines.forEach(function (l) {
        out.push(l.desc + "  " + l.qty + (l.unit ? " " + l.unit : "") + " x " +
          money(l.rate, s) + " = " + money(l.total, s));
      });
      out.push("");
      out.push("Subtotal: " + money(c.subtotal, s));
      if (c.itemDiscount > 0) out.push("Line discounts: -" + money(c.itemDiscount, s));
      if (c.discountAmt) out.push("Discount: -" + money(c.discountAmt, s));
      if (s.tax.mode !== "inclusive") {
        c.taxGroups.forEach(function (g) {
          out.push(s.tax.label + " " + g.rate + "% on " + money(g.base, s) + ": " + money(g.tax, s));
        });
      }
      if (c.shipping) out.push("Shipping: " + money(c.shipping, s));
      if (c.shippingTax) out.push("Tax on shipping: " + money(c.shippingTax, s));
      out.push("Total: " + money(c.total, s));
      if (s.tax.mode === "inclusive") {
        c.taxGroups.forEach(function (g) {
          out.push("Includes " + s.tax.label + " " + g.rate + "% on " +
            money(g.base, s) + ": " + money(g.tax, s));
        });
      }
      if (c.paid) out.push("Paid: " + money(c.paid, s));
      if (c.paid) out.push("Balance: " + money(c.balance, s));
      out.push("");
      out.push(c.words + ".");
      if (s.payment.ref) out.push("Reference: " + s.payment.ref);
      return out.join("\n").replace(/\u00a0/g, " ");
    }

    $("inv-copy-text").addEventListener("click", function () {
      TK.copyFrom(this, plainText());
    });

    $("inv-save").addEventListener("click", function () {
      TK.download(fileName("json"), JSON.stringify(s, null, 2), "application/json");
      TK.toast("Data saved");
    });

    $("inv-load").addEventListener("click", function () {
      el.file.click();
    });

    el.file.addEventListener("change", function () {
      var f = el.file.files && el.file.files[0];
      if (!f) return;
      TK.readFile(f, "text").then(function (text) {
        try {
          var data = JSON.parse(text);
          if (!data || typeof data !== "object" || !Array.isArray(data.items)) throw new Error("shape");
          var remember = s.remember;
          s = mergeState(defaultState(), data);
          s.remember = remember;
          syncForm();
          renderItems();
          paint();
          TK.toast("Data loaded");
        } catch (e) {
          TK.toast("That is not an invoice data file");
        }
        el.file.value = "";
      }).catch(function () {
        TK.toast("The file could not be read");
      });
    });

    $("inv-reset").addEventListener("click", function () {
      s = defaultState();
      syncForm();
      renderItems();
      paint();
      TK.toast("Reset to the sample invoice");
    });

    $("inv-forget").addEventListener("click", function () {
      forget();
      s.remember = false;
      var box = root.querySelector('[data-k="remember"]');
      if (box) box.checked = false;
      el.saved.textContent = "";
      TK.toast("Saved data cleared");
    });

    /* write the state back into every bound field */
    function syncForm() {
      Array.prototype.forEach.call(root.querySelectorAll("[data-k]"), function (node) {
        var path = node.getAttribute("data-k").split(".");
        var v = s;
        for (var i = 0; i < path.length && v != null; i++) v = v[path[i]];
        if (v == null) return;
        if (node.type === "checkbox") node.checked = !!v;
        else node.value = v;
      });
      Array.prototype.forEach.call(root.querySelectorAll("[data-doctype]"), function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-doctype") === s.doc ? "true" : "false");
      });
      Array.prototype.forEach.call(root.querySelectorAll("[data-taxmode]"), function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-taxmode") === s.tax.mode ? "true" : "false");
      });
      Array.prototype.forEach.call(root.querySelectorAll("[data-template]"), function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-template") === s.design.template ? "true" : "false");
      });
      var due = document.getElementById("inv-due");
      if (due) due.value = s.due;
    }

    /* initial paint */
    renderItems();
    paint();
  }

  render.about =
    "<p><b>What it does.</b> Builds an invoice, quote, proforma, credit note or receipt " +
    "with per-line tax rates, line and invoice discounts, shipping, a deposit and a " +
    "balance due. Totals are shown in the currency you pick, using that currency's own " +
    "grouping, and the amount can be written out in words.</p>" +
    "<p><b>Tax.</b> Three modes: a rate per line for mixed VAT or GST, one rate for " +
    "everything, or prices that already include tax. An invoice discount is taken off " +
    "before tax and spread across the lines in proportion to their value, so each tax " +
    "band is charged on its own share of the discount rather than on the full amount.</p>" +
    "<p><b>Output.</b> The preview is the document: a real A4 or US Letter page, scaled " +
    "to fit the pane. Save as PDF prints that same page, so the file cannot look different " +
    "from what you see \u2014 choose <b>Save as PDF</b> as the destination. HTML, plain text " +
    "for an email, and a JSON file you can load again are all available.</p>" +
    "<p><b>Payment QR.</b> With a EUR invoice and an IBAN the QR is an EPC credit-transfer " +
    "code a banking app can read. Otherwise it carries the invoice number, total and due " +
    "date as text.</p>" +
    "<p><b>Privacy.</b> Every field stays in this tab. If you tick \u201cremember these " +
    "details\u201d the invoice is also written to this browser's local storage so it is " +
    "there next time; the button beside it clears that copy.</p>";

  TK.mount("invoice", render);
})();
