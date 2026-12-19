# C. State, effects, events, memory and forms

Bugs in client-side React logic: how state is stored and updated, what effects do, how events flow, what leaks, and how forms behave. Many of these show up only under Strict Mode, fast interaction or long sessions.

## Contents

- C1–C9 State and effects
- C10–C14 Events, refs and timing
- C15–C19 Memory and storage
- C20–C26 Forms

---

## State and effects

### C1. Infinite render or effect loop
- **Symptoms:** "Maximum update depth exceeded", the tab freezes, the network panel fills with the same request.
- **Detect:** effects that set state they depend on; dependency arrays with objects, arrays or functions created during render; `setState` in the render body.
- **Causes:** every render creates a new dependency value, the effect runs, sets state, renders again.
- **Fix:** depend on primitives; memoize objects only where needed; derive values during render instead of syncing them with effects; move logic into event handlers.

### C2. Stale closures
- **Symptoms:** an interval always logs the first value; a handler uses old props; a debounced save writes outdated data.
- **Detect:** callbacks created once (empty dependency arrays, `setInterval` in a mount effect, listeners added once) that read state.
- **Causes:** functions capture the values from the render they were created in.
- **Fix:** functional updates (`setCount(c => c + 1)`), correct dependencies (enable `react-hooks/exhaustive-deps`), refs for the latest value, `useEffectEvent` where your React version supports it.

### C3. Missing or wrong effect dependencies
- **Symptoms:** the UI doesn't update when a prop changes; effects run too often.
- **Detect:** lint warnings from `react-hooks/exhaustive-deps` that were disabled with comments.
- **Causes:** silencing the linter instead of restructuring.
- **Fix:** restore correct dependencies and restructure the effect (split it, move code inside, or remove the effect entirely if it only derives data).

### C4. Effects that run twice in development
- **Symptoms:** double API calls, duplicate subscriptions, analytics events firing twice, toasts appearing twice, only in `next dev`.
- **Detect:** reproduce in a production build; if it disappears, Strict Mode is exposing missing cleanup.
- **Causes:** Strict Mode mounts, unmounts and remounts components in development to surface effects without cleanup.
- **Fix:** add cleanup (unsubscribe, abort, clear timers); make side effects idempotent; move one-off actions (analytics on click, POSTs) into event handlers. Don't turn off Strict Mode to hide it.

### C5. Props copied into state
- **Symptoms:** the component shows the first value it received and ignores updates; editing a different record shows the previous one.
- **Detect:** `useState(props.value)` followed by no syncing, or an effect copying props into state.
- **Causes:** the initial value is used only on mount.
- **Fix:** use the prop directly (derive during render); if local editing is needed, reset with `key={record.id}`.

### C6. State lost or kept by accident
- **Symptoms:** a tab's form clears when switching tabs; or two different items share the same open/closed state.
- **Detect:** conditional rendering that changes the component's type or position (`cond ? <A/> : <B/>` with the same child structure); the same component reused for different entities without a key.
- **Causes:** React preserves state by component type and position in the tree.
- **Fix:** keep components mounted and hide them (or the `<Activity>` component where available) when state should survive; add `key` when it should reset.

### C7. Mutating state in place
- **Symptoms:** the UI doesn't update after `push`, `splice`, `sort` or setting a property; memoized children never re-render.
- **Detect:** `state.items.push(x); setItems(state.items)`; `arr.sort()` on state or props.
- **Causes:** the same reference means React sees no change.
- **Fix:** create new arrays and objects (`[...items, x]`, `items.toSorted()`, `{ ...obj, k: v }`) or use Immer.

### C8. Reading state right after setting it
- **Symptoms:** a value logged after `setState` is the old one; a validation uses the previous value.
- **Detect:** code that calls `setX` and then reads `x` in the same handler.
- **Causes:** state updates apply on the next render.
- **Fix:** compute the next value in a variable, use it, then set it; or use the updater function.

