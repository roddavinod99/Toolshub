/* ==========================================================================
   DevstackIO Tools — gen-og-card.js
   Builds the 1200x630 social share card from an SVG so the branded image is
   reproducible without a design tool.
   ========================================================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const ROOT = path.resolve(__dirname, "..", "..");
const OUT = path.join(ROOT, "assets", "img", "og-card.png");

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#111111"/>
  <rect x="1" y="1" width="1198" height="628" fill="none" stroke="#32353a" stroke-width="2"/>
  <g opacity="0.35" stroke="#202328" stroke-width="1">
    <path d="M0 126h1200M0 252h1200M0 378h1200M0 504h1200"/>
    <path d="M300 0v630M600 0v630M900 0v630"/>
  </g>
  <g transform="translate(80 76)">
    <rect x="0" y="0" width="44" height="44" rx="7" fill="#f77f00"/>
    <rect x="52" y="0" width="44" height="44" rx="7" fill="#4b5050"/>
    <rect x="0" y="52" width="44" height="44" rx="7" fill="#4b5050"/>
    <rect x="52" y="52" width="44" height="44" rx="7" fill="#4b5050"/>
  </g>
  <text x="206" y="112" fill="#f1faee" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="46" font-weight="700">DevstackIO Tools</text>
  <text x="208" y="146" fill="#939b90" font-family="Consolas, monospace" font-size="19" letter-spacing="3">DEVSTACKIO.COM</text>
  <text x="80" y="304" fill="#f1faee" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="78" font-weight="700">Free tools that run</text>
  <text x="80" y="394" fill="#ffa040" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="78" font-weight="700">in your browser.</text>
  <text x="80" y="464" fill="#a8b0a5" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="27">Calculators, converters, security, text, image and developer utilities.</text>
  <rect x="80" y="520" width="1040" height="2" fill="#32353a"/>
  <text x="80" y="566" fill="#939b90" font-family="Consolas, monospace" font-size="20" letter-spacing="2">NO SIGNUP  ·  MOST RUN LOCALLY  ·  FREE</text>
  <rect x="1028" y="552" width="92" height="22" rx="3" fill="#f77f00"/>
</svg>
`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
sharp(Buffer.from(svg))
  .png({ compressionLevel: 9 })
  .toFile(OUT)
  .then((info) => {
    console.log(`wrote ${path.relative(ROOT, OUT)} (${info.width}x${info.height}, ${info.size} bytes)`);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
