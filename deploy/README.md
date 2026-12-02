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
   `npm audit --omit=dev --audit-level=high` and `npm test`. Stop if any check
   fails. The current working tree has known pre-existing test failures; this
   step is **not** green yet. The packaging step (`npm run package`) does not
   exist — the release pipeline has to be rebuilt before anything can be
   published.
3. Verify the packaged release contains only intended public files. Record a
   release ID and checksum of the packaged artifact. Do not put credentials or
   a Git checkout under the public document root.
4. Ask the owner to approve the exact release, DNS/firewall changes, and
   rollback target. Do not run the remaining steps on a production VM without
   this approval.

## Prepare the VM

- In OCI, allow TCP 80/443 from the internet on the instance NSG or subnet
  security list and allow the same ports in the guest firewall. Restrict SSH
  (TCP 22) to the operator's source IP. Confirm public subnet routing through
  an Internet Gateway. Do not expose any development/test port.
- Point `www.devstackio.com` A record to the stable public IP. Add AAAA only
  if IPv6 routing is configured and tested. Do not repoint existing apex or
  `tools` records until their intended behavior is confirmed.
- Install Caddy from its [official package repository](https://caddyserver.com/docs/install)
  and configure it as a managed service. Copy `deploy/Caddyfile` into the
  service's configured Caddyfile location. Validate with
  `sudo caddy validate --config /etc/caddy/Caddyfile` before reloading with
  `sudo systemctl reload caddy`. Let Caddy manage TLS certificates.
- Give the deploy account write access to `/srv/devstackio/releases` but not
  `/etc/caddy` or TLS private keys. The Caddy service needs read access to the
  published release. Use a dedicated operator account with SSH keys.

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
Verify permissions and the artifact checksum, then atomically switch the link:

```sh
cd /srv/devstackio
ln -s releases/<release-id> current.next
mv -Tf current.next current
```

Record the previous `current` target before switching. To roll back, repeat
the two commands with that previous release ID. If the Caddyfile changed,
restore the previous validated config and reload Caddy as well. If DNS was
changed, determine whether it also needs to be reverted.

After switching, verify HTTPS and certificate, homepage, representative tool
and legal pages, `robots.txt`, `sitemap.xml`, missing-path 404, redirects, and
the response to `/package-lock.json` (must be 404).
Check Caddy logs with `journalctl -u caddy`. Keep at least one verified prior
release until the new one has survived the monitoring window.
