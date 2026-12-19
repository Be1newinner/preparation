# Sources and credits

`react-native-testing` merges the testing skills and guides below, ranked by how much they shaped it. All text is written fresh in our own words; no source file was copied. Code examples are our own, written against the documented APIs.

Read on 15 December 2026 from the published repositories and pages. "How read" says whether the full source or only a listing was available.

## Ranked sources

| # | Source | Publisher | Link | License | How read |
| --- | --- | --- | --- | --- | --- |
| 1 | `react-native-testing` skill (SKILL.md and `references/anti-patterns.md`, `api-reference-v14.md`) | Callstack, maintainers of React Native Testing Library | [github.com/callstack/react-native-testing-library](https://github.com/callstack/react-native-testing-library) (`skills/react-native-testing`) | MIT | Full text |
| 2 | Testing React Native Apps bundle: `github-actions`, `agent-device`, `dogfood` | Callstack Incubator | [github.com/callstackincubator/agent-skills](https://github.com/callstackincubator/agent-skills), [github.com/callstackincubator/agent-device](https://github.com/callstackincubator/agent-device) | MIT | Full SKILL.md files |
| 3 | Unit testing with Jest; Expo Router testing library | Expo | [docs.expo.dev/develop/unit-testing](https://docs.expo.dev/develop/unit-testing/), [docs.expo.dev/router/reference/testing](https://docs.expo.dev/router/reference/testing/) | Expo documentation (MIT repository); ideas and API names | Full pages (docs source in expo/expo) |
| 4 | E2E tests on EAS Workflows with Maestro | Expo | [docs.expo.dev/eas/workflows/examples/e2e-tests](https://docs.expo.dev/eas/workflows/examples/e2e-tests/) | Expo documentation; ideas only | Full page |
| 5 | Maestro README, React Native guide, flakiness checklist | Maestro (mobile.dev) | [github.com/mobile-dev-inc/maestro](https://github.com/mobile-dev-inc/maestro), [docs.maestro.dev React Native](https://docs.maestro.dev/get-started/supported-platform/react-native), [maestro.dev flakiness checklist](https://maestro.dev/insights/checklist-reducing-test-flakiness) | Apache-2.0 (repo); docs ideas only | Full pages |
| 6 | Dealing with flakiness in tests | Wix, Detox | [github.com/wix/Detox docs/troubleshooting/flakiness.md](https://github.com/wix/Detox/blob/master/docs/troubleshooting/flakiness.md) | MIT | Full page |
| 7 | Guiding principles and query priority | Testing Library | [testing-library.com/docs/guiding-principles](https://testing-library.com/docs/guiding-principles) | MIT | Already used by `testing-qa`; re-checked |
| 8 | `e2e-testing-patterns` | Seth Hobson, wshobson/agents | [github.com/wshobson/agents](https://github.com/wshobson/agents) | MIT | Full SKILL.md |
| 9 | `test-driven-development` (watch it fail first) | obra/superpowers | [github.com/obra/superpowers](https://github.com/obra/superpowers) | MIT | Full SKILL.md |

## What came from each

1. **Callstack, react-native-testing:** check the RNTL version and follow version-specific rules; the v13 versus v14 async differences and removed APIs; query priority and variants; `userEvent` over `fireEvent`; the waitFor rules (action outside, one assertion, no empty callback); no `act()` around RNTL calls and no manual `cleanup()`; ARIA props over legacy accessibility props; RNTL matchers over props; fake timers with `userEvent`; custom render with a wrapper; and the warning that remembered RNTL patterns may be outdated.
2. **Callstack Incubator, testing bundle:** building simulator and emulator artifacts in CI with stable names for later download; the exploratory QA loop (open, capture, explore, evidence per issue, close), accessibility audit on each new screen, findings from runtime behaviour not source reads, and not installing unpinned tool versions autonomously.
3. **Expo, unit testing and router testing:** the `jest-expo` preset and platform presets; `react-test-renderer` deprecation for React 19; keeping tests out of `app/`; e2e over snapshot tests for UI; coverage config; `renderRouter` input forms, `initialUrl`, awaited `testRouter` helpers and the router matchers; RNTL v14 requirement.
4. **Expo, EAS Workflows e2e:** the `e2e-test` build profile (`withoutCredentials`, iOS simulator, Android APK) and the `build` plus `maestro` jobs wired with `needs` and `build_id`.
5. **Maestro:** `testID` mapping to `id` and why text selectors are brittle; the Expo Go `openLink` caveat; the iOS nested-touchable workaround; built-in waiting; Maestro MCP for agents; the flakiness checklist (20-run rule, 95% pass threshold, limited retries labelled flaky, nightly quarantine, artifacts on failure).
6. **Detox:** the arithmetic of suite-level flakiness; idle synchronisation; trace logging to find what keeps the app busy.
7. **Testing Library:** tests that resemble use give confidence; role and label queries first.
8. **wshobson e2e-testing-patterns:** what belongs in e2e and what doesn't; independent tests with their own data and clean-up.
9. **obra/superpowers:** a test is only trusted after you have seen it fail for the right reason.

## Where the sources disagreed

- **testID or text.** Testing Library and RNTL put `getByTestId` last for component tests; Maestro recommends `testID` for e2e because copy and locale change. This skill follows both: roles and labels in component tests, stable `testID`s in e2e flows.
- **Maestro or Detox.** Expo's docs and workflows centre on Maestro; Detox is mature and synchronises from inside the app. This skill defaults to Maestro for Expo apps and follows the project's existing choice.
- **Snapshots.** Jest and Expo's guide show snapshot tests; Expo itself recommends e2e for UI. This skill allows only small, reviewed snapshots.
