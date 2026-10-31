/* Spec: hex-rgb — HEX / RGB / HSL converter */
module.exports = async function (page, check) {
  const hex = await page.locator("#hx-rows .out-line").first().innerText();
  check("shows HEX", /#f77f00/i.test(hex), hex);

  const state = await page.locator("#hx-state").innerText();
  check("input accepted", state.trim() === "ok", state);

  const stats = await page.evaluate(() => ({
    r: document.getElementById("hx-r").textContent,
    g: document.getElementById("hx-g").textContent,
    b: document.getElementById("hx-b").textContent,
    a: document.getElementById("hx-a").textContent
  }));
  check("rgb components 247/127/0", stats.r === "247" && stats.g === "127" && stats.b === "0",
    JSON.stringify(stats));
  check("alpha is 1", stats.a === "1", stats.a);

  const contrast = await page.evaluate(() => ({
    w: document.getElementById("hx-cw").textContent,
    b: document.getElementById("hx-cb").textContent
  }));
  check("contrast vs white ~2.6", /^2\.\d+:1$/.test(contrast.w), contrast.w);
  check("contrast vs black ~8.0", /^7\.\d+:1$/.test(contrast.b), contrast.b);

  check("nine notations listed", (await page.locator("#hx-rows .out-line").count()) === 9);
  check("nine ladder swatches", (await page.locator("#hx-ladder .chip").count()) === 9);

  /* convert from a different notation */
  await page.locator("#hx-in").fill("rgb(52, 152, 219)");
  await page.waitForTimeout(220);
  const after = await page.evaluate(() => ({
    hex: document.querySelector("#hx-rows .out-line b").textContent,
    r: document.getElementById("hx-r").textContent
  }));
  check("rgb converts to hex", after.hex === "#3498db", after.hex);
  check("rgb updates components", after.r === "52", after.r);

  /* named colour */
  await page.locator("#hx-in").fill("rebeccapurple");
  await page.waitForTimeout(220);
  const named = await page.evaluate(() => ({
    hex: document.querySelector("#hx-rows .out-line b").textContent,
    name: document.getElementById("hx-name").textContent
  }));
  check("named colour parses", named.hex === "#663399", named.hex);
  check("css name shown", /rebeccapurple/.test(named.name), named.name);

  /* invalid input */
  await page.locator("#hx-in").fill("not-a-colour");
  await page.waitForTimeout(220);
  check("invalid input flagged", (await page.locator("#hx-state").innerText()).includes("not a colour"));
  check("invalid input shows a callout", (await page.locator('#hx-rows .callout[data-tone="bad"]').count()) === 1);

  /* copy button */
  await page.locator("#hx-in").fill("#123456");
  await page.waitForTimeout(220);
  await page.locator('#hx-rows .copy').first().click();
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("copies the hex value", clip === "#123456", clip);

  /* the native picker feeds the text field */
  await page.evaluate(() => {
    const p = document.getElementById("hx-picker");
    p.value = "#00ff00";
    p.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(200);
  check("picker updates the field",
    (await page.locator("#hx-in").inputValue()) === "#00ff00",
    await page.locator("#hx-in").inputValue());
};
