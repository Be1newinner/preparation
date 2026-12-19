# Setup, configuration and mocks

## Contents

1. Install and configure Jest for Expo and bare React Native
2. Where tests live
3. Mocking native modules (and what not to mock)
4. Mocking the network
5. Timers, dates and randomness
6. Common setup errors and their fixes

## 1. Install and configure

**Expo projects.** Use the `jest-expo` preset. It mocks the native side of the Expo SDK and sets up most of the configuration.

```bash
npx expo install jest-expo jest @types/jest --dev
npx expo install @testing-library/react-native --dev
```

```json
// package.json
{
  "scripts": { "test": "jest --watchAll" },
  "jest": { "preset": "jest-expo" }
}
```

- To run the same tests per platform, use the platform presets: `jest-expo/ios`, `jest-expo/android`, `jest-expo/web`, or `jest-expo/universal` to run all of them. Use this when code branches on `Platform.OS` or uses `.ios.tsx` and `.android.tsx` files.
- In CI, run `jest` without `--watchAll` (or with `--ci`).

**Bare React Native (CLI) projects.** Use the `react-native` Jest preset that ships with React Native, plus RNTL.

**React Native Testing Library versions.** Check `@testing-library/react-native` in `package.json`:

| RNTL | React | What changes |
| --- | --- | --- |
| v13 | React 18 and later | `render`, `fireEvent` are synchronous; built on `react-test-renderer` |
| v14 | React 19 and later | `render`, `fireEvent`, `rerender`, `unmount`, `renderHook` and `act` are async and must be awaited; `renderAsync`, `fireEventAsync`, `UNSAFE_root`, `update()` and the `concurrentRoot` option are gone |

`react-test-renderer` is deprecated and does not support React 19. If a project still uses it directly, move those tests to RNTL. `expo-router/testing-library` needs RNTL v14 or newer.

**Transforming node_modules.** Many React Native libraries ship untranspiled code. If Jest fails with `SyntaxError: Cannot use import statement outside a module` inside `node_modules`, add the package to `transformIgnorePatterns`. A common starting point for Expo apps:

```js
// jest.config.js
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg)',
  ],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  clearMocks: true,
};
```

Use `setupFilesAfterEnv` for files that register mocks and matchers; Jest prints a validation warning for misspelled keys, so read it. Extend the pattern with each library that fails to parse rather than disabling the ignore list.

**Path aliases.** If the app imports `@/components/...`, Jest needs the same alias in `moduleNameMapper` (or the Babel module resolver must run in Jest). A `Cannot find module '@/...'` error means they disagree.

## 2. Where tests live

- With Expo Router, never put tests inside `app/` (or `src/app/`). Every file there is a route or a layout. Use a `__tests__/` folder at the root or next to the code (`src/components/__tests__/`).
- `jest-expo` also matches files named `*-test.ts(x)` as well as `*.test.ts(x)`; follow whichever the project uses.
- Keep a `test-utils.tsx` with the custom render that wraps the app's providers (see `component-tests-rntl.md`).

## 3. Mocking native modules

Jest runs JavaScript only; there is no iOS or Android underneath. Any library that calls native code needs a mock, and most popular libraries ship one. Put these in `jest.setup.ts` so every test gets them.

| Library | Typical setup (check the library's testing docs for your version) |
| --- | --- |
| Expo SDK modules | `jest-expo` mocks the native part already; override one only when a test needs a specific return value |
| `react-native-reanimated` | The library ships a Jest mock and setup helper; follow its "Testing with Jest" page for your major version (v3 and v4 differ) |
| `react-native-gesture-handler` | `import 'react-native-gesture-handler/jestSetup';` |
| `@react-native-async-storage/async-storage` | `jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));` |
| `react-native-safe-area-context` | The library ships a Jest mock; or wrap renders in `SafeAreaProvider` with `initialMetrics` |
| `expo-secure-store`, keychain libraries | Replace with a small in-memory fake (a `Map`) so reads return what tests wrote |
| Analytics, crash reporting, push SDKs | A no-op mock; assert calls only when sending the event is the behaviour under test |

Rules:

- **Mock the boundary, not your code.** Mocking `useAuth`, your API client's internals or your own components makes the test prove the mock. Render the real thing with a real provider and control the edges (network, storage, native modules).
- **Prefer fakes to call-count mocks.** A fake SecureStore that stores values lets you test "token survives restart". A mock that counts `setItemAsync` calls only tests that you called it.
- **Reset between tests.** Set `clearMocks` or `restoreMocks` in config, reset in-memory fakes in `beforeEach`, and never rely on state left by an earlier test.
- **Don't mock `react-native` wholesale.** If one API needs control (for example `Platform.OS` or `Linking.openURL`), use `jest.spyOn` or the platform presets.

## 4. Mocking the network

Mock HTTP at the transport so your real API client, parsing and error handling run.

- **MSW** (Mock Service Worker) intercepts requests in Jest with `setupServer` from `msw/node`. Define default happy-path handlers, start the server in `beforeAll`, reset handlers in `afterEach`, close in `afterAll`, and override per test with `server.use(...)` for errors, empty lists and slow responses. Set `onUnhandledRequest: 'error'` so a forgotten request fails loudly.
- If `fetch` is missing or replaced in the React Native Jest environment, follow MSW's React Native notes for the polyfill rather than mocking your client.
- Fallback: if MSW can't run, mock only the lowest transport function (your `fetch` wrapper), never the hooks or screens that use it.
- Test every state the screen can be in: loading, success, empty, error (4xx and 5xx), offline or timeout, and retry. Most mobile bugs live in the non-happy states.

## 5. Timers, dates and randomness

- `userEvent` press and long press involve real durations; Callstack recommends `jest.useFakeTimers()` with `userEvent`. RNTL's `waitFor` works with Jest fake timers.
- Freeze "now" with `jest.useFakeTimers({ now: new Date('2026-03-01T10:00:00Z') })` or `jest.setSystemTime(...)` when output depends on the date. Set `TZ=UTC` (or the zone you are testing) in the test script so results don't depend on the machine.
- Seed or inject random and id generators so snapshots and assertions are stable.
- Restore real timers in `afterEach` if only some tests use fake ones.

## 6. Common setup errors

| Error | Usual cause | Fix |
| --- | --- | --- |
| `SyntaxError: Cannot use import statement outside a module` in `node_modules` | Untranspiled library | Add it to `transformIgnorePatterns` |
| `TurboModuleRegistry.getEnforcing(...): 'X' could not be found` or `NativeModule ... is null` | A native module with no mock | Add the library's Jest mock or a fake in `jest.setup.ts` |
| `An update to X inside a test was not wrapped in act(...)` | An async state update finished after the test stopped waiting | Await the UI result with `findBy*`; in v14 await `render` and `fireEvent`; don't add `act()` around RNTL calls |
| `Unable to find an element with role "button"` when one is visible | The element isn't an accessibility element (plain `View` with `onPress`) or has no accessible name | Use `Pressable` or `accessible`, give it a label; that also fixes it for screen readers |
| `Jest did not exit one second after the test run has completed` | Open handles: real timers, intervals, a server, a socket | Use fake timers, close MSW in `afterAll`, clear intervals on unmount; run with `--detectOpenHandles` to find it |
| Tests pass alone, fail together | Shared state: a module-level store, a `QueryClient` reused across tests, mocks not reset | Create fresh state per test; see `hooks-state-navigation.md` |
| `Cannot find module '@/...'` | Alias not mapped in Jest | Add `moduleNameMapper` |
| A route appears that nobody created | A test file inside Expo Router's `app/` | Move it to `__tests__/` |
