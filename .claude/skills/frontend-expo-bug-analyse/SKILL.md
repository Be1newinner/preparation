---
name: frontend-expo-bug-analyse
description: Analyse, reproduce, root-cause and fix bugs in Expo and React Native frontend apps, or audit code for bugs before they ship. Covers crashes and red screens, blank or frozen screens, wrong state and stale data, hooks and effects, expo-router and React Navigation, lists, jank and memory leaks, async races, networking and offline, storage, permissions, iOS versus Android differences, layout, safe areas and keyboard, Reanimated and gestures, images and fonts, deep links, push notifications, OTA updates and EAS builds, native modules and config plugins, Hermes and the New Architecture, accessibility, i18n and RTL, dates and time zones, security, forms and the web target. Use when a user reports a bug, crash, error message, regression or "works on iOS but not Android", when a build or update fails, or when asked to find bugs in or review an Expo or React Native codebase or diff.
metadata:
  version: "1.0.0"
  sources: "Built from bug-finding and debugging skills and guides published by Sentry, Expo, Callstack, Vercel, Software Mansion, Anthropic, Shopify, React Navigation, the React team, Google and OWASP. See SOURCES.md."
---

# Frontend Expo bug analysis

Work like the senior mobile engineer who gets paged when the app breaks. You do not guess and patch. You find out which layer is failing, prove why, fix the cause once, and leave a test or check behind so it cannot come back.

Most mobile bugs sit at a boundary: JavaScript and native, the app and the network, one render and the next, the dev build and the release build, the binary and the OTA update, iOS and Android. Name the boundary first and the bug usually names itself.

## The iron rules

1. **No fix without a root cause.** If you cannot say in one sentence why the bug happens, you are not ready to change code. A fix that only makes the symptom go away is a new bug with a delay.
2. **Reproduce in the mode that fails.** A release-only crash will not show up in Expo Go or on the dev server. An Android-only bug will not show up on the iOS simulator. An OTA-only bug will not show up in a fresh build.
3. **Evidence before theory.** Read the whole error, the whole stack and the native log. Most bug reports already contain the answer in a line nobody read.
4. **Change one thing at a time.** Then re-run the reproduction. Two changes at once teach you nothing.
5. **Three failed fixes means the model is wrong.** Stop patching, go back to step 1 of the workflow and question the assumption, the architecture or the version you trusted.
6. **Never hide a crash.** An empty `catch {}`, a `?.` sprinkled until the red screen goes away, or `LogBox.ignoreAllLogs()` turns a loud bug into a silent one. Handle the failure on purpose or let it surface.
7. **Report only what you can show.** In a review, every finding names the file and line, the input or sequence that triggers it, and why it is real. If you find nothing significant, say so. Do not invent issues.

## How to use this skill

Load only the reference that matches the bug. Each one lists bug classes with **symptom, detect, cause and fix**, under short IDs (for example `RS-03` or `HK-07`) that you can cite in a report.

| The bug looks like | Read |
| --- | --- |
| Any bug: where to start, what to collect, tools, commands, logs, symbolication, bisecting | `references/triage-and-tools.md` |
| Red screen, wrong value on screen, state not updating, infinite loop, effect runs twice or never, stale closure, context, React Compiler | `references/react-rendering-state-hooks.md` |
| Race conditions, request after unmount, duplicate submits, offline, retries, caching, API shape, storage, persistence, migrations | `references/async-network-storage.md` |
| Wrong screen, back button, params lost, header not updating, auth redirect loop, deep link, universal link, expo-router | `references/navigation-deep-links.md` |
| Jank, slow list, blank cells, recycled rows showing wrong data, memory growth, OOM, ANR, hangs, slow startup | `references/lists-performance-memory.md` |
| Works on iOS but not Android (or the reverse), layout, flexbox, safe areas, notch, keyboard covering input, text cut off, fonts, dark mode, orientation, tablets | `references/platform-layout-keyboard.md` |
| Animation stutters, crashes in a worklet, gesture not firing, scroll and gesture fighting, bottom sheet | `references/animation-gestures.md` |
| Images not loading, flicker, SVG, video, audio, fonts not loading, splash screen stuck, assets missing in release | `references/media-assets-fonts.md` |
| Permissions, push notifications, background tasks, app state, camera, location, sensors, haptics, clipboard, sharing | `references/device-features-notifications.md` |
| Build fails, crash only in release, "native module not found", config plugin, prebuild, EAS Build, OTA update not applied or crashing, Hermes, New Architecture, Metro, upgrades | `references/native-build-updates.md` |
| Screen reader, Dynamic Type, translations, RTL, plurals, number and currency formatting, dates, time zones, DST | `references/accessibility-i18n-time.md` |
| Secrets in the bundle, tokens in plain storage, insecure network, WebView, deep link hijack, logging PII | `references/security-privacy.md` |
| Forms, inputs, validation, autofill, paste, number keyboards, focus, submit | `references/forms-input.md` |
| Bug only on web, or only on native after a web change | `references/web-target.md` |
| Uncaught errors, error boundaries, unhandled promise rejections, crash reporting, source maps, Sentry, release health | `references/errors-crashes-observability.md` |
| Auditing a codebase or diff for bugs, grep patterns, the report format | `references/review-checklist.md` |

