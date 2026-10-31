/* Spec: http-status — HTTP Status Reference */
module.exports = async function (page, check) {
  const state = () =>
    page.evaluate(() => ({
      count: document.getElementById("hs-count").textContent,
      className: document.getElementById("hs-class-name").textContent,
      rows: Array.from(document.querySelectorAll("#hs-rows tr")).map((r) =>
        Array.from(r.querySelectorAll("td")).map((c) => c.textContent)
      ),
      detail: document.getElementById("hs-detail").innerText,
      detailCode: document.getElementById("hs-detail-code").textContent
    }));

  await page.waitForTimeout(300);
  let v = await state();
  check("the whole list is shown", v.rows.length >= 60, v.rows.length);
  check("the count is reported", /of \d+ codes/.test(v.count), v.count);
  check("the first code is 100", v.rows[0] && v.rows[0][0] === "100", JSON.stringify(v.rows[0]));
  check("a name is given", v.rows[0] && v.rows[0][1] === "Continue", JSON.stringify(v.rows[0]));
  check("a meaning is given", v.rows[0] && v.rows[0][2].length > 20, JSON.stringify(v.rows[0]));

  /* a detail is shown for the first code */
  check("the detail names the code", /100 Continue/.test(v.detailCode), v.detailCode);
  check("the detail gives the specification", /RFC 9110/.test(v.detail), v.detail.slice(0, 200));
  check("the detail says what to do", /what to do/i.test(v.detail), v.detail.slice(0, 200));

  /* click a code */
  await page.locator("#hs-rows button[data-code='404']").click();
  await page.waitForTimeout(200);
  v = await state();
  check("clicking a code opens it", /404 Not Found/.test(v.detailCode), v.detailCode);
  check("the meaning is there", /nothing at that address/i.test(v.detail), v.detail.slice(0, 200));
  check("the action is there", /Check the address/i.test(v.detail), v.detail.slice(0, 260));
  check("a worked example is shown", /GET \/articles\/999 HTTP\/1\.1/.test(v.detail), v.detail.slice(0, 300));
  check("the example shows the response line", /HTTP\/1\.1 404 Not Found/.test(v.detail),
    v.detail.slice(0, 400));

  /* filter by class */
  await page.locator('#hs-classes button[data-class="4"]').click();
  await page.waitForTimeout(250);
  v = await state();
  check("the class filter works", v.rows.length > 10 && v.rows.length < 40, v.rows.length);
  check("every row in the class", v.rows.every(function (r) {
    return r[0].charAt(0) === "4";
  }), JSON.stringify(v.rows.slice(0, 3)));
  check("the class is named", /4xx client error/.test(v.className), v.className);

  await page.locator('#hs-classes button[data-class="5"]').click();
  await page.waitForTimeout(250);
  v = await state();
  check("the server error class is right", v.rows.every(function (r) {
    return r[0].charAt(0) === "5";
  }), JSON.stringify(v.rows.slice(0, 3)));
  check("500 is in the list", v.rows.some(function (r) {
    return r[0] === "500" && /Internal Server Error/.test(r[1]);
  }), JSON.stringify(v.rows.slice(0, 3)));

  /* search */
  await page.locator('#hs-classes button[data-class=""]').click();
  await page.locator("#hs-search").fill("not found");
  await page.waitForTimeout(250);
  v = await state();
  check("the search narrows the list", v.rows.length < 10, v.rows.length);
  check("the search finds 404", v.rows.some(function (r) {
    return r[0] === "404";
  }), JSON.stringify(v.rows));

  await page.locator("#hs-search").fill("teapot");
  await page.waitForTimeout(250);
  v = await state();
  check("the search finds the teapot", v.rows.length === 1 && v.rows[0][0] === "418",
    JSON.stringify(v.rows));

  await page.locator("#hs-search").fill("zzzz not a code");
  await page.waitForTimeout(250);
  v = await state();
  check("a search with no hits says so", /no status code matches/.test(
    await page.locator("#hs-rows").innerText()), await page.locator("#hs-rows").innerText());

  /* the common codes have examples */
  await page.locator("#hs-search").fill("");
  await page.waitForTimeout(250);
  await page.locator("#hs-rows button[data-code='429']").click();
  await page.waitForTimeout(200);
  v = await state();
  check("429 explains the retry after header", /retry-after/i.test(v.detail), v.detail.slice(0, 300));
  check("429 has an example", /HTTP\/1\.1 429 Too Many Requests/.test(v.detail), v.detail.slice(0, 400));

  await page.locator("#hs-rows button[data-code='301']").click();
  await page.waitForTimeout(200);
  v = await state();
  check("301 explains the location header", /Location/.test(v.detail), v.detail.slice(0, 400));
};
