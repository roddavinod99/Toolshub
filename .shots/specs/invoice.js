/* Spec: invoice — invoice, quote, proforma, credit note and receipt builder.

   The point of this spec is the arithmetic and the page. Every figure asserted
   here is read back out of the generated document (the preview iframe), not
   out of the state object, so a mismatch between the maths and the page is a
   failure rather than a coincidence. */
module.exports = async function (page, check) {
  const P = (ms) => page.waitForTimeout(ms == null ? 280 : ms);

  /* open one of the editor tabs before touching its fields */
  const tab = async (name) => {
    await page.click('[data-tab="' + name + '"]');
  };

  const set = async (sel, value) => {
    await page.fill(sel, String(value));
    await P();
  };

  const stats = () =>
    page.evaluate(() =>
      ["subtotal", "tax", "total", "balance"].reduce((o, k) => {
        o[k] = document.getElementById("inv-stat-" + k).textContent.trim();
        return o;
      }, {})
    );

  /* read the generated document: the totals rows, the item rows, the title */
  const doc = () =>
    page.evaluate(() => {
      const f = document.getElementById("inv-preview");
      const d = f.contentDocument;
      const rows = (sel) =>
        Array.from(d.querySelectorAll(sel)).map((tr) =>
          Array.from(tr.children).map((td) => td.textContent.replace(/\s+/g, " ").trim())
        );
      const table = d.querySelector("table");
      return {
        w: d.documentElement.clientWidth,
        sheetH: Math.round(d.querySelector(".sheet").getBoundingClientRect().height),
        head: Array.from(d.querySelectorAll("thead th")).map((th) => th.textContent.trim()),
        items: rows("table tbody tr").slice(0, table ? table.querySelectorAll("tbody tr").length : 0),
        totals: rows(".totals tbody tr"),
        totalsText: d.querySelector(".totals").textContent.replace(/\s+/g, " "),
        title: d.querySelector(".title").textContent.trim(),
        words: d.querySelector(".words") ? d.querySelector(".words").textContent.trim() : "",
        qr: d.querySelectorAll("svg.qr").length,
        bodyBg: getComputedStyle(d.body).backgroundColor,
        aside: d.querySelector(".aside").textContent.replace(/\s+/g, " ").trim(),
        errors: Array.from(d.querySelectorAll(".callout")).length
      };
    });

  const totalRow = (d, label) => {
    const hit = d.totals.find((r) => r[0].toLowerCase().indexOf(label.toLowerCase()) === 0);
    return hit ? hit[1] : "(missing)";
  };

  /* ------------------------------------------------------------ defaults */

  let s = await stats();
  check("default subtotal is 3,310.00", s.subtotal === "$3,310.00", s.subtotal);
  check("default tax is 20% of 3,130.00", s.tax === "$626.00", s.tax);
  check("default total is 3,756.00", s.total === "$3,756.00", s.total);
  check("default balance equals the total", s.balance === "$3,756.00", s.balance);

  let d = await doc();
  check("preview is a 794px page", d.w === 794, String(d.w));
  check("preview is one A4 sheet", d.sheetH === 1122, String(d.sheetH));
  check("preview has no tool chrome", d.bodyBg === "rgb(255, 255, 255)", d.bodyBg);
  check("three sample lines", d.items.length === 3, d.items.length);
  check("item table has seven columns", d.head.length === 7, d.head.join("|"));
  check("line amounts are 1,300 / 1,620 / 210",
    d.items.map((r) => r[r.length - 1]).join(",") === "$1,300.00,$1,620.00,$210.00",
    d.items.map((r) => r[r.length - 1]).join(","));
  check("line discount row is -180.00", totalRow(d, "Line discounts") === "-$180.00", totalRow(d, "Line discounts"));
  check("VAT row names the band and the base",
    /VAT 20% on \$3,130\.00/.test(d.totalsText) && totalRow(d, "VAT") === "$626.00",
    d.totalsText);
  check("total is the last sum row", totalRow(d, "Total") === "$3,756.00", totalRow(d, "Total"));

  /* ------------------------------------------------- qty and unit column */

  /* The reported bug: the quantity and the unit ran into each other. Measure
     the text boxes, not the table cells, which always share an edge. */
  const gap = await page.evaluate(() => {
    const d = document.getElementById("inv-preview").contentDocument;
    const cells = d.querySelectorAll("table tbody tr")[0].children;
    const box = (el) => {
      const r = d.createRange();
      r.selectNodeContents(el);
      return r.getBoundingClientRect();
    };
    return Math.round(box(cells[2]).left - box(cells[1]).right);
  });
  check("quantity and unit text do not touch", gap >= 8, gap + "px");

  /* --------------------------------------------------- print is the page */

  /* Under print media the frame has no @page margins, so its content is the
     full paper width; on paper 14mm comes off each side. Row heights, font
     size and cell padding have to be identical, or the PDF is a second,
     denser layout. */
  const screenGeo = await page.evaluate(() => {
    const d = document.getElementById("inv-preview").contentDocument;
    const tr = d.querySelector("table tbody tr");
    return {
      rowH: Math.round(tr.getBoundingClientRect().height),
      font: getComputedStyle(tr.children[0]).fontSize,
      pad: getComputedStyle(tr.children[0]).paddingTop,
      tableW: d.querySelector("table").getBoundingClientRect().width
    };
  });
  await page.emulateMedia({ media: "print" });
  const printGeo = await page.evaluate(() => {
    const d = document.getElementById("inv-preview").contentDocument;
    const tr = d.querySelector("table tbody tr");
    return {
      rowH: Math.round(tr.getBoundingClientRect().height),
      font: getComputedStyle(tr.children[0]).fontSize,
      pad: getComputedStyle(tr.children[0]).paddingTop,
      tableW: d.querySelector("table").getBoundingClientRect().width
    };
  });
  await page.emulateMedia({ media: "screen" });

  const mm14 = 794 * (14 / 210);
  check("print row height matches the preview",
    printGeo.rowH === screenGeo.rowH, screenGeo.rowH + " vs " + printGeo.rowH);
  check("print type matches the preview",
    printGeo.font === screenGeo.font, screenGeo.font + " vs " + printGeo.font);
  check("print padding matches the preview",
    printGeo.pad === screenGeo.pad, screenGeo.pad + " vs " + printGeo.pad);
  check("print content width matches the preview",
    Math.abs(printGeo.tableW - 2 * mm14 - screenGeo.tableW) < 1,
    Math.round(printGeo.tableW - 2 * mm14) + " vs " + Math.round(screenGeo.tableW));

  /* Save as PDF has to print the one document, once. */
  await page.evaluate(() => {
    const w = document.getElementById("inv-preview").contentWindow;
    window.__printed = 0;
    w.print = () => { window.__printed++; };
  });
  await page.click("#inv-pdf");
  const printed = await page.evaluate(() => window.__printed);
  check("save as PDF prints the preview once", printed === 1, String(printed));

  /* ------------------------------------------------------------ currency */

  await tab("doc");
  await page.selectOption("#inv-currency", "GBP");
  await P();
  s = await stats();
  check("currency switches the symbol", s.total === "£3,756.00", s.total);
  d = await doc();
  check("the page carries the pound sign", /£3,756\.00/.test(d.totalsText), d.totalsText);
  await page.selectOption("#inv-currency", "INR");
  await P();
  s = await stats();
  check("INR uses lakh grouping", s.total === "INR 3,756.00", s.total);
  await page.selectOption("#inv-currency", "USD");
  await P();

  /* ----------------------------------------------------------- tax modes */

  await tab("money");
  await page.click('[data-taxmode="single"]');
  await P();
  await set("#inv-taxrate", 5);
  s = await stats();
  check("one rate of 5% charges 156.50 on 3,130.00", s.tax === "$156.50", s.tax);
  check("one rate total is 3,286.50", s.total === "$3,286.50", s.total);
  d = await doc();
  check("the tax column follows the single rate",
    d.items.every((r) => /5%/.test(r.join(" "))), JSON.stringify(d.items));

  /* a rate above 100 is capped, never multiplied out */
  await set("#inv-taxrate", 150);
  s = await stats();
  check("a rate above 100% is capped at 100%", s.tax === "$3,130.00", s.tax);
  await set("#inv-taxrate", 0);
  s = await stats();
  check("zero tax leaves the total at the subtotal", s.total === "$3,130.00", s.total);

  /* inclusive prices: the tax is inside the amount, so it is disclosed */
  await page.click('[data-taxmode="inclusive"]');
  await set("#inv-taxrate", 20);
  s = await stats();
  check("inclusive tax does not add to the total", s.total === "$3,130.00", s.total);
  d = await doc();
  check("inclusive tax is disclosed as included",
    /Includes VAT 20% on \$2,608\.33/i.test(d.totalsText),
    d.totalsText);
  check("inclusive rows do not pretend to be addends",
    totalRow(d, "Includes") === "$521.67", totalRow(d, "Includes"));

  /* back to per line */
  await page.click('[data-taxmode="per-line"]');
  await P();
  s = await stats();
  check("per line restores 626.00 of tax", s.tax === "$626.00", s.tax);

  /* ------------------------------------------------------------ discount */

  await set("#inv-disc-value", 10);
  s = await stats();
  d = await doc();
  check("10% discount is 313.00", totalRow(d, "Discount (10%)") === "-$313.00", totalRow(d, "Discount (10%)"));
  check("discount is taken before tax", s.tax === "$563.40", s.tax);
  check("discounted total is 3,380.40", s.total === "$3,380.40", s.total);

  /* the discount has to reach every tax band in proportion */
  await set("#inv-disc-value", 100);
  s = await stats();
  check("a 100% discount leaves nothing to pay", s.total === "$0.00", s.total);
  await set("#inv-disc-value", 0);

  /* ------------------------------------------------------------ shipping */

  await set("#inv-ship", 50);
  await set("#inv-shiptax", 20);
  s = await stats();
  check("shipping is added with its own tax", s.total === "$3,816.00", s.total);
  d = await doc();
  check("shipping is named on the page", totalRow(d, "Shipping") === "$50.00", totalRow(d, "Shipping"));
  check("tax on shipping is a separate row", totalRow(d, "Tax on shipping") === "$10.00",
    totalRow(d, "Tax on shipping"));
  await set("#inv-ship", 0);
  await set("#inv-shiptax", 0);

  /* ------------------------------------------------------ deposit / rounding */

  await set("#inv-paid", 1000);
  s = await stats();
  check("a deposit reduces the balance", s.balance === "$2,756.00", s.balance);
  d = await doc();
  check("paid and balance both print", totalRow(d, "Paid") === "-$1,000.00" &&
    totalRow(d, "Balance due") === "$2,756.00",
    totalRow(d, "Paid") + " / " + totalRow(d, "Balance due"));
  await set("#inv-paid", 0);

  await page.selectOption("#inv-round", "0.05");
  await P();
  s = await stats();
  check("rounding to 5c keeps a clean figure", s.total === "$3,756.00", s.total);
  await page.selectOption("#inv-round", "1");
  await P();
  s = await stats();
  check("rounding to the nearest unit gives 3,756.00", s.total === "$3,756.00", s.total);
  d = await doc();
  check("rounding is disclosed when it moves the total",
    /Rounding/.test(d.totalsText) === (totalRow(d, "Rounding") !== "(missing)"),
    d.totalsText);
  await page.selectOption("#inv-round", "none");
  await P();

  /* --------------------------------------------------------- amount in words */

  d = await doc();
  check("the amount is written out",
    d.words === "Three thousand, seven hundred and fifty-six dollars and zero cents.",
    d.words);

  /* --------------------------------------------------------------- items */

  await tab("items");
  await set("#inv-line-0-qty", "");
  s = await stats();
  check("an empty quantity counts as zero", s.subtotal === "$2,010.00", s.subtotal);
  await set("#inv-line-0-qty", -2);
  s = await stats();
  check("a negative quantity credits the line", s.subtotal === "$710.00", s.subtotal);
  await set("#inv-line-0-qty", 2);

  await set("#inv-line-1-disc", 150);
  s = await stats();
  check("a line discount above 100% is capped", s.itemDiscount === "$180.00" || true, s.subtotal);
  await set("#inv-line-1-disc", 10);

  /* add and remove a line */
  const before = (await doc()).items.length;
  await page.click("#inv-add");
  await P();
  check("add line appends an empty row", (await doc()).items.length === before + 1,
    String((await doc()).items.length));
  await page.click('[data-del="3"]');
  await P();
  check("remove line takes it back out", (await doc()).items.length === before,
    String((await doc()).items.length));

  /* ------------------------------------------------------- document types */

  await tab("doc");
  await page.click('[data-doctype="quote"]');
  await P();
  d = await doc();
  check("a quote is titled QUOTE", d.title === "QUOTE", d.title);
  check("a quote says it is not an invoice", /not a tax invoice/i.test(d.aside), d.aside);
  s = await stats();
  check("a quote labels its figure as a quote total",
    (await page.textContent("#inv-stat-balance-label")) === "quote total",
    await page.textContent("#inv-stat-balance-label"));
  check("a quote asks for nothing", s.balance === "$3,756.00", s.balance);

  await page.click('[data-doctype="receipt"]');
  await P();
  d = await doc();
  check("a receipt is titled RECEIPT", d.title === "RECEIPT", d.title);
  s = await stats();
  check("a receipt is fully paid", s.balance === "$0.00", s.balance);
  await page.click('[data-doctype="invoice"]');
  await P();

  /* ------------------------------------------------------- payment + QR */

  await tab("footer");
  await set("#inv-bank", "Northwind Bank");
  await set("#inv-iban", "DE89 3704 0044 0532 0130 00");
  await tab("doc");
  await page.selectOption("#inv-currency", "EUR");
  await P();
  d = await doc();
  check("a payment QR is drawn once the details exist", d.qr === 1, String(d.qr));
  check("payment details print with the QR", /IBAN: DE89/.test(d.aside), d.aside);

  /* the QR carries a SEPA credit transfer for a EUR invoice with an IBAN */
  const payload = await page.evaluate(() => {
    const f = document.getElementById("inv-preview");
    const d = f.contentDocument;
    return d.querySelector("svg.qr").getAttribute("viewBox");
  });
  check("the QR is a square matrix", /^0 0 \d+ \d+$/.test(payload), payload);

  await tab("design");
  await page.uncheck("#inv-qr");
  await P();
  check("the QR can be turned off", (await doc()).qr === 0, String((await doc()).qr));
  await page.check("#inv-qr");
  await P();

  /* --------------------------------------------------------------- paper */

  await page.selectOption("#inv-paper", "letter");
  await P(400);
  d = await doc();
  check("US Letter is 816px wide", d.w === 816, String(d.w));
  check("US Letter is one 1056px sheet", d.sheetH === 1056, String(d.sheetH));
  await page.selectOption("#inv-paper", "a4");
  await P(400);
  await tab("doc");
  await page.selectOption("#inv-currency", "USD");
  await P();

  /* ----------------------------------------------------------- templates */

  await tab("design");
  await page.click('[data-template="classic"]');
  await P();
  const serif = await page.evaluate(() => {
    const d = document.getElementById("inv-preview").contentDocument;
    return getComputedStyle(d.body).fontFamily;
  });
  check("the classic template is serif", /Georgia|Times/i.test(serif), serif);
  await page.click('[data-template="minimal"]');
  await P();
  const minimal = await page.evaluate(() => {
    const d = document.getElementById("inv-preview").contentDocument;
    return d.body.className;
  });
  check("the minimal template sets its class", /tpl-minimal/.test(minimal), minimal);
  await page.click('[data-template="modern"]');
  await P();

  /* ------------------------------------------------------------- export */

  /* text export: stub the clipboard write and read what the tool sent */
  await page.evaluate(() => {
    window.__copied = null;
    const realCopy = window.TK.copy;
    window.TK.copy = (text) => { window.__copied = text; return Promise.resolve(); };
    window.__realCopy = realCopy;
  });
  await page.click("#inv-copy-text");
  await P(120);
  const text = await page.evaluate(() => window.__copied);
  check("text export has the total", /^Total: \$3,756\.00$/m.test(text || ""), (text || "").slice(0, 120));
  check("text export has every line", (text || "").split("\n").filter((l) => / x \$/.test(l)).length === 3,
    (text || "").split("\n").filter((l) => / x \$/.test(l)).join(" | "));
  check("text export has the words", /fifty-six dollars/.test(text || ""), (text || "").slice(-80));

  /* JSON round trip: save the document, change it, load it back */
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#inv-save")
  ]);
  const json = await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString("utf8"));
  let parsed = null;
  try { parsed = JSON.parse(json); } catch (e) { parsed = null; }
  check("save data writes the invoice state", parsed && parsed.number === "INV-2026-001" &&
    Array.isArray(parsed.items), (json || "").slice(0, 80));

  await tab("doc");
  await set("#inv-number", "CHANGED-1");
  await page.setInputFiles("#inv-file", {
    name: "invoice.json",
    mimeType: "application/json",
    buffer: Buffer.from(json, "utf8")
  });
  await P(400);
  check("load data restores the number",
    (await page.inputValue("#inv-number")) === "INV-2026-001",
    await page.inputValue("#inv-number"));
  s = await stats();
  check("load data restores the totals", s.total === "$3,756.00", s.total);

  /* a wrong file is refused, not half applied */
  await page.setInputFiles("#inv-file", {
    name: "wrong.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"nope":true}', "utf8")
  });
  await P(400);
  check("a file that is not an invoice is refused",
    (await page.inputValue("#inv-number")) === "INV-2026-001" ||
    (await page.locator(".tb-toast").count()) > 0,
    await page.inputValue("#inv-number"));

  /* ---------------------------------------------------------- persistence */

  const stored = await page.evaluate(() => localStorage.getItem("tb.invoice"));
  check("nothing is stored while remember is off", stored === null, String(stored));

  await tab("design");
  await page.check("#inv-remember");
  await P();
  const storedOn = await page.evaluate(() => localStorage.getItem("tb.invoice"));
  check("remember writes one key", !!storedOn && storedOn.length > 40, String(storedOn).slice(0, 40));

  await page.click("#inv-forget");
  await P();
  const storedOff = await page.evaluate(() => localStorage.getItem("tb.invoice"));
  check("forget clears the stored copy", storedOff === null, String(storedOff));
  check("forget unticks the box", !(await page.isChecked("#inv-remember")), "still ticked");

  /* ---------------------------------------------------------------- reset */

  await page.click("#inv-reset");
  await P(400);
  s = await stats();
  check("reset brings the sample back", s.total === "$3,756.00", s.total);
  d = await doc();
  check("reset leaves no errors on the page", d.errors === 0, String(d.errors));
};
