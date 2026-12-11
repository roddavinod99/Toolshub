# Oracle VM launch runbook

This repository is a hybrid static + API site. Caddy serves **only**
`/srv/devstackio/current/public`; sibling `server.js`, `package.json` and
`node_modules/` are private and used only by the API. Never serve a source checkout.
The example `Caddyfile` initially serves `www` only; decide separately whether
the apex and existing `tools` hostname should redirect, and preserve `{uri}`
if they do.

## Before any production change

1. Confirm the VM runs Ubuntu, has a stable public IP and no conflicting site on
   ports 80/443. Confirm DNS ownership and whether `devstackio.com` and
   `tools.devstackio.com` already host other content.
2. Approve a specific checked `main` commit in the GitHub `production`
   environment only after CI has passed. The pipeline uses Node 26,
   `npm ci --ignore-scripts`, a production dependency audit, unit and Chromium
   tests, `npm run package` and `npm run package:check`. It builds production
   dependencies from the same lockfile (`npm ci --omit=dev --ignore-scripts`).
3. Verify the checked artifact: `npm run package` builds `dist/` from an
   allow-list and `npm run package:check` asserts that package. The Oracle
   bundle moves API runtime files out of `public/` and omits Docker build
   files; inspect its archive listing and checksum. Do not put credentials
   or a Git checkout under the public document root.
4. Separately approve any DNS, firewall, Caddy, or systemd changes. The
   GitHub deploy job does **not** make those changes. Do not run VM setup or
   deploy to production without explicit owner approval.

## How the pieces fit

Caddy is the only process reachable from the internet. It terminates TLS,
serves the static release from `/srv/devstackio/current/public` and forwards every
`/api/*` request to the Node server on `127.0.0.1:9876`. The Node server
(`server.js`, shipped inside the release) binds the loopback interface only,
so the proxy port is never exposed. The API-backed tools — currency,
weather, holidays, Pokémon, country info — answer nothing without it.

```
internet ──443──▶ Caddy ──┬── static files ──▶ /srv/devstackio/current/public
                          └── /api/* ──▶ 127.0.0.1:9876 (server.js)
```

## Prepare the VM

- In OCI, allow TCP 80/443 from the internet on the instance NSG or subnet
  security list and allow the same ports in the guest firewall. Confirm public
  subnet routing through an Internet Gateway. Do not expose any development/test
  port — including 9876.
