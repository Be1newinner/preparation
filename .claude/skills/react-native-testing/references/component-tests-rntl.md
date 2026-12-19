# Component and screen tests with React Native Testing Library

## Contents

1. Version check (v13 or v14)
2. Anatomy of a good test
3. Queries: which one, which variant
4. Interactions: userEvent first
5. Async: findBy and waitFor rules
6. Matchers
7. Custom render with providers
8. What to test on every screen
9. Anti-patterns and their fixes

## 1. Version check

Your memory of RNTL may be out of date; the maintainers' own skill says to trust the installed version and the project's code over remembered patterns.

| Call | v13 | v14 |
| --- | --- | --- |
| `render(<X />)` | sync | `await render(<X />)` |
| `fireEvent.press(el)` | sync | `await fireEvent.press(el)` |
| `screen.rerender`, `unmount`, `renderHook`, `act` | sync | await them |
| `userEvent` calls | always async | always async |
| Root access | `UNSAFE_root` (avoid) | `screen.root`, `screen.container` |

A missing `await` in v14 is a classic source of tests that pass while asserting before the update landed, and of intermittent failures.

## 2. Anatomy of a good test

```tsx
import { render, screen, userEvent } from '@testing-library/react-native';
import { server, http, HttpResponse } from '../test/msw';
import { renderWithProviders } from '../test/test-utils';
import { SignInScreen } from '@/screens/sign-in';

jest.useFakeTimers();

test('shows an error and keeps the email when the password is wrong', async () => {
  server.use(
    http.post('*/session', () => HttpResponse.json({ code: 'bad_credentials' }, { status: 401 })),
  );
  const user = userEvent.setup();
  await renderWithProviders(<SignInScreen />); // drop `await` on RNTL v13

  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'ana@example.com');
  await user.type(screen.getByLabelText('Password'), 'wrong');
  await user.press(screen.getByRole('button', { name: 'Sign in' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('That password is not right');
  expect(screen.getByRole('textbox', { name: 'Email' })).toHaveDisplayValue('ana@example.com');
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
});
```

What makes it good: the name states the rule; one behaviour; the network is mocked at HTTP, so the real API client and error mapping run; the user's actions are real presses and typing; assertions are about what the user sees.

## 3. Queries

