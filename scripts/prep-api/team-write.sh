#!/usr/bin/env bash
# The writes the nightly team may make to its own records in the prep app (there is no
# interviews/team/ any more). Only these calls are accepted:
#   PUT   /team/meetings/<date>          tonight's meeting notes            (body: a .md file)
#   PUT   /team/docs/memory              the team's memory (whole file)     (body: a .md file)
#   PUT   /team/docs/notes               decision notes / verdict guides    (body: a .md file)
#   POST  /team/decisions                a new decision (next D<n>)         (body: a .json file)
#   PATCH /team/decisions/<n>            a verdict, check date or status    (body: a .json file)
#   POST  /team/rejected                 a rejected proposal                (body: a .json file)
#   POST  /team/needs, PATCH /team/needs/<id>   things only the student can do
#   POST  /team/inbox/<id>/handled       the "→ handled" note on the student's message
#   PATCH /program/files/<program|plan|system-design|research>/<file>.md   (research/ = your notes, e.g.
#                                        research/<date>-<slug>.md: create one with PUT; recorded, not capped)
#                                        exact-text edits to a program file (body: a .json file:
#                                        { "edits": [{ "old", "new" }], "append"?, "note"? }; each old text
#                                        must occur exactly once; all or nothing)  ← prefer this
#   PUT   /program/files/<program|plan|system-design|research>/<file>.md   replace / create a whole file (body: a .md file)
# Program writes are versioned and signed author=team; run.sh caps and can revert them.
# Not allowed: writing the inbox itself (the student's words), the nightly diffs or the running
# flag (run.sh writes those), and everything else in the app.
#
# Usage: scripts/prep-api/team-write.sh METHOD PATH FILE
#   scripts/prep-api/team-write.sh PUT /team/meetings/2026-10-29 temp/team/meeting.md
#   scripts/prep-api/team-write.sh PATCH /team/decisions/24 temp/team/d24.json   ({"status":"**Kept** ✅ …"})
set -euo pipefail

BASE="${PREP_API_URL:-http://127.0.0.1:9121/api/v1}"
method="${1:-}" path="${2:-}" body="${3:-}"

allowed=0
case "$method $path" in
  "PUT /team/meetings/"*) [[ "$path" =~ ^/team/meetings/[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] && allowed=1 ;;
  "PUT /team/docs/memory" | "PUT /team/docs/notes") allowed=1 ;;
  "POST /team/decisions" | "POST /team/rejected" | "POST /team/needs") allowed=1 ;;
  "PATCH /team/decisions/"*) [[ "$path" =~ ^/team/decisions/[0-9]+$ ]] && allowed=1 ;;
  "PATCH /team/needs/"*) [[ "$path" =~ ^/team/needs/[0-9]+$ ]] && allowed=1 ;;
  "POST /team/inbox/"*"/handled") [[ "$path" =~ ^/team/inbox/[0-9]+/handled$ ]] && allowed=1 ;;
  "PATCH /program/files/"* | "PUT /program/files/"*)
    [[ "$path" =~ ^/program/files/(program|plan|system-design|research)/[A-Za-z0-9][A-Za-z0-9/_-]*\.md$ &&
      "$path" != *..* && "$path" != /program/files/system-design/stories/* ]] && allowed=1 ;;
esac
if (( ! allowed )); then
  echo "Refused: $method $path is not a write the team may make. See the header of $0." >&2
  exit 2
fi
if [[ -z "$body" || ! -f "$body" ]]; then
  echo "Usage: $0 METHOD PATH FILE (the body must be in a file: .md for meetings and docs, .json otherwise)" >&2
  exit 2
fi
case "$method $path" in
  "PUT /team/meetings/"* | "PUT /team/docs/"* | "PUT /program/files/"*) type="text/markdown" ;;
  *) type="application/json" ;;
esac
query=""
[[ "$path" == /program/* ]] && query="?author=team"

if ! curl -sS --max-time 30 --fail-with-body ${PREP_API_TOKEN:+-H "Authorization: Bearer $PREP_API_TOKEN"} -X "$method" -H "Content-Type: $type" \
  --data-binary "@$body" "$BASE$path$query"; then
  echo >&2
  echo "Request failed. Is the prep app running? (pnpm dev at the repo root)" >&2
  exit 1
fi
echo
