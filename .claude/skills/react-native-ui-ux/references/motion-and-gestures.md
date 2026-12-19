# Motion, gestures and haptics

Mobile motion differs from web motion in three ways, and every rule here follows from them:

1. **There is no hover.** Anything the web puts on hover has to live in press, position, or nowhere.
2. **There are two runtimes.** React renders on the JS (React Native) runtime; Reanimated worklets run on the UI runtime every frame. Motion that depends on the JS runtime stutters the moment the app does anything else.
3. **The finger is on the element.** Gestures are the primary input, so interruptibility and velocity handoff are the baseline, not polish.

Make the call, state the reasoning in one line, write the code. Do not offer a menu of motion options.

## Contents

1. The build sequence
2. Should it animate? The frequency gate
3. Name the purpose
4. Pick the cheapest tool
5. Pick the properties
6. Spring or timing, and the values
7. Keep it on the UI thread
8. Press feedback
9. Gestures
10. Haptics
11. Reduced motion and large text
12. Setup that silently breaks motion
13. Never ship

## 1. The build sequence

Run these in order. Steps 2 and 3 can end with zero lines of code, and that is often the right answer.

1. Should this animate at all?
2. What is it for?
3. Which tool, the cheapest that works?
4. Which properties?
5. Spring or timing, with which values?
6. Is it on the UI thread?
7. How does it degrade with reduced motion and large text?

## 2. Should it animate? The frequency gate

| How often the user sees it | Decision |
| --- | --- |
| 100+ times a day: tab switches, keyboard, scrolling, toggles in settings | No custom animation. Platform default or nothing. |
| Tens of times a day: press feedback, row selection, list navigation | Nearly invisible only: under 150 ms, or nothing. |
| Occasionally: sheets, toasts, onboarding steps, expanding a section | Standard animation. |
| Rarely or once: success, first-run, celebration, empty-state illustration | This is where the delight budget lives. |

Tab switches never slide: tabs are peers, and sliding implies a hierarchy that does not exist. Routine screens just appear; they do not replay staggered entrances on every visit.

## 3. Name the purpose

In one word: **feedback**, **spatial continuity**, **state change**, **smoothing a jarring change**, **explanation**, or **delight** (rare tier only). If you cannot name it, do not build it.

Spend motion in one orchestrated moment rather than scattering small effects everywhere. One well-made success sequence beats fade-ups on every card.

## 4. Pick the cheapest tool

Stop at the first row that fits.

| Need | Tool |
| --- | --- |
| A state flips with no gesture: press, toggle, color | Reanimated CSS transition (`transitionProperty`, Reanimated 4+) |
| Loop, multi-step, or plays on mount | Reanimated CSS animation (keyframes) |
| Element mounts/unmounts, or a list reflows | Layout animations (`entering`, `exiting`, `itemLayoutAnimation`) |
| Anything a finger drives, or derived from scroll | `useSharedValue` + gesture + `useAnimatedStyle` |
| Screen to screen | Native stack transition. Never hand-rolled. |
| Bottom sheet that is its own screen | `presentation: "formSheet"` with detents |
| Tab bar | Native tabs |
| Context menu, peek and pop | Native menus (`Link.Menu`, `Link.Preview` on iOS) |
| Collapsing large title | `headerLargeTitleEnabled` on the native stack |
| Pull to refresh | `RefreshControl` |
| UI that follows the keyboard | `react-native-keyboard-controller` |
| Illustration, celebration, empty state | Lottie or Rive (never for UI state) |
| Huge animated scene, custom drawing, charts | `@shopify/react-native-skia` |

Use a shared value only when the value is continuous or interruptible. A press scale is a transition; a drag is a shared value. On Reanimated 3, CSS transitions do not exist, so use `withTiming` / `withSpring` on shared values.

Install animation libraries with `npx expo install` in Expo apps so versions match the SDK.

## 5. Pick the properties

