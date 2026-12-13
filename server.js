/* ==========================================================================
   Devstackio Tools — hybrid static + API server
   Serves static HTML/CSS/JS from the repo root and proxies public API
   requests through /api/* so browser code avoids CORS issues and no keys
   are exposed in frontend code.
   ========================================================================== */

"use strict";

const express = require("express");
const cors = require("cors");
const crypto = require("node:crypto");
const fs = require("fs");
const path = require("path");
const net = require("net");
const fetch = require("node-fetch");
const sharp = require("sharp");

/* The directory the static site is served from. It is the repository root in
   a source checkout and when systemd runs server.js from the release
   symlink. The Docker image keeps the packaged release in /app/dist, so it
   sets STATIC_ROOT to that directory. */
const root = path.resolve(process.env.STATIC_ROOT || __dirname);
const PORT = Number(process.env.PORT || 9876);

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", "loopback");

const UPSTREAM_TIMEOUT_MS = Number(process.env.UPSTREAM_TIMEOUT_MS || 8000);
const API_RATE_LIMIT = Number(process.env.API_RATE_LIMIT || 120);
const API_RATE_WINDOW_MS = 60 * 1000;
const rateBuckets = new Map();

function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  return fetch(url, { ...(options || {}), signal: controller.signal }).finally(() => {
    clearTimeout(timer);
  });
}

const RDAP_BOOTSTRAP_BASE = (
  process.env.RDAP_BOOTSTRAP_BASE || "https://data.iana.org/rdap"
).replace(/\/+$/, "");
const RDAP_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const RDAP_RESPONSE_LIMIT = 2 * 1024 * 1024;
const rdapBootstrapCache = new Map();

function validRdapDomain(target) {
  if (!target || target.length > 253 || !/^[a-z0-9.-]+$/.test(target)) return false;
  const labels = target.split(".");
  return labels.length > 1 && labels.every((label) =>
    label.length > 0 &&
    label.length <= 63 &&
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)
  );
}

function ipv4Number(address) {
  return address.split(".").reduce((value, part) => value * 256 + Number(part), 0);
}

function ipv4MatchesPrefix(address, prefix) {
  const [network, bitsText] = prefix.split("/");
  const bits = Number(bitsText);
  if (net.isIP(network) !== 4 || !Number.isInteger(bits) || bits < 0 || bits > 32) {
    return false;
  }
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ipv4Number(address) & mask) === (ipv4Number(network) & mask);
}

function isTestLoopbackUrl(url) {
  return process.env.NODE_ENV === "test" &&
    url.protocol === "http:" &&
    ["127.0.0.1", "::1", "[::1]", "localhost"].includes(url.hostname);
}

function rdapUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch (_error) {
    return null;
  }
  const secure = url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash;
  const testLoopback = isTestLoopbackUrl(url) && !url.username && !url.password && !url.search && !url.hash;
  if (!secure && !testLoopback) return null;
  return url;
}

async function loadRdapBootstrap(type) {
  const cached = rdapBootstrapCache.get(type);
  if (cached && cached.expiresAt > Date.now()) return cached;

  const response = await fetchWithTimeout(`${RDAP_BOOTSTRAP_BASE}/${type}.json`, {
    headers: { Accept: "application/json" },
    size: RDAP_RESPONSE_LIMIT,
  });
  if (!response.ok) throw new Error("rdap_bootstrap_unavailable");
  const payload = await response.json();
  if (!payload || !Array.isArray(payload.services)) {
    throw new Error("invalid_rdap_bootstrap");
  }

  const services = payload.services.map((entry) => {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      !Array.isArray(entry[0]) ||
      !Array.isArray(entry[1]) ||
      !entry[0].every((value) => typeof value === "string") ||
      !entry[1].every((value) => typeof value === "string")
    ) {
      throw new Error("invalid_rdap_bootstrap");
    }
    return { keys: entry[0], urls: entry[1] };
  });
  const origins = new Set();
  for (const service of services) {
    for (const rawUrl of service.urls) {
      const base = rdapUrl(rawUrl);
      if (base && base.pathname.endsWith("/")) origins.add(base.origin);
    }
  }
  if (!origins.size) throw new Error("empty_rdap_bootstrap");

  const result = { services, origins, expiresAt: Date.now() + RDAP_CACHE_TTL_MS };
  rdapBootstrapCache.set(type, result);
  return result;
}

