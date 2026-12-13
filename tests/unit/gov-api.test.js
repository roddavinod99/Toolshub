/* ==========================================================================
   Devstackio Tools — Unit tests: the government API routes

   Three routes are added beside the existing proxies:
     /api/ifsc            a branch lookup
     /api/pincode         a post-office list
     /api/pdf-signature   a digest check over the signed byte ranges

   The IFSC and PIN tests point the route at a local stub through the same
   environment variables production uses, so no test reaches the network.
   The PDF test builds a signed PDF from a key pair generated in the test:
   the CMS is written by hand here, which is exactly what the route has to
   read, and it keeps a third-party document out of the repository.
   ========================================================================== */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const crypto = require("node:crypto");
const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..", "..");

function startTestServer(port, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, "server.js")], {
      env: { ...process.env, PORT: String(port), ...(env || {}) },
      stdio: ["ignore", "pipe", "pipe"]
    });
    let out = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("server did not start: " + out));
    }, 15000);
    child.stdout.on("data", (chunk) => {
      out += chunk.toString();
      if (/listening|http:\/\//i.test(out)) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.stderr.on("data", (chunk) => {
      out += chunk.toString();
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error("server exited with " + code + ": " + out));
    });
  });
}

async function startUpstream(handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return server;
}

/* ------------------------------------------------------------ tiny ASN.1 */

function derLen(n) {
  if (n < 0x80) return Buffer.from([n]);
  if (n < 0x100) return Buffer.from([0x81, n]);
  if (n < 0x10000) return Buffer.from([0x82, n >> 8, n & 0xff]);
  return Buffer.from([0x83, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]);
}

function tlv(tag, content) {
  return Buffer.concat([Buffer.from([tag]), derLen(content.length), content]);
}

const seq = (...parts) => tlv(0x30, Buffer.concat(parts));
const set = (...parts) => tlv(0x31, Buffer.concat(parts));
const octet = (buf) => tlv(0x04, buf);
const utf8 = (s) => tlv(0x0c, Buffer.from(s, "utf8"));
const utcTime = (s) => tlv(0x17, Buffer.from(s, "ascii"));
const nullValue = Buffer.from([0x05, 0x00]);

function derInt(n) {
  const bytes = [];
  let v = n;
  do {
    bytes.unshift(v & 0xff);
    v = Math.floor(v / 256);
  } while (v > 0);
  if (bytes[0] & 0x80) bytes.unshift(0);
  return tlv(0x02, Buffer.from(bytes));
}

function derOid(dotted) {
  const parts = dotted.split(".").map(Number);
  const bytes = [parts[0] * 40 + parts[1]];
  for (const part of parts.slice(2)) {
    const chunk = [];
    let v = part;
    do {
      chunk.unshift(v & 0x7f);
      v = Math.floor(v / 128);
    } while (v > 0);
    for (let i = 0; i < chunk.length - 1; i++) chunk[i] |= 0x80;
    bytes.push(...chunk);
  }
  return tlv(0x06, Buffer.from(bytes));
}

const algId = (oid, withNull) =>
  seq(derOid(oid), withNull === false ? Buffer.alloc(0) : nullValue);

/* ------------------------------------------------- a self-made certificate
   Only the fields a parser touches are present: version, serial, the
   signature algorithm, the validity, a subject name and the public key.
   X509Certificate reads it, which is the point of the test. */

const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048
});

const NAME = seq(set(seq(derOid("2.5.4.3"), utf8("Devstackio Test Signer"))));
const SHA256_RSA = "1.2.840.113549.1.1.11";

const tbs = seq(
  tlv(0xa0, derInt(2)),
  derInt(424242),
  algId(SHA256_RSA),
  NAME,
  seq(utcTime("250101000000Z"), utcTime("350101000000Z")),
  NAME,
  publicKey.export({ type: "spki", format: "der" })
);
const certDer = seq(
  tbs,
  algId(SHA256_RSA),
  tlv(0x03, Buffer.concat([Buffer.from([0]), crypto.sign("sha256", tbs, privateKey)]))
);

/* ------------------------------------------------------ a signed PDF bytes
   The signature placeholder is a fixed run of zeros inside /Contents. The
   ByteRange numbers are written with zero padding first, so replacing them
   with the real offsets does not change the file's length. */

const CONTENTS_HEX = 4096;