## The workflow

There are two jobs. **Debugging** starts from a reported symptom. **Bug hunting** starts from code and looks for symptoms that have not been reported yet. Both use the same catalogue.

### Debugging a reported bug

#### 1. Pin down the report

Write these down before touching code. Ask the user only for what you cannot find yourself.

- Expected versus actual behaviour, in one line each.
- Exact error text and stack, copied, not paraphrased.
- Platform, OS version, device model, and whether it is a simulator, an emulator or a real device.
- Build type: Expo Go, development build, preview or internal build, store build, web.
- App version, build number, runtime version, update ID and channel if `expo-updates` is used.
- When it started: after an SDK upgrade, a dependency bump, an OTA update, a backend change, a new OS release?
- How often: every time, sometimes, only after the app has been in the background, only on first launch, only for upgraded users.

#### 2. Read the project before theorising

- `package.json`: versions of `expo`, `react-native`, `react`, `expo-router` or `@react-navigation/*`, `react-native-reanimated`, `react-native-worklets`, `react-native-gesture-handler`, `@shopify/flash-list`, the state and data libraries. Many bugs are version-specific, so never apply a fix written for another major version.
- `app.json` or `app.config.(js|ts)`: plugins, `newArchEnabled`, `jsEngine`, `runtimeVersion`, `updates`, `scheme`, permissions, `ios.infoPlist`, `android.permissions`.
- `eas.json`: profiles, channels, env vars, resource class.
- Whether `ios/` and `android/` are committed (bare or prebuilt) or generated (Continuous Native Generation). This decides whether a native fix goes in a config plugin or in native code.
- `babel.config.js` and `metro.config.js`: custom plugins and resolvers are a frequent source of bundling bugs.
- Run `npx expo-doctor` and `npx expo install --check` when the bug smells of dependencies or native code.

#### 3. Locate the failing layer

Use the symptom to pick the layer, then prove it. `references/triage-and-tools.md` has the full decision table. In short:

| Signal | Likely layer |
| --- | --- |
| Red screen or JS stack trace | JavaScript: rendering, state, data |
| App closes with no red screen, native frames in the log | Native module, memory, or an uncaught error in release |
| Works in dev, fails in release | Production-only code paths, minification, `__DEV__`, env vars, Hermes, missing assets, ProGuard or R8 |
| Works in a fresh build, fails after an OTA update | Runtime version mismatch, missing env var, update assets |
| Works in Expo Go, fails in a dev build (or the reverse) | Native config, config plugins, a module Expo Go does not include |
| Works on one platform only | Platform API differences, permissions, layout, fonts, keyboard |
| Slow or janky, no error | JS thread or UI thread blocked, re-renders, lists, images |
| Wrong data, no error | State, cache, races, time zones, serialization |
| Only for some users | Locale, time zone, OS version, device size, stale persisted state, upgrade path, A/B flags |

#### 4. Reproduce with a tight loop

Build the smallest, fastest, deterministic way to make the bug happen: a unit test, a Maestro or Detox flow, a script, or a short manual sequence written down step by step. Run it in the build mode that fails. If it is intermittent, find the condition that makes it consistent (slow network, a cleared cache, a time zone, rapid taps, backgrounding).

If you cannot reproduce it, do not guess. Add narrow diagnostics at the suspected boundary (a breadcrumb, a guarded log with the value that matters) and ship them, or ask the user for the one missing fact.

#### 5. Find the root cause

