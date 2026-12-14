#!/usr/bin/env bash
# Operator-installed as /usr/local/sbin/devstackio-publish. Never sudo a staged script.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
umask 077
cd /
helper=/usr/local/sbin/devstackio-release
checker=/usr/local/sbin/devstackio-check-origin-csp.js
config=/etc/caddy/Caddyfile
site=/srv/devstackio
lock=/run/devstackio-publish.lock
node=/usr/bin/node

die() { echo "devstackio-publish: $*" >&2; exit 1; }
validate() {
  runuser -u caddy -- /usr/bin/caddy validate --adapter caddyfile --config "$1"
}
verify() {
  # Origin CA certificate; restrict the request to loopback and bypass proxy variables.
  curl -q -kfsS --noproxy '*' --max-time 10 --resolve www.devstackio.com:443:127.0.0.1 \
    -D - -o /dev/null https://www.devstackio.com/tools/image/resize.html |
    runuser -u caddy -- "$node" "$checker" "$config"
}
restore() {
  echo "Restoring the previous Caddyfile and release" >&2
  install -m 0640 -o root -g caddy "$config.previous" "$candidate" &&
    validate "$candidate" &&
    mv -fT "$candidate" "$config" &&
    "$helper" rollback &&
    systemctl reload caddy
}

[[ $# == 1 && ( $1 =~ ^[0-9a-f]{40}$ || $1 == rollback ) ]] || die "expected a full commit SHA or rollback"
exec 9>"$lock"
flock -n 9 || die "another publication is in progress"
[[ -f "$config" && ! -L "$config" && -d "$site/current" ]] || die "existing installation required"
candidate=$(mktemp "$config.candidate.XXXXXX")
trap 'rm -f "$candidate"' EXIT
if [[ $1 == rollback ]]; then
  restore || die "rollback failed; operator intervention required"
  exit 0
fi

[[ -r "$checker" && -x "$node" ]] || die "missing origin checker or Node"
install -m 0600 "$config" "$candidate"
# The existing helper owns rollback on API startup failure. Only replace the
# backup after publish succeeds, so a refused release preserves the old pair.
"$helper" publish "$1"
if ! mv -fT "$candidate" "$config.previous"; then
  "$helper" rollback
  die "could not save the Caddyfile backup; rolled back the release"
fi
release="$site/releases/$1"
source="$release/Caddyfile"
apply() {
  [[ "$site/current" -ef "$release" && -f "$source" && ! -L "$source" ]] &&
    [[ $(stat -c '%u:%h' "$source") == 0:1 ]] &&
    install -m 0640 -o root -g caddy "$source" "$candidate" &&
    validate "$candidate" &&
    mv -fT "$candidate" "$config" &&
    systemctl reload caddy &&
    verify
}
if ! apply; then
  restore || die "Caddy activation and rollback failed; operator intervention required"
  die "Caddy activation failed; previous release restored"
fi
