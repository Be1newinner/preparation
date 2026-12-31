#!/bin/bash
# Desktop launcher (~/Applications/preparation links here): opens the Electron app on the
# production build of the prep app (`next start`), which renders pages several times faster
# than `next dev`. Rebuilds first only when the frontend changed since the last build.
# Dev mode stays available with `pnpm desktop:dev`.

cd "$(dirname "$(readlink -f "$0")")" || exit 1

# Opened from the file manager (~/Applications/preparation): GNOME runs a script inside a new
# terminal window. Relaunch as its own systemd user service and exit, so that terminal closes at
# once. (setsid isn't enough: Ptyxis kills its whole cgroup scope when the window closes.)
# Started from a shell you typed in, the parent is that shell and it keeps running here.
case "$(ps -o comm= -p "$PPID" 2>/dev/null)" in
    bash|zsh|sh|dash|fish) ;;
    *)
        if [ -t 1 ]; then
            systemd-run --user --quiet --collect --unit="preparation-app-$(date +%s)" "$(readlink -f "$0")"
            exit 0
        fi
        ;;
esac

export NVM_DIR="$HOME/.nvm"

if [ -s "$NVM_DIR/nvm.sh" ]; then
    source "$NVM_DIR/nvm.sh"
fi

PNPM=/home/vijay/.nvm/versions/node/v26.13.1/bin/pnpm
BUILD_ID=frontend/.next/BUILD_ID
LOG_DIR="$HOME/.cache/preparation"
mkdir -p "$LOG_DIR"

# Launched from the icon (no terminal): keep the output in a log instead
if [ ! -t 1 ]; then
    exec >"$LOG_DIR/app.log" 2>&1
fi

# Is the production build missing or older than any source file?
needs_build() {
    [ -f "$BUILD_ID" ] || return 0
    [ -n "$(find frontend/app frontend/components frontend/lib frontend/server frontend/pages \
        frontend/prisma frontend/public frontend/next.config.* frontend/package.json frontend/.env \
        -path frontend/server/generated -prune -o -type f -newer "$BUILD_ID" -print -quit 2>/dev/null)" ]
}

if needs_build; then
    notify-send -a "Preparation" "Building the app" "The code changed since the last build. This takes about 30 s." 2>/dev/null || true
    if ! "$PNPM" build >"$LOG_DIR/build.log" 2>&1; then
        notify-send -u critical -a "Preparation" "Build failed" "See $LOG_DIR/build.log" 2>/dev/null || true
        # A failed build leaves no usable output: fall back to dev mode so the app still opens
        [ -f "$BUILD_ID" ] || exec "$PNPM" desktop
    fi
fi

NODE_ENV=production exec "$PNPM" exec electron . --no-sandbox --ozone-platform=x11 # x11: Lara can bring this window to the front (Wayland doesn't let an app do that)
