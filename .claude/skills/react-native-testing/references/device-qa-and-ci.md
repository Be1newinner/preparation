# Device QA, release builds and CI

## Contents

1. Exploratory QA on a simulator or emulator
2. Test the build users get
3. The platform and condition matrix
4. Updates (OTA) and upgrades
5. CI pipeline for a React Native app

## 1. Exploratory QA on a device

Scripted tests only check what someone thought of. Before a release, or when asked to "QA this build", drive the app like a curious user and write down what breaks. Callstack's `dogfood` skill (built on its `agent-device` CLI) sets out the loop this section follows; Maestro MCP and Maestro Studio can drive a device the same way.

1. **Pick the target**: platform, device, build (dev, preview or release), backend environment, account.
2. **Open the app and capture the first screen** (snapshot or screenshot).
3. **Explore flows** in a time-boxed session with a charter ("sign up as a new user on a small Android phone with slow network"). Act, wait for the screen to settle, then verify the expected result with a read-only check before moving on.
4. **Run an accessibility pass** on the first screen and whenever the screen changes a lot (`agent-device audit` where available, or the platform's accessibility inspector); report those as accessibility findings.
5. **Capture evidence for each issue**: steps, screenshot or recording, device and OS, build number, logs.
6. **Close the session** and shut down any simulator or emulator you booted.

Rules: findings come from what the app does at runtime, not from reading the source. Use stable selectors (ids, labels, roles) and coordinates only as a last resort. Don't install unpinned tool versions without the user's agreement. Write each finding in the bug report format from `testing-qa`.

## 2. Test the build users get

Many mobile bugs exist only in release builds: minified code, Hermes bytecode, stripped dev warnings, different env vars, ProGuard/R8, missing permissions strings.

- Run the JavaScript in production mode locally: `npx expo start --no-dev --minify`.
- Build and run a release variant: `npx expo run:ios --configuration Release`, `npx expo run:android --variant release` (or your EAS `preview` profile).
- Run the critical Maestro or Detox flows against that build before a store submission.
- Check: app starts cold within budget, no red-box-only error paths, crash reporting receives a test event with readable stack traces (source maps uploaded), environment points at production services.

## 3. Platform and condition matrix

Cover each row at least once per release, across the critical flows (split between e2e and exploratory sessions):

| Condition | Why |
| --- | --- |
| iOS and Android, the oldest OS version you support and the newest | API differences, permissions, edge-to-edge on Android |
| Small phone, large phone, tablet if supported | Layout, keyboard covering inputs, safe areas |
| Light and dark mode; large font scale; bold text | Contrast, truncated text, overlapping controls |
| Screen reader (VoiceOver, TalkBack) on the main flow | Labels, focus order, announcements |
| Right-to-left language, long translations | Mirrored layout, clipped text |
| Slow network, offline, flaky network, airplane mode mid-request | Loading, retry and error states |
| Permission denied, then granted in settings | Denial paths and recovery |
| Background and resume, process killed and restored, low memory | State restoration, sessions, timers |
| Notifications and deep links while app is cold, backgrounded and open | Routing and params |
| Time zone and locale changes, device clock set wrong | Dates, money, sorting |
| Fresh install versus upgrade from the previous store version | Migrations of persisted state, onboarding flags |

## 4. Updates and upgrades

- **OTA updates (EAS Update):** test the update on a build with the same runtime version and channel it will ship to. A JS change that needs a new native module must not ship over the air; confirm the runtime version policy catches it. After publishing to a test channel, relaunch twice (download, then apply) and check the new code runs.
- **Upgrades:** install the current store build, create data, then install the new build over it. Persisted state, database schemas and secure storage must survive.
- **Expo SDK or React Native upgrades:** run the full component suite and every e2e flow on both platforms; read the upgrade notes for testing-library and Jest changes (the RNTL v14 async API is one such change).

## 5. CI pipeline

| Stage | When | What |
| --- | --- | --- |
| Lint, type check, unit and component tests | Every push and PR | `jest --ci` with coverage; fast, under a few minutes |
| Platform presets | PRs touching platform code | `jest-expo/ios` and `jest-expo/android` runs |
| Build simulator and emulator artifacts | PRs (or on demand) | iOS simulator `.app`, Android `.apk`, uploaded with stable names |
| E2E smoke | PRs, on the artifacts | The 3 to 10 critical flows on one iOS and one Android target |
| Full e2e and matrix | Nightly and before release | All flows, more devices and OS versions, release build |
| Exploratory QA | Before release | Time-boxed sessions with charters |

Make failures easy to read: JUnit reports, screenshots, videos and device logs as CI artifacts; one flaky-test dashboard or list with owners. Run the same commands in CI as locally.
