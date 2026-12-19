# Lists, performance and memory

Measure, then change one thing, then measure again. Profile a release build on a mid-range Android device: the simulator and dev builds lie about performance. The two numbers users feel are frame rate while interacting and time until the screen is usable.

## Contents

- Lists: PM-01 to PM-10
- Rendering and threads: PM-11 to PM-19
- Memory: PM-20 to PM-28
- Startup and bundle: PM-29 to PM-33

## Lists

### PM-01 Long list in a `ScrollView` or `.map()`
- **Symptom:** Slow screen open, high memory, jank with hundreds of items.
- **Fix:** Use a virtualized list (FlashList, Legend List or FlatList).

### PM-02 Recycled rows show the wrong data (FlashList)
- **Symptom:** A row shows another item's image, checkbox or expanded state after scrolling.
- **Cause:** FlashList reuses item components; local `useState` inside an item survives recycling.
- **Fix:** Keep item state keyed by item id in the parent or a store, reset local state when the item id changes, and avoid `key` props inside items that defeat recycling.

### PM-03 Heterogeneous lists without item types
- **Symptom:** Jank and layout jumps when rows of different shapes are recycled into each other.
- **Fix:** Provide `getItemType` (FlashList) or the equivalent, and keep each type's layout consistent.

### PM-04 Unstable `renderItem` and props
- **Symptom:** Every row re-renders on any parent change.
- **Detect:** Inline arrow `renderItem`, inline style objects, `.map()` or `.filter()` results created in render and passed to rows, `extraData` that changes every render.
- **Fix:** Memoize row components, hoist callbacks, pass primitives, and give `extraData` a value that changes only when rows should update.

### PM-05 Heavy rows
- **Symptom:** Blank areas while scrolling fast ("blank cells"), dropped frames.
- **Fix:** Lighter rows, fewer nested views, no expensive work in render, smaller images, and measured or estimated sizes where the list needs them.

### PM-06 `onEndReached` misfires
- **Symptom:** Loads the next page many times or never.
- **Cause:** List shorter than the screen, threshold too large, no in-flight guard.
- **Fix:** Guard with loading state and `hasNextPage`, tune `onEndReachedThreshold`, and trigger an initial load when the list does not fill the screen.

### PM-07 Nested virtualized lists
- **Symptom:** "VirtualizedLists should never be nested inside plain ScrollViews", broken virtualization.
- **Fix:** Use one list with `ListHeaderComponent` and `ListFooterComponent` or sections instead of nesting.

### PM-08 Scroll position and `maintainVisibleContentPosition`
- **Symptom:** Chat jumps when older messages load; list jumps to top on refresh.
- **Fix:** Use inverted or `maintainVisibleContentPosition` support in the list library, stable keys, and avoid replacing the data array identity needlessly.

### PM-09 `initialScrollIndex` and `scrollToIndex` failures
- **Symptom:** "scrollToIndex out of range" or wrong position.
- **Fix:** Provide item layout or size estimates and handle `onScrollToIndexFailed`.

### PM-10 Pull to refresh stuck
- **Symptom:** Refresh spinner never stops, especially on iOS after quick release.
- **Fix:** Drive `refreshing` from state that always resets in `finally`.

## Rendering and threads

### PM-11 Too many re-renders
- **Detect:** React DevTools profiler, highlight updates, React Compiler status.
- **Cause:** Context values recreated, store selectors returning new objects, state held too high, inline objects to memoized children.
- **Fix:** Move state down, split contexts, select primitives, memoize where the profiler shows a cost. Do not add `memo` everywhere on speculation.

### PM-12 Work on the JS thread blocks interaction
- **Symptom:** Taps lag, JS FPS drops, Android ANR on long tasks.
- **Fix:** Defer non-urgent work (`startTransition`, `InteractionManager.runAfterInteractions`, `requestIdleCallback`), paginate data, and move heavy work off the JS thread.

### PM-13 Work on the UI thread
- **Symptom:** UI FPS drops while JS FPS is fine.
- **Cause:** Animating layout properties, huge shadows, many transparent overlapping layers, large images decoded at full size, expensive worklets.
- **Fix:** Animate `transform` and `opacity`, simplify views, resize images.

