# Native modules, builds, OTA updates, Hermes and the New Architecture

The question that decides almost every fix here: **does this change the native binary?** If it touches app config native fields, config plugins, native dependencies or native code, it needs a new build. If it is JS or assets compatible with the installed runtime, it can ship as an OTA update. `npx @expo/fingerprint` tells you whether the native side changed.

## Contents

- Native modules and linking: NB-01 to NB-06
- Config, prebuild and config plugins: NB-07 to NB-12
- Dependencies, Metro and Babel: NB-13 to NB-19
- Release-only bugs: NB-20 to NB-27
- OTA updates (expo-updates, EAS Update): NB-30 to NB-38
- EAS Build failures: NB-40 to NB-47
- Hermes and the JS engine: NB-50 to NB-54
- New Architecture: NB-55 to NB-59
- Upgrades: NB-60 to NB-64

## Native modules and linking

### NB-01 "Cannot find native module 'X'" / "Native module X is null"
- **Cause:** The module is not in Expo Go, the app was not rebuilt after installing it, or the package does not support the platform.
- **Fix:** Use a development build (`npx expo run:*` or `eas build --profile development`), rebuild after native installs, and check the library's platform and Expo support.

### NB-02 "requireNativeComponent: X was not found in the UIManager" / "ViewManager returned null"
- **Cause:** Not rebuilt, autolinking failed, or the library does not support the New Architecture.
- **Fix:** Rebuild, run `pod install` in bare projects, check `npx expo-doctor`, and check New Architecture compatibility (React Native Directory).

### NB-03 Duplicate native packages
- **Symptom:** "Tried to register two views with the same name", "Multiple versions of X were detected", random native crashes.
- **Fix:** `npm ls <pkg>` or `yarn why <pkg>`, then align versions with `npx expo install`, `resolutions` or `overrides`.

### NB-04 Version mismatch between JS and native
- **Symptom:** Crash at startup after an upgrade or OTA update; "Mismatch between JavaScript part and native part".
- **Fix:** Rebuild; align with `npx expo install --fix`; never OTA a JS update that needs newer native code.

### NB-05 Monorepo native dependency not found
- **Fix:** Install native dependencies in the app's own `package.json`, use one version across the workspace, and use the package manager's Expo-supported settings (for example `node-linker=hoisted` for pnpm when needed).

### NB-06 Expo Go versus development build confusion
- **Symptom:** "Works in Expo Go" but not in the dev build, or a feature missing in Expo Go.
- **Fix:** Expo Go supports one SDK version and a fixed set of native modules. Anything custom needs a development build. Test what ships, not Expo Go.

## Config, prebuild and config plugins

### NB-07 Native config change has no effect
- **Cause:** App config changes for native fields (permissions, scheme, plugins, icons, splash, `infoPlist`, `android` keys) need a rebuild; or `ios/` and `android/` are committed so prebuild never ran and the change was not applied.
- **Fix:** Rebuild. If native folders are committed, edit them (or move to CNG) and know that `app.json` native fields are then ignored by EAS Build.

### NB-08 Edits to generated native folders lost
- **Cause:** `npx expo prebuild --clean` or EAS Build regenerates them in CNG projects.
- **Fix:** Put the change in a config plugin.

### NB-09 Config plugin errors
- **Symptom:** Prebuild fails, or the plugin silently does nothing.
- **Fix:** `npx expo config --type prebuild` to inspect the result, check the plugin order (later plugins can overwrite earlier ones), and use the dangerous mods only when necessary.

### NB-10 `app.config.js` reads env vars that are missing in EAS
- **Symptom:** Config differs between local and cloud builds.
- **Fix:** Define env vars in EAS for each environment and print the resolved config during the build.

### NB-11 Bundle identifier or package name changes
- **Symptom:** Push, deep links, Google sign-in or in-app purchases stop working.
- **Fix:** Keep identifiers stable; update all external registrations (APNs, FCM, AASA, assetlinks, OAuth) if they change.

### NB-12 Version and build numbers
- **Symptom:** Store rejects a build with the same build number; OTA updates target the wrong app version.
- **Fix:** Use `autoIncrement` or remote versioning in EAS; understand how `runtimeVersion` is derived.

## Dependencies, Metro and Babel

### NB-13 Incompatible package versions for the SDK
- **Fix:** `npx expo install --check` and `npx expo-doctor`; prefer `npx expo install` over `npm install` for Expo-managed packages.

### NB-14 "Unable to resolve module"
- **Cause:** Typo or case mismatch, a package not installed, stale cache, an import that only exists for one platform, a missing extension in a custom `metro.config.js`, or package `exports` resolution differences.
- **Fix:** Clear the cache, fix the path case, extend `expo/metro-config`, check the package's `exports` field.

