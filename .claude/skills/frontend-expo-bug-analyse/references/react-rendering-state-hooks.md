# React rendering, state and hooks

The most common source of red screens and wrong values. Check the installed React version and whether React Compiler is enabled (`experiments.reactCompiler` in app config, or the Babel plugin) before applying a fix.

## Contents

- Rendering: RS-01 to RS-21
- Hooks and effects: HK-01 to HK-15

## Rendering

### RS-01 Text outside `<Text>`, including falsy `&&`
- **Symptom:** "Text strings must be rendered within a <Text> component", often only for some data (count 0, empty string).
- **Detect:** grep for `{.*&&` in JSX where the left side can be `0`, `""` or `NaN`; stray spaces or `;` between JSX tags; strings returned by a helper.
- **Cause:** On web a bare `0` renders as text; on native any string or number outside `<Text>` throws. `{items.length && <List/>}` renders `0`.
- **Fix:** Use a boolean: `{items.length > 0 && …}`, `{!!name && …}`, or a ternary with `null`. Enable the lint rule `react/jsx-no-leaked-render`.

### RS-02 Blank screen or invisible content
- **Symptom:** Screen is white or a component takes no space.
- **Detect:** Inspect the element in DevTools; its layout has height 0.
- **Cause:** A wrapper `View` without `flex: 1` (React Native has no default stretch for the root you add), a `ScrollView` child with `flex: 1` instead of `contentContainerStyle`, absolute positioning without size, or a component that returns `null` while loading forever.
- **Fix:** Give full-screen wrappers `flex: 1`, use `contentContainerStyle={{ flexGrow: 1 }}` for scroll content, and render an explicit loading or error state instead of `null`.

### RS-03 "undefined is not an object" / "Cannot read property of undefined"
- **Symptom:** Crash on first render or right after a request, often only for some users or records.
- **Detect:** The stack points at a property access on API data, params or storage.
- **Cause:** Data not loaded yet, an optional field missing, an API shape change, persisted state from an older version, route params missing on a cold deep link.
- **Fix:** Validate data where it enters the app (zod, valibot or a type guard) and render loading and error states. Do not scatter `?.` until the crash stops; that hides the bad data and shows a broken screen instead.

### RS-04 Missing, duplicate or unstable keys
- **Symptom:** Wrong row keeps the wrong state (checked box, input text), items flash or remount, "Encountered two children with the same key".
- **Detect:** `key={index}` on reorderable or filterable lists, `key={Math.random()}`, keys from non-unique fields.
- **Cause:** React matches children by key; an index or random key ties state to the wrong item or forces remounts.
- **Fix:** Use a stable unique id from the data. For FlatList and FlashList, set `keyExtractor`.

### RS-05 Component defined inside another component
- **Symptom:** Input loses focus on every keystroke, local state resets, animations restart, screens remount.
- **Detect:** `function Row() {}` or `const Row = () => …` declared inside a component body; inline arrow passed as `component=` to a navigator.
- **Cause:** A new component type each render, so React unmounts and remounts it.
- **Fix:** Move the component to module scope and pass data as props.

### RS-06 Mutating state in place
- **Symptom:** UI does not update after an action, or updates only after an unrelated render.
- **Detect:** `state.push`, `arr.sort()`, `arr.reverse()`, `obj.x = …` followed by `setState(state)`; mutating objects from a store or query cache.
- **Cause:** React compares by reference, so the same reference means no change.
- **Fix:** Create new values (`[...a, x]`, `a.toSorted()`, spread objects) or use an immutable helper such as Immer.

### RS-07 Props copied into state go stale
- **Symptom:** Screen shows an old value after the parent or the cache updates.
- **Detect:** `useState(props.value)` or `useState(data.name)` with no sync.
- **Cause:** The initial value is read once.
- **Fix:** Derive during render. If editing a copy is intended, reset it with a `key` tied to the source id.

### RS-08 Reading state right after setting it
- **Symptom:** The handler uses the old value; two quick updates count once.
- **Detect:** `setCount(count + 1)` twice, or `setX(v); send(x)`.
- **Cause:** State updates are batched and apply on the next render.
- **Fix:** Use the updater form `setCount(c => c + 1)`, and pass the new value explicitly to the next call.

### RS-09 "Objects are not valid as a React child"
- **Symptom:** Red screen when rendering a value.
- **Detect:** An object, Date or Promise rendered in JSX, often after an API changes a string into an object.
- **Fix:** Render a field or a formatted string. Validate the API shape.

### RS-10 "Maximum update depth exceeded" / "Too many re-renders"
- **Symptom:** Red screen or a frozen app with high CPU.
- **Detect:** `setState` called during render; `onPress={setOpen(true)}` instead of `onPress={() => setOpen(true)}`; an effect that sets state it depends on (see HK-03).
- **Fix:** Call setters only in events and effects, wrap handlers in functions, and fix the effect dependency.

