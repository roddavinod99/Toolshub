# Oracle VM launch runbook

This repository is a hybrid static + API site: the static files plus a Node
server (`server.js`) that proxies `/api/*`. Serve **only** the packaged release
from `/srv/devstackio/current/public`, never the release parent or source checkout.
The example `Caddyfile` initially serves `www` only; decide separately whether
the apex and existing `tools` hostname should redirect, and preserve `{uri}`
if they do.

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
   Run `npm run release:smoke` and both Lighthouse profiles per
   [the deployment checklist](../docs/DEPLOYMENT-CHECKLIST.md) before promotion.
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

## Prepare the VM

- In OCI, allow TCP 80/443 from the internet on the instance NSG or subnet
  security list and allow the same ports in the guest firewall. Restrict SSH
  (TCP 22) to the operator's source IP. Confirm public subnet routing through
  an Internet Gateway. Do not expose any development/test port — including
  9876.
- Point `www.devstackio.com` A record to the stable public IP. Add AAAA only
  if IPv6 routing is configured and tested. Do not repoint existing apex or
  `tools` records until their intended behavior is confirmed.
- Install Node.js 24 or 26 (the Active LTS lines; Node 20 reached end of
  life in April 2026) from NodeSource or the distro package. `package.json`
  declares `"engines": { "node": ">=24" }`.
- Install Caddy from its [official package repository](https://caddyserver.com/docs/install)
  and configure it as a managed service. Copy `deploy/Caddyfile` into the
  service's configured Caddyfile location. Validate with
  `sudo caddy validate --config /etc/caddy/Caddyfile` before reloading with
  `sudo systemctl reload caddy`. Let Caddy manage TLS certificates. The
  Caddyfile proxies `/api/*` to `127.0.0.1:9876` and lists the Google
  Analytics origins in its CSP; without those the browser blocks the
  analytics tag in production.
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

## Cloudflare security (domain edge)

Before pointing DNS at the Oracle VM, configure Cloudflare as the edge proxy:

1. **Add domain to Cloudflare**: Add `www.devstackio.com` (and optionally
   `devstackio.com` and `tools.devstackio.com`) as a managed domain. Update the
   domain registrar's nameservers to point to Cloudflare.
2. **DNS records**: Create an `A` record for `www.devstackio.com` pointing to
   the Oracle VM public IP. Enable the **orange-cloud (proxied)** proxy status
   so traffic flows through Cloudflare's edge. Do the same for `devstackio.com`
   if you plan to redirect it.
3. **SSL/TLS encryption mode**: Set to **Full (strict)** — this encrypts traffic
   from Cloudflare to the origin VM and validates the origin certificate.
4. **Always Use HTTPS**: Enable so all HTTP requests are redirected to HTTPS.
5. **Minimum TLS version**: Set to TLS 1.2 or 1.3 to reject legacy protocols.
6. **Web Application Firewall (WAF)**: Enable the managed WAF rule set to block
   common web attacks (SQL injection, XSS, path traversal, etc.). Fine-tune
   sensitivity if false positives occur.
7. **DDoS protection**: Ensure network-layer DDoS protection is active (enabled
   by default on Cloudflare). Configure rate limiting rules for sensitive
   endpoints if needed.
8. **Bot management**: Enable Cloudflare bot management or bot fight mode to
   block malicious automated traffic.
9. **Disable direct origin access**: In OCI, restrict inbound TCP 80/443 to
   Cloudflare IP ranges only (obtain from
   https://www.cloudflare.com/ips/). This ensures all traffic passes through
   Cloudflare and bypassing the proxy is not possible.

## Oracle VM hardening

- **Guest firewall**: In addition to OCI NSG/security lists, configure the VM's
  host firewall (e.g., `ufw` or `firewalld`) to allow only TCP 80/443 inbound
  and restrict SSH (TCP 22) to the operator's source IP.
- **SSH hardening**: Use key-based authentication only, disable password
  authentication, disable root login, and change the default SSH port if
  desired.
- **Automatic security updates**: Enable unattended security updates for the OS
  and installed packages.
- **Fail2ban**: Optionally install Fail2ban to block repeated SSH login
  failures.

## Release and rollback

Run from the verified bundle directory on the target VM as the deploy
operator. Replace `RELEASE_ID` with a unique identifier. Install on the
target architecture before locking down permissions. Do not copy a workstation's
`node_modules`. On the first migration, load the new Caddy root **before**
switching links, or take the old site offline during the change. Never point
the old Caddy root at the new layout.

```sh
set -eu
release=/srv/devstackio/releases/RELEASE_ID
sudo mkdir -m 0700 "$release"
sudo chown "$(id -u):$(id -g)" "$release"
cp -R dist "$release/public"
cp server.js package.json package-lock.json "$release/"
(cd "$release" && npm ci --omit=dev --ignore-scripts && node -e 'require("sharp"); require("express")')
sudo chown -R root:devstackio "$release"
sudo chmod -R u=rwX,g=rX,o= "$release"
sudo chmod 0751 "$release"
sudo chmod -R a+rX "$release/public"
sudo -u caddy test -r "$release/public/index.html"
sudo -u devstackio test -r "$release/server.js"
sudo -u devstackio test ! -w "$release/node_modules"
```

Then atomically switch the link and restart the API service (it reads `server.js`
from `current` at start, so a new release is not live until it restarts):

```sh
cd /srv/devstackio
sudo ln -s "$release" current.next
sudo mv -Tf current.next current
sudo systemctl restart devstackio-api
```

Record the previous `current` target before switching. To roll back, set
`release` to that previous absolute path and repeat the link commands.
Restore the matching service unit, run `sudo systemctl daemon-reload` and
restart the API. Restore the matching validated Caddyfile and reload Caddy
only after switching back. If DNS was changed, determine whether it
also needs to be reverted.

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