### NB-15 Node-only packages in the app
- **Symptom:** "Unable to resolve module crypto/fs/stream", or `Buffer is not defined`.
- **Fix:** Use React Native-compatible alternatives (`expo-crypto`, `expo-file-system`) or polyfills set up at the entry.

### NB-16 Babel config overrides
- **Symptom:** Worklets, expo-router or decorators break.
- **Fix:** Keep `babel-preset-expo`; add plugins in the documented order (the worklets plugin last when added manually).

### NB-17 Metro cache serves old code
- **Fix:** `npx expo start -c`; delete `node_modules/.cache` when needed.

### NB-18 Require cycles
- **Symptom:** Values undefined at import time, warnings.
- **Fix:** Break the cycle; move shared code down.

### NB-19 TypeScript says fine, runtime fails
- **Cause:** `any` from untyped APIs, type assertions on network data, path aliases configured in `tsconfig.json` but not in Babel or Metro.
- **Fix:** Validate runtime data; configure aliases where the bundler reads them (Expo supports `tsconfig` paths when enabled).

## Release-only bugs

### NB-20 Code that only runs in development
- **Detect:** `__DEV__` branches, dev-only polyfills, logic in `console.log` arguments, mock data behind flags.
- **Fix:** Run `npx expo start --no-dev --minify` and remove behaviour differences.

### NB-21 Missing env vars in the build
- **Symptom:** `undefined` API URL in release.
- **Cause:** `EXPO_PUBLIC_*` vars are inlined at bundle time; EAS uses its own environment; `.env` files are not uploaded if gitignored.
- **Fix:** Set vars in the EAS environment for each profile; fail fast at startup if a required var is missing.

### NB-22 ProGuard or R8 strips classes (Android)
- **Symptom:** Release-only native crash with `ClassNotFoundException` or a missing method.
- **Fix:** Add keep rules through `expo-build-properties` or the library's documented rules.

### NB-23 Minification changes names
- **Symptom:** Code that relies on `function.name` or `constructor.name` breaks.
- **Fix:** Do not depend on function names at runtime.

### NB-24 Case-sensitive file system on the build server
- **Fix:** Match import paths exactly; enable case checks locally.

### NB-25 Gitignored files used by the app
- **Symptom:** "None of these files exist" in EAS Build.
- **Fix:** Use file env vars for secrets, `.easignore` for non-secret files, or stop importing them.

### NB-26 Crash before the first render in release
- **Symptom:** App opens and closes, or stays on the splash screen.
- **Fix:** Check the native log for the JS exception, symbolicate it, and look at top-level module code (it runs before any error boundary).

### NB-27 Release build talks to the wrong backend
- **Fix:** Show the environment in a debug menu or about screen; log it in crash reports.

## OTA updates (expo-updates, EAS Update)

### NB-30 Update never arrives
- **Detect:** The build's channel, the channel's branch, and whether the branch has an update for the build's runtime version and platform; `updates.url` and `runtimeVersion` present; `updates.enabled` not false; `expo-updates` installed.
- **Fix:** Fix the mapping (`eas channel:edit`), publish to the right branch, or rebuild with the correct channel and runtime version.

### NB-31 Update downloads but is not applied
- **Cause:** By default, new updates apply on the next cold start, and only if downloaded within the launch wait time.
- **Fix:** Explain that behaviour, or check and reload on purpose with `Updates.checkForUpdateAsync`, `fetchUpdateAsync` and `reloadAsync` at a safe moment.

### NB-32 Runtime version mismatch crash
- **Symptom:** Crash right after an update, "native module not found", or behaviour that needs native code.
- **Cause:** JS that depends on native changes published to an old binary; a manual `runtimeVersion` not bumped.
- **Fix:** Use the fingerprint policy or bump the runtime version for every native change, rebuild, and publish only compatible updates.

### NB-33 Update crashes on launch
- **Behaviour:** expo-updates detects a crash before the first render on an update's first launch and rolls back to an earlier update or the embedded one.
- **Fix:** Find the error, publish a fix, or republish a known good update (`eas update:republish`). Users who already loaded the bad update keep it until a newer one arrives.

### NB-34 Missing env vars in the update
- **Cause:** `eas update` bundles with the environment present at publish time, which may differ from the build's.
- **Fix:** Publish with the matching EAS environment and check the bundled values.

### NB-35 "Failed to load all assets"
- **Cause:** Large assets, poor connectivity, blocked CDNs in some regions.
- **Fix:** Keep updates small, host large media elsewhere, and check the update group's asset list.

