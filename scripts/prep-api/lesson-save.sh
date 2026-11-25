#!/usr/bin/env bash
# Saves a lesson into the prep app (the database is the only home of lessons; there is no
# interviews/days/ any more). Used by the nightly lesson job and by /daily-lesson.
# A draft that isn't a complete lesson is refused, so a half-written lesson never counts as built:
# it must be at least 4000 bytes and have the "Check-in done" box the template always ends with.
#
# Usage: scripts/prep-api/lesson-save.sh YYYY-MM-DD path/to/draft.md
#   scripts/prep-api/lesson-save.sh 2026-10-29 temp/lessons/2026-10-29-lesson.md
set -euo pipefail

BASE="${PREP_API_URL:-http://127.0.0.1:9121/api/v1}"
date="${1:-}" file="${2:-}"

if [[ ! "$date" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ || -z "$file" || ! -f "$file" ]]; then
  echo "Usage: $0 YYYY-MM-DD path/to/draft.md" >&2
  exit 2
fi
if (( $(stat -c %s "$file") < 4000 )) || ! grep -q "Check-in done" "$file"; then
  echo "Refused: $file is not a complete lesson (needs ≥ 4000 bytes and the \"Check-in done\" box)." >&2
  exit 2
fi

if ! curl -sS --max-time 30 --fail-with-body ${PREP_API_TOKEN:+-H "Authorization: Bearer $PREP_API_TOKEN"} -X PUT -H 'Content-Type: text/markdown' \
  --data-binary "@$file" "$BASE/documents/lessons/$date" >/dev/null; then
  echo >&2
  echo "Request failed. Is the prep app running? (pnpm dev at the repo root)" >&2
  exit 1
fi
echo "Saved the lesson for $date: http://localhost:9121/lessons"
