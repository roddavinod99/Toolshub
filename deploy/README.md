# Oracle VM launch runbook

This repository is a hybrid static + API site: the static files plus a Node
server (`server.js`) that proxies `/api/*`. Serve **only** the packaged release
from `/srv/devstackio/current`, never the source checkout.
The example `Caddyfile` initially serves `www` only; decide separately whether
the apex and existing `tools` hostname should redirect, and preserve `{uri}`
if they do.

## Before any production change

1. Confirm the VM runs Ubuntu, has a stable public IP and no conflicting site on
   ports 80/443. Confirm DNS ownership and whether `devstackio.com` and
   `tools.devstackio.com` already host other content.
2. Obtain an approved commit/snapshot. On that exact snapshot run `npm ci`,
   `npm audit --omit=dev --audit-level=high`, `npm test`,
   `npm run package`, then `npm run package:check`. Stop if any check fails.
   The tests and audit were green on `main` as of 2026-12-11 (200 unit,
   381 Chromium E2E, 0 audit findings); the previous gate on 2026-12-07 was
   196 unit / 351 E2E. A failure on a later snapshot is new.
3. Verify the packaged release contains only intended public files:
   `npm run package` builds `dist/` from an allow-list and
   `npm run package:check` asserts the result. Record a release ID and
   checksum of the packaged artifact. Do not put credentials or a Git
   checkout under the public document root.
4. Ask the owner to approve the exact release, DNS/firewall changes, and
   rollback target. Do not run the remaining steps on a production VM without
   this approval.

## How the pieces fit

Caddy is the only process reachable from the internet. It terminates TLS,
serves the static release from `/srv/devstackio/current` and forwards every
`/api/*` request to the Node server on `127.0.0.1:9876`. The Node server
(`server.js`, shipped inside the release) binds the loopback interface only,
so the proxy port is never exposed. The API-backed tools — currency,
weather, holidays, Pokémon, country info — answer nothing without it.

