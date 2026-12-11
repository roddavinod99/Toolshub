/* ==========================================================================
   Devstackio Tools — hybrid static + API server
   Serves static HTML/CSS/JS from the repo root and proxies public API
   requests through /api/* so browser code avoids CORS issues and no keys
   are exposed in frontend code.
   ========================================================================== */

"use strict";

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const fetch = require("node-fetch");

/* The directory the static site is served from. It is the repository root in
   a source checkout and when systemd runs server.js from the release
   symlink. The Docker image keeps the packaged release in /app/dist, so it
   sets STATIC_ROOT to that directory. */
const root = path.resolve(process.env.STATIC_ROOT || __dirname);
const PORT = Number(process.env.PORT || 9876);

const app = express();

app.use(cors());

/* The API answers live data — rates, forecasts, holiday lists — so it is
   never held in a cache. */
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

/* Health check */
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "devstackio-tools" });
});

/* ------------------------------------------------------------------ API proxy */
/* Every route below is a thin, validated proxy over a keyless public API.
   The browser never talks to a third party directly: that keeps CORS out of
   the picture, keeps any upstream change server-side, and means no key is
   ever shipped to a client. */

/* Currency — Frankfurter (no key, CORS-friendly, server-proxied anyway) */
const CURRENCY_CODE = /^[A-Za-z]{3}$/;
const FRANKFURTER_API = (process.env.FRANKFURTER_API || "https://api.frankfurter.dev/v1").replace(/\/+$/, "");

app.get("/api/currencies", async (_req, res) => {
  try {
    const r = await fetch(`${FRANKFURTER_API}/currencies`);
    if (!r.ok) throw new Error("currencies failed");
    res.json(await r.json());
  } catch (e) {
    res.status(502).json({ error: "currencies_unavailable" });
  }
});

app.get("/api/convert", async (req, res) => {
  const { from, to, amount } = req.query;
  if (!from || !to || !amount) {
    return res.status(400).json({ error: "missing_conversion_parameters" });
  }
  if (!CURRENCY_CODE.test(from) || !CURRENCY_CODE.test(to)) {
    return res.status(400).json({ error: "invalid_currency_code" });
  }
  const value = Number(amount);
  if (!isFinite(value) || value <= 0) {
    return res.status(400).json({ error: "invalid_amount" });
  }
  if (from.toUpperCase() === to.toUpperCase()) {
    return res.json({
      from: from.toUpperCase(), to: to.toUpperCase(),
      rate: 1, result: value, amount: value, date: null
    });
  }
  try {
    /* Frankfurter has no /convert endpoint: the rate comes from /latest for
       the pair and the multiplication happens here. */
    const r = await fetch(
      `${FRANKFURTER_API}/latest?base=${encodeURIComponent(from.toUpperCase())}&symbols=${encodeURIComponent(to.toUpperCase())}`
    );
    if (r.status === 404 || r.status === 400 || r.status === 422) {
      return res.status(404).json({ error: "rate_not_found" });
    }
    if (!r.ok) throw new Error("convert failed");
    const data = await r.json();
    const rate = data.rates && data.rates[to.toUpperCase()];
    if (rate === undefined) {
      return res.status(404).json({ error: "rate_not_found" });
    }
    res.json({
      from: data.base,
      to: to.toUpperCase(),
      rate,
      result: value * rate,
      amount: value,
      date: data.date
    });
  } catch (e) {
    res.status(502).json({ error: "convert_unavailable" });
  }
});

app.get("/api/latest-rates", async (req, res) => {
  const { base, date } = req.query;
  if (base !== undefined && (typeof base !== "string" || !CURRENCY_CODE.test(base))) {
    return res.status(400).json({ error: "invalid_currency_code" });
  }
  if (date !== undefined && (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    date > new Date().toISOString().slice(0, 10)
  )) {
    return res.status(400).json({ error: "invalid_date" });
  }
  const url = `${FRANKFURTER_API}/${date || "latest"}${base ? `?base=${encodeURIComponent(base.toUpperCase())}` : ""}`;
  try {
    const r = await fetch(url);
    if (r.status === 404 || r.status === 400 || r.status === 422) {
      return res.status(404).json({ error: "no_rates_found" });
    }
    if (!r.ok) throw new Error("rates failed");
    res.json(await r.json());
  } catch (e) {
    res.status(502).json({ error: "rates_unavailable" });
  }
});

/* Weather — Open-Meteo (no key; proxied because it does not send CORS) */
const WEATHER_CURRENT = [
  "temperature_2m",
  "apparent_temperature",
  "relative_humidity_2m",
  "precipitation",
  "weather_code",
  "wind_speed_10m"
];
const WEATHER_HOURLY = WEATHER_CURRENT;
const WEATHER_DAILY = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "sunrise",
  "sunset"
];

app.get("/api/weather", async (req, res) => {
  const { latitude, longitude, hourly, daily, timezone } = req.query;
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!latitude || !longitude || !isFinite(lat) || !isFinite(lon)) {
    return res.status(400).json({ error: "missing_coordinates" });
  }
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return res.status(400).json({ error: "coordinates_out_of_range" });
  }
  /* The variable lists are allow-listed: the proxy forwards a fixed set of
     Open-Meteo variables, so it cannot be used to ask upstream for
     anything else. */
  const pick = (value, allowed, fallback) => {
    if (!value) return fallback;
    const wanted = String(value)
      .split(",")
      .map((v) => v.trim())
      .filter((v) => allowed.includes(v));
    return wanted.length ? wanted.join(",") : fallback;
  };
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: WEATHER_CURRENT.join(","),
    hourly: pick(hourly, WEATHER_HOURLY, WEATHER_HOURLY.join(",")),
    daily: pick(daily, WEATHER_DAILY, WEATHER_DAILY.join(",")),
    timezone: timezone === "UTC" ? "UTC" : "auto"
  });
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!r.ok) throw new Error("weather failed");
    res.json(await r.json());
  } catch (e) {
    res.status(502).json({ error: "weather_unavailable" });
  }
});