function buildSignedPdf() {
  const head = Buffer.from(
    "%PDF-1.7\n1 0 obj\n<< /Type /Sig /Filter /Adobe.PPKLite " +
      "/SubFilter /adbe.pkcs7.detached " +
      "/ByteRange [0000000000 0000000000 0000000000 0000000000] " +
      "/Contents <",
    "latin1"
  );
  const tail = Buffer.from(
    "> >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n",
    "latin1"
  );

  const hexStart = head.length;
  const hexEnd = hexStart + CONTENTS_HEX;
  const total = hexEnd + tail.length;

  const pdf = Buffer.concat([
    head,
    Buffer.from("0".repeat(CONTENTS_HEX), "latin1"),
    tail
  ]);

  /* the ranges the signature covers: everything before the hex blob and
     everything after it */
  const ranges = [0, hexStart, hexEnd, total - hexEnd];
  let cursor = pdf.indexOf("/ByteRange [") + "/ByteRange [".length;
  for (const value of ranges) {
    const text = String(value).padStart(10, "0");
    pdf.write(text, cursor, 10, "latin1");
    cursor += 11;
  }

  const digest = crypto
    .createHash("sha256")
    .update(pdf.subarray(ranges[0], ranges[0] + ranges[1]))
    .update(pdf.subarray(ranges[2], ranges[2] + ranges[3]))
    .digest();

  const signedAttr = (oid, value) => seq(derOid(oid), set(value));
  const attributes = Buffer.concat([
    signedAttr("1.2.840.113549.1.9.4", octet(digest)),
    signedAttr("1.2.840.113549.1.9.5", utcTime("260201120000Z"))
  ]);

  /* the signature is computed over those attributes tagged as a SET */
  const signedSet = tlv(0x31, attributes);
  const signature = crypto.sign("sha256", signedSet, privateKey);

  const signerInfo = seq(
    derInt(1),
    seq(NAME, derInt(424242)),
    algId("2.16.840.1.101.3.4.2.1"),
    tlv(0xa0, attributes),
    algId("1.2.840.113549.1.1.1"),
    octet(signature)
  );

  const signedData = seq(
    derInt(1),
    set(algId("2.16.840.1.101.3.4.2.1")),
    seq(derOid("1.2.840.113549.1.7.1")),
    tlv(0xa0, certDer),
    set(signerInfo)
  );

  const cms = seq(derOid("1.2.840.113549.1.7.2"), tlv(0xa0, signedData));
  const hex = cms.toString("hex").padEnd(CONTENTS_HEX, "0").slice(0, CONTENTS_HEX);
  pdf.write(hex, hexStart, CONTENTS_HEX, "latin1");

  return { pdf, hexStart, ranges };
}

/* ------------------------------------------------------------- the routes */

test("IFSC route rejects a malformed code before the upstream call", async (t) => {
  let called = false;
  const upstream = await startUpstream((req, res) => {
    called = true;
    res.end("{}");
  });
  t.after(() => upstream.close());

  const port = 19890;
  const child = await startTestServer(port, {
    IFSC_API: `http://127.0.0.1:${upstream.address().port}`
  });
  t.after(() => child.kill());
  const base = `http://127.0.0.1:${port}/api/ifsc`;

  const missing = await fetch(base);
  assert.strictEqual(missing.status, 400);
  assert.deepStrictEqual(await missing.json(), { error: "missing_ifsc" });

  for (const bad of ["HDFC", "HDFC100000", "1234000001", "HDFC0000001X"]) {
    const res = await fetch(base + "?code=" + encodeURIComponent(bad));
    assert.strictEqual(res.status, 400, `expected 400 for ${bad}`);
    assert.deepStrictEqual(await res.json(), { error: "invalid_ifsc" });
  }
  assert.strictEqual(called, false, "the upstream was called for an invalid code");
});

test("IFSC route maps a branch, a miss and an outage separately", async (t) => {
  const upstream = await startUpstream((req, res) => {
    if (req.url === "/HDFC0000001") {
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          IFSC: "HDFC0000001",
          BANK: "HDFC Bank",
          BRANCH: "Mumbai Main",
          ADDRESS: "1 Fort Road, Mumbai",
          CITY: "Mumbai",
          DISTRICT: "Mumbai",
          STATE: "Maharashtra",
          CONTACT: "02212345678",
          MICR: "400240001",
          NEFT: true,
          RTGS: true,
          IMPS: true,
          UPI: false
        })
      );
      return;
    }
    res.statusCode = 404;
    res.end("{}");
  });
  t.after(() => upstream.close());

  const port = 19891;
  const child = await startTestServer(port, {
    IFSC_API: `http://127.0.0.1:${upstream.address().port}`
  });
  t.after(() => child.kill());
  const base = `http://127.0.0.1:${port}/api/ifsc`;

  const found = await fetch(base + "?code=hdfc0000001");
  assert.strictEqual(found.status, 200);
  const body = await found.json();
  assert.strictEqual(body.bank, "HDFC Bank");
  assert.strictEqual(body.branch, "Mumbai Main");
  assert.strictEqual(body.neft, true);
  assert.strictEqual(body.upi, false);

  const miss = await fetch(base + "?code=HDFC0000002");
  assert.strictEqual(miss.status, 404);
  assert.deepStrictEqual(await miss.json(), { error: "ifsc_not_found" });
});

