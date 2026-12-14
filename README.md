# DevstackIO Tools

Source for [devstackio.com](https://www.devstackio.com/), a collection of browser-based calculators and utilities. Most tools process input in the browser; optional live-data tools request third-party data through the site's `/api/*` proxy. This repository is for people with access to the project; the website and this source repository have different access controls.

## Run locally

Requires Node.js 24 or newer and npm.

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:9876/>. `server.js` serves the pages and assets as well as the API proxy. Some live-data tools require network access to their upstream services.

## Project layout

| Path | Purpose |
| --- | --- |
| `tools/<category>/<id>.html` | Tool pages; category indexes are `tools/<category>.html` |
| `assets/js/registry.js` | Tool catalog used by navigation and search |
| `assets/js/tools/` | Individual tool implementations |
| `assets/js/toolkit.js`, `assets/css/` | Shared UI runtime and styles |
| `server.js` | Local static server and public-data API proxy |
| `tests/unit/`, `tests/e2e/` | Node unit tests and Chromium browser tests |
| `tests/build/` | Packaging, sitemap and category build scripts |
| `deploy/` | Deployment configuration and [runbook](deploy/README.md) |

## Checks and packaging

| Command | Purpose |
| --- | --- |
| `npm run test:unit` | Run unit tests |
| `npm run test:e2e` | Run Chromium E2E tests (starts a local test server if needed) |
| `npm test` | Run unit and E2E tests |
| `npm run package` | Build the allow-listed `dist/` release |
| `npm run package:check` | Verify the release contents |

`dist/` contains public files only. Stage it as `public/` alongside `server.js`, `package.json` and `package-lock.json` from the same snapshot. Install production dependencies in the parent as described in [the deployment runbook](deploy/README.md).

## Participate and get help

- [Contributing](CONTRIBUTING.md) — issues, changes, tests and review expectations
- [Support](SUPPORT.md) — how to ask for help
- [Security policy](SECURITY.md) — report vulnerabilities privately, not in a normal issue
- [Accessibility](ACCESSIBILITY.md) — report barriers and contribute improvements
- [Code of conduct](CODE_OF_CONDUCT.md) — collaboration expectations

The site also has [contact](https://www.devstackio.com/contact.html), [privacy](https://www.devstackio.com/privacy.html), and [accessibility](https://www.devstackio.com/accessibility.html) pages. Site availability is separate from access to this repository.

## License

The project is [MIT licensed](LICENSE). Bundled third-party assets retain their own licenses; see `assets/js/vendor/licenses/` and `assets/fonts/licenses/`.