/* Public holidays — Nager.Date (no key).
   The v4 community API is the supported one; v3 is retired on 2027-01-31.
   v4 reports nationalHoliday and subdivisionCodes where v3 reported global
   and counties.

   NAGER_API points at the upstream so a self-hosted instance can be used and
   so the tests can drive the proxy against a local stub. */
const COUNTRY_CODE = /^[A-Za-z]{2}$/;
const NAGER_API = (process.env.NAGER_API || "https://date.nager.at/api/v4").replace(
  /\/+$/,
  ""
);

app.get("/api/countries", async (_req, res) => {
  try {
    const r = await fetch(`${NAGER_API}/Countries/Available`);
    if (!r.ok) throw new Error("countries failed");
    res.json(await r.json());
  } catch (e) {
    res.status(502).json({ error: "countries_unavailable" });
  }
});

app.get("/api/holidays", async (req, res) => {
  const { country, year } = req.query;
  if (!country || !year) {
    return res.status(400).json({ error: "missing_holiday_parameters" });
  }
  if (!COUNTRY_CODE.test(country)) {
    return res.status(400).json({ error: "invalid_country_code" });
  }
  const y = Number(year);
  if (!Number.isInteger(y) || y < 1900 || y > 2100) {
    return res.status(400).json({ error: "invalid_year" });
  }
  try {
    const r = await fetch(`${NAGER_API}/Holidays/${country.toUpperCase()}/${y}`);
    /* The upstream answers 404 for a country it does not know and 400 for a
       year it does not hold. Both mean "there is no list for this pair", so
       both are reported as not-found. Only an unreachable or broken upstream
       is a service failure. */
    if (r.status === 404 || r.status === 400) {
      return res.status(404).json({ error: "no_holidays_found" });
    }
    if (!r.ok) throw new Error("holidays failed");
    res.json(await r.json());
  } catch (e) {
    res.status(502).json({ error: "holidays_unavailable" });
  }
});

/* Pokémon — PokéAPI (no key) */
const POKEMON_NAME = /^[A-Za-z0-9-]+$/;

app.get("/api/pokemon/:name", async (req, res) => {
  const { name } = req.params;
  if (!POKEMON_NAME.test(name)) {
    return res.status(400).json({ error: "invalid_pokemon_name" });
  }
  try {
    const r = await fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(name.toLowerCase())}`);
    if (!r.ok) {
      return res.status(r.status).json({ error: "pokemon_not_found" });
    }
    const data = await r.json();
    res.json({
      id: data.id,
      name: data.name,
      height: data.height,
      weight: data.weight,
      baseExperience: data.base_experience,
      types: data.types.map((t) => t.type.name),
      sprites: data.sprites,
      stats: data.stats.map((s) => ({ name: s.stat.name, value: s.base_stat })),
    });
  } catch (e) {
    res.status(502).json({ error: "pokemon_unavailable" });
  }
});

/* ------------------------------------------------------------------ static files */
/* Serve static assets from the repo root.

   Asset URLs are not fingerprinted: /assets/js/tools/currency-live.js is the
   same path on every release. Caching such a file as immutable for a year
   would keep serving the previous release's script to every returning
   visitor, so a page and its script could disagree after a deploy. The
   files are small and the server sends an ETag, so the browser revalidates
   and gets a 304 when nothing changed. */
app.use((req, res, next) => {
  const ext = path.extname(req.path);
  if (ext === ".js" || ext === ".css" || ext === ".woff2") {
    res.set("Cache-Control", "public, max-age=0, must-revalidate");
  } else if (ext === ".html" || !ext) {
    res.set("Cache-Control", "no-store");
  }
  next();
});

app.use(express.static(root));

/* Fallback for anything not served above.

   A missing page answers 404, not the home page with a 200. Google treats a
   200 response whose content is unrelated to the URL as a soft 404, and a
   catch-all that returns index.html for every unknown path turns every typo
   and every made-up URL into a duplicate of the home page. The custom
   404.html is sent with a 404 status, which is the signal a crawler needs;
   an unrecognised API route answers JSON so a fetch does not receive HTML. */
const notFoundPage = path.join(root, "404.html");

app.use((req, res) => {
  if (req.path === "/api" || req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "not_found" });
  }
  const acceptsHtml = (req.headers.accept || "").includes("text/html");
  if (acceptsHtml && fs.existsSync(notFoundPage)) {
    return res.status(404).sendFile(notFoundPage);
  }
  res.status(404).type("text/plain").send("Not found");
});

/* HOST defaults to the loopback interface: the dev server and the systemd
   deployment sit behind Caddy on the same host, and nothing else should be
   able to reach the proxy. A container has to listen on all interfaces for
   a published port to reach it, so the Dockerfile sets HOST=0.0.0.0. */
const HOST = process.env.HOST || "127.0.0.1";

app.listen(PORT, HOST, () => {
  console.log(`Devstackio hybrid server listening on http://${HOST}:${PORT}`);
});
