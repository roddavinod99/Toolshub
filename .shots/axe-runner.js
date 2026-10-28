/* Dev only: run axe-core on a page via Playwright */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const axeCore = path.join(root, ".shots", "vendor", "axe-core", "axe.min.js");
const axeSrc = fs.readFileSync(axeCore, "utf8");

async function run(page) {
  /* inject axe into page */
  await page.addScriptTag({ content: axeSrc });
  const results = await page.evaluate(async () => {
    return await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2aa"] },
      resultTypes: ["violations"]
    });
  });
  return results;
}

module.exports = { run };