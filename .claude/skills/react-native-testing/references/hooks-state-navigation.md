# Hooks, state, forms and navigation

## Contents

1. Testing hooks
2. React Query (TanStack Query)
3. Zustand, Redux and context
4. Forms
5. Expo Router
6. React Navigation
7. Deep links and auth-gated routes

## 1. Hooks

Test a hook through a component when the hook only exists to serve that component. Test it alone with `renderHook` when it is shared or has rules of its own (a debounce, a retry policy, a permission flow).

```tsx
import { renderHook, act } from '@testing-library/react-native';

test('counter never goes below zero', async () => {
  const { result } = await renderHook(() => useCounter(0)); // drop `await` on RNTL v13
  await act(() => result.current.decrement());               // v13: act(() => ...)
  expect(result.current.count).toBe(0);
});
```

- Pass the same providers the app uses through `wrapper`.
- Assert on what the hook returns and the effects a caller can see, not on internal `useState` calls.
- For hooks that subscribe to `AppState`, `Keyboard`, `Dimensions` or `NetInfo`, emit the event through the library's mock or `fireEvent` on the subscribed component and assert the new value; unsubscribe is tested by unmounting and checking no warning or leak.

## 2. React Query

- Build a new `QueryClient` for every test, with retries off so error states appear at once:

```ts
export const makeQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
```

- Mock HTTP with MSW, not `useQuery`. Then caching, refetch, error mapping and loading states all run for real.
- Test: first load, cache hit on remount, refetch after a mutation (invalidate), optimistic update and its rollback on error, and pagination with `fetchNextPage`.
- A test that passes alone and fails in the suite usually shares a client or cache.

## 3. Zustand, Redux and context

- **Redux Toolkit:** create a real store per test (`setupStore(preloadedState)`) and render with it. Assert the UI, or dispatch and read selectors for pure reducer logic. Don't mock `useSelector`.
- **Zustand:** stores are module singletons, so state leaks between tests. Reset each store in `afterEach` (the Zustand docs show a `__mocks__/zustand.ts` that records initial states and resets them), or export a factory and create the store per test.
- **Context:** render the real provider with test values through the custom render's options; don't mock `useContext`.
- **Persisted state** (AsyncStorage, MMKV, SecureStore): use the in-memory fake, write a value, re-render the app or re-create the store, and check it was restored. Also test a corrupt or older stored shape; migrations of persisted state break apps on update.

## 4. Forms

- Type with `userEvent.type`, submit with a press on the real button, and assert on visible errors, disabled states and the request body MSW received.
- Cover: required fields, format errors, server-side errors mapped back to fields, double submit, keyboard "next" and "done" behaviour (`onSubmitEditing`), and that input survives an error.
- For libraries like React Hook Form, validation runs asynchronously; wait for the error with `findByText` or `findByRole('alert')`.

## 5. Expo Router

`expo-router/testing-library` (needs RNTL v14 or newer) renders an in-memory router so you can test routing without real files.

```tsx
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';

test('signed-out users are sent to sign in', async () => {
  await renderRouter(
    {
      _layout: RootLayoutWithAuthGuard,
      index: HomeScreen,
      'sign-in': SignInScreen,
    },
    { initialUrl: '/' },
  );
  expect(screen).toHavePathname('/sign-in');
});

test('opening a product pushes its page', async () => {
  await renderRouter(['index', 'products/[id]']);
  await testRouter.push('/products/42');
  expect(screen).toHaveSegments(['products', '[id]']);
});
```

- The first argument is an inline file map (keys are paths without `./` and without extensions), an array of route names (null components), a fixture directory, or `{ appDir, overrides }`.
- `initialUrl` simulates a deep link or cold start on a given route.
- Await `testRouter.navigate`, `push`, `replace`, `back`, `setParams` and `dismissAll` before asserting; `canGoBack()` is synchronous.
- Matchers: `toHavePathname`, `toHavePathnameWithParams`, `toHaveSegments`, `toHaveSearchParams`, `toHaveRouterState`.
- Keep test files out of `app/`.

## 6. React Navigation

- Render the real navigator inside a `NavigationContainer` with the screens under test; press the real buttons; assert the new screen's content.
- Mock `useNavigation` only in a leaf component test where navigating is the single behaviour, and then assert the call with its params.
- Test params that are missing or of the wrong type; screens opened from a deep link or notification often get them.
- Test the back behaviour you rely on (Android hardware back, header back, gesture) at least once end to end, because Jest can't press the hardware button.

## 7. Deep links and auth-gated routes

- For each deep link the app supports: valid link opens the right screen; link with bad or missing params shows a safe fallback; link to a protected screen while signed out goes to sign in and then on to the target after sign in.
- Also cover the same in one e2e flow (`maestro`'s `openLink` or Detox's `device.openURL`), because the native linking configuration (scheme, associated domains, intent filters) is outside Jest.
