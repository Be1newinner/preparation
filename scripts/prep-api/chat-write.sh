#!/usr/bin/env bash
# The writes the dashboard's AI chat (the "Ask Claude" panel) may make: any POST / PATCH / PUT to
# the local prep app's API, nothing else. This is how it records what the student just did:
# mark a problem Cleared, log a trial, save a write-up, record a recall answer, edit the learner
# profile… (see .claude/prep-api.md). It can't delete, can't reach any other host, and the chat
# has no file-editing tools, so the app's data is the only thing it changes.
#
# Usage: scripts/prep-api/chat-write.sh METHOD PATH 'JSON'
#   scripts/prep-api/chat-write.sh PATCH /dsa/problems/205 '{"status":"Cleared","dateSolved":"2026-10-29"}'
#   scripts/prep-api/chat-write.sh POST /dsa/problems/205/attempts '{"name":"…","verdict":"Accepted, Interview-Ready"}'
set -euo pipefail

BASE="${PREP_API_URL:-http://127.0.0.1:9121/api/v1}"
method="${1:-}" path="${2:-}" body="${3:-}"

case "$method" in POST | PATCH | PUT) ;; *)
  echo "Refused: only POST, PATCH or PUT (got '$method'). Deletes are the student's to do." >&2
  exit 2 ;;
esac
if [[ ! "$path" =~ ^/[A-Za-z0-9/_.?=\&%-]*$ || "$path" == *..* ]]; then
  echo "Usage: $0 METHOD /path 'JSON'   (a path under $BASE)" >&2
  exit 2
fi
if [[ -z "$body" ]]; then
  echo "Usage: $0 METHOD /path 'JSON' (the JSON body is the third argument)" >&2
  exit 2
fi
# Program file writes are versioned and signed
sep="?"; [[ "$path" == *\?* ]] && sep="&"
[[ "$path" == /program/* ]] && path="$path${sep}author=chat"

if ! curl -sS --max-time 30 --fail-with-body ${PREP_API_TOKEN:+-H "Authorization: Bearer $PREP_API_TOKEN"} -X "$method" -H 'Content-Type: application/json' \
  --data-binary "$body" "$BASE$path"; then
  echo >&2
  echo "Request failed. Is the prep app running? (pnpm dev at the repo root)" >&2
  exit 1
fi
echo
