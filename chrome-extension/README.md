# Lara: read my tab

Lets Lara (the assistant in the Preparation app) read a tab that is open in Chrome, when you ask: "look at my LeetCode tab", "what's wrong in this tab?".

## Install (once)

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. **Load unpacked** → choose this `chrome-extension` folder.
3. Start the Preparation app. The extension connects by itself within about 30 seconds.

After changing a file here, press the reload arrow on the extension's card.

## What it can do

- **Read-only.** It never clicks, types or changes a page, and it asks for no access to cookies, passwords or history.
- **Only when you ask.** A tab is read once per question. What was read is shown in your message in Ask Lara.
- **Only these sites:** LeetCode, NeetCode, GitHub, MDN, react.dev. Chrome enforces the list. GitHub's and LeetCode's account and settings pages are skipped.
- **"My tab"** is the tab in front in Chrome. If that one is on another site, she reads the study tab you used last, and says so.
- It sends pages only to the app on this computer (`http://localhost:9121`). The app then sends them to Claude as part of your question.

## Add a site

Add it to `host_permissions` in `manifest.json` (keep the `localhost` line first) and reload the extension. "This tab" then works on it. To also ask for it by name ("my NeetCode tab"), add it to `SITES` in `frontend/lib/browser-tab.ts`.

## How it works

`background.js` asks the app `GET /api/v1/browser-tabs/next`, which waits until Lara needs a tab, reads that tab, and answers with `POST /api/v1/browser-tabs/jobs/<id>`. The app's side is `frontend/server/features/browser-tabs/`.
