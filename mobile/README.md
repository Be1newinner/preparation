# Prep mobile app

An Expo (React Native) version of the Prep dashboard for Android and iOS. It reads and writes
through the same `/api/v1` as the web app on Vercel, so nothing on the server changes.

## Run it on your phone with Expo Go

1. Install **Expo Go** from the Play Store or App Store.
2. On your computer:

   ```sh
   cd mobile
   npm install
   npx expo start
   ```

3. Scan the QR code with Expo Go (Android) or the Camera app (iOS).
4. On the sign-in screen, enter your Prep site's address (for example `your-app.vercel.app`) and
   its password, the `PREP_TOKEN` you set on Vercel.

The password is kept in the phone's secure storage (Keychain / Keystore) and is never written into
the app or this repo. If you change `PREP_TOKEN` on Vercel, the app notices the next time it talks
to the server and asks for the new one. **More → Sign out** removes it from the phone.

To skip typing the address, set `EXPO_PUBLIC_SITE_URL` in `mobile/.env` (or `expo.extra.apiBaseUrl`
in `app.json`, for example `"https://your-app.vercel.app"`). When it is set, the sign-in screen only
asks for the password. Only the address goes there, never the password.

### Which address to use

Use the **production** address. Preview deployments (`…-git-branch-….vercel.app`) sit behind
Vercel's Deployment Protection, which a phone app can't sign in to; the app tells you when it
hits that. A computer on the same Wi-Fi running `pnpm dev` also works, by its local address
(`http://192.168.x.x:9121`); plain `http` is accepted only for local addresses.

## Screens

Today, Recall practice, DSA (problems, re-solves, learnings, plan), System design (LLD, HLD and
frontend: sessions, mistakes, plan, guides, stories and the Claude-graded checks), Lessons,
Review queue, Team, Scheduler and the Library. Lessons and other long documents open in a reader
with math (KaTeX) and Mermaid diagrams, which loads its renderers from jsDelivr (pinned versions
with integrity hashes); offline, the document shows as plain text.

Not in the app yet: Excalidraw boards, the AI chat panel, page annotations and the Claude account
menu. Links to those open the web dashboard in the browser.

## Checks

```sh
npm run check     # TypeScript (strict), ESLint and the Jest tests
npm run export    # bundles for Android and iOS, to catch build errors
```

The tests cover the API client (password errors, Deployment Protection, timeouts), sign-in, link
handling, the Today checklist and other screen logic, and render every screen against a fake
API (`__tests__/support/fixtures.ts`).

## Building an installable app

Expo Go is enough for daily use. For a standalone app, use EAS Build
(`npx eas-cli build -p android --profile preview`), which needs an Expo account.
