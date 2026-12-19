# End-to-end tests: Maestro and Detox

## Contents

1. Which journeys get an e2e test
2. Maestro or Detox
3. Maestro: flows that stay green
4. Maestro on EAS Workflows and in other CI
5. Detox essentials
6. Test data, accounts and backends
7. Fighting flakiness

## 1. Which journeys

An e2e test runs the real app binary on a simulator, emulator or device. It is the only level that proves native code, permissions, push, deep link configuration, gestures and the release bundle work together. It is also the slowest and flakiest, so keep the set small:

- Sign up, sign in, sign out, session restore after relaunch.
- The money path: purchase, checkout, subscription, booking.
- The core loop of the app (the thing users open it for).
- Anything that broke in production before.
- Platform-specific flows: permission prompts, notifications opening the right screen, deep links, background and resume.

Everything else belongs in component tests.

## 2. Maestro or Detox

| | Maestro | Detox |
| --- | --- | --- |
| Style | Black box, YAML flows, drives the UI from outside | Gray box, JavaScript tests, synchronises with the app from inside |
| Waiting | Built-in tolerance and automatic waiting; no sleeps needed | Waits until the app is idle (network, timers, bridge, animations) |
| Setup | Install the CLI; works on any build, including Expo dev builds and release builds; no app code changes | Native build configuration and a Detox-instrumented build per platform |
| Expo | First-class: EAS Workflows has a `maestro` job type | Possible with a config plugin and custom build profiles; more work |
| Agents | Maestro MCP ships in the CLI so an agent can drive a live device and write flows | Run through the CLI |
| Pick when | Default for most Expo and RN apps, small teams, quick wins | The team already uses it, or needs JS-level control and idle synchronisation |

Follow the project's existing choice. Don't add a second e2e framework without agreement.

## 3. Maestro flows

```yaml
# .maestro/sign-in.yaml
appId: com.example.app
---
- launchApp:
    clearState: true
- tapOn:
    id: "email-input"          # testID="email-input" in the app
- inputText: ${E2E_EMAIL}
- tapOn:
    id: "password-input"
- inputText: ${E2E_PASSWORD}
- hideKeyboard
- tapOn: "Sign in"
- extendedWaitUntil:
    visible: "Your feed"
    timeout: 15000
- assertNotVisible: "Something went wrong"
```

Rules:

- **Target `testID`** (Maestro maps it to `id`) for controls whose text changes or is translated. Visible text is quick but brittle across copy changes and locales. Give every e2e-touched control a stable, readable `testID`.
- **Start clean.** `launchApp` with `clearState: true` (and `clearKeychain` on iOS when sign-in state is stored there) so flows don't depend on each other.
- **Wait on conditions.** Use `extendedWaitUntil` with `visible`/`notVisible` and a timeout, `waitForAnimationToEnd`, or `scrollUntilVisible`. Never add fixed waits.
- **Compose.** Put sign-in and onboarding in sub-flows called with `runFlow`, and pass secrets with `-e` or environment variables, never committed in the YAML.
- **Assert outcomes**, not just taps: the final screen, the saved value after relaunch, the absence of error banners.
- **Permissions:** grant or deny on launch (`launchApp: permissions: { notifications: deny }`) and test both paths.
- **Expo Go caveat:** `launchApp` with your own `appId` doesn't work inside Expo Go; use `openLink` with the dev URL there. For CI and release checks, test a development or release build instead.
- **iOS nested touchables:** if a tap on a nested element is swallowed, Maestro's React Native guide suggests `accessible={false}` on the outer container and `accessible={true}` on the inner element.
- Run locally with `maestro test .maestro/sign-in.yaml` (or the folder), and `maestro studio` to explore selectors.

## 4. Maestro in CI

**EAS Workflows (Expo):**

1. Add an `e2e-test` build profile in `eas.json` with `withoutCredentials: true`, `ios.simulator: true` and `android.buildType: "apk"`.
2. In `.eas/workflows/e2e-test-android.yml` (and an iOS twin), add a `build` job with `params.platform` and `params.profile: e2e-test`, then a `maestro` job that `needs` it, with `params.build_id: ${{ needs.<build-job>.outputs.build_id }}` and `params.flow_path` listing the flows.
3. Trigger on pull requests (requires the GitHub repo linked to the Expo project) or run by hand with `eas workflow:run .eas/workflows/e2e-test-android.yml`.

**Other CI (GitHub Actions and similar):** build a simulator `.app` and an emulator `.apk` once, upload them as artifacts, and run Maestro (or Maestro Cloud) against them. Callstack's `github-actions` skill describes composite actions that publish these artifacts with stable names so later jobs, or an agent, can download them with `gh run download`.

Keep screenshots, videos and logs from failed runs as artifacts.

## 5. Detox essentials

- Configure per platform in `.detoxrc.js` (app binary paths, build commands, device types). Build once with `detox build -c <config>`, test with `detox test -c <config>`.
- Select with `element(by.id('email-input'))` (testID), act with `.tap()`, `.typeText()`, `.scroll()`, assert with `expect(element(...)).toBeVisible()`.
- Detox waits for the app to be idle, so sleeps are almost never needed. When the app never goes idle (a looping animation, a polling timer, a websocket), the test hangs: find the busy resource with `--loglevel trace`, then disable the loop in test builds or add its URL to Detox's URL blacklist (`device.setURLBlacklist`) rather than turning synchronisation off globally.
- Use `waitFor(element(...)).toBeVisible().withTimeout(10000)` only for things that happen outside the app's idle tracking.
- `device.launchApp({ newInstance: true, delete: true, permissions: { notifications: 'YES' } })` gives a clean start with chosen permissions; `device.openURL({ url })` tests deep links; `device.sendToHome()` and `device.launchApp({ newInstance: false })` test background and resume.

## 6. Test data and backends

- Use dedicated test accounts and a test or staging backend; never production data.
- Create the data a flow needs through an API or seed script before the flow, with unique names per run, and clean it up after. Flows that depend on what a previous flow left behind fail in random order.
- For flows that must be fully deterministic, point the build at a mock server (MSW's React Native integration or a local stub server) via a build-time env var. Keep at least one flow against the real staging backend so contracts are exercised.
- Never hardcode secrets in flow files or the app; pass them from CI secrets.

## 7. Flakiness

Detox's docs put the cost plainly: a suite of 100 tests that each flake 0.5% of the time fails without a real bug about 40% of the time. Treat every flake as a bug.

- Re-run a suspect flow about 20 times locally without code changes; anything under about 95% passes is flaky.
- Common causes: fixed waits, text selectors on changing copy, shared accounts and data, animations still running, keyboards covering buttons, network to real third parties, simulator state from earlier runs, slow CI machines.
- Fixes: condition waits, `testID` selectors, fresh state and unique data per run, `hideKeyboard`, mocking third-party services, pinning simulator and emulator images.
- Retries hide flakes. If CI retries, report retried passes as flaky and track them; quarantine a flaky flow to a non-blocking nightly run with an owner and an issue, and fix or delete it.
