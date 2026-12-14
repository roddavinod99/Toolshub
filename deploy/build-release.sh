#!/usr/bin/env bash
# Build one transferable release: only public/ is served by Caddy.
set -euo pipefail

project=$(cd "${1:?project directory required}" && pwd -P)
output=${2:?output directory required}
test -f "$project/dist/index.html"
test -f "$project/dist/server.js"
test -d "$project/node_modules"
mkdir -p "$output"
test ! -e "$output/release.tar.gz"
test ! -e "$output/release.tar.gz.sha256"

stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
cp -a "$project/dist" "$stage/public"
mv -- "$stage/public/server.js" "$stage/server.js"
mv -- "$stage/public/package.json" "$stage/package.json"
rm -f -- "$stage/public/Dockerfile" "$stage/public/.dockerignore"
cp -a "$project/node_modules" "$stage/node_modules"
tar -C "$stage" -czf "$output/release.tar.gz" public server.js package.json node_modules
(cd "$output" && sha256sum release.tar.gz > release.tar.gz.sha256)