- `transform` and `opacity` are cheap. `width`, `height`, `margin`, `padding`, `top`, `left`, `flex` and `gap` re-run layout every frame for the element and its siblings.
- Exception: an absolutely positioned element with no children (a progress fill, a tab indicator) may animate `width`, which keeps its corner radius intact.
- Never animate from `scale(0)`. Start from `scale(0.9 to 0.97)` with `opacity: 0`.
- Transform order matters: `[{ translateY }, { scale }]` moves, then scales. Keep translate first unless you want the multiplication.
- Do not animate Android `elevation` or blur intensity; crossfade the opacity of a static layer instead.
- Percent translations are relative to the element: `translateY: "100%"` moves a sheet by its own height.
- Never animate to a hard-coded height; text size changes it. Measure with `onLayout` or animate a transform.

## 6. Spring or timing, and the values

**If a finger was involved, use a spring.** Springs carry velocity through an interruption; timing curves restart from zero. Everything else uses timing.

Springs, using duration and damping ratio (the designer-friendly form Reanimated supports):

| Interaction | Config |
| --- | --- |
| Settle, no overshoot | `{ duration: 400, dampingRatio: 1 }` |
| Snap back or reposition after a drag | `{ duration: 400, dampingRatio: 0.8, velocity }` |
| Sheet, drawer | `{ duration: 300, dampingRatio: 0.8, velocity }` |
| Must not cross an edge | add `overshootClamping: true` |

Bounce only when the gesture carried momentum. Overshoot on a card you flicked feels right; overshoot on a menu that faded in feels wrong.

Easing, for motion without a finger on it:

| Situation | Curve |
| --- | --- |
| Entering, exiting, default | strong ease-out: `Easing.bezier(0.23, 1, 0.32, 1)` |
| Moving or morphing on screen | ease-in-out: `Easing.bezier(0.77, 0, 0.175, 1)` |
| iOS-like sheet | `Easing.bezier(0.32, 0.72, 0, 1)` |
| Constant motion (progress, marquee) | linear |

Never use ease-in on UI: it starts slowly exactly when the user is watching. In Reanimated CSS transitions use `cubicBezier(...)` from `react-native-reanimated`, not a `'cubic-bezier(...)'` string.

Durations:

| Element | Duration |
| --- | --- |
| Press feedback | 100-150 ms |
| Toggle, chip, small state change | 150-200 ms |
| Sheet, modal, drawer | spring, about 300 ms perceived |
| Screen transition | platform default; do not override |

UI animations stay under about 300 ms. Match the platform for navigation; be quicker everywhere else.

## 7. Keep it on the UI thread

- Never `setState` from a gesture or scroll handler. One React render per frame is the most common cause of jank. Use a shared value and `useAnimatedStyle`; React does not re-render at all.
- Never call back to the JS runtime on every frame. `scheduleOnRN(fn, ...args)` from `react-native-worklets` (the Reanimated 4 replacement for the removed `runOnJS`) belongs in `onEnd`, or in a `useAnimatedReaction` that fires when a threshold is crossed.
- Never read or write a shared value during render. Touch shared values only in worklets, handlers and effects, with `.get()` / `.set()` so the React Compiler can follow them.
- Functions called from a worklet must be worklets themselves (`'worklet'` directive), or they throw on device.
- On ProMotion iPhones, make sure `CADisableMinimumFrameDurationOnPhone` is `true` in `Info.plist` (recent Expo SDKs set it). The frame budget is then 8 ms, which is why the UI thread matters even more.

## 8. Press feedback

