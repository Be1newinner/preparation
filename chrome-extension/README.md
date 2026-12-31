# Lara: read my tab

Lets Lara (the voice assistant in `lara/`) read a tab that is open in Chrome, when you ask: "look at my LeetCode tab", "what's wrong in this tab?".

## Install (once)

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. **Load unpacked** → choose this `chrome-extension` folder.
3. Start Lara. The extension connects by itself within about 30 seconds.

After changing a file here, press the reload arrow on the extension's card.

## What it can do

- **Read-only.** It never clicks, types or changes a page, and it asks for no access to cookies, passwords or history.
- **Only when you ask.** A tab is read once per question.
- **Only these sites:** LeetCode, NeetCode, GitHub, MDN, react.dev. Chrome enforces the list. GitHub's and LeetCode's account and settings pages are skipped.
- **"My tab"** is the tab in front in Chrome. If that one is on another site, she reads the study tab you used last, and says so.
- It sends pages only to Lara on this computer (`http://localhost:9122`). She then sends them to Claude as part of your question.

## Add a site

Add it to `host_permissions` in `manifest.json` (keep the `localhost` line first) and reload the extension. "This tab" then works on it. To also ask for it by name ("my NeetCode tab"), add it to `SITES` in `lara/src/browser-tab.ts`.

## How it works

`background.js` asks Lara `GET /api/browser-tabs/next`, which waits until she needs a tab, reads that tab, and answers with `POST /api/browser-tabs/jobs/<id>`. Her side is `lara/server/browser-tabs.ts`.
