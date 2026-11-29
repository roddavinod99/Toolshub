# Oracle VM launch runbook

This repository is a static site. Serve **only** the output of `npm run package`
from `/srv/devstackio/current`, never the source checkout or `.shots/serve.js`.
The example `Caddyfile` initially serves `www` only; decide separately whether
the apex and existing `tools` hostname should redirect, and preserve `{uri}`
if they do.

## Before any production change

1. Confirm the VM runs Ubuntu, has a stable public IP and no conflicting site on
   ports 80/443. Confirm DNS ownership and whether `devstackio.com` and
   `tools.devstackio.com` already host other content.
2. Obtain an approved commit/snapshot. On that exact snapshot run `npm ci`,
   `npm audit --omit=dev --audit-level=high`, `npm run domain:check`,
   `npm test`, `npm run package:check`, then `npm run package`. Stop if any
   check fails. The current working tree has known pre-existing test failures;
   this step is **not** green yet.
3. Verify `dist/` contains only intended public files. Record a release ID and
   checksum of the packaged artifact. Do not put credentials or a Git checkout
   under the public document root.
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
the response to `/.shots/serve.js` and `/package-lock.json` (both must be 404).
Check Caddy logs with `journalctl -u caddy`. Keep at least one verified prior
release until the new one has survived the monitoring window.
