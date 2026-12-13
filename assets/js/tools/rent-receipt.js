/* ==========================================================================
   Devstackio Tools — Rent Receipt Generator
   The monthly rent receipt an HRA claim asks for: one page per month across
   a range, with the amount in words, the landlord's PAN and a signature line.
   ========================================================================== */

(function () {
  "use strict";

  var MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  function esc(s) {
    return TK.esc(String(s == null ? "" : s));
  }

  function monthLabel(ym) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(ym || ""));
    if (!m) return "";
    return MONTHS[Number(m[2]) - 1] + " " + m[1];
  }

  /* every month from `a` to `b`, inclusive, capped so a typo cannot ask
     the browser to lay out hundreds of pages */
  function monthRange(a, b, cap) {
    var re = /^(\d{4})-(\d{2})$/;
    if (!re.test(a) || !re.test(b)) return { error: "Pick a start month and an end month." };
    var start = Number(a.slice(0, 4)) * 12 + Number(a.slice(5, 7)) - 1;
    var end = Number(b.slice(0, 4)) * 12 + Number(b.slice(5, 7)) - 1;
    if (end < start) return { error: "The end month is before the start month." };
    var count = end - start + 1;
    if (count > cap) {
      return { error: "That is " + count + " months. Choose a range of up to " + cap + "." };
    }
    var out = [];
    for (var i = start; i <= end; i++) {
      var y = Math.floor(i / 12);
      var m = (i % 12) + 1;
      out.push(y + "-" + (m < 10 ? "0" : "") + m);
    }
    return { months: out };
  }

  function render(root) {
    var MAX_MONTHS = 24;

    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>The tenancy</b><span class="faint">nothing is uploaded</span></div>' +
      '<div class="pane-b">' +
      '<div class="field"><label class="lbl" for="rr-tenant"><span>tenant</span></label>' +
      '<input class="inp" id="rr-tenant" placeholder="Your name" autocomplete="name"></div>' +
      '<div class="field"><label class="lbl" for="rr-landlord"><span>landlord</span></label>' +
      '<input class="inp" id="rr-landlord" placeholder="Landlord name"></div>' +
      '<div class="field"><label class="lbl" for="rr-pan"><span>landlord PAN</span></label>' +
      '<input class="inp" id="rr-pan" maxlength="10" placeholder="ABCDE1234F">' +
      '<p class="hint">Needed when the rent is more than ₹1,00,000 a year. Leave it blank otherwise.</p></div>' +
      '<div class="field"><label class="lbl" for="rr-addr"><span>premises</span></label>' +
      '<textarea class="tinp" id="rr-addr" style="min-height:64px" placeholder="Flat, building, street, city, PIN"></textarea></div>' +
      '<div class="field"><label class="lbl" for="rr-rent"><span>monthly rent</span></label>' +
      '<input class="inp" id="rr-rent" type="number" min="0" step="1" placeholder="15000"></div>' +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="rr-from"><span>from</span></label>' +
      '<input class="inp" id="rr-from" type="month"></div>' +
      '<div class="field"><label class="lbl" for="rr-to"><span>to</span></label>' +
      '<input class="inp" id="rr-to" type="month"></div>' +
      "</div>" +
      '<div class="grid2">' +
      '<div class="field"><label class="lbl" for="rr-place"><span>place</span></label>' +
      '<input class="inp" id="rr-place" placeholder="City"></div>' +
      '<div class="field"><label class="lbl" for="rr-date"><span>signed on</span></label>' +
      '<input class="inp" id="rr-date" type="date"></div>' +
      "</div>" +
      "</div>" +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Receipts</b><span id="rr-status" class="faint"></span></div>' +
      '<div class="pane-b">' +
      '<div class="callout" id="rr-notice">Fill in the tenancy and the months.</div>' +
      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat stat--sig"><span>months</span><b id="rr-count">—</b></div>' +
      '<div class="stat"><span>per month</span><b id="rr-each">—</b></div>' +
      '<div class="stat"><span>total</span><b id="rr-total">—</b></div>' +
      "</div>" +
      '<div class="field" style="margin-top:14px"><div class="out" id="rr-words">—</div></div>' +
      '<div class="tbl-wrap" style="margin-top:14px"><table class="tbl">' +
      '<thead><tr><th>month</th><th class="num">amount</th></tr></thead>' +
      '<tbody id="rr-rows"></tbody></table></div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="rr-print">save as PDF</button>' +
      '<button class="btn" type="button" id="rr-html">download the pages</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    var el = {
      tenant: root.querySelector("#rr-tenant"),
      landlord: root.querySelector("#rr-landlord"),
      pan: root.querySelector("#rr-pan"),
      addr: root.querySelector("#rr-addr"),
      rent: root.querySelector("#rr-rent"),
      from: root.querySelector("#rr-from"),
      to: root.querySelector("#rr-to"),
      place: root.querySelector("#rr-place"),
      date: root.querySelector("#rr-date"),
      status: root.querySelector("#rr-status"),
      notice: root.querySelector("#rr-notice"),
      count: root.querySelector("#rr-count"),
      each: root.querySelector("#rr-each"),
      total: root.querySelector("#rr-total"),
      words: root.querySelector("#rr-words"),
      rows: root.querySelector("#rr-rows"),
      print: root.querySelector("#rr-print"),
      html: root.querySelector("#rr-html")
    };

    var today = new Date();
    el.date.value = today.toISOString().slice(0, 10);
    var ym = today.toISOString().slice(0, 7);
    el.to.value = ym;
    el.from.value = ym;

    function read() {
      var rent = Math.max(0, TK.num(el.rent.value, 0));
      var range = monthRange(el.from.value, el.to.value, MAX_MONTHS);
      return {
        rent: rent,
        months: range.months || [],
        error: range.error || "",
        tenant: el.tenant.value.trim(),
        landlord: el.landlord.value.trim(),
        pan: el.pan.value.trim().toUpperCase(),
        addr: el.addr.value.trim(),
        place: el.place.value.trim(),
        date: el.date.value
      };
    }

    function validate(s) {
      if (s.error) return s.error;
      if (!s.rent) return "Enter the monthly rent.";
      if (!s.tenant) return "Enter the tenant's name.";
      if (!s.landlord) return "Enter the landlord's name.";
      if (!s.months.length) return "Pick the months the receipts cover.";
      if (s.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(s.pan)) {
        return "A PAN is five letters, four digits and one letter — for example ABCDE1234F.";
      }
      return "";
    }

    function paint() {
      var s = read();
      var problem = validate(s);

      el.rows.innerHTML = s.months.length
        ? s.months
            .map(function (m) {
              return (
                "<tr><td>" + esc(monthLabel(m)) + "</td>" +
                '<td class="num">₹' + DevSheet.money(s.rent) + "</td></tr>"
              );
            })
            .join("")
        : '<tr><td colspan="2" class="faint">No months selected.</td></tr>';

      el.count.textContent = s.months.length ? String(s.months.length) : "—";
      el.each.textContent = s.rent ? "₹" + DevSheet.money(s.rent) : "—";
      el.total.textContent = s.rent && s.months.length
        ? "₹" + DevSheet.money(s.rent * s.months.length)
        : "—";
      el.words.textContent = s.rent
        ? "Rupees " + DevSheet.rupees(s.rent) + " per month"
        : "—";

      if (problem) {
        el.notice.setAttribute("data-tone", "bad");
        el.notice.textContent = problem;
      } else {
        el.notice.removeAttribute("data-tone");
        el.notice.textContent =
          s.months.length + " receipt" + (s.months.length === 1 ? "" : "s") +
          " ready, one per page.";
      }
      el.status.textContent = problem ? "incomplete" : "ready";
      el.print.disabled = !!problem;
      el.html.disabled = !!problem;
      return s;
    }

    function sheetHtml(s) {
      var css =
        ".rc{border:1px solid #111;padding:9mm 10mm;margin-bottom:8mm;position:relative}" +
        ".rc h1{font-size:14px;letter-spacing:.14em;text-transform:uppercase;text-align:center;" +
        "margin-bottom:2mm}" +
        ".rc .sub{text-align:center;font-size:10px;color:#555;margin-bottom:6mm}" +
        ".rc p{font-size:12px;line-height:2;margin:0}" +
        ".rc .fill{border-bottom:1px dotted #555;font-weight:600;padding:0 3px}" +
        ".rc .foot{display:flex;justify-content:space-between;align-items:flex-end;margin-top:12mm}" +
        ".rc .sign{border-top:1px solid #111;padding-top:2mm;font-size:10px;width:60mm;text-align:center}" +
        ".rc .stamp{width:26mm;height:26mm;border:1px dashed #999;border-radius:50%;" +
        "display:flex;align-items:center;justify-content:center;font-size:8px;color:#999;text-align:center}";

      var pages = s.months
        .map(function (m) {
          return (
            '<div class="sheet rc">' +
            "<h1>Rent receipt</h1>" +
            '<div class="sub">' + esc(monthLabel(m)) + "</div>" +
            "<p>Received with thanks from <span class=\"fill\">" + esc(s.tenant) + "</span> " +
            "the sum of <b>₹" + DevSheet.money(s.rent) + " (Rupees " +
            DevSheet.rupees(s.rent) + " only)</b> towards rent for the month of " +
            "<b>" + esc(monthLabel(m)) + "</b> for the premises at " +
            '<span class="fill">' + esc(s.addr || "—") + "</span>.</p>" +
            (s.pan ? "<p>Landlord PAN: <b>" + esc(s.pan) + "</b></p>" : "") +
            '<div class="foot">' +
            "<div>" +
            '<div style="font-size:11px">Place: ' + esc(s.place || "—") + "</div>" +
            '<div style="font-size:11px">Date: ' + esc(s.date || "—") + "</div>" +
            '<div style="margin-top:6mm"><span class="stamp">revenue<br>stamp</span></div>' +
            "</div>" +
            '<div class="sign">' + esc(s.landlord) + "<br>Landlord / receiver</div>" +
            "</div>" +
            "</div>"
          );
        })
        .join("");

      return DevSheet.page("Rent receipts " + (s.months[0] || ""), css, pages);
    }

    ["tenant", "landlord", "pan", "addr", "rent", "from", "to", "place", "date"].forEach(function (k) {
      TK.on(el[k], "input", paint);
      TK.on(el[k], "change", paint);
    });

    TK.on(el.print, "click", function () {
      var s = paint();
      if (validate(s)) return;
      DevSheet.print(sheetHtml(s));
    });

    TK.on(el.html, "click", function () {
      var s = paint();
      if (validate(s)) return;
      DevSheet.download(
        sheetHtml(s),
        "rent-receipts-" + s.months[0] + (s.months.length > 1 ? "-to-" + s.months[s.months.length - 1] : "") + ".html"
      );
      TK.toast("Downloaded " + s.months.length + " page(s)");
    });

    paint();
  }

  render.about =
    "<p><b>What it makes.</b> A rent receipt for each month you rent, which " +
    "is what an HRA claim is supported by: the tenant, the landlord, the " +
    "premises, the month, the amount both in figures and in words, and the " +
    "landlord's signature.</p>" +
    "<p><b>The months.</b> Pick a start and an end month and one page is laid " +
    "out per month, up to twenty-four. A financial year is twelve of them.</p>" +
    "<p><b>Landlord PAN.</b> The Income Tax Department asks for the landlord's " +
    "PAN when the rent exceeds one lakh rupees in a year. The field is " +
    "optional and validated when you fill it, because a wrong PAN on an HRA " +
    "claim is worse than none.</p>" +
    "<p><b>What it is not.</b> The tool does not make the receipt legally " +
    "binding, does not collect a revenue stamp, and is not a substitute for " +
    "the landlord's own acknowledgement. An employer may also ask for the " +
    "landlord's PAN card and a copy of the agreement.</p>" +
    "<p><b>Privacy.</b> Names, rent and PAN never leave the tab. The PDF comes " +
    "from your browser's print dialogue.</p>";

  TK.mount("rent-receipt", render);
})();