- Show feedback on press-in; commit the action on press-out. Waiting for the tap to finish feels dead.
- Button-like elements: `scale` to about 0.97 in 100-150 ms, or a slight dim. Scale carries the label and icon with it, which reads as physical.
- Full-width list rows: highlight the background instead of scaling, otherwise the whole screen seems to squish.
- Android ripple belongs in a Material-styled app. In a custom-designed app, the same subtle scale on both platforms is more coherent.
- Minimum hit area 44 × 44 pt (48 × 48 dp). Use `hitSlop` when the visual is smaller, and `pressRetentionOffset` so a drifting finger does not cancel an intended press.
- Prefer `Pressable` (or Gesture Handler's buttons) over `TouchableOpacity`, whose washed-out flash looks dated.

```tsx
import { Pressable, type PressableProps } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export function PressableScale({ children, onPress, ...rest }: PressableProps) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={() => scale.set(withTiming(0.97, { duration: 120, easing: EASE_OUT }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 160, easing: EASE_OUT }))}
      onPress={onPress}
      style={style}
    >
      {children}
    </AnimatedPressable>
  );
}
```

## 9. Gestures

- Use `react-native-gesture-handler`, never `PanResponder`. Check the installed major version: v2 uses the builder API (`Gesture.Pan()` wrapped in `useMemo`); v3 uses hooks (`usePanGesture`).
- `GestureHandlerRootView` must wrap the app root, or gestures silently do nothing (or crash).
- Gesture callbacks run on the UI thread when Reanimated is installed. Calling a normal JS function (state setter, navigation, haptics) directly from them crashes or misbehaves; schedule it with `scheduleOnRN`.
- Dismiss and commit on velocity or distance; a quick flick should be enough.
- At boundaries, use rubber-band resistance rather than a hard stop.
- Hand the release velocity to the spring so motion continues naturally.
- Every gesture-only action (swipe to delete, pinch, drag to reorder) has a tap or menu alternative for users who cannot or do not perform the gesture, and for screen readers.
- Compose gestures deliberately (simultaneous, exclusive, race) and make sure a horizontal swipe on a row does not fight the vertical list scroll.

## 10. Haptics

Haptics, used sparingly, make an app feel expensive. Used everywhere, users turn them off.

| Moment | Call (`expo-haptics`) |
| --- | --- |
| Value ticks past a step: picker, slider detent, segmented control | `selectionAsync()` |
| Something snaps into place, a sheet detent catches, a drag commits | `impactAsync(ImpactFeedbackStyle.Light)` |
| A heavy object lands, a destructive action fires | `impactAsync(ImpactFeedbackStyle.Medium)` |
| An operation succeeds or fails | `notificationAsync(NotificationFeedbackType.Success / Error)` |

Rules:

- Fire in the same frame as the visual, at the causal moment (the detent catching), not when the animation ends.
- One per user action. Never on scroll, per frame, or on an entrance the user did not cause.
- Never the only feedback. Many users disable haptics, and many Android devices barely produce them.
- Native controls (`Switch`, pickers) already include haptics; do not double them.

## 11. Reduced motion and large text

```tsx
import { useReducedMotion, ReduceMotion, withSpring } from "react-native-reanimated";

const reduced = useReducedMotion();
// per animation:
withSpring(0, { duration: 300, dampingRatio: 0.8, reduceMotion: ReduceMotion.System });
```

Reduced motion means fewer and gentler, not none: keep opacity and color changes that explain a state change; drop translation, scale, parallax, overshoot and looping decoration. Screen transitions become a fade. Ship this with the animation, not later.

## 12. Setup that silently breaks motion

Check these first when "the animation doesn't run":

- Versions installed through `npx expo install` so they match the SDK. Reanimated 4 needs `react-native-worklets` and the New Architecture.
- The worklets Babel plugin: automatic with `babel-preset-expo`; in bare React Native it must be added and must be last.
- `GestureHandlerRootView` at the root.
- Judging feel in Expo Go, the simulator, or a debug build. Feel is only verified on a release build on the slowest supported device.

## 13. Never ship

| Never | Instead |
| --- | --- |
| `PanResponder` | Gesture Handler |
| `setState` in a gesture or scroll handler | shared value + `useAnimatedStyle` |
| `runOnJS` (removed in Reanimated 4) | `scheduleOnRN` from `react-native-worklets` |
| A JS callback every frame | `onEnd`, or `useAnimatedReaction` at a threshold |
| Animating `height`, `width`, `margin`, `top`, `flex` | `transform` + `opacity` |
| Animating blur intensity or Android `elevation` | crossfade a static layer |
| `entering` animations on virtualized list rows | animate the container, or `itemLayoutAnimation` |
| Screen transitions rebuilt in JS | native stack `animation` option |
| Sliding tab switches | `animation: "none"` |
| Ease-in on UI | strong ease-out |
| `scale(0)` entrances | `scale(0.95)` + `opacity: 0` |
| Staggered fade-in on every list, every visit | entrances only for rare or first-time moments |
| Perpetual decorative loops on working screens | a single purposeful moment, paused under reduced motion |
| A haptic per frame, or as the only feedback | one per commit, paired with a visual |
| Judging feel in a simulator or debug build | release build on a slow device |

When you deliver motion, add a few lines: the frequency tier and purpose, the tool and values, and what to feel-check on a device (flick it, interrupt it mid-flight, reverse it, try it on the slowest Android you have).