function rdapEndpoints(bootstrap, target, type) {
  const key = type === "dns" ? target.split(".").pop() : target;
  const matched = bootstrap.services.filter((service) =>
    type === "dns"
      ? service.keys.includes(key)
      : service.keys.some((prefix) => ipv4MatchesPrefix(target, prefix))
  );
  const endpoints = [];
  for (const service of matched) {
    for (const rawUrl of service.urls) {
      const base = rdapUrl(rawUrl);
      if (!base || !base.pathname.endsWith("/") || !bootstrap.origins.has(base.origin)) continue;
      base.pathname += `${type === "dns" ? "domain" : "ip"}/${encodeURIComponent(target)}`;
      endpoints.push(base);
    }
  }
  return endpoints;
}

async function fetchRdapJson(url, bootstrap, redirects) {
  if (!bootstrap.origins.has(url.origin) || !rdapUrl(url.href)) {
    throw new Error("unlisted_rdap_endpoint");
  }
  const response = await fetchWithTimeout(url.href, {
    headers: { Accept: "application/rdap+json, application/json" },
    redirect: "manual",
    size: RDAP_RESPONSE_LIMIT,
  });

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get("location");
    if (!location || redirects >= 3) {
      response.body.resume();
      throw new Error("invalid_rdap_redirect");
    }
    const next = new URL(location, url);
    if (!bootstrap.origins.has(next.origin) || !rdapUrl(next.href)) {
      response.body.resume();
      throw new Error("unlisted_rdap_redirect");
    }
    response.body.resume();
    return fetchRdapJson(next, bootstrap, redirects + 1);
  }
  if (response.status === 404) {
    response.body.resume();
    throw new Error("rdap_not_found");
  }
  if (!response.ok) {
    response.body.resume();
    throw new Error("rdap_upstream_failed");
  }

  const data = await response.json();
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("invalid_rdap_response");
  }
  return data;
}

/* Baseline security headers for every response (also protects direct Docker
   deployments that run without Caddy in front). */
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()"
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  next();
});

const corsOptions = {
  origin: process.env.NODE_ENV === "production" ? ["https://www.devstackio.com"] : true,
  methods: ["GET", "HEAD", "OPTIONS"]
};

/* The API answers live data — rates, forecasts, holiday lists — so it is
   never held in a cache. Apply CORS, rate limiting, and structured logging
   on /api/* only. */
