# Triage and tools

Start here for any bug. The goal of triage is to name the failing layer and get a reproduction that runs in seconds.

## Contents

1. Symptom to layer
2. What to collect
3. Tools by job
4. Commands you will use
5. Native logs
6. Reproducing release-only bugs
7. Bisecting
8. Making intermittent bugs consistent
9. When you cannot reproduce

## 1. Symptom to layer

| Symptom | First suspects | Go to |
| --- | --- | --- |
| Red screen with a JS stack | Render error, undefined access, bad data shape | `react-rendering-state-hooks.md`, `async-network-storage.md` |
| "Text strings must be rendered within a <Text> component" | Bare string or falsy `&&` in JSX | `react-rendering-state-hooks.md` RS-01 |
| "Maximum update depth exceeded" / "Too many re-renders" | setState in render or in an effect with a changing dependency | RS-10, HK-03 |
| App closes instantly, no red screen | Native crash, uncaught error in release, OOM, missing native module | `native-build-updates.md`, `errors-crashes-observability.md` |
| Stuck on splash screen | `SplashScreen.hideAsync` never called, fonts or assets never resolve, crash before first render, an OTA update failing | `media-assets-fonts.md` MA-12, `native-build-updates.md` |
| White or blank screen | Root view without `flex: 1`, render returns null, navigation state broken, error swallowed, web bundle failing | RS-02, NV-01 |
| Works in dev, broken in release | `__DEV__` paths, minification, env vars, Hermes differences, ProGuard/R8, missing assets, dev-only polyfills | `native-build-updates.md` NB-20 to NB-27 |
| Broken only after an OTA update | Runtime version mismatch, missing env var at publish time, asset download failure | `native-build-updates.md` NB-30 to NB-38 |
| "Native module X not found", "requireNativeComponent: X was not found" | Expo Go does not include it, app not rebuilt, autolinking, duplicate package | `native-build-updates.md` NB-01 to NB-06 |
| Works on iOS, not Android (or the reverse) | Platform API, permissions, layout defaults, shadows, fonts, keyboard, back button | `platform-layout-keyboard.md` |
| Janky scroll, slow screen | Re-renders, heavy list items, JS thread work, large images | `lists-performance-memory.md` |
| App gets slower the longer it runs, then dies | Memory leak, listeners never removed, unbounded caches, images | `lists-performance-memory.md` PM-20 onward |
| Wrong data, no error | Stale cache, race, stale closure, time zone, number parsing, persisted state from an old version | `async-network-storage.md`, `accessibility-i18n-time.md` |
| Only for some users | Locale, time zone, RTL, font scale, OS version, small screen, low-end device, stale storage, feature flag | `accessibility-i18n-time.md`, `async-network-storage.md` |
| Deep link opens the wrong screen or nothing | Scheme, associated domains, linking config, auth gate, cold versus warm start | `navigation-deep-links.md` |
| Notifications not arriving or tap does nothing | Permissions, token, credentials, channel, handler set too late, cold start | `device-features-notifications.md` |
| Animation stutters or crashes | Layout props animated, JS work on UI thread, worklet calling JS, version mismatch | `animation-gestures.md` |
| Build fails | Config plugin, dependency, CocoaPods, Gradle, memory, gitignored file | `native-build-updates.md` |

## 2. What to collect

- Exact error message and the full stack, plus the native log around the crash time.
- Device, OS version, build type (Expo Go, dev build, preview, store, web), app version, build number.
- `Updates.updateId`, `Updates.runtimeVersion`, `Updates.channel`, `Updates.isEmbeddedLaunch` when `expo-updates` is used.
- The screen or route, and the last few user actions (breadcrumbs).
- Network state, locale, time zone, font scale, dark mode, orientation, when relevant.
- Recent changes: `git log --oneline -20`, lockfile diff, last SDK upgrade, last OTA publish.
- Crash report link (Sentry, Crashlytics, BugSnag, EAS Observe, Play Console, Xcode Organizer).

## 3. Tools by job

| Job | Tool |
| --- | --- |
| JS breakpoints, console, network, memory, profiler | React Native DevTools (press `j` in the Expo CLI terminal) |
| Component tree, props, why a component rendered | React DevTools components and profiler tabs (inside React Native DevTools) |
| Re-render hunting | React Compiler output, `why-did-you-render` in dev only, the profiler "highlight updates" option |
| Network inspection | DevTools network tab, a proxy such as Proxyman or Charles for native-level traffic and OTA manifest requests |
| Native crash and logs | `adb logcat` on Android, macOS Console app or Xcode device logs on iOS |
| Native debugger | `npx expo prebuild`, then Android Studio or Xcode (LLDB); delete or gitignore generated folders afterwards in CNG projects |
| Native performance and hangs | Xcode Instruments (Time Profiler, Allocations, Leaks, Hangs), Android Studio Profiler, Perfetto |
| Bundle size and what got bundled | Expo Atlas (`EXPO_ATLAS=1 npx expo start` or with `npx expo export`) |
| Dependency health | `npx expo-doctor`, `npx expo install --check`, `npm ls <pkg>` / `yarn why <pkg>` |
| Resolved app config | `npx expo config --type public` and `--type prebuild` |
| Native fingerprint changes | `npx @expo/fingerprint` (to check whether a change needs a new build) |
| End-to-end reproduction | Maestro flows, Detox, or a remote simulator |
| Unit and component reproduction | Jest with `jest-expo`, React Native Testing Library |
| Production crash data | Sentry, Crashlytics, BugSnag, EAS Observe, Play Console vitals, Xcode Organizer |

