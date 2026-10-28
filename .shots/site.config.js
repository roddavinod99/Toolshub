/* Dev only: shared site configuration.
   Single source of truth for origin, base path, site name, contact and legal
   details. Any script that emits URLs or metadata reads from here so the
   values cannot drift between gen-pages.js, gen-sitemap.js, page-manifest.js
   and the checks. */
module.exports = {
  origin: "https://tools.devstackio.com",
  basePath: "/",
  name: "Toolbench",
  email: "contact@devstackio.com",
  operator: "Vinod Kumar Rodda",
  jurisdiction: "India",
  gaMeasurementId: "G-TLJG5X1F8F"
};
