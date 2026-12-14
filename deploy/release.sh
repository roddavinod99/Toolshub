#!/usr/bin/env bash
# =============================================================================
#  Install a release bundle that GitHub Actions uploaded to this host.
#
#  Runs as the unprivileged "deploy" account. Everything that needs root goes
#  through the two operator-installed helpers, never a script from the bundle.
#
#  Usage:
#    release.sh <release-id> <bundle.tar.gz> <bundle.tar.gz.sha256>
# =============================================================================
set -euo pipefail

HELPER=/usr/local/sbin/devstackio-release
PUBLISH=/usr/local/sbin/devstackio-publish

die() { echo "release.sh: $*" >&2; exit 1; }

[ "$#" -eq 3 ] || die "usage: release.sh <release-id> <bundle.tar.gz> <bundle.tar.gz.sha256>"

release_id=$1
bundle=$2
checksum=$3

# The release id becomes a directory name. This rule must stay identical to
# the one the privileged helper applies, so the two agree on what is safe.
case "$release_id" in
  "" | . | .. | -*) die "invalid release id" ;;
  *[!A-Za-z0-9._-]*) die "invalid release id" ;;
esac
[ "${#release_id}" -le 64 ] || die "release id is longer than 64 characters"
case "$release_id" in
  *[A-Za-z0-9]*) ;;
  *) die "invalid release id" ;;
esac

[ -f "$bundle" ] || die "bundle $bundle is missing"
[ -f "$checksum" ] || die "checksum file $checksum is missing"

# The bundle travels over SSH; verify it before anything is unpacked.
expected=$(cut -d' ' -f1 < "$checksum")
actual=$(sha256sum "$bundle" | cut -d' ' -f1)
[ "$expected" = "$actual" ] || die "checksum mismatch: expected $expected, got $actual"

# Caddyfile activation requires the operator-installed publisher. If it is not
# installed yet, deploy the application without touching Caddy; image tools
# will keep failing until the helper is installed (see deploy/README.md).
use_caddy=0
if [ -x "$PUBLISH" ] && sudo -n -l "$PUBLISH" "$release_id" >/dev/null 2>&1; then
  use_caddy=1
fi
stage=$(sudo -n "$HELPER" stage "$release_id") || die "could not create the staging directory"
[ -d "$stage" ] || die "the staging directory $stage was not created"

# Caddyfile stays beside the private runtime, outside the document root.
tar -xzf "$bundle" -C "$stage"
for file in server.js package.json package-lock.json public/index.html Caddyfile; do
  [ -f "$stage/$file" ] || die "the bundle is missing $file"
done
[ ! -L "$stage/Caddyfile" ] && [ ! -e "$stage/public/Caddyfile" ] || die "unsafe Caddyfile location"

# Install the production dependencies on the target architecture.
# --ignore-scripts keeps dependency lifecycle scripts from running; sharp ships
# its binaries as optional platform packages, which is what the repository's
# own release smoke test relies on.
( cd "$stage" && npm ci --omit=dev --ignore-scripts )

# Every dependency must resolve inside the release: no fallback to a parent
# directory and no global install. Then load the native modules, which is the
# only way to prove the binaries match this machine's architecture.
(
  cd "$stage"
  node -e '
const path = require("node:path");
const { createRequire } = require("node:module");
const root = process.cwd();
const local = createRequire(path.join(root, "server.js"));
for (const dep of Object.keys(local("./package.json").dependencies)) {
  const resolved = local.resolve(dep);
  if (!resolved.startsWith(path.join(root, "node_modules") + path.sep)) {
    throw new Error(dep + " resolved outside the release: " + resolved);
  }
}
local("sharp");
local("express");
console.log("native modules loaded from", root);
'
)

# Hand the staged tree to the privileged helper, which locks the permissions
# down, swaps the current symlink and restarts the API service.
if [ "$use_caddy" = 1 ]; then
  sudo -n "$PUBLISH" "$release_id"
else
  sudo -n "$HELPER" publish "$release_id"
  echo "note: Caddyfile not activated; install devstackio-publish for automated config deployment"
fi

echo "release $release_id is live"