## 4. Commands you will use

```bash
npx expo start -c                       # clear Metro cache
npx expo start --no-dev --minify        # run JS in production mode locally
npx expo export                         # bundle like a release; catches bundling errors fast
npx expo run:android --variant release  # local release build, Android
npx expo run:ios --configuration Release
eas build --local -p android --profile preview
npx expo prebuild --clean               # regenerate native folders from config (CNG only)
npx expo-doctor
npx expo install --check                # versions that do not match the SDK
npx expo install --fix
npx expo config --type prebuild         # see what config plugins produced
adb logcat '*:E' ReactNative:V ReactNativeJS:V
adb shell am start -W -a android.intent.action.VIEW -d "myapp://path" com.example.app
xcrun simctl openurl booted "myapp://path"
xcrun simctl push booted com.example.app payload.apns
```

## 5. Native logs

- **Android:** `adb logcat` with a device or emulator attached. Look for `FATAL EXCEPTION`, `AndroidRuntime`, `SIGSEGV`, `ANR in`, `OutOfMemoryError`, and `ReactNativeJS` lines. `adb logcat -b crash` shows only crashes.
- **iOS:** Console app, select the device, start streaming, filter by the app's process name. Crash reports are under Xcode, Window, Devices and Simulators, View Device Logs. A memory kill appears as a `JetsamEvent` report, not a crash.
- A JS error that kills a release build shows in the native log as an unhandled JS exception with a minified stack. Symbolicate it with the source map for that exact bundle (see `errors-crashes-observability.md`).

## 6. Reproducing release-only bugs

1. `npx expo start --no-dev --minify` first: it is fast and catches most production JS differences.
2. `npx expo export` to catch bundling errors such as an import that only resolves in dev.
3. A local release build (`npx expo run:* --variant release / --configuration Release`) or `eas build --local` to include native release settings, ProGuard or R8, and Hermes bytecode.
4. Make sure the same env vars are set. `EXPO_PUBLIC_*` values are inlined at bundle time, so a missing one in EAS is a missing one in the app.
5. For OTA bugs, build with the same `runtimeVersion` and channel, then publish to a test branch.

## 7. Bisecting

- **By commit:** `git bisect start; git bisect bad; git bisect good <tag>`, with the reproduction as the test.
- **By dependency:** compare lockfiles between the last good and first bad build. Revert one package at a time.
- **By tree:** comment out providers in the root layout, or render the failing screen alone, until the bug disappears.
- **By platform or mode:** iOS versus Android, dev versus release, old versus new architecture, Hermes versus JSC (where still available), Expo Go versus dev build.
- **By data:** replay the exact API response or persisted state that triggers it; halve it until the bad field is found.

## 8. Making intermittent bugs consistent

| Suspect | How to force it |
| --- | --- |
| Race between requests | Add an artificial delay to one response, or use a proxy to slow the network |
| Unmount during async work | Navigate away immediately after triggering the request |
| Double submission | Tap twice quickly, or call the handler twice in a test |
| Cold start versus warm start | Kill the app before opening the link or notification |
| Background and resume | Background for more than the OS kill threshold; on Android enable "Don't keep activities" in developer options |
| Low memory | Open many screens, load large images, use a low-RAM emulator |
| Slow device | Android emulator with CPU throttling, an old physical device, release build |
| Locale or time zone | Change device settings; set `TZ` in Jest |
| Large font | Set the largest accessibility text size |
| Fresh install versus upgrade | Install the previous store build, create data, then install the new one over it |
| Flaky network | Network Link Conditioner on iOS, emulator network settings on Android, airplane mode mid-request |

## 9. When you cannot reproduce

- Read the crash group's breadcrumbs, device list and OS list for a common factor.
- Check whether it started with one build, one update ID or one OS release.
- Add narrow diagnostics (a guarded breadcrumb with the value that matters, not broad logging) and ship them.
- Ask the user for the one missing fact rather than a long questionnaire.
- Do not mark it fixed on a guess. Mark it "mitigated, unconfirmed" and say what would confirm it.