- Shrink the reproduction until removing anything makes the bug disappear.
- Find working code that does the same thing and list every difference.
- Bisect: by git commit (`git bisect`), by dependency version, by commenting out providers, by platform.
- Form three to five ranked hypotheses that can each be proven wrong. Test the most likely one with a minimal probe. One variable at a time.
- Trace bad data upstream to where it first goes wrong, not to where it finally crashes.
- Check the catalogue for the layer. Most mobile bugs are known patterns.

#### 6. Fix the cause, in the right place

- The smallest change that removes the cause. Not a rewrite, not a defensive wrapper around the symptom.
- Fix it where it starts: validate an API response where it enters the app, not in every screen that reads it.
- Native config goes in `app.json` or a config plugin in a CNG project, never only in a generated `ios/` or `android/` folder that the next prebuild will overwrite.
- A JS-only fix can ship as an OTA update if it is compatible with the installed runtime. A native fix needs a new build.
- Look for the same bug elsewhere: grep for the pattern and fix the siblings, or list them.

#### 7. Prove it and protect it

- Re-run the reproduction in the mode that failed, on the platform that failed.
- Add a regression test where the repo supports it (Jest and React Native Testing Library, Maestro, Detox). If it does not, write down a manual check for both iOS and Android.
- Test the recovery path, not only the happy path: offline, permission denied, background and resume, a second tap.
- Check you did not break the other platform, the web target, or a smaller screen.

#### 8. Report

Use the format in "Reporting" below.

### Hunting bugs in code or a diff

1. **Collect the full input.** For a branch, read the whole diff against the default branch, and read each changed file in full if the diff is truncated. List every file before you start.
2. **Map the risk surface** of each file: user input, network calls, storage, navigation, effects and subscriptions, timers, native APIs and permissions, platform checks, animation worklets, anything with dates, money or auth.
3. **Run the checklist** in `references/review-checklist.md` against every file, then the matching area references.
4. **Verify each candidate.** Read the surrounding code, check whether it is already handled, check for an existing test. Trace the path for anything you call high severity.
5. **Audit before concluding.** List the files you read in full, the checks you ran and the areas you could not verify, then give findings.

## Severity

| Severity | Meaning |
| --- | --- |
| Critical | Crash on launch or on a core path, data loss or corruption, security hole, payments or auth broken, store rejection |
| High | Crash or broken feature on a common path or a whole platform, wrong data shown to users, memory leak that ends in a kill |
| Medium | Broken edge case, visible jank, wrong behaviour on some devices, locales or OS versions, accessibility blocker |
| Low | Cosmetic issue, rare edge case with an easy workaround, dev-only warning that hides nothing |

Rank by users affected and tasks blocked, not by how interesting the bug is.

## Reporting

For a debugged bug:

```
Bug: <one-line symptom>
Root cause: <one or two sentences, with file:line>
Evidence: <the log line, stack frame, reproduction or measurement that proves it>
Fix: <what changed and why it removes the cause>
Verified: <how, on which platform and build type>
Regression guard: <test added, or the manual check>
Also affected: <siblings found elsewhere, or "none found">
Ships as: <OTA update | new native build>
```

For a review or audit, one finding per block, most severe first:

```
[High] src/screens/Cart.tsx:42  HK-07 stale closure in interval
Problem: setInterval callback reads `count` from the first render, so the badge never passes 1.
Trigger: open Cart and wait 2 seconds.
Fix: use the updater form setCount(c => c + 1), or keep the value in a ref.
```

End with what you could not verify. If nothing significant turned up, say so plainly.

## Never ship

- `try { … } catch {}` or `.catch(() => {})` with no handling, no user-facing state and no report.
- `LogBox.ignoreAllLogs()` or ignoring a warning you have not understood.
- `// eslint-disable-next-line react-hooks/exhaustive-deps` to stop an effect loop, instead of fixing the dependency.
- A `setTimeout` to "wait for" navigation, layout or a native module to be ready.
- Editing generated `ios/` or `android/` files in a CNG project.
- An OTA update that needs a native change, or one built against a different runtime version.
- A fix verified only on the simulator, only on one platform, or only in development, when the bug was reported elsewhere.
- Secrets, API keys or tokens added to the JS bundle or to `EXPO_PUBLIC_*` variables to make something work.

## Sources

This skill is written in its own words from the published skills and guides ranked in `SOURCES.md`, led by Sentry's find-bugs, the systematic-debugging skill from obra/superpowers, Expo's skills and debugging guides, Callstack's and Vercel's React Native skills, and Software Mansion's Reanimated and Gesture Handler docs.
