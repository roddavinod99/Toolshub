/* ==========================================================================
   Devstackio Tools — printable document sheet
   Turns a block of HTML into an A4 page that can be sent to the browser's
   print dialogue (where "Save as PDF" is the destination) or downloaded as a
   standalone .html file. One layout, so the print and the download cannot
   drift apart.
   ========================================================================== */

(function () {
  "use strict";

  var BASE_CSS =
    "*{box-sizing:border-box}" +
    "html,body{margin:0;padding:0;background:#fff;color:#111}" +
    "body{font-family:'Inter Tight',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;" +
    "font-size:12px;line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    "h1,h2,h3{margin:0;font-weight:600;letter-spacing:-0.01em}" +
    "table{width:100%;border-collapse:collapse}" +
    "th,td{padding:6px 7px;text-align:left;vertical-align:top}" +
    "th{font-size:9px;text-transform:uppercase;letter-spacing:0.08em;color:#555;" +
    "border-bottom:1px solid #111;font-weight:600}" +
    "td{border-bottom:1px solid #d8d8d8}" +
    ".n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}" +
    ".wrap{width:186mm;margin:0 auto}" +
    ".sheet{page-break-after:always}" +
    ".sheet:last-child{page-break-after:auto}" +
    "@media print{@page{size:A4;margin:12mm}.wrap{width:auto}}";

  function page(title, css, body) {
    var safeTitle = String(title || "Document").replace(/[<>]/g, "");
    return (
      "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
      "<title>" + safeTitle + "</title><style>" + BASE_CSS + (css || "") + "</style>" +
      "</head><body><div class=\"wrap\">" + body + "</div></body></html>"
    );
  }

  /* The print runs in a same-origin iframe so the tool page itself is never
     replaced: the reader keeps their form values after printing. */
  function print(html) {
    return new Promise(function (resolve) {
      var frame = document.createElement("iframe");
      frame.setAttribute("aria-hidden", "true");
      frame.style.cssText =
        "position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0";
      document.body.appendChild(frame);

      var doc = frame.contentWindow.document;
      doc.open();
      doc.write(html);
      doc.close();

      /* one tick for the layout and the fonts, then the dialogue */
      setTimeout(function () {
        try {
          frame.contentWindow.focus();
          frame.contentWindow.print();
        } catch (e) {
          /* a browser that refuses to print an unattached frame */
        }
        setTimeout(function () {
          if (frame.parentNode) frame.parentNode.removeChild(frame);
        }, 1200);
        resolve();
      }, 120);
    });
  }

  function download(html, filename) {
    var blob = new Blob([html], { type: "text/html;charset=utf-8" });
    TK.download(filename, blob, "text/html;charset=utf-8");
  }

  /* ------------------------------------------------------------ money text */

  function money(n) {
    return (Math.round(n * 100) / 100).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  var ONES = [
    "", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
    "seventeen", "eighteen", "nineteen"
  ];
  var TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

  function twoDigits(n) {
    if (n < 20) return ONES[n];
    return TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");
  }

  function threeDigits(n) {
    var out = "";
    if (n >= 100) {
      out = ONES[Math.floor(n / 100)] + " hundred";
      n = n % 100;
      if (n) out += " ";
    }
    if (n) out += twoDigits(n);
    return out;
  }

  /* Indian grouping: crore, lakh, thousand, hundred, rest. */
  function rupees(n) {
    n = Math.round(Number(n) || 0);
    if (!n) return "zero";
    if (n < 0) return "minus " + rupees(-n);
    var parts = [];
    var crore = Math.floor(n / 10000000);
    n = n % 10000000;
    var lakh = Math.floor(n / 100000);
    n = n % 100000;
    var thousand = Math.floor(n / 1000);
    n = n % 1000;
    if (crore) parts.push(threeDigits(crore) + " crore");
    if (lakh) parts.push(threeDigits(lakh) + " lakh");
    if (thousand) parts.push(threeDigits(thousand) + " thousand");
    if (n) parts.push(threeDigits(n));
    return parts.join(" ");
  }

  window.DevSheet = {
    page: page,
    print: print,
    download: download,
    money: money,
    rupees: rupees
  };
})();