### C9. Context re-render storms
- **Symptoms:** typing in one field re-renders the whole app; INP is poor.
- **Detect:** React DevTools "highlight updates"; provider `value={{ … }}` objects created each render; one context holding fast and slow values.
- **Causes:** every consumer re-renders when the provider value changes identity.
- **Fix:** memoize provider values, split contexts by update frequency, use a store with selectors (Zustand, Jotai), keep fast-changing state local.

---

## Events, refs and timing

### C10. Buttons submitting forms by accident
- **Symptoms:** clicking "Add row" or "Show password" submits the form; Enter in a field triggers the wrong button.
- **Detect:** `<button>` inside `<form>` without `type`.
- **Causes:** a button's default type is `submit`.
- **Fix:** `type="button"` for non-submit buttons; order submit buttons so the default one comes first.

### C11. Event propagation surprises
- **Symptoms:** clicking a button inside a clickable card also opens the card; a dropdown closes when clicking inside it; a link inside a row triggers row selection.
- **Detect:** nested click handlers; outside-click listeners that don't check `contains`.
- **Causes:** events bubble; portals bubble through the React tree, not the DOM tree.
- **Fix:** don't nest interactive elements; call `stopPropagation` deliberately where needed; check targets in outside-click handlers; use accessible primitives that handle this.

### C12. Refs read at the wrong time
- **Symptoms:** `ref.current` is `null`; measurements are 0; focus calls do nothing.
- **Detect:** refs read during render or before the element mounts; refs to conditionally rendered elements.
- **Causes:** refs attach after commit.
- **Fix:** read refs in effects or handlers; use callback refs for elements that mount later; measure with `ResizeObserver`.

### C13. Debounce and throttle recreated every render
- **Symptoms:** debounced search fires on every keystroke anyway.
- **Detect:** `debounce(fn, 300)` called in the component body without memoization.
- **Causes:** a new debounced function each render has its own timer.
- **Fix:** create it once (`useMemo`/`useRef`) and cancel it on unmount, or use a hook from a library.

### C14. Errors in handlers and async code go unnoticed
- **Symptoms:** a click does nothing, no error UI, only a console error (or none in production).
- **Detect:** async handlers without `try/catch`; promises without `.catch`; `unhandledrejection` events in monitoring.
- **Causes:** error boundaries don't catch errors in event handlers or async code.
- **Fix:** catch and show an error state or toast; report to monitoring; add a global `unhandledrejection` reporter.

---

## Memory and storage

### C15. Memory leaks from listeners, timers and subscriptions
- **Symptoms:** the tab slows down over a long session; memory climbs on each navigation; handlers fire multiple times.
- **Detect:** take heap snapshots before and after repeating an action several times and compare (Chrome DevTools Memory panel, or the memory tools in Chrome DevTools MCP); look for detached DOM nodes and growing arrays; check effects without cleanup.
- **Causes:** `addEventListener`, `setInterval`, `ResizeObserver`/`IntersectionObserver`, WebSocket, store subscriptions, third-party widgets (maps, charts, editors) not destroyed on unmount; closures holding large data; module-level caches that grow forever.
- **Fix:** clean up everything in effect cleanups; call library `destroy()`/`dispose()`; bound caches (LRU); avoid storing DOM nodes in global structures.

### C16. Server-side shared module state
- **Symptoms:** data from one request appears in another; memory grows on the server until it restarts; flaky behavior under load.
- **Detect:** `let currentUser`, mutable arrays or maps at module scope in server code; singletons that store request data.
- **Causes:** on a long-running server, module scope is shared by all requests.
- **Fix:** keep request data in function scope, `React.cache`, or request-scoped context; make module-level caches bounded and keyed safely. Treat cross-user leaks as security incidents (see B3).

### C17. `localStorage` and `sessionStorage` bugs
- **Symptoms:** "localStorage is not defined" on the server; crashes on corrupted JSON; features broken in private browsing or when storage is full; old data shapes breaking new code.
- **Detect:** storage access during render or at module scope; `JSON.parse` without `try`; no versioning.
- **Causes:** no storage on the server; users and extensions modify storage; quota and privacy modes throw on write.
- **Fix:** access storage only in effects or handlers; wrap reads and writes in `try/catch`; version and validate stored data; store the minimum.

