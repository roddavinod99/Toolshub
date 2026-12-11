#!/usr/bin/env bash
set -euo pipefail

sha=${1:?expected SHA required}
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || {
  echo "Invalid release SHA" >&2
  exit 2
}
tip=$(git ls-remote origin refs/heads/main | cut -f1)
[[ -n "$tip" && "$tip" == "$sha" ]] || {
  echo "Release is no longer the main tip; refusing deployment" >&2
  exit 1
}