### PM-14 `console.log` in release
- **Symptom:** Slow release builds with heavy logging; logs of large objects stall the bridge or thread.
- **Fix:** Strip console calls in production (Babel plugin) or guard logs, and never log large payloads.

### PM-15 Dev-mode-only slowness
- **Symptom:** Feels slow in development only.
- **Fix:** Judge performance only in a release build (`--no-dev --minify` at least).

### PM-16 Expensive computation in render
- **Fix:** Memoize based on the profiler, or move to selectors computed once.

### PM-17 Timers and intervals causing renders
- **Symptom:** A clock or countdown re-renders the whole screen every second.
- **Fix:** Isolate the ticking component, or use a shared value and animated text.

### PM-18 Inline styles and large style objects
- **Symptom:** Minor; only matters in long lists. Fix in rows first, nowhere else.

### PM-19 Hidden but mounted heavy screens
- **Symptom:** App slows down as the user opens more tabs or screens.
- **Fix:** Lazy-load tabs, pause offscreen work, limit how deep stacks grow (`replace` where history is not needed).

## Memory

### PM-20 Listener and subscription leaks
- **Symptom:** Memory grows with each visit to a screen; handlers run multiple times.
- **Fix:** Clean up every subscription. See `react-rendering-state-hooks.md` HK-04.

### PM-21 Closures holding large data
- **Symptom:** Heap snapshots show old screens' data retained.
- **Cause:** Module-level caches, singletons, event emitters or timers that reference component data.
- **Fix:** Clear module caches on logout or unmount, bound cache sizes, and avoid storing component data in globals.

### PM-22 Images decoded at full size
- **Symptom:** Memory spikes and OOM kills in image-heavy lists or galleries, more on Android.
- **Fix:** Request appropriately sized images from the server, use `expo-image` with caching, and set `recyclingKey` in recycled lists.

### PM-23 Unbounded in-memory caches
- **Symptom:** Steady growth over a long session (chat, feeds, maps).
- **Fix:** Cap caches (LRU), garbage collect query caches with `gcTime`, window long lists.

### PM-24 Native resources not released
- **Symptom:** Camera, audio player, video or map instances keep memory or battery after leaving.
- **Fix:** Release players and sessions on unmount or blur; follow each library's release API.

### PM-25 Animated values and worklets retained
- **Symptom:** Leaks after mounting many animated components.
- **Fix:** Cancel animations on unmount (`cancelAnimation`), avoid creating shared values in loops.

### PM-26 iOS memory kills (jetsam)
- **Symptom:** App disappears with no crash report; only a JetsamEvent in device logs.
- **Fix:** Find the allocation with Instruments (Allocations, Leaks), reduce image memory, and test long sessions.

### PM-27 Android `OutOfMemoryError`
- **Symptom:** Native crash with OOM in logcat, often on low-RAM devices.
- **Fix:** Same as PM-22 and PM-23; test on low-RAM emulators. `largeHeap` hides the leak rather than fixing it.

### PM-28 How to find a leak
1. Reproduce: open and close the screen 10 times.
2. Take a heap snapshot in React Native DevTools before and after; compare retained objects.
3. Check native memory in Instruments or the Android Studio memory profiler.
4. Memory should return near baseline after leaving the screen and forcing GC.

## Startup and bundle

### PM-29 Slow cold start
- **Detect:** Time to first render and time to interactive on a release build; Expo Atlas for bundle size.
- **Cause:** Large synchronous imports at startup, heavy root providers, synchronous storage reads of large blobs, many fonts, large JSON imported as code.
- **Fix:** Lazy-load screens and heavy libraries, keep root providers light, defer non-critical init until after first render, keep Hermes on.

### PM-30 Large bundle
- **Detect:** Expo Atlas; duplicate libraries (two date libraries, full lodash).
- **Fix:** Import only what is used, remove duplicates, move big data to files loaded on demand.

### PM-31 Barrel files and circular imports
- **Symptom:** Slow startup, "Require cycle" warnings, values `undefined` at import time.
- **Fix:** Import directly from modules, break cycles.

### PM-32 Splash screen hidden too early or too late
- **Fix:** Hide after fonts, auth and critical data are ready, and never wait forever. See `media-assets-fonts.md` MA-12.

### PM-33 Too much work in `useEffect` on the first screen
- **Fix:** Show the screen first, then fetch; prefetch during splash only what the first screen needs.
