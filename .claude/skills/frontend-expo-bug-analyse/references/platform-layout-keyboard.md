# Platform differences, layout, safe areas and keyboard

"Works on iOS but not on Android" is one of the most common reports. Test on a real Android device with a notch or punch-hole and gesture navigation, and on a small iPhone. Check `Platform.OS` branches and `.ios.tsx` / `.android.tsx` files for logic that drifted apart.

## Contents

- Platform differences: PL-01 to PL-16
- Layout and styling: PL-17 to PL-28
- Safe areas and system bars: PL-29 to PL-34
- Keyboard: PL-35 to PL-42
- Screens, orientation and themes: PL-43 to PL-48

## Platform differences

### PL-01 Shadows
- **Symptom:** Shadow visible on iOS, missing on Android (or the reverse).
- **Cause:** iOS used `shadow*` props, Android used `elevation`; older code differs per platform.
- **Fix:** Use `boxShadow` (New Architecture, cross-platform) or set both; Android elevation also needs a background color.

### PL-02 `overflow: 'hidden'` and border radius
- **Symptom:** Children leak past rounded corners on Android, or shadows clipped on iOS.
- **Fix:** Put the shadow on an outer view and `overflow: 'hidden'` with the radius on an inner view.

### PL-03 Text rendering differences
- **Symptom:** Text cut off at the bottom on Android, different line heights, extra font padding.
- **Fix:** Set `lineHeight` explicitly, consider `includeFontPadding: false` on Android, `textAlignVertical`, and avoid fixed heights on text containers.

### PL-04 Fonts render with the wrong weight on Android
- **Cause:** Android does not synthesize weights for custom fonts by `fontWeight`; each weight is a separate font family name.
- **Fix:** Load each weight and reference it by family name. See `media-assets-fonts.md` MA-09.

### PL-05 Hardware back button
- **Symptom:** Back exits the app or skips a step on Android.
- **Fix:** See `navigation-deep-links.md` NV-10 and NV-11.

### PL-06 Permissions differ
- **Symptom:** Feature works on iOS but fails on Android, or the reverse.
- **Fix:** See `device-features-notifications.md`.

### PL-07 `Alert.alert` differences
- **Symptom:** Third button missing, cancel behaviour differs, `Alert.prompt` crashes on Android.
- **Cause:** Android supports up to three buttons and no prompt; tapping outside dismisses on Android only with `cancelable`.
- **Fix:** Use a custom modal for prompts and test both platforms.

### PL-08 Date and time pickers
- **Symptom:** Picker opens as a dialog on Android and inline on iOS; `onChange` fires on dismiss with no value.
- **Fix:** Handle the Android dismissed event, and render per-platform UI.

### PL-09 `TouchableOpacity` and `Pressable` ripple
- **Symptom:** No feedback on Android, or ripple overflows.
- **Fix:** Use `Pressable` with `android_ripple` and a container with `overflow: 'hidden'` for bounded ripple.

### PL-10 Status bar behaviour
- **Symptom:** Status bar text invisible on one theme or one platform, or content under the status bar on Android.
- **Fix:** Set `style` per screen with `expo-status-bar` and handle edge-to-edge insets (PL-30).

### PL-11 `Linking.canOpenURL` returns false
- **Cause:** iOS needs `LSApplicationQueriesSchemes`; Android 11+ needs `<queries>` entries for package visibility.
- **Fix:** Add them through app config and rebuild, or just call `openURL` and catch the error.

### PL-12 Share, clipboard and file behaviour
- **Symptom:** Sharing a file works on iOS but not on Android.
- **Fix:** Use `expo-sharing` with a file URI the system can read; Android needs content URIs for other apps.

### PL-13 `Platform.select` and file extensions drift
- **Symptom:** A fix was applied to `Button.ios.tsx` but not `Button.android.tsx`.
- **Fix:** Keep shared logic in one file and only platform UI in split files; grep for both when fixing.