### NB-36 Data or storage incompatible across update versions
- **Symptom:** An update changes the shape of persisted data; rollback then crashes.
- **Fix:** Version persisted data with forward- and backward-safe migrations.

### NB-37 Updates in development builds
- **Symptom:** Confusion when an update loads in a dev build, or the dev server overrides it.
- **Fix:** Use the dev client's update preview to test a specific update; test production behaviour in a preview build.

### NB-38 Reporting which code is running
- **Fix:** Tag crash reports with `updateId`, `runtimeVersion` and channel, and upload source maps for each update.

## EAS Build failures

### NB-40 Read the right log
- **Fix:** Open the first failed phase; ignore `[stderr]` prefixes that are warnings; compare with the last successful build.

### NB-41 JS bundling failure
- **Symptom:** `:app:bundleReleaseJsAndAssets FAILED`, "Metro encountered an error".
- **Fix:** Run `npx expo export` locally to see the error quickly.

### NB-42 Gradle daemon disappeared / out of memory
- **Fix:** Find large imports with Expo Atlas, remove huge JSON from the bundle, or use a larger resource class.

### NB-43 CocoaPods failures
- **Fix:** Check iOS deployment target requirements of new pods (set through `expo-build-properties`), clear the pods cache in the build, and update the pod repo when a version is missing.

### NB-44 Credentials and signing
- **Symptom:** Provisioning profile mismatch, missing capabilities (push, associated domains), wrong keystore.
- **Fix:** Let EAS manage credentials or sync capabilities; never lose the Android upload keystore.

### NB-45 Different result locally and on EAS
- **Fix:** Match Node, package manager and lockfile; build from a fresh clone; check `.easignore` and env vars.

### NB-46 Prebuild-time network or script failures
- **Fix:** Check postinstall scripts, private registries and tokens in EAS secrets.

### NB-47 Store rejection for missing privacy info
- **Fix:** Provide the iOS privacy manifest entries required by your dependencies and declare data use accurately.

## Hermes and the JS engine

### NB-50 JS features that differ under Hermes
- **Symptom:** A regex, `Intl` option or newer language feature behaves differently or throws.
- **Fix:** Test in Hermes release builds; use polyfills for missing `Intl` features (Format.JS) where needed.

### NB-51 Hermes stack traces unreadable
- **Fix:** Upload source maps for the Hermes bytecode bundle and symbolicate with the matching map.

### NB-52 Debugging differences
- **Fix:** Use React Native DevTools, which targets Hermes; remote JS debugging in a browser is gone.

### NB-53 `Date` parsing differences
- **Symptom:** `new Date('2026-12-14 10:00')` is invalid on one engine or platform.
- **Fix:** Parse ISO 8601 with a `T` and an offset, or use a date library. See `accessibility-i18n-time.md` DT-02.

### NB-54 Large numbers, BigInt and typed arrays
- **Fix:** Check engine support for the features you rely on.

## New Architecture

### NB-55 Library not compatible
- **Symptom:** Crash or blank component after enabling the New Architecture (now the default and, in recent React Native versions, the only architecture).
- **Fix:** Check the library on React Native Directory, upgrade it, or replace it.

### NB-56 Interop layer gaps
- **Symptom:** Old-architecture native components partly work (events or commands missing).
- **Fix:** Upgrade the library; avoid relying on the interop layer long-term.

### NB-57 Timing changes
- **Symptom:** Layout reads or effects fire in a different order; synchronous layout now possible.
- **Fix:** Use `useLayoutEffect` for measurement, and do not depend on async bridge timing.

### NB-58 `setNativeProps` and `findNodeHandle`
- **Fix:** Replace with state, refs to host components, or Reanimated.

### NB-59 Turbo module codegen errors
- **Fix:** Check spec files and types, rebuild after changes, and keep codegen config in `package.json` correct.

## Upgrades

### NB-60 SDK upgrade breaks things
- **Fix:** Upgrade one SDK version at a time, follow the release notes and changelog, run `npx expo install --fix`, rebuild, then test the critical paths on both platforms.

### NB-61 Deprecated or removed APIs
- **Fix:** Grep for APIs removed in the target version (for example legacy file system APIs, removed listener methods, old `expo-av` usage now split into `expo-audio` and `expo-video`).

### NB-62 Lockfile drift
- **Fix:** Commit the lockfile and review it in upgrades; one package manager per repo.

### NB-63 Patches (`patch-package`) no longer apply
- **Fix:** Re-check each patch after upgrades and remove the ones fixed upstream.

### NB-64 Old store builds still in the wild
- **Fix:** Keep backend compatibility, and use a forced-update check for builds that cannot be supported.
