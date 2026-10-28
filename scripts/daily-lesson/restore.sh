#!/usr/bin/env bash
# Undo the team's program changes from one night, by restoring the snapshot taken just
# before that night's team run. Only program areas are restored: the program files in the prep app
# (program/*, plan/*, system-design/*: back to their versions from before that run, kept as new
# versions; research notes and your job-search files are never touched) and the folder
# interviews/dsa. Your lessons and code are never touched, and your
# trackers, learnings, review queue and check-ins live in the prep app's database, out of reach. Note: later nights' team changes in those areas are undone too.
# Needs the app running (pnpm dev).
#
# Usage: restore.sh            -> list snapshots
#        restore.sh YYYY-MM-DD [--yes]
set -euo pipefail

PROJECT_DIR="/mnt/Data/users/Desktop/preparation"
SNAP_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/daily-lesson/snapshots"
ZONES=( "interviews/dsa" )
API_URL="${PREP_API_URL:-http://127.0.0.1:9120/api/v1}"
PROTECTED=( ".claude/skills/team-lead/guardrails.md" )
# Deleted on 2026-10-28 (their data is in the prep app's database): never restore them from a snapshot.
RETIRED_NAMES=( progress-tracker.md learnings.md review-queue.md schedule.md backend-builds.md frontend-builds.md
  backend-systems.md frontend-system-design.md daily-stories.md stories/ )
retired=(); for r in "${RETIRED_NAMES[@]}"; do retired+=(--exclude "$r"); done

if [[ $# -eq 0 ]]; then ls -1 "$SNAP_DIR" 2>/dev/null || echo "No snapshots yet."; exit 0; fi

snap=$(ls -1d "$SNAP_DIR/$1"-* 2>/dev/null | head -1 || true)   # the first (pre-team) snapshot of that night
[[ -n "$snap" ]] || { echo "No snapshot for $1. Run without arguments to list them."; exit 1; }

curl -sf --max-time 5 "$API_URL/program/files" >/dev/null || { echo "The prep app isn't running: start it with pnpm dev, then run this again."; exit 1; }

echo "Restoring program areas from: $snap"
for z in "${ZONES[@]}"; do diff -rq "$snap/$z" "$PROJECT_DIR/$z" 2>/dev/null | sed 's/^/  /' || true; done
# Program files: snapshots from 2026-10-29 on save their versions; older ones hold the files themselves
if [[ -s "$snap/program-versions.json" ]]; then
  echo "  program files (app): back to the versions saved before that run"
elif [[ -d "$snap/interviews/program" || -d "$snap/interviews/plan" ]]; then
  echo "  program files (app): back to the copies in that snapshot (from before the move to the app)"
fi
if [[ "${2:-}" != "--yes" ]]; then
  read -r -p "Restore these? [y/N] " ok; [[ "$ok" == [yY] ]] || { echo "Cancelled."; exit 0; }
fi

# Keep the student's own files exactly as they are now.
tmp=$(mktemp -d); for p in "${PROTECTED[@]}"; do mkdir -p "$tmp/$(dirname "$p")"; cp "$PROJECT_DIR/$p" "$tmp/$p"; done
for z in "${ZONES[@]}"; do rsync -a --delete "${retired[@]}" "$snap/$z/" "$PROJECT_DIR/$z/"; done
for p in "${PROTECTED[@]}"; do cp "$tmp/$p" "$PROJECT_DIR/$p"; done; rm -rf "$tmp"

if [[ -s "$snap/program-versions.json" ]]; then
  curl -sS --fail-with-body --max-time 60 -X POST -H 'Content-Type: application/json' \
    --data-binary "@$snap/program-versions.json" "$API_URL/program/restore"; echo
else
  # An older snapshot: upload its program files as new versions
  # (system-design/stories/ is excluded: stories live in the app's /stories since 2026-10-28)
  (cd "$snap/interviews" 2>/dev/null && find program plan system-design -name '*.md' -not -path 'system-design/stories/*' 2>/dev/null) | while read -r f; do
    curl -sf --max-time 15 -X PUT -H 'Content-Type: text/markdown' --data-binary "@$snap/interviews/$f" \
      "$API_URL/program/files/$f?author=restore" >/dev/null && echo "  restored $f" || echo "  FAILED $f"
  done
fi

# Tell the team through its inbox in the prep app (there is no interviews/team/inbox.md any more)
msg="You restored program areas to the snapshot before the $1 team run (restore.sh)."
if curl -sf --max-time 10 -X POST -H 'Content-Type: application/json' -d "{\"text\":\"$msg\"}" \
  "${PREP_API_URL:-http://127.0.0.1:9120/api/v1}/team/inbox" >/dev/null; then
  echo "Done. Logged in the team inbox (dashboard → More → Team) so the team knows."
else
  echo "Done. The app is down, so tell the team yourself on the dashboard's Team page: \"$msg\""
fi