app.use("/api", cors(corsOptions), (req, res, next) => {
  res.set("Cache-Control", "no-store");

  const start = Date.now();
  res.on("finish", () => {
    if (process.env.NODE_ENV === "production" || process.env.LOG_API === "1") {
      console.log(
        JSON.stringify({
          ts: new Date().toISOString(),
          method: req.method,
          path: req.path,
          status: res.statusCode,
          ms: Date.now() - start
        })
      );
    }
  });

  if (req.path === "/health" || API_RATE_LIMIT <= 0) {
    return next();
  }

  const now = Date.now();
  const ip = req.ip || "unknown";
  let bucket = rateBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    if (rateBuckets.size > 10000) rateBuckets.clear();
    bucket = { count: 0, resetAt: now + API_RATE_WINDOW_MS };
    rateBuckets.set(ip, bucket);
  }
  bucket.count += 1;
  if (bucket.count > API_RATE_LIMIT) {
    res.set("Retry-After", String(Math.ceil((bucket.resetAt - now) / 1000)));
    return res.status(429).json({ error: "rate_limit_exceeded" });
  }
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
    const r = await fetchWithTimeout(`${FRANKFURTER_API}/currencies`);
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
  if (typeof from !== "string" || typeof to !== "string" || !CURRENCY_CODE.test(from) || !CURRENCY_CODE.test(to)) {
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
    const r = await fetchWithTimeout(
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
    const r = await fetchWithTimeout(url);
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
    const r = await fetchWithTimeout(`https://api.open-meteo.com/v1/forecast?${params}`);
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
    const r = await fetchWithTimeout(`${NAGER_API}/Countries/Available`);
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
  if (typeof country !== "string" || !COUNTRY_CODE.test(country)) {
    return res.status(400).json({ error: "invalid_country_code" });
  }
  const y = Number(year);
  if (!Number.isInteger(y) || y < 1900 || y > 2100) {
    return res.status(400).json({ error: "invalid_year" });
  }
  try {
    const r = await fetchWithTimeout(`${NAGER_API}/Holidays/${country.toUpperCase()}/${y}`);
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

/* Image conversion — server-side fallback using sharp */
const CONVERT_FORMATS = {
  "image/png": { ext: "png", options: {} },
  "image/jpeg": { ext: "jpg", options: { quality: 92, mozjpeg: true } },
  "image/webp": { ext: "webp", options: { quality: 92, lossless: false } },
  "image/gif": { ext: "gif", options: {} },
  "image/avif": { ext: "avif", options: { quality: 50, lossless: false } },
  "image/tiff": { ext: "tiff", options: { quality: 90 } },
  "image/heic": { ext: "heic", options: { quality: 90 } }
};

app.post("/api/convert", async (req, res) => {
  const contentType = req.headers["content-type"] || "";
  if (!contentType.startsWith("multipart/form-data")) {
    return res.status(400).json({ error: "multipart_form_data_required" });
  }

  const busboy = require("busboy");
  const bb = busboy({ headers: req.headers, limits: { fileSize: 50 * 1024 * 1024 } });

  let fileBuffer = null;
  let fileMime = null;
  let targetFormat = "image/png";
  let quality = 92;
  let maxWidth = 0;

  bb.on("file", (name, file, info) => {
    const chunks = [];
    file.on("data", (data) => chunks.push(data));
    file.on("end", () => {
      fileBuffer = Buffer.concat(chunks);
      fileMime = info.mimeType;
    });
  });

  bb.on("field", (name, value) => {
    if (name === "format") targetFormat = value;
    if (name === "quality") quality = Number(value);
    if (name === "maxWidth") maxWidth = Number(value);
  });

  bb.on("error", (err) => {
    res.status(400).json({ error: "upload_failed", message: err.message });
  });

  bb.on("finish", async () => {
    if (!fileBuffer) {
      return res.status(400).json({ error: "no_file_uploaded" });
    }

    const formatConfig = CONVERT_FORMATS[targetFormat];
    if (!formatConfig) {
      return res.status(400).json({ error: "unsupported_format" });
    }

    try {
      let pipeline = sharp(fileBuffer, { failOnError: false });
      
      // Get image metadata
      const metadata = await pipeline.metadata();
      
      // Resize if maxWidth specified
      if (maxWidth > 0 && metadata.width > maxWidth) {
        pipeline = pipeline.resize({ width: maxWidth, withoutEnlargement: true });
      }

      // Apply format-specific options
      const options = { ...formatConfig.options };
      if (targetFormat === "image/jpeg" || targetFormat === "image/webp" || targetFormat === "image/avif") {
        options.quality = Math.max(1, Math.min(100, quality));
      }

      const outputBuffer = await pipeline.toFormat(targetFormat.split("/")[1], options).toBuffer();
      
      res.set({
        "Content-Type": targetFormat,
        "Content-Disposition": `attachment; filename="converted.${formatConfig.ext}"`,
        "Content-Length": outputBuffer.length
      });
      res.send(outputBuffer);
    } catch (err) {
      console.error("Conversion error:", err);
      res.status(500).json({ error: "conversion_failed", message: err.message });
    }
  });

  req.pipe(bb);
});

/* Pokémon — PokéAPI (no key) */
const POKEMON_NAME = /^[A-Za-z0-9-]+$/;

app.get("/api/pokemon/:name", async (req, res) => {
  const { name } = req.params;
  if (!POKEMON_NAME.test(name)) {
    return res.status(400).json({ error: "invalid_pokemon_name" });
  }
  try {
    const r = await fetchWithTimeout(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(name.toLowerCase())}`);
    if (r.status === 404) {
      return res.status(404).json({ error: "pokemon_not_found" });
    }
    if (!r.ok) {
      throw new Error("pokemon failed");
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

app.get("/api/rdap", async (req, res) => {
  const { target } = req.query;
  if (!target) {
    return res.status(400).json({ error: "missing_rdap_target" });
  }
  if (typeof target !== "string") {
    return res.status(400).json({ error: "invalid_rdap_target" });
  }

  const normalized = target.trim().toLowerCase();
  const type = net.isIP(normalized) === 4 ? "ipv4" : "dns";
  if (
    (type === "ipv4" && net.isIP(normalized) !== 4) ||
    (type === "dns" && !validRdapDomain(normalized))
  ) {
    return res.status(400).json({ error: "invalid_rdap_target" });
  }

  try {
    const bootstrap = await loadRdapBootstrap(type);
    const endpoints = rdapEndpoints(bootstrap, normalized, type);
    if (!endpoints.length) {
      return res.status(404).json({ error: "rdap_not_found" });
    }

    let notFound = false;
    for (const endpoint of endpoints) {
      try {
        return res.json(await fetchRdapJson(endpoint, bootstrap, 0));
      } catch (e) {
        if (e && e.message === "rdap_not_found") notFound = true;
      }
    }
    if (notFound) {
      return res.status(404).json({ error: "rdap_not_found" });
    }
    res.status(502).json({ error: "rdap_unavailable" });
  } catch (e) {
    res.status(502).json({ error: "rdap_unavailable" });
  }
});

/* ------------------------------------------------------------------ IFSC */

/* The IFSC directory. The RBI publishes the underlying NEFT branch list as
   downloadable files; a self-hosted copy of that import can be pointed at
   with IFSC_API, which is also how the tests drive this route against a
   local stub. */
const IFSC_API = (process.env.IFSC_API || "https://ifsc.razorpay.com").replace(/\/+$/, "");
const IFSC_CODE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

function pick(value) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

app.get("/api/ifsc", async (req, res) => {
  const code = String(req.query.code || "").trim().toUpperCase();
  if (!code) return res.status(400).json({ error: "missing_ifsc" });
  if (!IFSC_CODE.test(code)) {
    return res.status(400).json({ error: "invalid_ifsc" });
  }
  try {
    const r = await fetchWithTimeout(`${IFSC_API}/${encodeURIComponent(code)}`);
    if (r.status === 404 || r.status === 400) {
      return res.status(404).json({ error: "ifsc_not_found" });
    }
    if (!r.ok) throw new Error("ifsc failed");
    const d = await r.json();
    res.json({
      ifsc: pick(d.IFSC) || code,
      bank: pick(d.BANK),
      branch: pick(d.BRANCH),
      address: pick(d.ADDRESS),
      city: pick(d.CITY),
      district: pick(d.DISTRICT),
      centre: pick(d.CENTRE),
      state: pick(d.STATE),
      contact: pick(d.CONTACT),
      micr: pick(d.MICR),
      swift: pick(d.SWIFT),
      iso3166: pick(d.ISO3166),
      neft: d.NEFT === true,
      rtgs: d.RTGS === true,
      imps: d.IMPS === true,
      upi: d.UPI === true
    });
  } catch (e) {
    res.status(502).json({ error: "ifsc_unavailable" });
  }
});

/* --------------------------------------------------------------- PIN code */

/* The India Post directory. PIN_API overrides the upstream so a self-hosted
   import of the All India PIN Code Directory can be used, and so the tests
   can stub it. */
const PIN_API = (process.env.PIN_API || "https://api.postalpincode.in").replace(/\/+$/, "");
const PIN_CODE = /^[1-9][0-9]{5}$/;

app.get("/api/pincode", async (req, res) => {
  const code = String(req.query.code || "").trim();
  if (!code) return res.status(400).json({ error: "missing_pincode" });
  if (!PIN_CODE.test(code)) {
    return res.status(400).json({ error: "invalid_pincode" });
  }
  try {
    const r = await fetchWithTimeout(`${PIN_API}/pincode/${encodeURIComponent(code)}`);
    if (r.status === 404) return res.status(404).json({ error: "pincode_not_found" });
    if (!r.ok) throw new Error("pincode failed");
    const body = await r.json();
    const first = Array.isArray(body) ? body[0] : body;
    const offices = first && Array.isArray(first.PostOffice) ? first.PostOffice : [];
    /* "No records found" arrives as a 200 with an empty list and an error
       status inside the body. That is an answer, not a service failure. */
    if (!offices.length || (first && first.Status && first.Status !== "Success")) {
      return res.status(404).json({ error: "pincode_not_found" });
    }
    res.json({
      pincode: code,
      offices: offices.map((o) => ({
        name: pick(o.Name),
        branchType: pick(o.BranchType),
        delivery: pick(o.DeliveryStatus),
        district: pick(o.District),
        division: pick(o.Division),
        region: pick(o.Region),
        circle: pick(o.Circle),
        state: pick(o.State),
        pincode: pick(o.Pincode) || code
      }))
    });
  } catch (e) {
    res.status(502).json({ error: "pincode_unavailable" });
  }
});

/* --------------------------------------------------------- PDF signatures */

/* A digitally signed PDF carries a CMS (PKCS#7) blob in the /Contents entry of
   its signature dictionary, and a /ByteRange that says which bytes the blob
   covers. Checking it means two separate questions:

     1. Does the file still hash to what the signature says? That is the only
        thing that detects a changed byte after signing, and it is what this
        route answers.
     2. Is the certificate trustworthy? That needs the issuer chain and a
        revocation check against the authority that issued it — neither is
        available here, and pretending otherwise would be worse than saying so.

   So the route reports integrity and the certificate's own fields, and never
   claims the signer's identity is proven. */

const SIGNATURE_DIGESTS = {
  "1.3.14.3.2.26": "sha1",
  "2.16.840.1.101.3.4.2.1": "sha256",
  "2.16.840.1.101.3.4.2.2": "sha384",
  "2.16.840.1.101.3.4.2.3": "sha512"
};

const SIGNATURE_ALGORITHMS = {
  "1.2.840.113549.1.1.5": "sha1",
  "1.2.840.113549.1.1.11": "sha256",
  "1.2.840.113549.1.1.12": "sha384",
  "1.2.840.113549.1.1.13": "sha512",
  "1.2.840.10045.4.3.2": "sha256",
  "1.2.840.10045.4.3.3": "sha384",
  "1.2.840.10045.4.3.4": "sha512"
};

const OID_SIGNED_DATA = "1.2.840.113549.1.7.2";
const OID_MESSAGE_DIGEST = "1.2.840.113549.1.9.4";
const OID_SIGNING_TIME = "1.2.840.113549.1.9.5";

function derRead(buf, off, limit) {
  const end = limit == null ? buf.length : limit;
  if (off + 2 > end) throw new Error("asn1_truncated");
  const tag = buf[off];
  let len = buf[off + 1];
  let p = off + 2;
  if (len === 0x80) {
    /* Indefinite length: what Adobe writes. The content runs to the
       end-of-contents octets, found by walking the children in turn. */
    if (!(tag & 0x20)) throw new Error("asn1_length");
    while (p + 1 < end) {
      if (buf[p] === 0 && buf[p + 1] === 0) {
        return { tag, raw: off, start: off + 2, end: p, eocEnd: p + 2 };
      }
      const child = derRead(buf, p, end);
      p = child.eocEnd || child.end;
    }
    throw new Error("asn1_truncated");
  }
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n === 0 || n > 4) throw new Error("asn1_length");
    len = 0;
    for (let i = 0; i < n; i++) {
      if (p >= end) throw new Error("asn1_truncated");
      len = len * 256 + buf[p++];
    }
  }
  if (p + len > end) throw new Error("asn1_truncated");
  return { tag, raw: off, start: p, end: p + len };
}

function derChildren(buf, node) {
  const out = [];
  let p = node.start;
  while (p < node.end) {
    const child = derRead(buf, p, node.end);
    out.push(child);
    p = child.eocEnd || child.end;
  }
  return out;
}

/* A definite-length tag + content. Needed because the signature is computed
   over a re-tagged SET, and a BER blob cannot be re-tagged by overwriting one
   byte the way a definite-length one can. */
function derWrap(tag, content) {
  const len = content.length;
  let header;
  if (len < 0x80) header = Buffer.from([tag, len]);
  else if (len < 0x100) header = Buffer.from([tag, 0x81, len]);
  else if (len < 0x10000) header = Buffer.from([tag, 0x82, len >> 8, len & 0xff]);
  else header = Buffer.from([tag, 0x83, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff]);
  return Buffer.concat([header, content]);
}

/* A certificate has to be handed to X509Certificate as DER, so any
   indefinite-length node inside it is rebuilt with a declared length. */
function derNormalise(buf, node) {
  if (!node.eocEnd) return buf.subarray(node.raw, node.end);
  const parts = [];
  let p = node.start;
  while (p < node.end) {
    const child = derRead(buf, p, node.end);
    parts.push(derNormalise(buf, child));
    p = child.eocEnd || child.end;
  }
  return derWrap(node.tag, Buffer.concat(parts));
}

/* The signature covers the signed attributes re-tagged as a universal SET.
   The content bytes are left exactly as they were or the signature stops
   matching, so only the outer tag (and, for BER, its length form) changes. */
function signedAttrsBytes(buf, node) {
  if (node.eocEnd) {
    return Buffer.concat([
      Buffer.from([0x31, 0x80]),
      buf.subarray(node.start, node.end),
      Buffer.from([0x00, 0x00])
    ]);
  }
  const copy = Buffer.from(buf.subarray(node.raw, node.end));
  copy[0] = 0x31;
  return copy;
}

function derOid(buf, node) {
  const bytes = buf.subarray(node.start, node.end);
  const parts = [];
  let value = 0;
  for (let i = 0; i < bytes.length; i++) {
    value = value * 128 + (bytes[i] & 0x7f);
    if (!(bytes[i] & 0x80)) {
      parts.push(value);
      value = 0;
    }
  }
  if (!parts.length) return "";
  const first = parts.shift();
  const a = first < 80 ? Math.floor(first / 40) : 2;
  return [a, first - a * 40].concat(parts).join(".");
}

function derTime(buf, node) {
  const s = buf.toString("latin1", node.start, node.end);
  /* UTCTime is YYMMDDHHMMSSZ; GeneralizedTime is YYYYMMDDHHMMSSZ. The tag
     decides which, and guessing from the digit count is how a 2026 date
     becomes the year 2602. */
  if (node.tag === 0x18) {
    const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?/.exec(s);
    if (m) {
      const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || "00"}Z`);
      if (!Number.isNaN(d.getTime())) return d.toISOString();
    }
    return null;
  }
  const m2 = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?/.exec(s);
  if (m2) {
    const yy = Number(m2[1]);
    const year = yy < 50 ? 2000 + yy : 1900 + yy;
    const d = new Date(`${year}-${m2[2]}-${m2[3]}T${m2[4]}:${m2[5]}:${m2[6] || "00"}Z`);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return null;
}

/* Split a CMS ContentInfo into the pieces the report needs: the signer's
   certificate list and the first SignerInfo. Anything unexpected throws, and
   the caller turns that into "could not read the signature" rather than a
   wrong verdict. */
function parseCms(der) {
  const info = derRead(der, 0);
  const infoKids = derChildren(der, info);
  if (!infoKids.length || derOid(der, infoKids[0]) !== OID_SIGNED_DATA) {
    throw new Error("not_cms");
  }
  const explicit = infoKids[1];
  if (!explicit) throw new Error("not_cms");
  const signedData = derChildren(der, explicit)[0];
  if (!signedData) throw new Error("not_cms");

  const certificateNodes = [];
  let signerSet = null;
  for (const node of derChildren(der, signedData)) {
    if (node.tag === 0xa0) {
      for (const cert of derChildren(der, node)) {
        if (cert.tag === 0x30) certificateNodes.push(cert);
      }
    } else if (node.tag === 0x31) {
      /* digestAlgorithms is a SET too; signerInfos is the last one */
      signerSet = node;
    }
  }
  if (!signerSet) throw new Error("not_cms");

  const signer = derChildren(der, signerSet)[0];
  if (!signer) throw new Error("not_cms");
  const parts = derChildren(der, signer);
  if (parts.length < 5) throw new Error("not_cms");

  const digestAlg = derOid(der, derChildren(der, parts[2])[0]);
  let index = 3;
  let signedAttrs = null;
  if (parts[index] && parts[index].tag === 0xa0) {
    signedAttrs = parts[index];
    index++;
  }
  const signatureAlgNode = parts[index];
  const signatureNode = parts[index + 1];
  if (!signatureAlgNode || !signatureNode) throw new Error("not_cms");

  let messageDigest = null;
  let signingTime = null;
  if (signedAttrs) {
    for (const attr of derChildren(der, signedAttrs)) {
      const attrKids = derChildren(der, attr);
      if (attrKids.length < 2) continue;
      const id = derOid(der, attrKids[0]);
      const values = derChildren(der, attrKids[1]);
      if (!values.length) continue;
      if (id === OID_MESSAGE_DIGEST) {
        messageDigest = der.subarray(values[0].start, values[0].end);
      } else if (id === OID_SIGNING_TIME) {
        signingTime = derTime(der, values[0]);
      }
    }
  }

  /* The signature is computed over the signed attributes re-tagged as a
     universal SET (0x31), not over the [0] IMPLICIT wrapper. */
  const signedBytes = signedAttrs ? signedAttrsBytes(der, signedAttrs) : null;

  const digestHash = SIGNATURE_DIGESTS[digestAlg] || null;
  const signatureOid = derOid(der, derChildren(der, signatureAlgNode)[0]);
  /* rsaEncryption and id-ecPublicKey name the key, not the hash: for those
     the digest algorithm decides which hash the signature uses. */
  const keyOnly =
    signatureOid === "1.2.840.113549.1.1.1" || signatureOid === "1.2.840.10045.2.1";

  return {
    digestAlgorithm: digestHash,
    digestOid: digestAlg,
    signatureHash: SIGNATURE_ALGORITHMS[signatureOid] || (keyOnly ? digestHash : null),
    signatureOid,
    signature: der.subarray(signatureNode.start, signatureNode.end),
    signedBytes,
    messageDigest,
    signingTime,
    /* a chain is a handful of certificates; anything past this is padding
       and would only cost time to report */
    certificates: certificateNodes.slice(0, 16).map((c) => derNormalise(der, c))
  };
}

function certificateReport(bytes) {
  try {
    const cert = new crypto.X509Certificate(bytes);
    const validTo = new Date(cert.validTo);
    return {
      subject: cert.subject.replace(/\n/g, ", "),
      issuer: cert.issuer.replace(/\n/g, ", "),
      serial: cert.serialNumber,
      validFrom: new Date(cert.validFrom).toISOString(),
      validTo: validTo.toISOString(),
      expired: validTo.getTime() < Date.now(),
      selfIssued: cert.subject === cert.issuer,
      fingerprint: cert.fingerprint256
    };
  } catch (_error) {
    return null;
  }
}

/* Every /ByteRange and the hex blob that fills the gap between its two
   spans. The blob is padded with zeros in the PDF, so the hex string is
   longer than the DER it holds; the DER reader stops at the declared end. */
function pdfSignatures(buf) {
  const text = buf.toString("latin1");
  const ranges = [];
  const re = /\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g;
  let m;
  while ((m = re.exec(text)) && ranges.length < 8) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const c = Number(m[3]);
    const d = Number(m[4]);
    if (a + b > buf.length || c + d > buf.length) continue;
    ranges.push({ a, b, c, d, at: m.index });
  }
  if (!ranges.length) return [];

  const hexes = [];
  const hexRe = /\/Contents\s*<([0-9A-Fa-f\s]+)>/g;
  while ((m = hexRe.exec(text)) && hexes.length < 8) {
    const hex = m[1].replace(/\s+/g, "");
    if (hex.length >= 512) hexes.push(Buffer.from(hex, "hex"));
  }
  if (!hexes.length) return [];

  return ranges.map((range, i) => ({ range, der: hexes[i] || hexes[0] }));
}

function readSignature(buf, entry) {
  const { range, der } = entry;
  let cms;
  try {
    cms = parseCms(der);
  } catch (_error) {
    return {
      readable: false,
      byteRange: [range.a, range.b, range.c, range.d],
      reason: "The signature block could not be read as a CMS structure."
    };
  }

  const certificates = cms.certificates.map(certificateReport).filter(Boolean);
  const signer = certificates[0] || null;

  let integrity = "unsupported";
  if (cms.digestAlgorithm && cms.messageDigest) {
    const digest = crypto
      .createHash(cms.digestAlgorithm)
      .update(buf.subarray(range.a, range.a + range.b))
      .update(buf.subarray(range.c, range.c + range.d))
      .digest();
    integrity = digest.equals(cms.messageDigest) ? "match" : "mismatch";
  }

  let signatureValid = null;
  if (signer && cms.signatureHash) {
    try {
      const publicKey = new crypto.X509Certificate(
        cms.certificates[0]
      ).publicKey;
      const signed = cms.signedBytes || Buffer.alloc(0);
      if (signed.length) {
        signatureValid = crypto.verify(
          cms.signatureHash,
          signed,
          publicKey,
          cms.signature
        );
      }
    } catch (_error) {
      signatureValid = null;
    }
  }

  return {
    readable: true,
    byteRange: [range.a, range.b, range.c, range.d],
    digestAlgorithm: cms.digestAlgorithm,
    integrity,
    signatureValid,
    signingTime: cms.signingTime,
    signer,
    certificates
  };
}

const PDF_BODY_LIMIT = 25 * 1024 * 1024;

app.post(
  "/api/pdf-signature",
  express.raw({ type: () => true, limit: PDF_BODY_LIMIT }),
  (req, res) => {
    const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!body.length) {
      return res.status(400).json({ error: "missing_pdf" });
    }
    if (body.subarray(0, 5).toString("latin1") !== "%PDF-") {
      return res.status(400).json({ error: "not_a_pdf" });
    }
    let entries;
    try {
      entries = pdfSignatures(body);
    } catch (_error) {
      return res.status(400).json({ error: "not_a_pdf" });
    }
    if (!entries.length) {
      /* An unsigned PDF is an answer, not a broken service. */
      return res.status(404).json({ error: "no_pdf_signature" });
    }
    res.json({
      size: body.length,
      signatures: entries.map((entry) => readSignature(body, entry))
    });
  }
);

/* ------------------------------------------------------------------ static files */
/* Serve static assets from the repo root.

   Asset URLs are not fingerprinted: /assets/js/tools/currency-live.js is the
   same path on every release. Caching such a file as immutable for a year
   would keep serving the previous release's script to every returning
   visitor, so a page and its script could disagree after a deploy. The
   files are small and the server sends an ETag, so the browser revalidates
   and gets a 304 when nothing changed. */
/* Guard against serving secrets, lockfiles, tests, or internal notes when
   server.js is run from a repository checkout instead of dist/. */
const BLOCKED_ROOT_SEGMENTS = new Set([
  ".git",
  ".github",
  ".agents",
  ".claude",
  ".codegraph",
  ".playwright-mcp",
  ".superpowers",
  ".vscode",
  ".idea",
  "deploy",
  "dist",
  "docs",
  "node_modules",
  "playwright-report",
  "research",
  "test-results",
  "tests"
]);
const BLOCKED_FILES = new Set([
  "opencode.jsonc",
  "package-lock.json",
  "server.js",
  "package.json",
  "dockerfile",
  ".dockerignore",
  "agents.md",
  "upgrade.md",
  "foragent.md",
  "audit-results.md",
  "deployment_readiness.md",
  "serve.out",
  "serve.err"
]);

app.use((req, res, next) => {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(req.path);
  } catch (_error) {
    return res.status(404).type("text/plain").send("Not found");
  }
  const segments = decodedPath
    .replace(/\\/g, "/")
    .split("/")
    .filter(Boolean)
    .map((seg) => seg.toLowerCase());
  if (segments.some((seg) => BLOCKED_ROOT_SEGMENTS.has(seg) || seg.startsWith(".env") || seg.endsWith(".log"))) {
    return res.status(404).type("text/plain").send("Not found");
  }
  if (segments.length === 1 && BLOCKED_FILES.has(segments[0])) {
    return res.status(404).type("text/plain").send("Not found");
  }
  const ext = path.extname(decodedPath);
  if (ext === ".js" || ext === ".css" || ext === ".woff2") {
    res.set("Cache-Control", "public, max-age=0, must-revalidate");
  } else if (ext === ".html" || !ext) {
    res.set("Cache-Control", "no-store");
  }
  next();
});

app.use(express.static(root, { dotfiles: "ignore" }));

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