### PL-14 OS version gaps
- **Symptom:** Crash on old Android or iOS only.
- **Cause:** An API used above the minimum version, newer JS features in a polyfill-dependent path, WebView differences.
- **Fix:** Check `Platform.Version` before newer APIs and test the minimum supported OS.

### PL-15 Manufacturer differences (Android)
- **Symptom:** Background tasks killed, notifications delayed, fonts or dark mode forced on Samsung, Xiaomi, Huawei and similar.
- **Fix:** Test on popular OEM devices; respect battery optimization behaviour; do not rely on exact background timing.

### PL-16 iPad and Android tablets
- **Symptom:** Layout broken on tablets, multitasking split view causes wrong dimensions, app rejected for iPad issues.
- **Fix:** Use `useWindowDimensions` (not `Dimensions.get` at module load), support resizing, and set `supportsTablet` correctly.

## Layout and styling

### PL-17 Flex direction default
- **Symptom:** Web-style layout renders vertically.
- **Cause:** React Native defaults to `flexDirection: 'column'` and `alignItems: 'stretch'`, and `flexShrink` defaults to 0.
- **Fix:** Set direction explicitly; add `flexShrink: 1` to text in rows so it wraps instead of overflowing.

### PL-18 Text overflow in rows
- **Symptom:** Long names push icons off screen.
- **Fix:** `flex: 1` or `flexShrink: 1` on the text, `numberOfLines`, and test with long and translated strings.

### PL-19 Fixed sizes
- **Symptom:** Content clipped at large font sizes or on small screens.
- **Fix:** Use min heights, padding and flexible layout; test at the largest accessibility text size.

### PL-20 Percentages and `Dimensions` read once
- **Symptom:** Wrong size after rotation, split view or foldable unfold.
- **Fix:** `useWindowDimensions` or `onLayout`.

### PL-21 Absolute positioning and `zIndex`
- **Symptom:** Overlay hidden behind siblings on Android, or touches pass through.
- **Cause:** On Android, `elevation` also affects stacking; `zIndex` only applies among siblings.
- **Fix:** Order siblings, match elevation, or render overlays in a portal or modal.

### PL-22 Touch targets too small or blocked
- **Symptom:** Button hard to tap, or does not respond at all.
- **Cause:** Small hit area, an invisible absolute view on top, `pointerEvents` misuse.
- **Fix:** At least 44 pt or 48 dp targets with `hitSlop`; check the element inspector for overlays.

### PL-23 `ScrollView` does not scroll
- **Cause:** Parent with no bounded height, `flex: 1` in `contentContainerStyle`, a gesture handler capturing touches.
- **Fix:** Bound the parent, use `flexGrow: 1` in `contentContainerStyle`, check gesture configuration.

### PL-24 `gap` and newer style props
- **Symptom:** Style ignored on an older React Native version or on web.
- **Fix:** Check the React Native version supports the prop; avoid mixing with margin hacks.

### PL-25 Hairline and pixel rounding
- **Symptom:** 1px gaps between views, borders that disappear on some densities.
- **Fix:** `StyleSheet.hairlineWidth`, `PixelRatio.roundToNearestPixel`, avoid fractional sizes in tight layouts.

### PL-26 Images stretching layout
- **Symptom:** Image with no size renders at 0x0 or pushes layout.
- **Fix:** Always give remote images a size or `aspectRatio`.

### PL-27 Transparent `Modal` and `statusBarTranslucent`
- **Symptom:** Modal backdrop does not cover the status bar on Android, or the content shifts.
- **Fix:** Set `statusBarTranslucent` and `navigationBarTranslucent` where supported, or use a native modal screen.

### PL-28 Styles from the wrong theme
- **Symptom:** Hard-coded colors invisible in dark mode.
- **Fix:** Use theme tokens and `useColorScheme`; check `userInterfaceStyle` in app config.

## Safe areas and system bars

### PL-29 Content under the notch, Dynamic Island or home indicator
- **Fix:** `react-native-safe-area-context` with `SafeAreaProvider` at the root and `useSafeAreaInsets` or `SafeAreaView` from that package (not the deprecated core one); apply insets to scroll content, not just outer views.

