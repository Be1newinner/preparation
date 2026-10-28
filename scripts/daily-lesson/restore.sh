#!/usr/bin/env bash
# Undo the team's program changes from one night, by restoring the snapshot taken just
# before that night's team run. Only program areas are restored (interviews/program, interviews/plan,
# interviews/dsa, interviews/system-design); your lessons and code are never touched, and your
# trackers, learnings, review queue and check-ins live in the prep app's database, out of reach. Note: later nights' team changes in those areas are undone too.
#
# Usage: restore.sh            -> list snapshots
#        restore.sh YYYY-MM-DD [--yes]
set -euo pipefail

PROJECT_DIR="/mnt/Data/users/Desktop/preparation"
SNAP_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/daily-lesson/snapshots"
ZONES=( "interviews/program" "interviews/plan" "interviews/dsa" "interviews/system-design" )
PROTECTED=( ".claude/skills/team-lead/guardrails.md" )
# Deleted on 2026-10-28 (their data is in the prep app's database): never restore them from a snapshot.
RETIRED_NAMES=( progress-tracker.md learnings.md review-queue.md schedule.md backend-builds.md frontend-builds.md
  backend-systems.md frontend-system-design.md daily-stories.md stories/ )
retired=(); for r in "${RETIRED_NAMES[@]}"; do retired+=(--exclude "$r"); done

if [[ $# -eq 0 ]]; then ls -1 "$SNAP_DIR" 2>/dev/null || echo "No snapshots yet."; exit 0; fi

snap=$(ls -1d "$SNAP_DIR/$1"-* 2>/dev/null | head -1 || true)   # the first (pre-team) snapshot of that night
[[ -n "$snap" ]] || { echo "No snapshot for $1. Run without arguments to list them."; exit 1; }

echo "Restoring program areas from: $snap"
for z in "${ZONES[@]}"; do diff -rq "$snap/$z" "$PROJECT_DIR/$z" 2>/dev/null | sed 's/^/  /' || true; done
if [[ "${2:-}" != "--yes" ]]; then
  read -r -p "Restore these? [y/N] " ok; [[ "$ok" == [yY] ]] || { echo "Cancelled."; exit 0; }
fi

# Keep the student's own files exactly as they are now.
tmp=$(mktemp -d); for p in "${PROTECTED[@]}"; do mkdir -p "$tmp/$(dirname "$p")"; cp "$PROJECT_DIR/$p" "$tmp/$p"; done
for z in "${ZONES[@]}"; do rsync -a --delete "${retired[@]}" "$snap/$z/" "$PROJECT_DIR/$z/"; done
for p in "${PROTECTED[@]}"; do cp "$tmp/$p" "$PROJECT_DIR/$p"; done; rm -rf "$tmp"

# Tell the team through its inbox in the prep app (there is no interviews/team/inbox.md any more)
msg="You restored program areas to the snapshot before the $1 team run (restore.sh)."
if curl -sf --max-time 10 -X POST -H 'Content-Type: application/json' -d "{\"text\":\"$msg\"}" \
  "${PREP_API_URL:-http://127.0.0.1:9120/api/v1}/team/inbox" >/dev/null; then
  echo "Done. Logged in the team inbox (dashboard → More → Team) so the team knows."
else
  echo "Done. The app is down, so tell the team yourself on the dashboard's Team page: \"$msg\""
fi
