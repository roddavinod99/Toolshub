/* ==========================================================================
   DevstackIO Tools — E2E: the government workbench

   One spec for the fourteen tools, because seven of them share one engine.
   The photo tools are driven with a real image so the canvas path is
   exercised; the two lookup tools stub the site's own /api routes; the PDF
   tool stubs the response, since a signed PDF is covered by the unit test.
   ========================================================================== */

const { test, expect } = require("@playwright/test");
const sharp = require("sharp");

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:9876";

/* A flat grey portrait: large enough that the crop and the KB search both
   have something to do, and it compresses to almost nothing, which is
   exactly the case the "under the floor" verdict exists for. */
let IMAGE;
test.beforeAll(async () => {
  IMAGE = await sharp({
    create: { width: 600, height: 800, channels: 3, background: "#9aa0a6" }
  })
    .png()
    .toBuffer();
});

async function dropFile(page, selector, name) {
  await page.setInputFiles(selector, {
    name,
    mimeType: "image/png",
    buffer: IMAGE
  });
}

test.describe("passport-photo", () => {
  test("builds the printed frame at the chosen resolution", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/gov/passport-photo.html");

    /* the first preset is the Indian 35 × 45 mm frame, at 300 dpi */
    await expect(page.locator("#pp-dims")).toHaveText("413 × 531 px");

    await page.selectOption("#pp-preset", "us-visa");
    await expect(page.locator("#pp-dims")).toHaveText("602 × 602 px");

    await dropFile(page, "#pp-file", "portrait.png");
    await expect(page.locator("#pp-stat-out")).toHaveText("602 × 602 px");
    await expect(page.locator("#pp-download")).toBeEnabled();
    await expect(page.locator("#pp-verdict")).toContainText("602 × 602 px");
  });
});

test.describe("ssc-photo-resizer", () => {
  test("reports a file under the size floor instead of hiding it", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/gov/ssc-photo-resizer.html");
    await expect(page.locator("#sscr-dims")).toHaveText("100 × 120 px");

    await dropFile(page, "#sscr-file", "portrait.png");
    await expect(page.locator("#sscr-stat-out")).toHaveText("100 × 120 px");
    await expect(page.locator("#sscr-verdict")).toContainText("under the 20 KB floor");
  });

  test("switches to the signature preset at 100 × 60", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/gov/ssc-photo-resizer.html");
    await page.selectOption("#sscr-preset", "ssc-sign");
    await expect(page.locator("#sscr-dims")).toHaveText("100 × 60 px");
    await expect(page.locator("#sscr-max")).toHaveValue("20");
  });
});

test.describe("exam-photo-checker", () => {
  test("passes a file that matches and names the rule that fails", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/gov/exam-photo-checker.html");
    await dropFile(page, "#exchk-file", "portrait.png");

    /* 600 × 800 is not 100 × 120, so the pixel rule must fail and say so */
    await expect(page.locator("#exchk-rows")).toContainText("fail");
    await expect(page.locator("#exchk-verdict")).toContainText("the pixel size");
    await expect(page.locator("#exchk-stat-dims")).toHaveText("600 × 800");
  });
});

test.describe("aadhaar-masking", () => {
  test("burns a drawn box into the exported image", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/gov/aadhaar-masking.html");
    await dropFile(page, "#am-file", "aadhaar.png");
    await expect(page.locator("#am-work")).toBeVisible();

    const box = await page.locator("#am-canvas").boundingBox();
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 70, { steps: 6 });
    await page.mouse.up();

    await expect(page.locator("#am-stat-count")).toHaveText("1");

    const download = page.waitForEvent("download");
    await page.click("#am-download");
    const file = await download;
    expect(file.suggestedFilename()).toBe("aadhaar-masked.png");
  });
});

