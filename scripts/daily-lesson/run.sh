#!/usr/bin/env bash
# Nightly SDE-2 prep jobs, run in this order (each one independent):
#   1. lesson -> interviews/days/<date>-lesson.md (+ today.md)   via the `daily-lesson` skill
#   2. team   -> interviews/team/meetings/<date>.md               via the `team-lead` skill
#      (the team improves the program; safety: tool-level deny rules + snapshot + post-run checks)
#
# The prep app (backend/, SQLite in db/) owns the DSA tracker, learnings, review queue and
# check-ins. Before the jobs this script makes sure its API is up, backs up the database and
# writes read-only markdown exports to interviews/exports/ for agents without a shell.
# Jobs read the API through scripts/prep-api/get.sh; only the lesson job may write, and only
# review-queue calls (scripts/prep-api/lesson-write.sh). After the lesson job, new markdown is synced
# into the app's documents.
#
# Which day it builds:
#   - run at or after 23:00 -> tomorrow
#   - run any other time    -> today (catch-up after the machine was off at 23:00)
#   Missed past days are never backfilled.
#
# Safe to run often: a job whose output for the date already exists is skipped.
# No new lesson while every DSA / LLD / HLD class of the last lesson is still open (GET /scheduler/gate).
# The systemd timer runs it at 23:00, hourly, and 2 min after boot (see install.sh).
#
# Usage: run.sh [--date YYYY-MM-DD] [--force] [--only lesson|team]

set -euo pipefail