### RS-11 Conditional hooks
- **Symptom:** "Rendered more hooks than during the previous render", or "Rendered fewer hooks than expected".
- **Detect:** A hook after an early `return`, inside `if`, a loop or a callback.
- **Fix:** Call all hooks at the top level in the same order every render. Enable `eslint-plugin-react-hooks`.

### RS-12 Context problems
- **Symptom:** Whole app re-renders on every change; or a consumer sees the default value.
- **Detect:** `value={{ user, setUser }}` created inline; a consumer rendered outside its provider (a modal, a portal, a separate navigator root).
- **Fix:** Memoize the value or split contexts by change frequency. Throw a clear error in the custom hook when the provider is missing.

### RS-13 Store selector returns a new object every time
- **Symptom:** Infinite loop or "The result of getSnapshot should be cached", heavy re-renders.
- **Detect:** `useStore(s => ({ a: s.a, b: s.b }))`, `.filter()` or `.map()` inside a selector.
- **Cause:** `useSyncExternalStore` compares by reference.
- **Fix:** Select primitives, use the library's shallow comparison (for example `useShallow` in Zustand), or memoized selectors.

### RS-14 Controlled and uncontrolled input switch
- **Symptom:** Warning about switching from uncontrolled to controlled; text jumps or resets.
- **Detect:** `value={data?.name}` that starts as `undefined`.
- **Fix:** Always pass a string (`value={name ?? ''}`). See `forms-input.md` for native input specifics.

### RS-15 Side effects in render
- **Symptom:** Requests fire twice, analytics double-count, logs appear twice in development.
- **Detect:** fetch, navigation, storage writes or subscriptions in the component body.
- **Cause:** Render must be pure; Strict Mode double-invokes render in development to expose this.
- **Fix:** Move effects to event handlers or effects. Do not "fix" it by removing Strict Mode.

### RS-16 React Compiler breakage
- **Symptom:** A value stops updating after enabling React Compiler, or Reanimated values behave oddly.
- **Detect:** Mutation during render, reading `ref.current` in render, mutating props, Reanimated `sv.value` read in render.
- **Fix:** Fix the rule violation (the compiler skips or mis-optimizes components that break the Rules of React). Use `.get()` and `.set()` on Reanimated shared values. Use `"use no memo"` only as a temporary bisecting tool.

### RS-17 `NaN`, `Infinity` and `undefined` in text
- **Symptom:** "NaN", "undefined" or "Infinity" shown to users; `toFixed` crash.
- **Detect:** Arithmetic on optional fields, division by a count that can be 0, `parseFloat` on localized strings ("1,5").
- **Fix:** Validate inputs, guard divisors, and format with `Intl.NumberFormat`.

### RS-18 Non-deterministic values in render
- **Symptom:** Values change on every render, keys churn, web hydration mismatch.
- **Detect:** `Date.now()`, `Math.random()` or `new Date()` in render or as keys.
- **Fix:** Compute once in state, a ref, or an effect; use `useId` for ids.

