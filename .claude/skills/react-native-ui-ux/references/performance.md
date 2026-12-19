# Performance users can feel

Smoothness is part of the look. A beautiful screen that drops frames while scrolling, or shows a blank white flash on launch, does not feel beautiful. This file covers the performance work that directly changes UX. For deeper profiling and native work, see Callstack's and Software Mansion's skills (listed in `../SOURCES.md`).

## Contents

1. Measure first
2. Lists
3. Images
4. Re-renders and state
5. Startup and perceived speed
6. Rendering gotchas

## 1. Measure first

Measure → change one thing → measure again → keep it only if it helped.

- Profile the interaction itself with React DevTools Profiler (commit timeline, re-render counts, slow components), the performance monitor (JS and UI FPS), Xcode Instruments or the Android Studio profiler.
- Judge on a release build on the slowest device you support. Debug builds and Expo Go hide or exaggerate the real problems.
- Do not add `useMemo`, `useCallback` or new state libraries speculatively. Apply them when profiling shows wasted work, or let the React Compiler handle memoization.

## 2. Lists

Lists are where most mobile jank lives.

- Use a virtualized list (FlashList, FlatList, Legend List) for any long or unknown-length content. Never `ScrollView` + `.map()` for feeds.
- Keep list items cheap: memoize the item component, keep callbacks stable, and avoid creating new inline style objects and functions per item.
- Do expensive work (formatting, sorting, filtering) before render, not inside each row.
- For mixed rows (headers, ads, different card types), give the list item types so recycling works (`getItemType` in FlashList).
- Use correctly sized thumbnails in rows, not full-resolution images.
- Do not put `entering` layout animations on virtualized rows; use `itemLayoutAnimation` or animate the container.
- Never store scroll position in React state; use a shared value or a ref.

## 3. Images

- Use `expo-image`: memory and disk caching, `placeholder` (blurhash or thumbhash), `contentFit`, smooth `transition`, and recycling support in lists.
- Give images explicit dimensions or an `aspectRatio` so layout does not jump when they load.
- Serve sizes that match the display size and pixel density.
- Use a native image viewer or gallery library for full-screen zoom rather than a hand-built one.

## 4. Re-renders and state

- Keep state as local and as narrow as possible. Broad context or store updates that re-render whole screens are a common source of input lag.
- Subscribe to the smallest slice of state you need (selectors in Zustand, atoms in Jotai).
- Derive values instead of syncing them into extra state.
- Use `useDeferredValue` for expensive results that follow fast input, such as search.
- Measure views with `onLayout`, not by calling `measure()` during render.

## 5. Startup and perceived speed

- Show something useful fast: a native splash that hands off to a screen with real structure, not a white flash or an endless spinner.
- Prefer native navigators (`react-native-screens`); preload screens the user is about to open.
- Keep the bundle lean: import modules directly instead of through barrel files, and remove unused dependencies.
- Optimistic UI: update immediately on likely-success actions (like, toggle, reorder) and roll back with a clear message on failure.
- Keep stale content on screen while refreshing in the background.

## 6. Rendering gotchas

- Strings must be inside `<Text>`; a bare string in a `View` crashes.
- Avoid `{count && <Badge />}` when `count` can be `0`: React Native renders the `0` as text (or crashes). Use `count > 0 ? <Badge /> : null`.
- Hoist `Intl` formatters and other expensive constructors out of render.
- Use `StyleSheet.create` or the project's styling system consistently; do not mix many inline style objects in hot paths.