test("IFSC route reports an unreachable directory as a service failure", async (t) => {
  const port = 19892;
  const child = await startTestServer(port, {
    IFSC_API: "http://127.0.0.1:9/nowhere",
    UPSTREAM_TIMEOUT_MS: "400"
  });
  t.after(() => child.kill());

  const res = await fetch(`http://127.0.0.1:${port}/api/ifsc?code=HDFC0000001`);
  assert.strictEqual(res.status, 502);
  assert.deepStrictEqual(await res.json(), { error: "ifsc_unavailable" });
});

test("PIN route answers an empty directory as not-found, not as an outage", async (t) => {
  const upstream = await startUpstream((req, res) => {
    res.setHeader("content-type", "application/json");
    if (req.url === "/pincode/110001") {
      res.end(
        JSON.stringify([
          {
            Status: "Success",
            PostOffice: [
              {
                Name: "Baroda House",
                BranchType: "Sub Office",
                DeliveryStatus: "Non-Delivery",
                District: "Central Delhi",
                Division: "New Delhi Central",
                Region: "Delhi",
                Circle: "Delhi",
                State: "Delhi",
                Pincode: "110001"
              }
            ]
          }
        ])
      );
      return;
    }
    /* India Post says "no records" with a 200 and an error status */
    res.end(JSON.stringify([{ Status: "Error", Message: "No records found", PostOffice: null }]));
  });
  t.after(() => upstream.close());

  const port = 19893;
  const child = await startTestServer(port, {
    PIN_API: `http://127.0.0.1:${upstream.address().port}`
  });
  t.after(() => child.kill());
  const base = `http://127.0.0.1:${port}/api/pincode`;

  const found = await fetch(base + "?code=110001");
  assert.strictEqual(found.status, 200);
  const body = await found.json();
  assert.strictEqual(body.offices.length, 1);
  assert.strictEqual(body.offices[0].name, "Baroda House");
  assert.strictEqual(body.offices[0].state, "Delhi");

  const none = await fetch(base + "?code=999999");
  assert.strictEqual(none.status, 404);
  assert.deepStrictEqual(await none.json(), { error: "pincode_not_found" });

  for (const bad of ["0", "012345", "12345", "1234567", "abcdef"]) {
    const res = await fetch(base + "?code=" + encodeURIComponent(bad));
    assert.strictEqual(res.status, 400, `expected 400 for ${bad}`);
  }
});

test("the PDF route checks a signed file and catches a changed byte", async (t) => {
  const port = 19894;
  const child = await startTestServer(port);
  t.after(() => child.kill());
  const url = `http://127.0.0.1:${port}/api/pdf-signature`;

  const signed = buildSignedPdf();

  const clean = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/pdf" },
    body: signed.pdf
  });
  assert.strictEqual(clean.status, 200);
  const report = await clean.json();
  assert.strictEqual(report.signatures.length, 1);
  const sig = report.signatures[0];
  assert.strictEqual(sig.readable, true);
  assert.strictEqual(sig.integrity, "match");
  assert.strictEqual(sig.signatureValid, true);
  assert.strictEqual(sig.digestAlgorithm, "sha256");
  assert.match(sig.signer.subject, /Devstackio Test Signer/);
  assert.strictEqual(sig.signingTime, "2026-02-01T12:00:00.000Z");

  /* one flipped byte inside the covered range is the whole test */
  const tampered = Buffer.from(signed.pdf);
  tampered[5] ^= 0x01;
  const dirty = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/pdf" },
    body: tampered
  });
  assert.strictEqual(dirty.status, 200);
  const dirtyReport = await dirty.json();
  assert.strictEqual(dirtyReport.signatures[0].integrity, "mismatch");
});

test("the PDF route separates an unsigned file from a broken request", async (t) => {
  const port = 19895;
  const child = await startTestServer(port);
  t.after(() => child.kill());
  const url = `http://127.0.0.1:${port}/api/pdf-signature`;

  const unsigned = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/pdf" },
    body: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n", "latin1")
  });
  assert.strictEqual(unsigned.status, 404);
  assert.deepStrictEqual(await unsigned.json(), { error: "no_pdf_signature" });

  const notPdf = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/pdf" },
    body: Buffer.from("hello", "latin1")
  });
  assert.strictEqual(notPdf.status, 400);
  assert.deepStrictEqual(await notPdf.json(), { error: "not_a_pdf" });

  const empty = await fetch(url, { method: "POST", body: Buffer.alloc(0) });
  assert.strictEqual(empty.status, 400);
  assert.deepStrictEqual(await empty.json(), { error: "missing_pdf" });
});