**Priority** (from the RNTL maintainers and Testing Library's guiding principles): `getByRole` (with `{ name }`) > `getByLabelText` > `getByPlaceholderText` > `getByText` > `getByDisplayValue` > `getByTestId` (last resort, for things with no accessible text such as a map or a chart).

**Variants:**

| Variant | Use when | If not found |
| --- | --- | --- |
| `getBy*` / `getAllBy*` | The element must be there now | Throws |
| `queryBy*` / `queryAllBy*` | Asserting it is *not* there, or counting | Returns `null` / `[]` |
| `findBy*` / `findAllBy*` | It will appear after something async | Rejects after the timeout |

**Making role queries work.** `Text`, `TextInput` and `Switch` are accessibility elements by default; a `View` is not unless `accessible` is set, and `Pressable` or the touchables are. Give interactive elements `role` and `aria-label` (preferred over the legacy `accessibilityRole` and `accessibilityLabel` props). Common roles: `button`, `link`, `header`/`heading`, `textbox`/`searchbox`, `switch`, `checkbox`, `radio`, `tab`, `tablist`, `alert`, `img`, `progressbar`, `slider`, `menu`, `menuitem`. Role options: `name`, `disabled`, `selected`, `checked`, `busy`, `expanded`, `value`.

**Always query through `screen`**, not destructured `render()` results. It reads better and survives refactors.

## 4. Interactions

Prefer `userEvent`; it runs the whole event sequence a real touch or keyboard would (press in, press out, focus, key press, change text, blur), so bugs in `onPressIn`, `onBlur` or `maxLength` handling show up.

```tsx
const user = userEvent.setup();
await user.press(el);
await user.longPress(el, { duration: 800 });
await user.type(input, 'Hello');
await user.clear(input);
await user.paste(input, 'pasted');
await user.scrollTo(scrollView, { y: 400 });
```

Use `fireEvent` only for events `userEvent` doesn't cover (custom events, `onLayout`, `onEndReached`, `onRefresh`). Remember it's async in v14.

`userEvent` presses respect `disabled` and `pointerEvents`; `fireEvent.press` does not. That difference catches real bugs: a disabled Submit button that still submits.

## 5. Async rules

1. Use `findBy*` for elements that appear later. Don't write `waitFor(() => getBy...)`.
2. Do the action first, then wait. Never put a press or type inside `waitFor`; it runs again on every retry.
3. One assertion per `waitFor`; put the rest after it.
4. Never pass an empty callback to `waitFor`.
5. To wait for something to disappear: `await waitForElementToBeRemoved(() => screen.getByText('Loading'))` or `await waitFor(() => expect(screen.queryByText('Loading')).not.toBeOnTheScreen())`.
6. Don't wrap `render`, `fireEvent` or `userEvent` in `act()`; they already do it. An `act()` warning means something async finished after the test stopped waiting: wait for its visible result.

## 6. Matchers

Built into RNTL (no separate package): `toBeOnTheScreen`, `toBeVisible`, `toBeEnabled` / `toBeDisabled`, `toBeChecked` / `toBePartiallyChecked`, `toBeSelected`, `toBeExpanded` / `toBeCollapsed`, `toBeBusy`, `toHaveTextContent`, `toHaveDisplayValue`, `toHaveAccessibleName`, `toHaveAccessibilityValue`, `toHaveStyle`, `toContainElement`, `toBeEmptyElement`, and `toHaveProp` as a last resort.

Prefer these to reading `props`: `expect(button).toBeDisabled()` instead of `expect(button.props['aria-disabled']).toBe(true)`.

## 7. Custom render

Put the app's providers in one helper so tests render screens the way the app does:

```tsx
export async function renderWithProviders(ui: React.ReactElement, { queryClient = makeQueryClient() } = {}) {
  return render(ui, {
    wrapper: ({ children }) => (
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>{children}</ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    ),
  });
}
```

Create a fresh client, store and theme per call; never share them across tests.

## 8. What to test on every screen

- Loading, success, empty, error and offline states.
- Every input: valid, invalid, too long, empty; the error text appears and is announced (`role="alert"` or a live region).
- Buttons disabled and enabled at the right times; double taps don't submit twice.
- Lists: zero, one and many items; pull to refresh (`fireEvent(list, 'refresh')`), end reached (`fireEvent(list, 'endReached')`).
- Platform branches with `jest-expo/ios` and `jest-expo/android` when the code differs per platform.
- Accessibility basics fall out for free: if `getByRole('button', { name })` works, a screen reader can find it.

## 9. Anti-patterns

| Anti-pattern | Instead |
| --- | --- |
| `queryBy*` when the element should exist | `getBy*` (it fails with a clear message) |
| `getBy*` inside `.not.toBeOnTheScreen()` | `queryBy*` |
| `getByTestId` when the element has a role and a name | `getByRole(..., { name })` |
| `getByText('Submit')` for a button | `getByRole('button', { name: 'Submit' })` |
| Asserting `props.style` or `props['aria-*']` | RNTL matchers |
| `expect(getByText(...)).not.toBeNull()` | `toBeOnTheScreen()` |
| Side effects or several assertions inside `waitFor` | Action outside, one assertion inside |
| `act(() => render(...))`, manual `cleanup()` | Remove them |
| `fireEvent.press` / `fireEvent.changeText` for normal taps and typing | `userEvent.press` / `userEvent.type` |
| Walking the tree with `UNSAFE_root.findAll` | A real query; add a role or label if none fits |
| Legacy `accessibility*` props in new code | `role`, `aria-label`, `aria-disabled`, `aria-checked` |
| Missing `await` on v14 `render`/`fireEvent`/`act` | Await them |
| `renderAsync`, `fireEventAsync`, `update()`, `concurrentRoot` in v14 | `render`, `fireEvent`, `rerender`, nothing |
| Whole-screen snapshots | Assert the few things that matter; let e2e cover layout |
| `jest.mock('@/hooks/useCart')` in a screen test | Render the real hook with mocked HTTP |
