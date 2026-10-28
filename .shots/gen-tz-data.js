/* Dev only: build assets/js/data/tz-countries.js from the IANA time zone
   database (zone1970.tab).

   The source table is in the public domain:
   https://data.iana.org/time-zones/tzdb/zone1970.tab

   It gives, for every IANA zone, the country codes that overlap it and
   the zone comments. We turn that into two structures the tool ships:

     TB_TZ_COUNTRIES   { code: [country name, primary zone, ...other zones] }
     TB_TZ_ZONE_COUNTRY { zone: country code }

   The primary zone is the one a visitor in that country is most likely
   in: the first zone the table lists for the country, except where the
   table order is geographical rather than demographic, which the
   PRIMARY map below corrects.
*/
const fs = require("fs");
const path = require("path");
const https = require("https");

const root = path.resolve(__dirname, "..");
const outFile = path.join(root, "assets/js/data/tz-countries.js");
const SRC = "https://data.iana.org/time-zones/tzdb/zone1970.tab";

/* countries where the table's own order does not give the zone most
   people in that country use */
const PRIMARY = {
  AU: "Australia/Sydney",
  BR: "America/Sao_Paulo",
  CA: "America/Toronto",
  CN: "Asia/Shanghai",
  ID: "Asia/Jakarta",
  MX: "America/Mexico_City",
  MY: "Asia/Kuala_Lumpur",
  RU: "Europe/Moscow",
  US: "America/New_York"
};

function fetchText(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          resolve(fetchText(res.headers.location));
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error("HTTP " + res.statusCode));
          return;
        }
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => { body += chunk; });
        res.on("end", () => resolve(body));
      })
      .on("error", reject);
  });
}

(async function () {
  const text = await fetchText(SRC);
  const zones = new Map();
  const owned = new Map();
  const shared = new Map();

  for (const line of text.split(/\r?\n/)) {
    if (!line || line[0] === "#") continue;
    const cols = line.split("\t");
    if (cols.length < 3) continue;
    const codes = cols[0].split(",").map((c) => c.trim()).filter(Boolean);
    const zone = cols[2].trim();
    if (!codes.length || !zone) continue;
    if (!zones.has(zone)) zones.set(zone, codes);
    /* the first code is the zone's own country; the rest only overlap it */
    const owner = codes[0];
    if (!owned.has(owner)) owned.set(owner, []);
    if (!owned.get(owner).includes(zone)) owned.get(owner).push(zone);
    for (let i = 1; i < codes.length; i++) {
      if (!shared.has(codes[i])) shared.set(codes[i], []);
      if (!shared.get(codes[i]).includes(zone)) shared.get(codes[i]).push(zone);
    }
  }

  /* A country uses the zones it owns. Some countries no longer have a zone
     of their own because the IANA database merged theirs with a
     neighbour's (Denmark, Norway and Sweden all run on Europe/Berlin now),
     so those fall back to the shared list. */
  const countryZones = new Map();
  for (const [code, list] of owned) countryZones.set(code, list.slice());
  for (const [code, list] of shared) {
    if (!countryZones.has(code)) countryZones.set(code, list.slice());
  }

  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const countries = {};
  for (const [code, list] of countryZones) {
    let name;
    try {
      name = names.of(code);
    } catch (e) {
      name = code;
    }
    if (!name || name === code) {
      try {
        name = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" }).of(code);
      } catch (e) {
        name = code;
      }
    }
    const primary = PRIMARY[code] && list.includes(PRIMARY[code]) ? PRIMARY[code] : list[0];
    const rest = list.filter((z) => z !== primary);
    countries[code] = [name || code, primary].concat(rest);
  }

  const zoneCountry = {};
  for (const [zone, codes] of zones) zoneCountry[zone] = codes[0];

  const header =
    "/* Country and time zone table.\n" +
    "   Generated from the IANA time zone database zone1970.tab\n" +
    "   (https://data.iana.org/time-zones/tzdb/zone1970.tab).\n" +
    "   The source table is in the public domain. */\n";

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(
    outFile,
    header +
      '(function () {\n  "use strict";\n  window.TB_TZ_COUNTRIES = ' +
      JSON.stringify(countries) +
      ";\n  window.TB_TZ_ZONE_COUNTRY = " +
      JSON.stringify(zoneCountry) +
      ";\n})();\n"
  );
  console.log("countries:", Object.keys(countries).length, "zones:", Object.keys(zoneCountry).length);
})().catch((e) => {
  console.error("!! " + e.message);
  process.exit(1);
});
