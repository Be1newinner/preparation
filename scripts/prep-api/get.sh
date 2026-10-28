#!/usr/bin/env bash
# Read-only access to the prep app's API, for unattended jobs (nightly lesson/team).
# GET only: no method, body or header can be passed, so a job allowed to run this
# script can read DSA data but never change it.
#
# Usage: scripts/prep-api/get.sh /dsa/stats
#        scripts/prep-api/get.sh "/dsa/due?date=2026-10-29"
#        scripts/prep-api/get.sh /dsa/export/tracker.md
set -euo pipefail

BASE="${PREP_API_URL:-http://127.0.0.1:9120/api/v1}"
path="${1:-}"

if [[ ! "$path" =~ ^/[A-Za-z0-9/_.?=\&%-]*$ || "$path" == *..* ]]; then
  echo "Usage: $0 /dsa/stats   (a path under $BASE)" >&2
  exit 2
fi

if ! curl -sS --max-time 15 --fail-with-body "$BASE$path"; then
  echo >&2
  echo "Request failed. Is the backend running? (pnpm dev at the repo root)" >&2
  exit 1
fi
