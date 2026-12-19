# Review checklist: React Native and Expo tests

Use for a PR review of tests or an audit of an app's suite. Report findings with file, line, why it matters and the fix.

## Coverage of risk

- [ ] Changed behaviour has a test that would fail without the change; each bug fix has a regression test.
- [ ] Sign-in, session restore, payments and the core loop have at least one e2e flow on each platform.
- [ ] Screens test loading, empty, error and offline states, not only success.
- [ ] Platform-specific code is tested with platform presets or per-platform e2e.
- [ ] Deep links, notification routing and auth-gated routes are tested (router test plus one e2e).
- [ ] Persisted state (AsyncStorage, MMKV, SecureStore) is tested for restore and for older or corrupt shapes.

## Test quality

- [ ] RNTL version respected: in v14, `render`, `fireEvent`, `act`, `renderHook`, `rerender` and `unmount` are awaited; no removed APIs.
- [ ] Queries go through `screen`; `getByRole` with a name first; `getByTestId` only where nothing accessible fits.
- [ ] `userEvent` for presses and typing; `fireEvent` only for events `userEvent` lacks.
- [ ] `findBy*` for async results; no side effects or multiple assertions in `waitFor`; no empty `waitFor`.
- [ ] No `act()` wrappers around RNTL calls, no manual `cleanup()`, no `act()` warnings in the output.
- [ ] RNTL matchers instead of reading `props`.
- [ ] Only native modules and the network are mocked; no mocks of the project's own hooks, components or stores in screen tests.
- [ ] Fresh `QueryClient`, store and fakes per test; nothing shared at module level.
- [ ] No fixed sleeps in Jest, Maestro or Detox; time frozen where output depends on dates.
- [ ] Snapshots, if any, are small and reviewed; no whole-screen snapshots.
- [ ] No test files inside Expo Router's `app/`.

## E2E

- [ ] Flows use `testID`/`id` selectors for controls with changing or translated text.
- [ ] Each flow starts from clean state and creates its own data; no order dependence.
- [ ] No secrets in flow files; credentials come from CI secrets.
- [ ] Flows run against a development or release build, not only Expo Go; release-specific bugs checked on a release build.
- [ ] Failure artifacts (screenshots, video, logs) are kept in CI.
- [ ] Retried passes are reported as flaky and tracked.

## Quick grep checks

```bash
# focused or skipped tests
grep -rnE "\b(it|test|describe)\.(only|skip)\(|\bx(it|describe)\(" --include=*.test.* --include=*-test.* .
# act() around RNTL calls, manual cleanup, UNSAFE_root
grep -rnE "act\(\s*(async\s*)?\(\)\s*=>\s*\{?\s*(await\s+)?(render|fireEvent|user\.)|cleanup\(\)|UNSAFE_root" --include=*.tsx --include=*.ts .
# waitFor + getBy (should be findBy)
grep -rnE "waitFor\(\(\)\s*=>\s*(expect\()?screen\.getBy" --include=*.tsx .
# destructured queries from render
grep -rnE "const \{[^}]*getBy[^}]*\} = (await )?render\(" --include=*.tsx .
# mocks of the project's own modules (review each)
grep -rnE "jest\.mock\(['\"](@/|\.\.?/)" --include=*.tsx --include=*.ts .
# fixed waits in e2e
grep -rnE "^\s*-\s*wait(ForAnimationToEnd)?:\s*[0-9]+|sleep\(|setTimeout\(" .maestro e2e 2>/dev/null
# test files inside the Expo Router app directory
find app src/app -name "*test*" 2>/dev/null
```