- **Before enabling GitHub deployment, choose and approve an SSH ingress
  policy.** Standard GitHub-hosted runners have changing outbound IPs; a rule
  allowing only the operator's IP will block the workflow. GitHub explicitly
  advises against allowlisting its broad Actions IP ranges. Either use a
  GitHub larger runner with a static egress IP (change the deploy job's runner
  label and allow only that IP) or explicitly approve TCP 22 ingress for
  standard runners, with key-only SSH, no root login, the restricted deploy
  account, and monitoring. Do not silently broaden the OCI/guest firewall.
  The latter choice exposes SSH to internet scanners and requires owner
  acceptance. See [GitHub's runner IP guidance](https://docs.github.com/en/actions/reference/runners/github-hosted-runners#ip-addresses).
- Point `www.devstackio.com` A record to the stable public IP. Add AAAA only
  if IPv6 routing is configured and tested. Do not repoint existing apex or
  `tools` records until their intended behavior is confirmed.
- Install Node.js **26** from a trusted distributor and verify `node --version`.
  The CI artifact contains production dependencies built on Ubuntu; use a
  compatible Ubuntu VM and architecture (native modules, if introduced,
  require a matching platform). `package.json` requires Node >=24.
- Install Caddy from its [official package repository](https://caddyserver.com/docs/install)
  and configure it as a managed service. Copy `deploy/Caddyfile` into the
  service's configured Caddyfile location. Validate with
  `sudo caddy validate --config /etc/caddy/Caddyfile` before reloading with
  `sudo systemctl reload caddy`. Install this new configuration **before
  activating the first `public/` release**. Let Caddy manage TLS certificates. The
  Caddyfile proxies `/api/*` to `127.0.0.1:9876` and lists the Google
  Analytics origins in its CSP; without those the browser blocks the
  analytics tag in production.
- Create the dedicated API and deploy identities and private directories
  (an approved operator runs these commands, **not** the deploy workflow).
  The `devstackio` group allows the API to read private dependencies; the
  `caddy` user must not belong to that group.

  ```sh
  sudo groupadd --system devstackio
  sudo useradd --system --home /srv/devstackio --shell /usr/sbin/nologin \
    --gid devstackio devstackio
  sudo useradd --system --create-home --home-dir /home/devstackio-deploy \
    --shell /bin/bash --gid devstackio devstackio-deploy
  sudo install -d -o devstackio-deploy -g devstackio -m 755 /srv/devstackio
  sudo install -d -o devstackio-deploy -g devstackio -m 755 /srv/devstackio/releases
  sudo install -d -o devstackio-deploy -g devstackio -m 700 /srv/devstackio/staging
  sudo cp deploy/devstackio-api.service /etc/systemd/system/
  sudo systemctl daemon-reload
  sudo systemctl enable devstackio-api
  ```

  Install a **dedicated SSH public key** (not an operator key) in
  `/home/devstackio-deploy/.ssh/authorized_keys` with ownership and permissions
  `devstackio-deploy:devstackio`, directory 700, file 600. Disable password
  login for this account. It must not have root SSH or general sudo.
  Allow only this exact noninteractive restart using `sudo visudo -f
  /etc/sudoers.d/devstackio-deploy`:

  ```text
  devstackio-deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart devstackio-api.service
  ```

  The unit runs private `server.js` from `/srv/devstackio/current` as the
  unprivileged `devstackio` user with `PORT=9876`, restarts on failure and
  is sandboxed (`ProtectSystem=strict`, `PrivateTmp`, no capabilities,
  `AF_INET`/`AF_INET6` only). It deliberately does **not** set
  `MemoryDenyWriteExecute`: V8's JIT needs writable-then-executable pages
  and Node 24+ dies at startup with that directive. Check it with
  `systemctl status devstackio-api` and `journalctl -u devstackio-api`.
  Start it after the first release has been installed; activation restarts it.
  The deploy account owns `releases/`, `staging/`, and `current` only, never
  `/etc/caddy`, service units, or TLS keys. The install script sets private
  `server.js`, `package.json` and `node_modules/` to group-readable by
  `devstackio` and inaccessible to `caddy` even if the old Caddy root is
  accidentally active. Verify using
  `sudo -u caddy test ! -r /srv/devstackio/current/node_modules/express/package.json`
  and `sudo -u caddy test ! -r /srv/devstackio/current/server.js`
  after activation, and `sudo -u devstackio test -r
  /srv/devstackio/current/node_modules/express/package.json`.

## Configure GitHub production approval

In repository Settings → Environments, create `production`, restrict deployment
branches to `main`, enable **required reviewers** (and prevent self-review
where available). On GitHub Free/Pro/Team, reviewer protection and environment
secrets for private repositories depend on the plan; verify availability
before enabling this workflow. Never approve a deployment merely because its
CI job passed.

Set these **environment secrets** (not repository-wide secrets):

| Secret | Value |
| --- | --- |
| `ORACLE_DEPLOY_HOST` | VM SSH hostname or IP (port 22) |
| `ORACLE_DEPLOY_USER` | `devstackio-deploy` |
| `ORACLE_DEPLOY_KEY` | private half of the dedicated deploy SSH key |
| `ORACLE_HOST_KEY` | exact `known_hosts` line for the VM host (ED25519 recommended) |

On the VM console, obtain and independently verify its SSH host public key
(`sudo cat /etc/ssh/ssh_host_ed25519_key.pub`; compare its fingerprint with
`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`). Build the `known_hosts`
line with the exact `ORACLE_DEPLOY_HOST` plus the key type and key bytes.
Do not blindly accept the output of `ssh-keyscan` or disable strict checking.
The workflow fails closed for missing secrets or a changed host key.

CI uploads a SHA-named artifact retained for seven days; the gated job
downloads only that artifact, confirms the SHA still matches the tip of
`main` before and immediately before activation using checkout's
short-lived, read-only `GITHUB_TOKEN` (including private repositories), verifies the archive
checksum, and refuses an existing release directory. **Older approved jobs
cannot replace newer main**; concurrent deploy jobs are serialized. A lost
artifact, absent environment rule, or missing VM setup is a blocker, not a
reason to skip a check. For the initial release, verify DNS/TLS and Caddy
configuration independently before approval.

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
  host firewall (e.g., `ufw` or `firewalld`) to allow only TCP 80/443 and the
  approved SSH ingress policy above.
- **SSH hardening**: Use key-based authentication only, disable password
  authentication, disable root login, and change the default SSH port if
  desired.
- **Automatic security updates**: Enable unattended security updates for the OS
  and installed packages.
- **Fail2ban**: Optionally install Fail2ban to block repeated SSH login
  failures.

## Release and rollback

The deploy job stages the checked archive and two scripts privately in
`/srv/devstackio/staging/<sha>/`. `install-release.sh` checks its SHA-256
checksum and installs `releases/<sha>/` with public assets under `public/`
and private API entrypoint and dependencies beside it; it never
overwrites an existing release. `activate.sh` atomically switches `current`,
restarts the API and polls loopback health. If restart or health fails, it
restores the old link and restarts the previous API. The job then checks
HTTPS homepage, a representative tool, `/api/health` JSON, and
`/package-lock.json` (404); failure restores the prior SHA when available.
For a **first release** there is no rollback target; stop and have an
operator inspect and disable the site if public verification fails.

Record the old target (`readlink /srv/devstackio/current`) before approval.
For a manual rollback to an already-installed verified SHA, with explicit
owner approval:

```sh
sudo -u devstackio-deploy bash /srv/devstackio/staging/<new-sha>/activate.sh <old-sha>
curl -fsS https://www.devstackio.com/api/health
curl -fsS https://www.devstackio.com/tools/calculators/age.html -o /dev/null
```

The staging script path may not exist after cleanup; the operator can run
the reviewed `deploy/activate.sh` from a private directory instead. Rollback
does not reverse a separate Caddy or DNS change. If those changed, restore
their last approved configuration independently, validate, and reload.

After switching, verify HTTPS and certificate, homepage, representative tool
and legal pages, `robots.txt`, `sitemap.xml`, missing-path 404, redirects, and
the response to `/package-lock.json` (must be 404). Then verify the API
through Caddy: `/api/health` must answer `200` with JSON, and one
representative proxied tool (for example `/api/countries`) must answer `200`.
A `502` from `/api/*` means Caddy cannot reach `127.0.0.1:9876` — check
`systemctl status devstackio-api` first.
Check Caddy logs with `journalctl -u caddy` and the API logs with
`journalctl -u devstackio-api`. Keep at least one verified prior release
until the new one has survived the monitoring window. Clean staging files
only after retention is agreed; never delete active or rollback releases.
