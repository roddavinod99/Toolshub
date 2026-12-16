# Oracle VM launch runbook

This repository is a hybrid static + API site: the static files plus a Node
server (`server.js`) that proxies `/api/*`. Serve **only** the packaged release
from `/srv/devstackio/current/public`, never the release parent or source checkout.

Production is deployed **only by GitHub Actions** (`.github/workflows/deploy.yml`).
A successful `CI` run on `main` produces a release; the `Deploy` workflow builds
the bundle, ships it to the VM and swaps the live symlink. There is no manual
release path, and a deploy still waits for the owner's approval — see
[Deployment through GitHub Actions](#deployment-through-github-actions).

## Before any production change

1. Confirm the VM runs Ubuntu, has a stable public IP and no conflicting site on
   ports 80/443. Confirm DNS ownership and whether `devstackio.com` and
   `tools.devstackio.com` already host other content.
2. Obtain an approved commit/snapshot. On a CI runner or isolated staging
   machine, **not the production VM**, run `npm ci`,
   `npm audit --omit=dev --audit-level=high`, `npm run build`, `npm run sitemap`, `npm test`,
   `npm run package`, then `npm run package:check` on that exact snapshot.
   Stop if any check fails. Do not install Chromium or the test dependencies
   on the production VM; after promotion run only the read-only checks below.
   Run `npm run release:smoke` before promotion. Full Lighthouse profiles
   run weekly and on manual CI dispatch.
3. Verify the packaged release contains only intended public files:
   `npm run package` builds `dist/` from an allow-list and
   `npm run package:check` asserts the result. Stage `dist/`, `server.js`,
   `package.json` and `package-lock.json` together from that snapshot.
   Record a release ID and checksum covering the complete bundle. Do not put credentials or a Git
   checkout under the public document root.
4. Ask the owner to approve the exact release, DNS/firewall changes, and
   rollback target. Do not run the remaining steps on a production VM without
   this approval.

## How the pieces fit

Caddy is the only process reachable from the internet. It terminates TLS,
serves the static release from `/srv/devstackio/current/public` and forwards every
`/api/*` request to the Node server on `127.0.0.1:9876`. The Node server
(`server.js`, shipped inside the release) binds the loopback interface only,
so the proxy port is never exposed. The API-backed tools — currency,
holidays, Pokémon, IFSC and PIN code lookups — need it.

```
internet ──443──▶ Caddy ──┬── static files ──▶ /srv/devstackio/current/public
                          └── /api/* ──▶ 127.0.0.1:9876 (server.js)
```

## Deployment through GitHub Actions

`.github/workflows/deploy.yml` is the only way a release reaches the VM.

**When it runs.** The `Deploy` workflow is triggered by `workflow_run` on the
`CI` workflow on `main`. CI skips changes confined to root Markdown files,
Markdown under `docs/`, and `deploy/README.md`. Revisit these path filters
before making CI a required PR check: skipped workflows can stay pending.
Newer pushes supersede older CI runs on the same PR or on `main`.
The deploy job is gated to `workflow_run.event == 'push'`,
`head_branch == 'main'` and `conclusion == 'success'`, so the weekly schedule,
a manually dispatched CI run and every pull-request run are excluded. A pull
request can therefore never reach the production host with the deploy secrets.
The workflow can also be started by hand from the Actions tab.

**The approval gate.** The job declares `environment: production`. That
environment is configured with:

- **Required reviewers** — the owner must approve each deploy.
- **Deployment branches and tags** — only `main` may deploy.
- *Prevent self-review* off, so the owner can approve their own deploy.

**What the job does.**

1. Checks out the exact commit CI validated (`workflow_run.head_sha`, not the
   default-branch tip) and installs dependencies on Node 26 — the runtime the
   VM uses.
2. `npm audit --omit=dev --audit-level=high`, `npm run package`,
   `npm run package:check`, `npm run release:smoke`. The smoke test stages
   `dist/`, runs `npm ci --omit=dev --ignore-scripts`, loads `sharp` and
   `express`, walks every sitemap URL and checks the retired-URL 404 list.
3. Builds one archive — `public/` (the packaged `dist/`), `server.js`,
   `package.json`, `package-lock.json` and `Caddyfile` — plus its SHA-256 checksum.
4. Uploads the archive, the checksum and `deploy/release.sh` over SSH to
   `/home/deploy/incoming/<release-id>/` on the VM.
5. Runs `deploy/release.sh` as the unprivileged `deploy` account. The script
   validates the release id, verifies the checksum, asks the privileged helper
   for a staging directory, unpacks, installs the production dependencies with
   `npm ci --omit=dev --ignore-scripts`, proves every dependency resolves
   inside the release and that the native modules load on this architecture,
   then calls `devstackio-publish` to publish the application and activate
   the matching Caddyfile. The origin CSP is checked after reload.
6. Uploads the bundle and checksum as a workflow artifact.

`deploy/build-release.sh`, `install-release.sh`, `activate.sh` and
`check-main-tip.sh` are a second, self-contained release path kept from the
Oracle work: artifact handoff, a re-check of the `main` tip before activation,
and rollback when the post-activation check fails. `deploy/publish-release.sh`
is a third, older variant of the same idea. **No workflow invokes any of
them** — `deploy.yml` above is the live pipeline, and they must not be used
alongside it. The first four are covered by `tests/unit/release-*.test.js` and
`check-main-tip.test.js`; `publish-release.sh` has no test. Either wire one in
and delete the rest, or delete these.

**There is no "is the public site answering?" step.** The public hostname is
behind Cloudflare, which caches responses and runs its own bot protection: a
cached response from a previous release, a deliberate maintenance page, or a bot
challenge (Cloudflare answers **403** to a Managed Challenge) would each fail a
check that expects `200` and report a release that is actually live as a failed
deployment. The release itself is proven by the privileged helper, which
validates the Caddy configuration, asserts the permissions of the published
tree, restarts the API and rolls back automatically if the service does not come
up. The site is checked by hand after a deploy — see
[Verifying a release](#verifying-a-release).

**Secrets** (repository-level, under *Settings → Secrets and variables →
Actions*):

| Secret | Value |
| --- | --- |
| `DEPLOY_HOST` | `129.225.167.119` |
| `DEPLOY_PORT` | `22` |
| `DEPLOY_USER` | `deploy` |
| `DEPLOY_SSH_KEY` | the private key of the CI deploy keypair |

The deploy key's public half is the only entry in the `deploy` account's
`authorized_keys`, and it carries the `restrict` option: no PTY, no port
forwarding, no agent forwarding. The private key never lives in the repository.

**Host key pinning.** The job uses `deploy/known_hosts` with
`StrictHostKeyChecking=yes`, so a changed host key fails the deploy instead of
being accepted silently. Verify the pinned fingerprints against the VM with
`ssh-keygen -lf deploy/known_hosts`.

## The deploy account and the privileged helper

The `deploy` system account is the only identity the CI job can use. It has
no password and no interactive shell session. Limit sudo to the installed
helpers (see the one-time installation below):

```
deploy ALL=(root) NOPASSWD: /usr/local/sbin/devstackio-release stage *, /usr/local/sbin/devstackio-release status, /usr/local/sbin/devstackio-publish
```

`/usr/local/sbin/devstackio-release` is the existing root-owned helper.
The publisher calls its `publish` and `rollback` subcommands as root:

| Subcommand | What it does |
| --- | --- |
| `stage <release-id>` | Create `/srv/devstackio/staging/<release-id>` owned by `deploy` and print its path |
| `publish <release-id>` | Move the staged tree into `releases/`, lock its permissions down, swap `current`, restart the API, reload Caddy |
| `rollback` | Restore the release recorded in `.previous-release` |
| `status` | Print the current release, the rollback target and the release list |

The helper enforces the rules that matter:

- A release id must match `[A-Za-z0-9._-]`, be at most 64 characters, contain
  at least one alphanumeric and never be `.`, `..` or start with `-`.
- `/srv/devstackio`, `releases/` and `staging/` must be real directories, not
  symlinks.
- The staged tree must contain `server.js`, `package.json`,
  `package-lock.json` and `public/index.html`.
- A release that is live or that is the rollback target is never overwritten.
- After the move the tree is re-owned `root:devstackio`, made unreadable to
  the world except for `public/`, and then asserted: `caddy` can read
  `public/index.html`, `devstackio` can read `server.js`, and `devstackio`
  **cannot** write `node_modules`.
- The private runtime stays unreadable to Caddy, which must never be able to
  serve it. After activation, both must print nothing (a failure exits non-zero):
  `sudo -u caddy test ! -r /srv/devstackio/current/server.js` and
  `sudo -u caddy test ! -r /srv/devstackio/current/node_modules/express/package.json`.
- `caddy validate` must pass before anything goes live.
- The previous release is recorded before the symlink swap, the API service is
  restarted (it reads `server.js` from `current` at start), and a service that
  fails to start triggers an automatic rollback.

Neither service account can write the release tree or either parent directory.

## Prepare the VM

- In OCI, allow TCP 80/443 from the internet on the instance NSG or subnet
  security list and allow the same ports in the guest firewall. Restrict SSH
  (TCP 22) to the operator's source IP. Confirm public subnet routing through
  an Internet Gateway. Do not expose any development/test port — including
  9876.
- **SSH ingress must allow the deploy job's source.** `.github/workflows/deploy.yml`
  runs on a GitHub-hosted runner, whose outbound IP changes with every assignment.
  A rule that allows only the operator's IP blocks the workflow. GitHub advises
  against allowlisting its published Actions ranges. Either move the deploy job
  to a larger runner with a static egress IP (change `runs-on` and allow only
  that IP) or explicitly accept TCP 22 ingress from hosted runners — key-only,
  `deploy` account only, no root login, Fail2ban enabled. Do not broaden the
  OCI or guest firewall silently; an unreviewed world-open port 22 is worse
  than a manual deploy.
- Point `www.devstackio.com` at the stable public IP. `devstackio.com` is a
  CNAME to `www.devstackio.com`, and the origin redirects the apex to the
  canonical host. `tools.devstackio.com` does not resolve and is not in use.
- Install Node.js 24 or 26 (the Active LTS lines; Node 20 reached end of
  life in April 2026) from NodeSource or the distro package. `package.json`
  declares `"engines": { "node": ">=24" }`. The VM runs Node 26.
- Install Caddy from its [official package repository](https://caddyserver.com/docs/install)
  and configure it as a managed service. Copy `deploy/Caddyfile` into the
  service's configured Caddyfile location. Validate with
  `sudo caddy validate --config /etc/caddy/Caddyfile` before reloading with
  `sudo systemctl reload caddy`. The Caddyfile proxies `/api/*` to
  `127.0.0.1:9876` and lists the Google Analytics origins in its CSP; without
  those the browser blocks the analytics tag in production.
- Install the API service: create its user, copy the unit, enable it.

  ```sh
  sudo useradd --system --home /srv/devstackio --shell /usr/sbin/nologin devstackio
  sudo cp deploy/devstackio-api.service /etc/systemd/system/
  sudo systemctl daemon-reload
  sudo systemctl enable devstackio-api
  ```

  The unit runs `server.js` from `/srv/devstackio/current` as the
  unprivileged `devstackio` user with `PORT=9876`, restarts on failure and
  is sandboxed (`ProtectSystem=strict`, `PrivateTmp`, no capabilities,
  `AF_INET`/`AF_INET6` only). It deliberately does **not** set
  `MemoryDenyWriteExecute`: V8's JIT needs writable-then-executable pages
  and Node 24+ dies at startup with that directive. Check it with
  `systemctl status devstackio-api` and `journalctl -u devstackio-api`.
- Keep `/srv/devstackio` and its `releases` directory root-owned and
  traversable by both services. Give the deploy operator ownership only
  of the fresh staging directory during installation. Neither service
  account should have write access to the release or either parent.

## TLS: the Cloudflare Origin CA certificate

The origin serves a **Cloudflare Origin CA** certificate, not a public one.
The `www` record is proxied, so an ACME HTTP-01 or TLS-ALPN-01 challenge
cannot reach the origin at all; ACME would also break permanently if origin
ingress is ever restricted to Cloudflare's IP ranges. The Origin CA
certificate is the documented way to serve a proxied origin and works with
SSL/TLS mode **Full (strict)**.

The certificate and key live at `/etc/caddy/tls/devstackio-origin.pem` and
`/etc/caddy/tls/devstackio-origin.key`, and the Caddyfile loads them
explicitly:

```
tls /etc/caddy/tls/devstackio-origin.pem /etc/caddy/tls/devstackio-origin.key
```

The key is `0640 root:caddy`. The certificate covers `devstackio.com` and
`*.devstackio.com` and is valid for 15 years.

**To replace or rotate it:** create a new certificate in the Cloudflare
dashboard under *SSL/TLS → Origin Server → Origin Certificates → Create
Certificate* ("Generate private key and CSR with Cloudflare", RSA 2048,
hostnames `devstackio.com` and `*.devstackio.com`), then install it:

```sh
sudo install -m 0644 -o root -g root   devstackio-origin.pem /etc/caddy/tls/devstackio-origin.pem
sudo install -m 0640 -o root -g caddy  devstackio-origin.key /etc/caddy/tls/devstackio-origin.key
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

The private key is shown only once in the dashboard. Keep a copy outside the
repository, or generate a fresh certificate rather than losing it. Confirm the
result with `curl -s -o /dev/null -w '%{http_code}\n' https://www.devstackio.com/`
— `526` means Cloudflare rejected the origin certificate; `404` means the
origin is serving and no release is live yet.

## Cloudflare security (domain edge)

The zone is configured as follows:

1. **DNS records**: `devstackio.com` is an `A` record pointing at the Oracle
   VM public IP, and `www.devstackio.com` is a `CNAME` to `devstackio.com`.
   Both are proxied (orange cloud).
2. **SSL/TLS encryption mode**: **Full (strict)**. Cloudflare validates the
   origin certificate, so a bad or missing certificate produces `526`.
3. **Always Use HTTPS**: enabled, so plain HTTP is redirected at the edge.
4. **Origin CA certificate**: created under *SSL/TLS → Origin Server* and
   installed on the VM as described above.

Still recommended, and safe to add:

5. **Minimum TLS version**: set to TLS 1.2 or 1.3 to reject legacy protocols.
6. **Web Application Firewall (WAF)**: enable the managed WAF rule set to block
   common web attacks (SQL injection, XSS, path traversal, etc.). Fine-tune
   sensitivity if false positives occur.
7. **DDoS protection**: ensure network-layer DDoS protection is active (enabled
   by default on Cloudflare). Configure rate limiting rules for sensitive
   endpoints if needed.
8. **Bot management**: enable Cloudflare bot management or bot fight mode to
   block malicious automated traffic.
9. **Disable direct origin access**: in OCI, restrict inbound TCP 80/443 to
   Cloudflare IP ranges only (obtain from
   https://www.cloudflare.com/ips/). This ensures all traffic passes through
   Cloudflare and bypassing the proxy is not possible.

## Caching: nothing is served stale

The asset URLs are **not** fingerprinted — `assets/js/tools/simple-calc.js` is
the same path in every release. A cached copy of a page and a cached copy of
its script can therefore come from different releases and disagree, and a
release that has been published can keep being answered by the copy the edge
cached before it. That is not hypothetical: the first deploy was live on the
origin while `https://www.devstackio.com/` still returned the `404` the edge
had cached an hour earlier, because the zone's cache rule pinned the whole
hostname to a two-hour edge TTL.

Two settings keep this from happening, and **both are required** — the origin
decides what may be cached, and Cloudflare obeys.

**Origin** (`deploy/Caddyfile`, installed on the VM):

| Response | `Cache-Control` |
| --- | --- |
| HTML documents (`/`, `*.html`) | `no-store, no-transform` |
| Everything else the origin serves (`*.js`, `*.css`, `*.woff2`, `robots.txt`, …) | `public, max-age=0, must-revalidate` |
| `/api/*` | set by `server.js` itself (`no-store`) |

`no-transform` prevents Cloudflare from injecting JavaScript Detections into
hash-protected HTML. Leave Bot Fight Mode enabled, but do not require a JS
detection result for these requests. Disable automatic tag and RUM injection;
the site's own analytics loader waits for consent.

The service worker explicitly caches only the public shell for offline use.
It checks the network first, skips APIs and query strings, and never substitutes
the homepage for a missing page. Bump the shell version in `sw.js` when changing
the offline snapshot.

Both Caddy rules carry a matcher. Caddy sorts a catch-all `header` last and a
catch-all would overwrite the HTML rule, and `/api/*` is excluded so
`server.js` keeps sole ownership of its own header.

**Cloudflare** (*Caching → Configuration* and *Caching → Cache Rules*):

- **Browser Cache TTL** must be **Respect Existing Headers**. Anything else
  makes Cloudflare inject its own `Cache-Control: max-age=3600` into responses
  that do not carry one, which puts the same one-hour stale copy into every
  visitor's browser. Purging the edge does not touch the browser's copy.
- A cache rule for `Hostname equals www.devstackio.com` with **Eligible for
  cache**, **Edge TTL → Use cache-control header if present** and **Browser TTL
  → Respect origin**. `Use cache-control header if present` makes the edge
  honour the origin: `no-store` and `max-age=0` are then not cached, while
  anything the origin later allows explicitly can still be.

With both in place the edge revalidates on every request, so a release is live
the moment the helper swaps the symlink — no purge, and nothing stale in a
visitor's browser either. If the cache rule is ever edited, re-check
`cf-cache-status` on a response: `BYPASS` or `REVALIDATED` is correct, `HIT`
with a growing `Age` is not.

## One-time Caddy publisher installation

Before approving the first new deployment, an operator must install the
publisher on an **existing** host with a working `current` release. First
test on staging. Compare the approved `deploy/Caddyfile` with the host's
configuration and reconcile any host-specific settings in the repo. Every
deployment replaces the whole file. Review config changes as infrastructure
changes: they control what the web server serves. Keep TLS keys on the VM.

From a trusted operator-owned copy of the reviewed `deploy/` files (never
the deploy account's incoming directory), run:

```sh
sudo install -o root -g root -m 0755 publish-with-caddy.sh /usr/local/sbin/devstackio-publish
sudo install -o root -g root -m 0644 check-origin-csp.js /usr/local/sbin/devstackio-check-origin-csp.js
sudo visudo
sudo visudo -c
```

Replace the old deploy rule wherever it is defined (use `visudo -f` for
a drop-in) with the rule above. Confirm `sudo -l -U deploy` and that the
existing helper preserves `Caddyfile` as a root-owned regular file during
publish. The `caddy` account needs `/usr/bin/node`, `/usr/bin/caddy` and read
access to its TLS files. Confirm the service loads `/etc/caddy/Caddyfile`.
Only changes to the helpers themselves require another operator installation.

After the existing helper activates the app, the publisher saves the old
config as `/etc/caddy/Caddyfile.previous`, validates the new one as `caddy`,
replaces the file and reloads the service. It compares the resizer's loopback
response with the installed policy. Validation, reload or verification failure
triggers restoration of both the old config and the previous release.
On staging, verify successful reload and force a mismatched policy to test
rollback. On production, load a PNG in Resize and Compress and export it.

## Verifying a release

The deploy workflow no longer probes the public site, so verify a release by
hand when it matters:

```sh
# The public edge.
for p in / /robots.txt /sitemap.xml /tools/calculators/simple-calc.html /api/health; do
  printf '%s -> ' "$p"
  curl -s -o /dev/null -w '%{http_code}\n' -m 25 "https://www.devstackio.com$p"
done
# The release internals must not be reachable from the internet.
for p in /package.json /package-lock.json /server.js; do
  printf '%s -> ' "$p"
  curl -s -o /dev/null -w '%{http_code}\n' -m 25 "https://www.devstackio.com$p"
done
```

All the first group must answer `200` and all the second `404`. Then check the
origin directly, which is authoritative and is not affected by anything at the
edge:

```sh
sudo devstackio-release status
curl -sk -o /dev/null -w '%{http_code}\n' --resolve www.devstackio.com:443:127.0.0.1 https://www.devstackio.com/
sudo journalctl -u devstackio-api -n 50 --no-pager
```

`/api/health` must answer `200` with `{"ok":true,...}`. A `403` from the public
hostname is Cloudflare's bot protection (a Managed Challenge), not the
origin — check the origin directly before treating it as a deployment failure.

## Oracle VM hardening

- **Guest firewall**: the guest already accepts TCP 22/80/443 and rejects the
  rest. Do not install `ufw` on an Oracle image without checking the rule set
  first — replacing the existing `iptables` rules can lock out SSH.
- **SSH hardening**: use key-based authentication only, disable password
  authentication, disable root login, and change the default SSH port if
  desired.
- **Automatic security updates**: enable unattended security updates for the OS
  and installed packages.
- **Fail2ban**: enable Fail2ban to block repeated SSH login failures.

## Release and rollback

A release is identified by the commit SHA it was built from. The live release
is `/srv/devstackio/current`, a symlink into `/srv/devstackio/releases/`, and
the release to fall back to is recorded in `/srv/devstackio/.previous-release`.

**Deploying** is done by GitHub Actions only — push to `main`, let `CI` pass,
approve the `production` deployment, and the `Deploy` workflow does the rest.
Do not copy files to the VM by hand and do not restart Caddy or the API service
around a release; the helper owns that sequence.

**Rolling back** is also done by the helper, as the `deploy` account:

```sh
sudo /usr/local/sbin/devstackio-release status
sudo /usr/local/sbin/devstackio-publish rollback
```

The publisher restores the validated backup and calls the original helper
to switch back and restart the API, then reloads Caddy. Use this paired rollback
only after a successful publication with the new wrapper. For older releases,
an operator must restore the corresponding config and use the original helper.

After switching, verify HTTPS and certificate, homepage, representative tool
and legal pages, `robots.txt`, `sitemap.xml`, missing-path 404, redirects, and
`/server.js`, `/package.json`, `/package-lock.json`, `/node_modules/express/package.json`,
`/tools/calculators/weather-live.html` and `/api/weather` (all must be 404). Then verify the API
through Caddy: `/api/health` must answer `200` with JSON, and one
representative proxied tool (for example `/api/countries`) must answer `200`.
A `502` from `/api/*` can indicate either an unreachable backend or a failed upstream.
Compare `/api/health` through Caddy and directly on loopback before diagnosing the provider.
Check Caddy logs with `journalctl -u caddy` and the API logs with
`journalctl -u devstackio-api`. Keep at least one verified prior release
until the new one has survived the monitoring window.
