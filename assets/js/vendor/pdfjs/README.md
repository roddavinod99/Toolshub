# pdfjs-dist (vendored)

`pdf.mjs` and `pdf.worker.mjs` are the prebuilt display and worker builds of
[PDF.js](https://mozilla.github.io/pdf.js/), copied unmodified into this
directory. They are loaded by `assets/js/tools/pdf-text.js` for its
"preserve layout" extraction.

| | |
| --- | --- |
| Package | `pdfjs-dist@6.5.438` |
| Source | https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-6.5.438.tgz |
| Integrity | `sha512-vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA==` |
| Licence | Apache-2.0 (see `LICENSE`) |

Why vendored: the production CSP (`deploy/Caddyfile`) allows no third-party
script, so the CDN copy the tool used to load was blocked and layout extraction
always failed. Nothing here is fetched from an external host at runtime.

To update, in a scratch directory:

```
npm pack pdfjs-dist@<version>
tar -xzf pdfjs-dist-<version>.tgz
cp package/build/pdf.mjs package/build/pdf.worker.mjs package/LICENSE .
```

then update the table above and run `npm run test:e2e -- production-csp`.