### C18. Persisted client stores mismatch on hydration
- **Symptoms:** hydration errors or flashes with Zustand `persist`, Redux Persist, Jotai storage atoms.
- **Detect:** stores that rehydrate synchronously from storage during the first render.
- **Causes:** the server renders the default, the client the persisted value.
- **Fix:** delay rendering persisted values until after hydration (a `hasHydrated` flag), or move the preference to a cookie the server can read.

### C19. Stores shared across requests or tests
- **Symptoms:** one user's client store state appears for another during SSR; tests pass alone but fail together.
- **Detect:** client stores created at module scope and used in components rendered on the server.
- **Causes:** module-scope store instances are shared on the server.
- **Fix:** create stores per request (inside a provider) when they are used during server rendering; reset stores between tests.

---

## Forms

### C20. Inputs lose what the user typed
- **Symptoms:** after a failed submit, fields clear; after a server action, the form resets.
- **Detect:** React 19 resets uncontrolled form fields after a successful `<form action>` submission; actions returning errors without echoing values; remounting caused by keys.
- **Causes:** relying on uncontrolled inputs without `defaultValue` from returned state; component remounts.
- **Fix:** return submitted values with errors from the action and use them as `defaultValue`; keep fields controlled where preserving input matters; avoid remounting the form.

### C21. Controlled and uncontrolled switching
- **Symptoms:** "A component is changing an uncontrolled input to be controlled"; the input ignores typing or resets.
- **Detect:** `value={x}` where `x` starts `undefined`; `value` without `onChange`.
- **Causes:** initial `undefined` makes React treat it as uncontrolled.
- **Fix:** initialize with `""` (or the right empty value); pair `value` with `onChange`, or use `defaultValue`.

### C22. Validation only on the client
- **Symptoms:** bad data in the database, crashes on unexpected values, bypass by editing the request.
- **Detect:** Server Actions and Route Handlers that trust input types; `parseInt` without checks.
- **Causes:** assuming the form controls the input.
- **Fix:** validate on the server with a schema (Zod, Valibot), share the schema with the client for instant feedback, return field errors.

### C23. Number, date and text input edge cases
- **Symptoms:** `NaN` totals, `0` from empty strings, dates a day off, validation errors from trailing spaces.
- **Detect:** `Number("")` returns 0; `parseInt("08")` without a radix in old engines; `<input type="date">` values parsed as UTC midnight; autofill and text replacement adding spaces.
- **Causes:** implicit conversions and time-zone parsing.
- **Fix:** handle empty strings explicitly; parse with radix; treat date-only values as dates, not instants (see D22); trim before validating.

### C24. Accessibility of form errors
- **Symptoms:** screen reader users don't learn why submit failed; focus stays on the button.
- **Detect:** no `aria-invalid`, no `aria-describedby`, no focus management on error.
- **Causes:** visual-only error styling.
- **Fix:** mark invalid fields, link the message, focus the first error, announce a summary politely.

### C25. Blocked paste, autofill and password managers
- **Symptoms:** users can't paste one-time codes or passwords; autofill fills the wrong field; a search box triggers the password manager.
- **Detect:** `onPaste` preventing default; missing or wrong `autoComplete`; fields named `password` that aren't passwords.
- **Causes:** overzealous input control.
- **Fix:** never block paste; set correct `autoComplete` tokens and `name`s; use `autocomplete="one-time-code"` for codes.

### C26. Unsaved changes lost on navigation
- **Symptoms:** users lose a long form by clicking a link or pressing Back.
- **Detect:** forms with no dirty-state guard.
- **Causes:** no warning on navigation or unload.
- **Fix:** track dirty state; warn with `beforeunload` for reloads and closing; intercept in-app navigation where your router version allows; autosave drafts.
