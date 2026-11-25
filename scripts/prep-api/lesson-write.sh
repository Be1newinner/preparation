#!/usr/bin/env bash
# The writes the unattended lesson job is allowed to make. Only these calls are accepted:
#   POST  /review/cards                  add a recall card
#   POST  /review/cards/Q<n>/results     record ✅/🟡/❌ (moves the Leitner box)
#   PATCH /review/cards/Q<n>             edit a card (cue, source, hold)
#   PUT   /review/state/<key>            e.g. review.last-processed-check-in
#   POST  /design/lld/sessions           assign the day's LLD module (verdict "pending")
#   PATCH /design/lld/sessions/<n>       mark an untouched pending module "skipped" (carried over)
#   POST  /stories                       a new system design story (number, shown 1, ⏳ skipped)
#   POST  /stories/<n>/shown             a skipped story repeated in the lesson: +1 shown
#   POST  /stories/ideas, DELETE /stories/ideas/<id>   the backlog of future topics
#   PATCH /program/files/plan/learner-profile.md   the learner profile (Adaptation log line,
#                                        Observed sections): { "edits": [{ "old", "new" }], "append"? }
# Write-ups (status → written) are the student's: only interactive sessions add them.
# Anything else (DSA, check-ins, documents, HLD, plans, learnings) is refused, so the job
# keeps the queue and the LLD schedule up to date but never touches the student's record.
#
# Usage: scripts/prep-api/lesson-write.sh METHOD PATH JSON_FILE
#   scripts/prep-api/lesson-write.sh POST /review/cards/Q12/results r.json   ({"result":"correct","date":"2026-10-29"})
set -euo pipefail

BASE="${PREP_API_URL:-http://127.0.0.1:9121/api/v1}"
method="${1:-}" path="${2:-}" body="${3:-}"

allowed=0
case "$method $path" in
  "POST /review/cards") allowed=1 ;;
  "POST /review/cards/Q"*"/results") [[ "$path" =~ ^/review/cards/Q[0-9]+/results$ ]] && allowed=1 ;;
  "PATCH /review/cards/Q"*) [[ "$path" =~ ^/review/cards/Q[0-9]+$ ]] && allowed=1 ;;
  "PUT /review/state/"*) [[ "$path" =~ ^/review/state/[a-z0-9.-]+$ ]] && allowed=1 ;;
  "POST /design/lld/sessions") allowed=1 ;;
  "PATCH /design/lld/sessions/"*) [[ "$path" =~ ^/design/lld/sessions/[0-9]+$ ]] && allowed=1 ;;
  "POST /stories" | "POST /stories/ideas") allowed=1 ;;
  "POST /stories/"*"/shown") [[ "$path" =~ ^/stories/[0-9]+/shown$ ]] && allowed=1 ;;
  "DELETE /stories/ideas/"*) [[ "$path" =~ ^/stories/ideas/[0-9]+$ ]] && allowed=1 ;;
  "PATCH /program/files/plan/learner-profile.md") allowed=1 ;;
esac
if (( ! allowed )); then
  echo "Refused: $method $path is not a write the lesson job may make. See the header of $0." >&2
  exit 2
fi
if [[ -z "$body" || ! -f "$body" ]]; then
  echo "Usage: $0 METHOD PATH JSON_FILE (the JSON body must be in a file)" >&2
  exit 2
fi

query=""
[[ "$path" == /program/* ]] && query="?author=lesson-job"   # program writes are signed and versioned

if ! curl -sS --max-time 15 --fail-with-body ${PREP_API_TOKEN:+-H "Authorization: Bearer $PREP_API_TOKEN"} -X "$method" -H 'Content-Type: application/json' \
  --data-binary "@$body" "$BASE$path$query"; then
  echo >&2
  echo "Request failed. Is the prep app running? (pnpm dev at the repo root)" >&2
  exit 1
fi
echo