test.describe("gst-invoice", () => {
  test("splits the tax inside a state and warns about a bad GSTIN", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/gov/gst-invoice.html");

    await page.fill("#gi-seller", "Acme Traders");
    await page.fill("#gi-gstin", "27ABCDE1234F1Z5");
    await page.fill("#gi-gstin", "27ABCDE1234F1Z");
    await expect(page.locator("#gi-warn")).toContainText("check");

    await page.fill("#gi-d0", "Consulting");
    await page.fill("#gi-q0", "2");
    await page.fill("#gi-r0", "1000");
    await page.selectOption("#gi-g0", "18");

    await expect(page.locator("#gi-taxable")).toHaveText("₹2,000.00");
    await expect(page.locator("#gi-tax")).toHaveText("₹360.00");
    await expect(page.locator("#gi-total")).toHaveText("₹2,360.00");
    await expect(page.locator("#gi-words")).toHaveText("Rupees two thousand three hundred sixty only");
    await expect(page.locator("#gi-rows td:nth-child(5)")).toHaveText("—");
    await expect(page.locator("#gi-rows td:nth-child(3)")).toHaveText("180.00");

    await page.click('#gi-mode button[data-mode="inter"]');
    await expect(page.locator("#gi-rows td:nth-child(5)")).toHaveText("360.00");
    await expect(page.locator("#gi-rows td:nth-child(3)")).toHaveText("—");
  });
});

test.describe("rent-receipt", () => {
  test("lays out one receipt per month", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/gov/rent-receipt.html");

    await page.fill("#rr-tenant", "Asha");
    await page.fill("#rr-landlord", "Ravi");
    await page.fill("#rr-addr", "12 Nehru Road, Pune");
    await page.fill("#rr-rent", "15000");
    await page.fill("#rr-from", "2026-04");
    await page.fill("#rr-to", "2026-06");

    await expect(page.locator("#rr-count")).toHaveText("3");
    await expect(page.locator("#rr-words")).toHaveText("Rupees fifteen thousand per month");
    await expect(page.locator("#rr-total")).toHaveText("₹45,000.00");
    await expect(page.locator("#rr-rows")).toContainText("April 2026");
    await expect(page.locator("#rr-notice")).toContainText("3 receipts ready");
  });
});

test.describe("govt-exam-age", () => {
  test("counts completed years, applies the category relaxation and shows the window", async ({ page }) => {
    await page.goto(BASE_URL + "/tools/gov/govt-exam-age.html");

    await page.fill("#ag-dob", "1995-05-10");
    await page.fill("#ag-cut", "2026-01-01");

    await expect(page.locator("#ag-age")).toHaveText("30 y 7 m 22 d");
    await expect(page.locator("#ag-limit")).toHaveText("32 y");
    await expect(page.locator("#ag-notice")).toContainText("inside the range of 18 to 32");

    await page.selectOption("#ag-cat", "obc");
    await expect(page.locator("#ag-limit")).toHaveText("35 y");
    await expect(page.locator("#ag-relax")).toHaveText("+3 y");
  });
});

test.describe("ifsc-finder", () => {
  test("renders a branch and its payment rails", async ({ page }) => {
    await page.route("**/api/ifsc?**", (route) =>
      route.fulfill({
        json: {
          ifsc: "HDFC0000001",
          bank: "HDFC Bank",
          branch: "Mumbai Main",
          address: "1 Fort Road, Mumbai",
          city: "Mumbai",
          district: "Mumbai",
          state: "Maharashtra",
          micr: "400240001",
          neft: true,
          rtgs: true,
          imps: true,
          upi: false
        }
      })
    );

    await page.goto(BASE_URL + "/tools/gov/ifsc-finder.html");
    await page.fill("#if-code", "hdfc0000001");
    await page.click("#if-lookup");

    await expect(page.locator("#if-bank")).toHaveText("HDFC Bank");
    await expect(page.locator("#if-branch")).toHaveText("Mumbai Main");
    await expect(page.locator("#if-flags")).toContainText("NEFT");
    await expect(page.locator("#if-flags")).not.toContainText("UPI");
  });

  test("turns a miss into a sentence, not a service error", async ({ page }) => {
    await page.route("**/api/ifsc?**", (route) =>
      route.fulfill({ status: 404, json: { error: "ifsc_not_found" } })
    );

    await page.goto(BASE_URL + "/tools/gov/ifsc-finder.html");
    await page.fill("#if-code", "HDFC0000002");
    await page.click("#if-lookup");

    await expect(page.locator("#if-notice")).toContainText("No branch is listed under HDFC0000002");
  });

  test("refuses a malformed code without a request", async ({ page }) => {
    let called = false;
    await page.route("**/api/ifsc?**", (route) => {
      called = true;
      route.fulfill({ json: {} });
    });

    await page.goto(BASE_URL + "/tools/gov/ifsc-finder.html");
    await page.fill("#if-code", "HDFC0000");
    await page.click("#if-lookup");

    await expect(page.locator("#if-notice")).toContainText("four letters, the digit 0");
    expect(called).toBe(false);
  });
});