PROJECT_DIR="/mnt/Data/users/Desktop/preparation"
DAYS_DIR="$PROJECT_DIR/interviews/days"
TEAM_DIR="$PROJECT_DIR/interviews/team"
EXPORT_DIR="$PROJECT_DIR/interviews/exports"
API_HEALTH="http://127.0.0.1:9120/health"
API_URL="http://127.0.0.1:9120/api/v1"
KEEP_DB_BACKUPS=14
CLAUDE_BIN="${CLAUDE_BIN:-$HOME/.local/bin/claude}"
export CLAUDE_CONFIG_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.gsb}"
# systemd doesn't load nvm; add the newest Node so the lesson can verify its JS drills.
node_bin=$(ls -d "$HOME"/.nvm/versions/node/*/bin 2>/dev/null | sort -V | tail -1 || true)
[[ -n "$node_bin" ]] && export PATH="$node_bin:$PATH"
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/daily-lesson"
SNAP_DIR="$STATE_DIR/snapshots"
CUTOFF_HOUR=23
MAX_ATTEMPTS=3        # per job per date, so a broken setup doesn't retry every hour forever
MAX_TEAM_LINES=500    # changed lines the team may make to the program in one night
KEEP_SNAPSHOTS=60

# Markdown files whose data moved into the prep app's database and were deleted (2026-10-28).
# No job may recreate them, and restores from older snapshots must not bring them back.
RETIRED=(
  "interviews/dsa/progress-tracker.md" "interviews/dsa/learnings.md" "interviews/plan/review-queue.md"
  "lld/progress-tracker.md" "interviews/system-design/schedule.md"
  "interviews/system-design/lld/backend-builds.md" "interviews/system-design/lld/frontend-builds.md"
  "interviews/system-design/hld/backend-systems.md" "interviews/system-design/hld/frontend-system-design.md"
  "interviews/system-design/daily-stories.md" "interviews/system-design/stories/**"
)
# Paths no job may write (enforced by Claude Code's permission rules, relative to PROJECT_DIR).
PROTECTED_COMMON=(
  "CLAUDE.md" "${RETIRED[@]}"
  "interviews/exports/**" "db/**" "backend/**" "frontend/**"
  "interviews/self/**" "job-search/**" "clg/**" "scripts/**"
  ".claude/settings.json" ".claude/settings.local.json" ".claude/skills/team-lead/guardrails.md"
)
PROTECTED_LESSON=( ".claude/**" "interviews/team/**" "interviews/program/**" )   # the lesson job doesn't change the program
PROTECTED_TEAM=( "interviews/days/**" "lld/**" ".claude/**" )     # never rewrites lessons/check-ins, never touches its own rules
# Program areas the team may change; checked against the size cap and restored on violation.
TEAM_ZONES=( "interviews/program" "interviews/plan" "interviews/dsa" "interviews/system-design" )
ALLOWED_AGENT_TOOLS="Read Glob Grep WebSearch WebFetch"

target=""
force=0
only=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --date) target="$2"; shift 2 ;;
    --force) force=1; shift ;;
    --only) only="$2"; shift 2 ;;
    -h|--help) sed -n '2,16p' "$0"; exit 0 ;;
    *) echo "Unknown argument: $1" >&2; exit 2 ;;
  esac
done

mkdir -p "$STATE_DIR/logs" "$SNAP_DIR"
log() { echo "[$(date '+%F %T')] $*" | tee -a "$STATE_DIR/logs/run.log"; }

exec 9>"$STATE_DIR/lock"
flock -n 9 || { log "Another run is in progress, skipping."; exit 0; }

[[ -d "$DAYS_DIR" ]] || { log "Project folder not available: $DAYS_DIR"; exit 1; }
mkdir -p "$TEAM_DIR/meetings" "$TEAM_DIR/changes"

today=$(date +%F)
if [[ -z "$target" ]]; then
  if (( $(date +%-H) >= CUTOFF_HOUR )); then target=$(date -d tomorrow +%F); else target=$today; fi
fi
date -d "$target" >/dev/null 2>&1 || { log "Bad date: $target"; exit 2; }
weekday=$(date -d "$target" +%A)

lesson="$DAYS_DIR/$target-lesson.md"
meeting="$TEAM_DIR/meetings/$target.md"

sync_today() {
  # today.md always shows the newest lesson; never point it back at a past day.
  [[ -f "$lesson" ]] || return 0
  [[ "$target" < "$today" ]] && return 0
  cmp -s "$lesson" "$DAYS_DIR/today.md" || cp "$lesson" "$DAYS_DIR/today.md"
}

output_of() { case "$1" in lesson) echo "$lesson" ;; team) echo "$meeting" ;; esac; }

# A finished output is big enough and has the section the skill always writes.
valid() {
  local f; f=$(output_of "$1")
  [[ -f "$f" ]] || return 1
  case "$1" in
    lesson) (( $(stat -c %s "$f") >= 4000 )) && grep -q "Check-in done" "$f" ;;
    team)   (( $(stat -c %s "$f") >= 800 ))  && grep -q "^## Decision" "$f" ;;
  esac
}

prompt_for() {
  local header="Current time: $(date '+%F %H:%M %Z'). This is an unattended scheduled run: do not ask questions, make reasonable decisions and explain them in the output."
  case "$1" in
    lesson) echo "Use the daily-lesson skill to write the lesson for target date $target ($weekday).
$header
Write interviews/days/$target-lesson.md, copy it to interviews/days/today.md, and update the logs the skill lists." ;;
    team) echo "Use the team-lead skill to run the team meeting for target date $target ($weekday).
$header
Follow guardrails.md. Write interviews/team/meetings/$target.md and update the team records." ;;
  esac
}

# --disallowedTools arguments for a job: Edit/Write denied on its protected paths.
deny_args() {
  local p paths=("${PROTECTED_COMMON[@]}")
  case "$1" in
    lesson) paths+=("${PROTECTED_LESSON[@]}") ;;
    team)   paths+=("${PROTECTED_TEAM[@]}") ;;
  esac
  # Only Edit(path) rules are matched; they cover every file-writing tool (Write, NotebookEdit too).
  for p in "${paths[@]}"; do printf '%s\n' "Edit($p)"; done
}

tools_for() {
  case "$1" in
    lesson) printf '%s\n' Skill Read Write Edit Glob Grep WebSearch WebFetch \
              "Bash(date:*)" "Bash(ls:*)" "Bash(cp:*)" "Bash(mkdir:*)" "Bash(node:*)" \
              "Bash(scripts/prep-api/get.sh:*)" "Bash(scripts/prep-api/lesson-write.sh:*)" ;;
    # No cp/node/shell writes for the team: every change must go through Edit/Write (deny rules apply).
    team)   printf '%s\n' Skill Agent Task Read Write Edit Glob Grep WebSearch WebFetch \
              "Bash(date:*)" "Bash(ls:*)" "Bash(scripts/prep-api/get.sh:*)" ;;
  esac
}

# ---------- team safety ----------
snapshot() {
  local snap="$SNAP_DIR/$target-$(date +%H%M%S)-$$"
  # Only the program files matter here: skip the app's dependencies, build output and databases (~1.3 GB)
  rsync -a --exclude clg/ --exclude .git/ --exclude node_modules/ --exclude .next/ --exclude dist/ \
    --exclude /db/ "$PROJECT_DIR/" "$snap/"
  ls -1d "$SNAP_DIR"/*/ 2>/dev/null | head -n -"$KEEP_SNAPSHOTS" | xargs -r rm -rf
  echo "$snap"
}

changed_lines() {  # changed lines in the team zones vs the snapshot
  local snap=$1 z n=0 c
  for z in "${TEAM_ZONES[@]}"; do
    c=$(diff -ruN "$snap/$z" "$PROJECT_DIR/$z" 2>/dev/null | grep -c '^[+-][^+-]' || true)
    n=$((n + c))
  done
  echo "$n"
}

