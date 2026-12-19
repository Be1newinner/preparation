# Mobile accessibility: React Native and Expo

WCAG applies to mobile apps too (W3C's guidance on applying WCAG to mobile, and the EAA covers apps). Apple's and Google's platform guidance adds platform expectations.

## Contents

1. Names, roles and states
2. Grouping and reading order
3. Touch targets
4. Text size and dynamic type
5. Color, contrast and dark mode
6. Motion
7. Forms and keyboards
8. Focus, modals and navigation
9. Announcements
10. Testing on devices
11. Grep checks

## 1. Names, roles and states

```tsx
<Pressable
  accessibilityRole="button"
  accessibilityLabel="Add to cart"
  accessibilityHint="Adds the blue jacket in size M"
  accessibilityState={{ disabled: isAdding, busy: isAdding }}
  onPress={add}
>
  <PlusIcon />
</Pressable>
```

- Every touchable has a role (`button`, `link`, `checkbox`, `switch`, `tab`, `header`, `image`, `adjustable`...) and a label. Since React Native 0.71 the `role` and `aria-*` props are also accepted; be consistent within the codebase.
- The label is short and starts with the visible text; the hint says what happens, only if not obvious.
- State through `accessibilityState` (`selected`, `checked`, `expanded`, `disabled`, `busy`) or `aria-*` equivalents.
- Sliders and steppers: `accessibilityRole="adjustable"` with `accessibilityValue` and `onAccessibilityAction` for `increment`/`decrement`.
- Custom actions (swipe to delete) need `accessibilityActions` so screen reader users can reach them.
- Decorative images: `accessible={false}` or `importantForAccessibility="no"`; informative `Image` gets `accessibilityLabel`.
- Headings: `accessibilityRole="header"` on screen titles and section titles so users can jump between them.

## 2. Grouping and reading order

- Group related text into one focus stop: a list row with title, subtitle and price should be one element (`accessible` on the container with a combined label), not three stops.
- Don't group interactive children inside an `accessible` container; they become unreachable.
- Reading order follows the view hierarchy; absolute positioning can scramble it. Check with the screen reader.
- Hide off-screen or covered content from assistive technology (`importantForAccessibility="no-hide-descendants"` on Android, `accessibilityElementsHidden` on iOS) when a modal or drawer covers it.

## 3. Touch targets

- At least 44 by 44 pt (Apple) and 48 by 48 dp (Android/Material). WCAG 2.2 AA minimum is 24 by 24.
- Grow small icons with `hitSlop` or padding instead of making the icon bigger.
- Keep spacing between adjacent targets.

## 4. Text size and dynamic type

- Leave `allowFontScaling` on (the default). Never disable it globally.
- Test at the largest accessibility sizes. Use `maxFontSizeMultiplier` only to stop layout-breaking growth on very small, non-essential labels, never on body text.
- Layouts must grow: avoid fixed heights on text containers, let rows wrap, allow buttons to grow taller, use `ScrollView` where content can overflow.
- `useWindowDimensions().fontScale` lets you switch layouts (for example, stack horizontally placed items vertically) at large sizes.

## 5. Color, contrast and dark mode

- Same contrast ratios as the web: text 4.5:1 (large 3:1), icons and control borders 3:1, in light and dark themes.
- Don't rely on color alone for status, validation or charts.
- Respect the system's increased-contrast setting where your design system supports it.

## 6. Motion

- Check `AccessibilityInfo.isReduceMotionEnabled()` (and listen for changes), or Reanimated's `useReducedMotion()`, and replace large movements with fades or no animation.
- Avoid auto-playing video and parallax; provide pause.

## 7. Forms and keyboards

- Visible labels above inputs; connect them with `accessibilityLabel` or `aria-labelledby`/`accessibilityLabelledBy` (Android) as appropriate.
- `textContentType` (iOS) and `autoComplete` (Android and iOS) so password managers and autofill work (also needed for WCAG 3.3.8 and 1.3.5).
- Correct `keyboardType` and `inputMode`; `returnKeyType` and `onSubmitEditing` to move to the next field.
- Errors: show text near the field, announce them, and move screen reader focus to the first error after submit.
- Keep the focused input visible above the keyboard.

## 8. Focus, modals and navigation

- Modals: `accessibilityViewIsModal` (iOS) on the modal container and hide the background on Android so the screen reader stays inside. React Native's `Modal` helps but test it.
- After navigation, focus should land at the top of the new screen; React Navigation and expo-router headers are announced, but custom headers need `header` role.
- Move screen reader focus deliberately when needed with `AccessibilityInfo.setAccessibilityFocus(findNodeHandle(ref))` (for example to an error summary).
- Support external keyboards on tablets: focusable elements and visible focus where the platform shows it.

## 9. Announcements

- Announce results of actions that don't move focus: `AccessibilityInfo.announceForAccessibility('Added to cart')`.
- For changing regions on Android, `accessibilityLiveRegion="polite"`.
- Toasts and snackbars must be announced and stay long enough to read; don't put the only copy of important information in them.

## 10. Testing on devices

- iOS: VoiceOver (triple-click side button shortcut), Accessibility Inspector in Xcode, Larger Text, Reduce Motion, Bold Text, Increase Contrast.
- Android: TalkBack, Accessibility Scanner app, font size and display size at maximum, remove animations.
- React Native Testing Library: query with `getByRole('button', { name: 'Add to cart' })` and `getByLabelText`; a failing role query usually means a missing role or label.
- Automated device checks: Xcode's accessibility audit in UI tests (`performAccessibilityAudit`), Android's Accessibility Test Framework in Espresso; Maestro flows can assert on accessibility labels.

## 11. Grep checks

```bash
# touchables without a role or label (review each)
rg -n "<(Pressable|TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback)\b" -g '*.tsx' -g '*.jsx'
rg -n "accessibilityRole|role=" -g '*.tsx' -g '*.jsx' | wc -l
# font scaling disabled
rg -n "allowFontScaling=\{?false|maxFontSizeMultiplier=\{?1\b" -g '*.tsx' -g '*.jsx'
# images that may need labels
rg -n "<Image\b(?![^>]*accessib)" --pcre2 -g '*.tsx' -g '*.jsx'
```