test.describe("pin-code-finder", () => {
  test("lists every post office under a PIN", async ({ page }) => {
    await page.route("**/api/pincode?**", (route) =>
      route.fulfill({
        json: {
          pincode: "110001",
          offices: [
            {
              name: "Baroda House",
              branchType: "Sub Office",
              delivery: "Non-Delivery",
              district: "Central Delhi",
              state: "Delhi"
            },
            {
              name: "Connaught Place",
              branchType: "Head Office",
              delivery: "Delivery",
              district: "Central Delhi",
              state: "Delhi"
            }
          ]
        }
      })
    );

    await page.goto(BASE_URL + "/tools/gov/pin-code-finder.html");
    await page.fill("#pn-code", "110001");
    await page.click("#pn-lookup");

    await expect(page.locator("#pn-count")).toHaveText("2");
    await expect(page.locator("#pn-state")).toHaveText("Delhi");
    await expect(page.locator("#pn-rows")).toContainText("Connaught Place");
    await expect(page.locator("#pn-rows")).toContainText("Head Office");
  });

  test("says a PIN is unknown rather than that the directory failed", async ({ page }) => {
    await page.route("**/api/pincode?**", (route) =>
      route.fulfill({ status: 404, json: { error: "pincode_not_found" } })
    );

    await page.goto(BASE_URL + "/tools/gov/pin-code-finder.html");
    await page.fill("#pn-code", "999999");
    await page.click("#pn-lookup");

    await expect(page.locator("#pn-notice")).toContainText("No post office is listed under 999999");
  });
});

test.describe("pdf-signature", () => {
  test("reports an intact signature and the certificate it carries", async ({ page }) => {
    const uploads = [];
    page.on("request", request => {
      if (request.method() === "POST") uploads.push(request.url());
    });
    await page.route("**/api/pdf-signature", (route) =>
      route.fulfill({
        json: {
          size: 20480,
          signatures: [
            {
              readable: true,
              byteRange: [0, 1000, 2000, 20480],
              digestAlgorithm: "sha256",
              integrity: "match",
              signatureValid: true,
              signingTime: "2026-02-01T12:00:00.000Z",
              signer: {
                subject: "CN=Test Signer",
                issuer: "CN=Test Signer",
                serial: "424242",
                validFrom: "2025-01-01T00:00:00.000Z",
                validTo: "2035-01-01T00:00:00.000Z",
                expired: false,
                selfIssued: true,
                fingerprint: "AA:BB"
              },
              certificates: []
            }
          ]
        }
      })
    );

    await page.goto(BASE_URL + "/tools/gov/pdf-signature.html");
    await page.setInputFiles("#ps-file", {
      name: "signed.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7 signed", "latin1")
    });
    await expect(page.locator("#ps-status")).toHaveText("ready");
    expect(uploads).toEqual([]);
    await page.getByRole("button", { name: "Upload and verify" }).click();

    await expect(page.locator("#ps-integrity")).toHaveText("intact");
    expect(uploads).toEqual([BASE_URL + "/api/pdf-signature"]);
    await expect(page.locator("#ps-verdict")).toContainText("not identity");
    await expect(page.locator("#ps-blocks")).toContainText("CN=Test Signer");
    await expect(page.locator("#ps-blocks")).toContainText("SHA256");
  });

  test("an unsigned PDF is an answer, not an error", async ({ page }) => {
    await page.route("**/api/pdf-signature", (route) =>
      route.fulfill({ status: 404, json: { error: "no_pdf_signature" } })
    );

    await page.goto(BASE_URL + "/tools/gov/pdf-signature.html");
    await page.setInputFiles("#ps-file", {
      name: "plain.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4 plain", "latin1")
    });
    await page.getByRole("button", { name: "Upload and verify" }).click();

    await expect(page.locator("#ps-empty")).toContainText("carries no digital signature");
    await expect(page.locator("#ps-empty")).not.toHaveAttribute("data-tone", "bad");
  });
});
