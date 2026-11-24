#!/usr/bin/env bash
# Installs (or reinstalls) the systemd user timer for the daily lesson.
# Uninstall: systemctl --user disable --now daily-lesson.timer
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
unit_dir="$HOME/.config/systemd/user"
mkdir -p "$unit_dir"
chmod +x "$here/run.sh"

cat > "$unit_dir/daily-lesson.service" <<EOF
[Unit]
Description=Generate the SDE-2 daily lesson (saved in the prep app)

[Service]
Type=oneshot
Environment=CLAUDE_CONFIG_DIR=%h/.gsb/config
ExecStart=$here/run.sh
TimeoutStartSec=55min
Nice=10
EOF

# 23:00 = the main run (builds tomorrow's lesson).
# Persistent + OnStartupSec = catch up after the machine was off or asleep.
# Hourly = retry if a run failed. Each run is a no-op when the lesson already exists.
cat > "$unit_dir/daily-lesson.timer" <<EOF
[Unit]
Description=Daily SDE-2 lesson at 23:00, with catch-up after boot or resume

[Timer]
OnCalendar=*-*-* 23:00:00
OnCalendar=hourly
OnStartupSec=2min
Persistent=true

[Install]
WantedBy=timers.target
EOF

systemctl --user daemon-reload
systemctl --user enable --now daily-lesson.timer
loginctl enable-linger "$USER" 2>/dev/null || true  # run at 23:00 even when not logged in
systemctl --user list-timers daily-lesson.timer --no-pager
