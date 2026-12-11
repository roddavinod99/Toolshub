#!/usr/bin/env bash
# Run as the unprivileged deploy account after the checked release is staged.
set -euo pipefail

sha=${1:?full commit SHA required}
if [[ ! "$sha" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Invalid release SHA" >&2
  exit 2
fi

root=${DEPLOY_ROOT:-/srv/devstackio}
release="$root/releases/$sha"
link="$root/current"
next="$root/current.next.$$"
previous=
switched=0

if [[ -L "$release" || ! -d "$release" ||
      -L "$release/public" || ! -f "$release/public/index.html" ||
      ! -f "$release/server.js" || ! -f "$release/package.json" ||
      -L "$release/node_modules" || ! -d "$release/node_modules" ]]; then
  echo "Release is incomplete or contains an unsafe root symlink: $sha" >&2
  exit 1
fi

if [[ -e "$link" || -L "$link" ]]; then
  if [[ ! -L "$link" ]]; then
    echo "current is not a symlink; refusing to replace it" >&2
    exit 1
  fi
  previous=$(readlink "$link")
  if [[ ! "$previous" =~ ^releases/[0-9a-f]{40}$ ||
        ! -d "$root/$previous/public" ]]; then
    echo "current does not point at a valid prior release" >&2
    exit 1
  fi
  if [[ "$previous" == "releases/$sha" ]]; then
    echo "Release $sha is already active"
    exit 0
  fi
fi

cleanup() {
  if [[ -L "$next" ]]; then unlink "$next"; fi
}
rollback() {
  local result=$?
  trap - ERR
  if [[ "$switched" == 1 ]]; then
    echo "Activation failed; restoring previous release" >&2
    if [[ -n "$previous" ]]; then
      ln -s "$previous" "$next"
      mv -Tf -- "$next" "$link"
      sudo -n /usr/bin/systemctl restart devstackio-api.service || true
    elif [[ -L "$link" && $(readlink "$link") == "releases/$sha" ]]; then
      unlink "$link"
    fi
  fi
  exit "$result"
}
trap cleanup EXIT
trap rollback ERR

ln -s "releases/$sha" "$next"
mv -Tf -- "$next" "$link"
switched=1
sudo -n /usr/bin/systemctl restart devstackio-api.service

healthy=0
for attempt in {1..10}; do
  if curl --fail --silent --show-error --max-time 3 http://127.0.0.1:9876/api/health >/dev/null; then
    healthy=1
    break
  fi
  sleep 1
done
test "$healthy" -eq 1
echo "Activated release $sha"
