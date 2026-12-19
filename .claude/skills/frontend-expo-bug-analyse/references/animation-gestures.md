# Animation and gestures

Covers Reanimated (4.x needs `react-native-worklets` and the New Architecture; 3.x supports the old architecture), React Native Gesture Handler (builder API `Gesture.Pan()` and the newer hook API), the built-in `Animated` API, and libraries built on them such as bottom sheets. Check the installed versions before changing code: `runOnJS` and `runOnUI` moved to `scheduleOnRN` and `scheduleOnUI` in the worklets package, and Gesture Handler's API changed between majors.

## Contents

AG-01 to AG-20

### AG-01 "Failed to create a worklet" / worklet errors at startup
- **Cause:** Babel plugin missing or in the wrong place, stale Metro cache, or Reanimated 4 installed without `react-native-worklets`.
- **Fix:** With `babel-preset-expo` the plugin is added automatically; otherwise add the worklets (or Reanimated 3) plugin last in `babel.config.js`. Install `react-native-worklets` at the version that matches Reanimated, clear the cache (`npx expo start -c`) and rebuild.

### AG-02 "Native part of Reanimated doesn't seem to be initialized" / version mismatch
- **Cause:** JS and native versions differ (upgraded without a rebuild, or using a version Expo Go does not bundle), or two copies installed.
- **Fix:** Rebuild the dev client; in Expo Go use the version from `npx expo install`; dedupe with `resolutions` or `overrides`.

### AG-03 Calling JS from a worklet
- **Symptom:** Crash or "Tried to synchronously call a non-worklet function on the UI thread".
- **Detect:** `setState`, navigation, analytics or any normal function called inside `useAnimatedStyle`, gesture callbacks, or animation completion callbacks.
- **Fix:** Wrap the call with `scheduleOnRN` (Reanimated 4) or `runOnJS` (Reanimated 3), and keep worklet bodies to math on shared values.

### AG-04 Reading `.value` on the JS thread in render
- **Symptom:** Stale values, warnings in strict mode, React Compiler issues.
- **Fix:** Read shared values inside worklets; use `.get()` and `.set()`; mirror to React state with `useAnimatedReaction` plus a scheduled JS call only when the UI needs it.

### AG-05 Animating layout properties
- **Symptom:** Jank, especially on Android.
- **Detect:** Animating `width`, `height`, `top`, `left`, `margin` or `padding`.
- **Fix:** Animate `transform` and `opacity`; use layout animations for layout changes.

### AG-06 Animations that restart or fight
- **Symptom:** Animation jumps, two animations on the same value, an animation triggered on every render.
- **Detect:** `withTiming` started in render or in an effect with unstable dependencies.
- **Fix:** Start animations from events or stable effects, cancel before starting a new one, and use `withSequence` or a state machine.

### AG-07 Gestures not firing
- **Cause:** App not wrapped in `GestureHandlerRootView` (needed at the root, and again inside native modals), gesture detector on a component that does not forward refs, or another gesture capturing first.
- **Fix:** Add the root view, wrap the right child, and declare relations (`simultaneousWithExternalGesture`, `requireExternalGestureToFail`, `blocksExternalGesture`).

### AG-08 Scroll and pan conflicts
- **Symptom:** Horizontal swipe inside a vertical list does not work, or a bottom sheet steals list scrolling.
- **Fix:** Use the library's scrollable components (for example the bottom sheet's own list), `activeOffsetX` / `failOffsetY` thresholds, and explicit gesture relations.

### AG-09 Press feedback broken inside gesture areas
- **Fix:** Use Gesture Handler's buttons or `Pressable` from the same library inside gesture-handled areas, or compose a tap gesture.

### AG-10 Layout animations crash or flicker
- **Symptom:** Entering or exiting animations on list items crash on some versions, or flicker when items are recycled.
- **Fix:** Check the library's support for list layout animations and the version notes; skip layout animations in recycled lists.

### AG-11 `Animated` (core) with `useNativeDriver`
- **Symptom:** "Style property 'width' is not supported by native animated module", or animation runs on JS and stutters.
- **Fix:** `useNativeDriver: true` only for transform and opacity; move other animations to Reanimated.

### AG-12 Animation never finishes on unmount
- **Symptom:** Warnings or leaks after leaving a screen mid-animation.
- **Fix:** `cancelAnimation` in cleanup.

### AG-13 Reduced motion ignored
- **Symptom:** Accessibility complaint, motion sickness.
- **Fix:** Respect the system setting (`useReducedMotion`, `ReduceMotion` config) and shorten or remove non-essential motion.

### AG-14 Haptics on the wrong platform or too often
- **Symptom:** No haptics on Android, or buzzing on every frame of a gesture.
- **Fix:** Fire haptics on discrete events only, schedule them on the JS thread from worklets, and check `expo-haptics` platform support.

### AG-15 Bottom sheet and modal issues
- **Symptom:** Sheet opens behind the keyboard, does not snap, content not scrollable, backdrop taps ignored.
- **Fix:** Use the sheet library's keyboard props and scrollables; use native sheets (form sheet presentation) where they fit.

### AG-16 Shared element and screen transitions
- **Symptom:** Transitions glitch or crash after a navigation library upgrade.
- **Fix:** Check that the feature is supported in the installed versions and architecture; fall back to simple transitions.

### AG-17 Skia, Lottie and Rive heavy frames
- **Symptom:** Battery drain or jank from continuous animations.
- **Fix:** Pause offscreen and on background, reduce frame rate or complexity, and use one instance per animation file.

### AG-18 Worklet closures capture large objects
- **Symptom:** Slow startup of a gesture or memory growth.
- **Fix:** Capture only primitives and shared values in worklets.

### AG-19 Timing differs between debug and release
- **Symptom:** Animation looks right in dev, too fast or slow in release.
- **Fix:** Judge motion in release builds and on a real device.

### AG-20 Web differences
- **Symptom:** Gesture or Reanimated feature missing or behaving differently on web.
- **Fix:** Check the library's web support and guard platform-specific features.
