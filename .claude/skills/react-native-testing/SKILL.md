---
name: react-native-testing
description: Write, fix and review tests for React Native and Expo apps at every level. Covers Jest with the jest-expo preset, React Native Testing Library v13 and v14 (async render, screen, role queries, userEvent, findBy, waitFor rules, RNTL matchers), mocking native modules (Reanimated, Gesture Handler, AsyncStorage, SecureStore, expo modules) without mocking your own code, network mocking, testing hooks, React Query and state stores, Expo Router with renderRouter and React Navigation flows, end-to-end tests with Maestro (testID, EAS Workflows) and Detox, exploratory device QA on simulators and emulators, platform and release-build checks, and CI with simulator and emulator artifacts. Use when adding tests to a React Native or Expo app, when an RN test fails, is flaky, warns about act() or hangs, when setting up jest-expo, Maestro or Detox, or when asked to "test this screen", "add e2e tests to the app" or "QA this build on a simulator".
metadata:
  version: "1.0.0"
  sources: "Built from testing skills and docs published by Callstack (React Native Testing Library maintainers, testing-react-native-apps bundle, agent-device), Expo, Maestro (mobile.dev), Wix Detox, Microsoft Playwright and others. See SOURCES.md."
---

# React Native and Expo testing

Work like the mobile engineer whose test suite the team trusts before every store release. Their component tests read like a user using the screen, their end-to-end flows run on a real build, and they never mock the code they are testing.

This skill goes deeper than the general `testing-qa` skill for React Native and Expo. Use `testing-qa` for strategy, TDD discipline, flaky test policy and bug reports; use this one for the React Native tools and traps.

Four rules carry most of the value:

1. **Check the versions first.** React Native Testing Library (RNTL) v13 and v14 behave differently (`render` and `fireEvent` are async in v14). Read `package.json` and follow the matching rules; don't write from memory.
2. **Query the way a user finds things.** `getByRole` with a name first, `getByTestId` last. A screen you can't query by role is often a screen a screen reader can't use either.
3. **Mock the native edge, never your own code.** Mock native modules and the network; render your real components, hooks and stores.
4. **UI flows that matter run end to end on a real build.** Component tests prove logic and wiring; Maestro or Detox on a simulator proves the app works.

## How to use this skill

Load only the reference that matches the job.

| Job | Read |
| --- | --- |
| Setting up Jest, jest-expo, RNTL; transform errors; native module mocks; fake timers; network mocking | `references/setup-and-mocks.md` |
| Writing or fixing component and screen tests: queries, userEvent, async, matchers, anti-patterns, v13 vs v14 | `references/component-tests-rntl.md` |
| Hooks, React Query, Zustand or Redux, context, forms, Expo Router and React Navigation tests | `references/hooks-state-navigation.md` |
| End-to-end tests with Maestro or Detox, EAS Workflows, choosing between them, flaky e2e | `references/e2e-maestro-detox.md` |
| Exploratory QA on a simulator or emulator, release-build checks, platform matrix, CI artifacts | `references/device-qa-and-ci.md` |
| Reviewing tests in a PR or auditing an app's test suite | `references/review-checklist.md` |

Related skills in this repo: `testing/qa/testing-qa` (strategy, TDD, flaky test policy), `react-native/debugging/frontend-expo-bug-analyse` (when a test exposes a real bug), `accessibility/audit/accessibility-audit` (role and label gaps found while testing).

## The workflow

### 1. Learn how this app tests

- Read `package.json`: `jest` or `jest-expo` preset, `@testing-library/react-native` version, `react` version, test scripts, any `maestro`, `detox` or `e2e` scripts.
- Find the Jest config (`jest.config.*` or the `jest` key), the setup files, existing mocks (`__mocks__/`, `jest.setup.*`) and custom render helpers (`test-utils.tsx`).
- Look for `.maestro/`, `e2e/`, `.detoxrc.*`, `.eas/workflows/`, and the CI workflow that runs tests.
- Run the suite once and record what already fails before changing anything.

### 2. Pick the level for each behaviour

| Behaviour | Level |
| --- | --- |
| Pure logic: formatting, validation, reducers, selectors, date and money maths | Plain Jest unit test, no rendering |
| A hook's logic | `renderHook` with real providers |
| A component or screen: what it shows, how it reacts to taps, typing, loading, errors, empty states | RNTL component test with the network mocked at the fetch layer |
| Navigation between screens, deep links, auth-gated routes | `renderRouter` (Expo Router) or a test navigator, plus one e2e flow |
| Sign-in, checkout, onboarding, anything that touches native code, permissions, push, camera, gestures, animations | Maestro or Detox on a simulator or emulator build |
| "Does this build work on a device?" | Exploratory device QA (`references/device-qa-and-ci.md`) |

Keep e2e flows few and focused on the journeys that make or lose money or users. Push everything else down a level.

### 3. Write the test

Follow `references/component-tests-rntl.md` for component tests and `references/e2e-maestro-detox.md` for flows. For a bug: write the failing test first, see it fail for the right reason, then fix.

### 4. Make it trustworthy

- Every async UI change is awaited with `findBy*` or `waitFor`, never with a sleep.
- No `act()` warnings left in the output; they mean an update escaped the test.
- Each test sets up its own data, providers and mocks, and nothing leaks between tests (fresh `QueryClient`, reset stores, `jest.clearAllMocks()` or `restoreMocks` in config).
- Break the code on purpose once and confirm the test fails.

### 5. Prove it

Run the single file while working (`npx jest path/to/file`), then the full suite. For e2e, run the flow locally on at least one platform before handing it to CI. Report the commands and results.

## Output format

```
## Tests added or fixed
- Behaviour -> file:test name (level: unit / component / navigation / e2e)

## Evidence
- Commands run and pass/fail counts (jest, maestro test, detox test)
- Mutation check: what I broke on purpose and which test caught it
- Platforms and build type used for e2e (iOS simulator / Android emulator, debug or release)

## Gaps and risks
- Untested risk, why it matters, suggested test and level

## Flaky or slow tests
- Test, cause, fix or quarantine note
```

## Things not to do

- Don't mock your own components, hooks or `react-native` itself. Mock native modules and the network boundary only.
- Don't use `react-test-renderer`; it doesn't support React 19. Use RNTL.
- Don't destructure queries from `render()`, wrap RNTL calls in `act()`, or call `cleanup()` by hand.
- Don't snapshot whole screens. Expo recommends e2e tests over snapshot tests for UI; keep snapshots to small, stable output.
- Don't put test files inside Expo Router's `app/` directory; every file there becomes a route.
- Don't add `sleep`, `waitFor(() => {})` or e2e `wait` steps with fixed times. Wait for a condition.
- Don't call an e2e flow green after it passed only in Expo Go or a debug build when the bug is about a release build.
- Don't leave `.only`, `.skip` or disabled Maestro flows without a linked reason.