### RS-19 Suspense, `lazy` and `use` issues
- **Symptom:** Fallback shows forever, the whole screen flashes to the fallback on refetch, waterfalls.
- **Detect:** A promise created during render (new promise each time), missing error boundary next to Suspense, a boundary placed too high.
- **Fix:** Cache promises outside render (the data library's Suspense mode), place boundaries close to the content, and use transitions for refetches.

### RS-20 State that should reset does not
- **Symptom:** Switching account, item or route keeps the previous form text, scroll position or selection.
- **Detect:** Screens reused by the navigator with new params; component tree identical between items.
- **Fix:** Put a `key={id}` on the subtree that should reset, or reset state in response to the id change.

### RS-21 "Invalid hook call"
- **Symptom:** Red screen on a component that looks correct.
- **Detect:** `npm ls react` shows two copies; a component passed where a render function is expected (`headerTitle={MyTitle}` in some APIs); hooks called in a class or a plain function.
- **Fix:** Deduplicate React with `resolutions` or `overrides`, wrap components as `(props) => <MyTitle {...props} />` where the API expects a function, and call hooks only in components or custom hooks.

## Hooks and effects

### HK-01 Missing effect dependencies
- **Symptom:** Effect uses old props or state; data for the previous item loads.
- **Detect:** `react-hooks/exhaustive-deps` warnings, or an `eslint-disable` above an effect.
- **Fix:** Add the dependencies. If that causes a loop, the real bug is HK-02 or HK-03.

### HK-02 Dependencies that change every render
- **Symptom:** Effect runs on every render, refetches in a loop, subscriptions churn.
- **Detect:** Inline objects, arrays or functions in the dependency list, or values from a hook that returns a new object each time (HK-12).
- **Fix:** Depend on primitives, move constants out of the component, memoize where the identity truly matters.

### HK-03 Effect that sets its own dependency
- **Symptom:** Infinite loop, "Maximum update depth exceeded".
- **Detect:** `useEffect(() => setItems([...items, x]), [items])`.
- **Fix:** Use the updater form, derive the value instead of storing it, or move the logic to the event that causes it.

### HK-04 Missing cleanup
- **Symptom:** Duplicate listeners, events handled twice, memory growth, "Can't perform a React state update on an unmounted component" in older React, timers firing after leaving a screen.
- **Detect:** `addEventListener`, `subscribe`, `setInterval`, `setTimeout`, `AppState`, `Keyboard`, `Linking`, `NetInfo`, notification listeners, sockets, sensors without a returned cleanup.
- **Fix:** Return a cleanup that removes every subscription (`sub.remove()`, `clearInterval`, `unsubscribe()`).

### HK-05 Async work in effects
- **Symptom:** Old response overwrites a newer one; state set after leaving the screen.
- **Detect:** `useEffect(async () => …)` (returns a promise, not a cleanup); fetch without an abort or an ignore flag.
- **Fix:** Use an inner async function with an `AbortController` or an `ignore` flag set in cleanup. Prefer a data library (TanStack Query, SWR) that handles this. See `async-network-storage.md` AN-01.

### HK-06 Effects that should not exist
- **Symptom:** A flash of wrong data, extra renders, actions that fire twice or on the wrong trigger.
- **Detect:** An effect that only computes derived state, resets state when a prop changes, or reacts to a state flag set by an event (`useEffect(() => { if (submitted) post() }, [submitted])`).
- **Fix:** Compute derived values in render, reset with a `key`, and run event logic in the event handler.

### HK-07 Stale closures in timers and listeners
- **Symptom:** An interval or listener always sees the first value.
- **Detect:** `setInterval(() => setCount(count + 1), 1000)` with `[]` dependencies; listeners registered once that read state.
- **Fix:** Use updater functions, or store the latest value or callback in a ref (`useEffectEvent` where available).

### HK-08 Effects on screens that stay mounted
- **Symptom:** Data does not refresh when returning to a screen; a listener stays active on a hidden screen; a camera or video keeps running in the background tab.
- **Detect:** `useEffect` used for "on screen shown" logic in a stack or tab screen.
- **Cause:** Stack and tab screens stay mounted when you navigate away.
- **Fix:** Use `useFocusEffect` (with `useCallback`) or `useIsFocused` for focus-scoped work, and pause heavy work when unfocused.

### HK-09 Layout flicker
- **Symptom:** A frame of wrong position or size before it jumps.
- **Detect:** Measuring or positioning in `useEffect`.
- **Fix:** Use `onLayout`, or `useLayoutEffect` for synchronous measurement (New Architecture supports synchronous layout reads).

### HK-10 Ref misuse
- **Symptom:** `ref.current` is null; an effect does not re-run when the ref changes; focus calls fail.
- **Detect:** `ref.current` in a dependency list; accessing a ref in render; calling `focus()` before the element mounts.
- **Fix:** Use a callback ref to react to attachment, access refs in effects or events only, and check for null.

### HK-11 Memo used for correctness
- **Symptom:** Logic breaks when a cache is dropped or when React Compiler changes memoization.
- **Detect:** Code that assumes `useMemo` runs only once (for example creating a subscription or an id inside it).
- **Fix:** Use `useState(() => init)` or a ref for one-time values; `useMemo` is a performance hint only.

### HK-12 Custom hooks returning new objects
- **Symptom:** Consumers re-render or re-run effects every time.
- **Detect:** `return { data, refetch }` without memoization, a new callback each render.
- **Fix:** Return stable references (memoize the object, `useCallback` the functions), or return primitives.

### HK-13 Non-idempotent setup exposed by Strict Mode
- **Symptom:** In development, effects mount, unmount and mount again; a connection opens twice or a one-shot action fires twice.
- **Fix:** Make setup and cleanup symmetric so the double run is harmless. Do not guard with a module-level "ran once" flag that breaks on remount.

### HK-14 Mount-only logic on a reused screen
- **Symptom:** Navigating from item A to item B shows A's data.
- **Detect:** `useEffect(() => load(id), [])`; expo-router reusing the same screen instance with new params.
- **Fix:** Depend on the param, or key the screen content by id.

### HK-15 Removed listener APIs
- **Symptom:** "removeEventListener is not a function" after an upgrade.
- **Detect:** `AppState.removeEventListener`, `Keyboard.removeListener`, `Dimensions.removeEventListener`, `Linking.removeEventListener`.
- **Fix:** Keep the subscription returned by `addEventListener` and call `.remove()`.