```
internet ──443──▶ Caddy ──┬── static files ──▶ /srv/devstackio/current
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

  `enable` only: the first start happens after the first release is in place,
  because the unit runs `server.js` from `/srv/devstackio/current`.

  The unit runs `server.js` from `/srv/devstackio/current` as the
  unprivileged `devstackio` user with `PORT=9876`, restarts on failure and
  is sandboxed (`ProtectSystem=strict`, `PrivateTmp`, no capabilities,
  `AF_INET`/`AF_INET6` only). It deliberately does **not** set
  `MemoryDenyWriteExecute`: V8's JIT needs writable-then-executable pages
  and Node 24+ dies at startup with that directive. Check it with
  `systemctl status devstackio-api` and `journalctl -u devstackio-api`.
- Install the API's production dependencies once, outside the document root.
  The packaged release deliberately contains neither `node_modules` nor
  `package-lock.json` (the lockfile must answer 404 on the live site), so keep
  a shared tree at `/srv/devstackio/node_modules`; Node finds it by walking up
  from `/srv/devstackio/current`:

  ```sh
  sudo cp package.json package-lock.json /srv/devstackio/
  cd /srv/devstackio && sudo npm ci --omit=dev
  sudo chmod -R g+rX /srv/devstackio/node_modules
  ```

  Re-run `npm ci` there whenever the approved snapshot changes `package.json`
  or the lockfile, then restart the API service. The manifests sit above the
  Caddy root and are never served.
- Install the publish wrapper and let the deploy account run only that wrapper:

  ```sh
  sudo install -m 0755 deploy/publish-release.sh /usr/local/sbin/devstackio-publish
  echo '<deploy-user> ALL=(root) NOPASSWD: /usr/local/sbin/devstackio-publish' \
    | sudo tee /etc/sudoers.d/devstackio-publish
  sudo chmod 0440 /etc/sudoers.d/devstackio-publish
  sudo visudo -cf /etc/sudoers.d/devstackio-publish
  ```

  The wrapper extracts a tarball into a new release, switches `current`,
  restarts the API service and rolls back if `/api/health` fails. The deploy
  account gets no other root rights.
- Create the release root and give the deploy account SSH key access only. The
  publish wrapper creates and owns each release as root, so the account needs
  neither write access to `/srv/devstackio/releases` nor `/etc/caddy` or the
  TLS private keys:

  ```sh
  sudo mkdir -p /srv/devstackio/releases
  sudo chown root:devstackio /srv/devstackio /srv/devstackio/releases
  sudo chmod 2775 /srv/devstackio /srv/devstackio/releases
  ```

  Caddy serves from the release and the `devstackio` user runs the API from it,
  so both need read access; the wrapper sets `chown -R root:devstackio` and
  `chmod -R g+rX` on every release. Use a dedicated operator account with SSH
  keys.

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

For each approved release, copy the contents of `dist/` to a **new** directory
`/srv/devstackio/releases/<release-id>/`; do not overwrite the active release.
If the snapshot changed `package.json` or `package-lock.json`, refresh the
shared dependency tree first (see Prepare the VM) and restart the API service.
Make the release readable by the service user and verify the artifact checksum. Then
atomically switch the link and restart the API service (it reads `server.js`
from `current` at start, so a new release is not live until it restarts):

```sh
sudo chown -R root:devstackio /srv/devstackio/releases/<release-id>
sudo chmod -R g+rX /srv/devstackio/releases/<release-id>
cd /srv/devstackio
ln -s releases/<release-id> current.next
mv -Tf current.next current
sudo systemctl restart devstackio-api
```

Record the previous `current` target before switching. To roll back, repeat
the two link commands with that previous release ID and restart the API
service again. If the Caddyfile changed, restore the previous validated
config and reload Caddy as well. If DNS was changed, determine whether it
also needs to be reverted.

After switching, verify HTTPS and certificate, homepage, representative tool
and legal pages, `robots.txt`, `sitemap.xml`, missing-path 404, redirects, and
the response to `/package-lock.json` (must be 404). Then verify the API
through Caddy: `/api/health` must answer `200` with JSON, and one
representative proxied tool (for example `/api/countries`) must answer `200`.
A `502` from `/api/*` means Caddy cannot reach `127.0.0.1:9876` — check
`systemctl status devstackio-api` first.
Check Caddy logs with `journalctl -u caddy` and the API logs with
`journalctl -u devstackio-api`. Keep at least one verified prior release
until the new one has survived the monitoring window.

## Automatic deployment from GitHub

`.github/workflows/ci.yml` runs the tests, packages `dist/` and verifies it on
every push and pull request. On a push to `main` it then deploys, but only if
the test job passed: it downloads the same packaged artifact, uploads it as a
tarball, calls `devstackio-publish` through sudo, and smoke-tests the public
site.

Required repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
| --- | --- |
| `DEPLOY_HOST` | VM public IP or hostname |
| `DEPLOY_USER` | the unprivileged deploy account |
| `DEPLOY_SSH_KEY` | private half of a dedicated Ed25519 key |
| `DEPLOY_KNOWN_HOSTS` | pinned host key from `ssh-keyscan -H <host>` |

One-time setup on the operator machine:

```sh
ssh-keygen -t ed25519 -C "github-deploy" -f deploy_key
ssh-copy-id -i deploy_key.pub deploy@<VM_IP>
ssh-keyscan -H <VM_IP> > known_hosts

gh secret set DEPLOY_SSH_KEY < deploy_key
gh secret set DEPLOY_KNOWN_HOSTS < known_hosts
gh secret set DEPLOY_HOST --body <VM_IP>
gh secret set DEPLOY_USER --body deploy
```

Install the wrapper and its sudoers entry on the VM as described under
Prepare the VM. The job uses the `production` GitHub Environment, so add
required reviewers there if a human should approve each release. The release
id is `<commit>-<run number>`, which keeps reruns from colliding.

Dependencies are not part of the release artifact. If a deploy changes
`package.json` or `package-lock.json`, run the shared `npm ci --omit=dev` step
on the VM first; otherwise the new `server.js` starts against the previous
tree. The workflow does not touch `/srv/devstackio/node_modules`.
