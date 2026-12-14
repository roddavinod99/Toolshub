#!/usr/bin/env bash
# Install one checked, private-staged artifact without changing the live symlink.
set -euo pipefail

sha=${1:?full commit SHA required}
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo "Invalid release SHA" >&2; exit 2; }
root=${DEPLOY_ROOT:-/srv/devstackio}
stage="$root/staging/$sha"
release="$root/releases/$sha"
[[ -d "$stage" && ! -L "$stage" && ! -e "$release" && ! -L "$release" ]] || {
  echo "Missing staging directory or release already exists" >&2
  exit 1
}
(cd "$stage" && sha256sum -c release.tar.gz.sha256)
mkdir -- "$release"
trap 'echo "Release staging failed; inspect $release before retrying" >&2' ERR
tar --no-same-owner -C "$release" -xzf "$stage/release.tar.gz"
[[ -f "$release/public/index.html" && -f "$release/server.js" &&
   -f "$release/package.json" && ! -e "$release/public/server.js" &&
   ! -e "$release/public/package.json" &&
   -d "$release/node_modules" && ! -L "$release/public" && ! -L "$release/node_modules" ]] || {
  echo "Incomplete or unsafe release" >&2
  exit 1
}
# Caddy needs to traverse releases/ but must never read private dependencies,
# including while an old Caddyfile still serves current/ instead of current/public/.
chmod 755 "$release" "$release/public"
chmod -R u=rwX,g=rX,o= "$release/node_modules"
chmod 640 "$release/server.js" "$release/package.json"
if [[ -n "${DEPLOY_GROUP-devstackio}" ]]; then
  chgrp -R "${DEPLOY_GROUP-devstackio}" "$release/node_modules"
  chgrp "${DEPLOY_GROUP-devstackio}" "$release/server.js" "$release/package.json"
fi
echo "Installed release $sha; current unchanged"
