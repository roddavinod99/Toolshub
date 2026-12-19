# pdf-lib (vendored)

A JavaScript library for creating and modifying PDF documents in the browser.

- **Library:** pdf-lib
- **Version:** 1.17.1
- **Home:** https://pdf-lib.js.org/
- **Repository:** https://github.com/Hopding/pdf-lib
- **License:** Apache-2.0 (see LICENSE in this folder)
- **Vendored:** 2026-12-19 — copied from `https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js`
- **Integrity:** SHA-384 to be added after first build verification.

## Usage on this site

Loaded as a classic `<script>` before each tool script. Exposes the global
`PDFLib` (UMD wrapper). Each PDF tool script accesses it via `window.PDFLib`.

## Why vendored

The site's CSP allows no third-party script hosts, and PDF manipulation must
run client-side (nothing is uploaded). pdf-lib is the established, actively
maintained client-side PDF manipulation library.