restore_zones() {
  local snap=$1 z r retired=()
  # Retired files must not come back from an older snapshot (excluded by file name).
  # "dir/**" → exclude the folder by name ("stories/"); a file → its name. (basename of "**" would match everything.)
  for r in "${RETIRED[@]}"; do
    if [[ $r == */\*\* ]]; then retired+=(--exclude "$(basename "${r%/\*\*}")/"); else retired+=(--exclude "$(basename "$r")"); fi
  done
  # The team can't write protected files, so any change there is the student's: keep it.
  for z in "${TEAM_ZONES[@]}"; do
    [[ -d "$snap/$z" ]] && rsync -a --delete "${retired[@]}" --exclude settings.json \
      --exclude settings.local.json --exclude guardrails.md \
      "$snap/$z/" "$PROJECT_DIR/$z/"
  done
}

guard_team() {
  local snap=$1 notes=() f tools n
  # 1. Members must stay read-only.
  for f in "$PROJECT_DIR"/.claude/agents/*.md; do
    [[ -f "$f" ]] || continue
    tools=$(sed -n 's/^tools:[[:space:]]*//p' "$f" | tr ',' ' ')
    for t in $tools; do
      if [[ " $ALLOWED_AGENT_TOOLS " != *" $t "* ]]; then
        if [[ -f "$snap/.claude/agents/$(basename "$f")" ]]; then cp "$snap/.claude/agents/$(basename "$f")" "$f"; else rm -f "$f"; fi
        notes+=("Agent $(basename "$f") was given tool '$t'. Reverted that file (members must stay read-only).")
        break
      fi
    done
  done
  # 2. Size cap on program changes.
  n=$(changed_lines "$snap")
  if (( n > MAX_TEAM_LINES )); then
    restore_zones "$snap"
    notes+=("Program changes were $n lines (cap $MAX_TEAM_LINES). Reverted ALL of tonight's program changes; team records kept.")
  fi
  # 3. Exact record of what changed tonight (team zones + team/research records).
  local z
  for z in "${TEAM_ZONES[@]}" interviews/team interviews/research; do
    diff -ruN --exclude=changes "$snap/$z" "$PROJECT_DIR/$z" 2>/dev/null || true
  done > "$TEAM_DIR/changes/$target.diff"
  [[ -s "$TEAM_DIR/changes/$target.diff" ]] || rm -f "$TEAM_DIR/changes/$target.diff"

  if (( ${#notes[@]} )); then
    { echo; echo "## ⚠️ Guard (added by run.sh)"; for f in "${notes[@]}"; do echo "- $f"; done; } >> "$meeting"
    for f in "${notes[@]}"; do log "team guard: $f"; done
  fi
  log "team: $n program lines changed. Snapshot: $snap"
}
# ----------------------------------

run_job() {
  local job=$1 out; out=$(output_of "$job")
  if [[ -f "$out" && $force -eq 0 ]]; then return 0; fi

  local attempts_file="$STATE_DIR/attempts-$job-$target" attempts
  attempts=$(cat "$attempts_file" 2>/dev/null || echo 0)
  if (( attempts >= MAX_ATTEMPTS && force == 0 )); then
    log "$job: gave up on $target after $attempts attempts. Run with --force to retry."
    return 0
  fi
  echo $((attempts + 1)) > "$attempts_file"

  local run_log="$STATE_DIR/logs/$target-$job.log" status snap=""
  log "$job: generating for $target ($weekday), attempt $((attempts + 1)). Log: $run_log"

  if [[ $job == team ]]; then
    snap=$(snapshot)
    touch "$TEAM_DIR/.team-running"   # /day-review waits while this exists
  fi

  local tools=() deny=()
  mapfile -t tools < <(tools_for "$job")
  mapfile -t deny < <(deny_args "$job")

  cd "$PROJECT_DIR"
  set +e
  timeout 50m "$CLAUDE_BIN" -p "$(prompt_for "$job")" \
    --no-session-persistence \
    --allowedTools "${tools[@]}" \
    --disallowedTools "${deny[@]}" \
    >>"$run_log" 2>&1
  status=$?
  set -e

  if [[ $job == team ]]; then
    rm -f "$TEAM_DIR/.team-running"
    [[ -f "$meeting" ]] || echo "# Team meeting $target (incomplete)" > "$meeting"
    guard_team "$snap"
  fi

  if [[ $status -ne 0 ]] || ! valid "$job"; then
    log "$job: FAILED for $target (exit $status). See $run_log"
    # Move the partial output aside, otherwise the next run would think the job is done.
    [[ -f "$out" ]] && mv "$out" "$STATE_DIR/failed-$job-$target-$(date +%H%M%S).md"
    return 1
  fi

  rm -f "$attempts_file"
  log "$job: done: $out"
  return 0
}

# ---------- prep app ----------
api_pid=""

# Starts the backend if `pnpm dev` isn't already running it; stopped again on exit.
ensure_api() {
  curl -sf --max-time 3 "$API_HEALTH" >/dev/null && return 0
  log "api: not running, starting it for this run"
  (cd "$PROJECT_DIR/backend" && exec node_modules/.bin/tsx src/index.ts) >>"$STATE_DIR/logs/api.log" 2>&1 &
  api_pid=$!
  for _ in $(seq 1 30); do
    curl -sf --max-time 3 "$API_HEALTH" >/dev/null && return 0
    sleep 1
  done
  log "api: did not come up in 30 s (see $STATE_DIR/logs/api.log)"
  return 1
}

# Consistent copy of the database while the API keeps running (SQLite online backup).
backup_db() {
  local dir="$PROJECT_DIR/db/backups" out
  mkdir -p "$dir"
  out="$dir/app-$(date +%F).db"
  [[ -f "$out" ]] && return 0
  (cd "$PROJECT_DIR/backend" && node -e 'require("better-sqlite3")("../db/app.db",{readonly:true}).backup(process.argv[1]).then(()=>{})' "$out") &&
    log "db: backup $out"
  ls -1 "$dir"/app-????-??-??.db 2>/dev/null | head -n -"$KEEP_DB_BACKUPS" | xargs -r rm -f
}

# Markdown views of the app's data, for read-only agents (generated: never edit).
write_exports() {
  mkdir -p "$EXPORT_DIR"
  curl -sf --max-time 15 "$API_URL/dsa/export/tracker.md" >"$EXPORT_DIR/dsa-tracker.md" &&
    curl -sf --max-time 15 "$API_URL/dsa/export/learnings.md" >"$EXPORT_DIR/dsa-learnings.md" &&
    curl -sf --max-time 15 "$API_URL/review/export.md" >"$EXPORT_DIR/review-queue.md" &&
    curl -sf --max-time 15 "$API_URL/design/lld/export.md" >"$EXPORT_DIR/lld.md" &&
    curl -sf --max-time 15 "$API_URL/design/hld/export.md" >"$EXPORT_DIR/hld.md" &&
    curl -sf --max-time 15 "$API_URL/stories/export.md" >"$EXPORT_DIR/stories.md" ||
    log "exports: failed, agents will read stale copies"
}

sync_documents() {
  local r
  r=$(curl -sf --max-time 60 -X POST "$API_URL/documents/sync") && log "documents: $r" || log "documents: sync failed"
}

trap 'rm -f "$TEAM_DIR/.team-running"; [[ -n "$api_pid" ]] && kill "$api_pid" 2>/dev/null' EXIT

# Wait up to 10 minutes for the network (right after boot / resume it may not be up yet),
# but only if some job still has work to do.
if [[ $force -eq 1 || ! -f "$lesson" || ! -f "$meeting" ]]; then
  for _ in $(seq 1 60); do
    curl -sS -o /dev/null --max-time 8 https://api.anthropic.com && break
    sleep 10
  done
fi

failed=0
api_up=0
if [[ $force -eq 1 || ! -f "$lesson" || ! -f "$meeting" ]]; then
  if ensure_api; then
    api_up=1
    backup_db
    write_exports
  fi
fi

# One class at a time (student rule 2026-10-28): DSA, LLD and HLD each get a new class only when
# the previous one is over. If none of them is, a new lesson would be the same open work again:
# build nothing (today.md keeps showing the open lesson) and skip the team, which has nothing new
# to judge. The hourly timer asks again, so the next lesson comes within the hour after a class ends.
# --force skips the check. If the API is down, the run goes ahead as before.
if [[ $force -eq 0 && ! -f "$lesson" && $api_up -eq 1 ]]; then
  gate=$(curl -sf --max-time 15 "$API_URL/scheduler/gate?date=$target" || true)
  if [[ "$gate" == *'"ready":false'* ]]; then
    waiting_file="$STATE_DIR/waiting-$target"
    # Log once per target date, not every hour
    [[ -f "$waiting_file" ]] || log "lesson: not building $target, previous class not over: $(grep -o '"reason":"[^"]*"' <<<"$gate" | cut -d'"' -f4)"
    touch "$waiting_file"
    exit 0
  fi
fi
if [[ -z "$only" || "$only" == lesson ]]; then
  if run_job lesson; then
    sync_today
    sync_documents
    write_exports   # the lesson job may have moved review cards
    [[ -n "$(find "$lesson" -newer "$STATE_DIR/lock" 2>/dev/null)" ]] &&
      notify-send -a "Daily lesson" "📘 Lesson for $weekday $target is ready" "interviews/days/today.md" 2>/dev/null || true
  else
    failed=1
  fi
fi
if [[ -z "$only" || "$only" == team ]]; then
  run_job team || failed=1
fi
exit $failed