### PL-30 Android edge-to-edge
- **Symptom:** Content drawn behind the status bar and gesture bar on Android, buttons unreachable at the bottom.
- **Cause:** Android 15+ targets enforce edge-to-edge, and recent Expo SDKs enable it by default.
- **Fix:** Apply safe area insets on Android too; test with three-button and gesture navigation.

### PL-31 Double insets
- **Symptom:** Extra empty space at the top or bottom.
- **Cause:** A native header or tab bar already handles the inset and the screen adds it again.
- **Fix:** Apply insets only where no navigator chrome handles them; use `edges` to choose sides.

### PL-32 Insets wrong in modals or on first frame
- **Fix:** Make sure the provider wraps modals; use `initialWindowMetrics` to avoid a jump.

### PL-33 Bottom sheets and the home indicator
- **Fix:** Add the bottom inset to sheet content.

### PL-34 Landscape insets
- **Symptom:** Content under the notch in landscape.
- **Fix:** Apply left and right insets too.

## Keyboard

### PL-35 Keyboard covers the input
- **Fix:** Use a keyboard-aware solution: `KeyboardAvoidingView` with `behavior="padding"` on iOS (and testing on Android), or `react-native-keyboard-controller`. Check `softwareKeyboardLayoutMode` (`resize` or `pan`) on Android.

### PL-36 `KeyboardAvoidingView` misbehaves
- **Cause:** Wrong `keyboardVerticalOffset` (missing header height), nested inside a `ScrollView`, different behaviour needed per platform, edge-to-edge on Android.
- **Fix:** Put it at the screen root, pass the header height, test both platforms.

### PL-37 Taps ignored while keyboard is open
- **Symptom:** First tap on a button only dismisses the keyboard.
- **Fix:** `keyboardShouldPersistTaps="handled"` on the scroll container.

### PL-38 Keyboard does not dismiss
- **Fix:** `keyboardDismissMode` on scroll views, or `Keyboard.dismiss()` on background press.

### PL-39 Wrong keyboard type or return key
- **Fix:** Set `keyboardType`, `inputMode`, `returnKeyType`, `autoComplete` and `textContentType`. See `forms-input.md`.

### PL-40 Focus chain broken
- **Symptom:** "Next" does not move to the next field.
- **Fix:** Refs on inputs, `onSubmitEditing` focusing the next, `submitBehavior` (or `blurOnSubmit` on older versions) set correctly.

### PL-41 Keyboard events differ
- **Cause:** Android does not fire `keyboardWillShow` and `keyboardWillHide`.
- **Fix:** Use `keyboardDidShow` and `keyboardDidHide` on Android or a library that unifies them.

### PL-42 Layout jumps when the keyboard animates
- **Fix:** Animate with the keyboard frame (keyboard-controller or Reanimated's keyboard hooks) instead of reacting after the fact.

## Screens, orientation and themes

### PL-43 Orientation lock ignored
- **Fix:** Set `orientation` in app config (native, needs rebuild) or use `expo-screen-orientation`; iPad multitasking may ignore locks.

### PL-44 Foldables and resizable windows
- **Fix:** Respond to dimension changes; do not cache sizes at startup.

### PL-45 Dark mode not updating
- **Cause:** `userInterfaceStyle` missing in app config (defaults to light), colors read once at module scope.
- **Fix:** Set `userInterfaceStyle: "automatic"`, read the scheme in components.

### PL-46 Font scale breaks layout
- **Fix:** Test at the largest size; use `maxFontSizeMultiplier` sparingly on tight elements only.

### PL-47 Display cutouts and rounded corners on Android
- **Fix:** Respect insets; do not put tap targets in corners.

### PL-48 Simulator-only success
- **Symptom:** Works in the simulator, fails on device (camera, push, biometrics, performance, network to `localhost`).
- **Fix:** Verify on a real device before closing the bug.
