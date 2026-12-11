#!/bin/sh
# Publish one packaged release on the Oracle VM.
#
# Installed root-owned and run through sudo by the deploy account, so the
# account needs no other root rights:
#
#   sudo /usr/local/sbin/devstackio-publish <release-id> <tarball>
#
# The tarball is the packaged dist/ produced by `npm run package` (see
# deploy/README.md). The script extracts it into a new releases/<release-id>,
# hands the tree to root:devstackio, swaps the current symlink atomically,
# restarts the API service and checks /api/health. If the check fails it
# restores the previous release and restarts again.
set -eu

RELEASE_ID=${1:-}
TARBALL=${2:-}
if [ -z "$RELEASE_ID" ] || [ -z "$TARBALL" ]; then
  echo "usage: devstackio-publish <release-id> <tarball>" >&2
  exit 2
fi

# The id becomes a directory name and a symlink target.
case "$RELEASE_ID" in
  *[!A-Za-z0-9._-]*) echo "invalid release id: $RELEASE_ID" >&2; exit 2 ;;
esac

BASE=/srv/devstackio
DEST="$BASE/releases/$RELEASE_ID"
PREV=$(readlink "$BASE/current" 2>/dev/null || true)

if [ -e "$DEST" ]; then
  echo "release already exists: $DEST" >&2
  exit 2
fi
if [ ! -f "$TARBALL" ]; then
  echo "tarball not found: $TARBALL" >&2
  exit 2
fi

mkdir -p "$DEST"
tar -xzf "$TARBALL" -C "$DEST" --no-same-owner
if [ ! -f "$DEST/server.js" ] || [ ! -f "$DEST/index.html" ]; then
  echo "tarball does not look like a packaged release" >&2
  rm -rf "$DEST"
  exit 2
fi
chown -R root:devstackio "$DEST"
chmod -R g+rX "$DEST"

ln -s "releases/$RELEASE_ID" "$BASE/current.next"
mv -Tf "$BASE/current.next" "$BASE/current"
systemctl restart devstackio-api

i=0
until curl -fsS http://127.0.0.1:9876/api/health >/dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -ge 10 ]; then
    echo "health check failed; restoring ${PREV:-no previous release}" >&2
    if [ -n "$PREV" ]; then
      ln -s "$PREV" "$BASE/current.next"
      mv -Tf "$BASE/current.next" "$BASE/current"
      systemctl restart devstackio-api
    fi
    exit 1
  fi
  sleep 1
done

echo "published $RELEASE_ID (previous: ${PREV:-none})"
