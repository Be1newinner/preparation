# Platform-native UI

An app feels native when it uses the platform's own structures and behaves the way the user's fingers expect. Configure the platform; do not rebuild it.

## Contents

1. One idiom per platform
2. Navigation and headers
3. Tabs
4. Sheets, modals, alerts and menus
5. Controls
6. Icons
7. Lists and grouping
8. Safe areas, scrolling and layout
9. Keyboard and forms
10. Materials, blur and gradients
11. Library preferences

## 1. One idiom per platform

- iOS follows Apple's Human Interface Guidelines: large titles, inset-grouped lists, sheets with detents, SF Symbols, low shadows, continuous corners, edge-swipe back.
- Android follows Material Design 3: top app bars, navigation bars, tonal surfaces, dynamic color, Material Symbols, ripple feedback, predictive back.
- Never put one platform's costume on the other: no FAB or ripple in an iOS-idiom screen; no iOS back chevron, large-title text or iOS-style switch drawn by hand on Android.
- A deliberate, brand-led, platform-neutral look is fine when it is a documented choice. Even then, keep platform behaviors: back gestures, system sheets, text selection, accessibility.

## 2. Navigation and headers

- Use a native stack (Expo Router `Stack`, or `@react-navigation/native-stack` on `react-native-screens`). Never a JS-driven stack for primary navigation.
- Screen titles come from the header (`title`, `headerLargeTitleEnabled` on iOS). Do not hide the header and draw a `<Text>` title plus a custom back button; that loses back-swipe, large-title collapse, scroll-to-top and accessibility.
- Put header actions where the platform puts them: trailing bar buttons on iOS, top app bar actions on Android. Cancel / Done for modal flows go in the header.
- Use the platform's transition for push and modal. Do not override durations or slide directions.
- Deep-link every screen that someone might share or return to.
- Destructive actions confirm or offer undo; routine reversible actions offer undo instead of a confirmation alert.

## 3. Tabs

- Use the platform tab bar (Expo Router `NativeTabs`, or native bottom tabs). Avoid a custom floating, pill-shaped, shadowed tab bar hovering above the home indicator.
- Three to five tabs. Tabs are peers: switching tabs does not slide or animate.
- Tab icons come from the platform icon family, with a filled variant for the selected state where the platform does that.
- Each tab keeps its own navigation stack and scroll position. Tapping the active tab scrolls to top or pops to root.

## 4. Sheets, modals, alerts and menus

- For picking, composing or a short task, use a native sheet (`presentation: "formSheet"` with detents, or a native bottom sheet such as `@expo/ui`'s). It gets a grabber, swipe-to-dismiss and correct keyboard handling for free.
- Avoid the custom centered "web modal" for anything except a short, consequential confirmation, and use the native alert for that.
- A sheet closes by dragging down or by Cancel/Done. A lone "X" in a corner is not enough.
- Use native context menus (long-press menus, `Link.Menu` / `Link.Preview` in Expo Router on iOS) and native action sheets instead of hand-built popovers.
- Alerts are for uncommon, irreversible decisions. They are not for success messages (update the UI instead) or for field validation (show it inline).

## 5. Controls

- Use native controls: `Switch`, segmented control, slider, date/time picker, picker or menu. On Expo SDK 56+, `@expo/ui` renders real SwiftUI and Jetpack Compose controls; check it before reaching for a community library or a hand-built control.
- Native controls already carry pressed states, haptics and accessibility. Do not wrap them just to restyle them.
- Every enabled control does what it says: search filters, Save commits, a setting changes behavior. An empty handler or a "Saved!" alert is not an implementation.

## 6. Icons

- One family per platform: SF Symbols on iOS (`expo-symbols` `SymbolView`), Material Symbols on Android. Every icon needs an Android source; SF Symbols do not exist there.
- Match icon weight to adjacent text weight and size icons to the text they sit beside.
- Never use emoji as icons for tabs, buttons or empty states.
- Icon-only buttons have an accessibility label and a 44 × 44 pt hit area.

## 7. Lists and grouping

- Settings-like screens and short fixed lists use grouped lists (iOS inset-grouped, Material sections, `@expo/ui` `List`). Group with background and hairline separators (`StyleSheet.hairlineWidth`, semantic separator color), not boxes.
- Long or unknown-length content (feeds, search results, catalogs) uses a virtualized list (FlashList, FlatList, Legend List). See `performance.md`.
- Full-width rows highlight their background on press; they do not scale.
- Swipe actions use the platform pattern (Gesture Handler `Swipeable`), always with another way to reach the same action (a menu or an edit mode).
- Pull-to-refresh uses `RefreshControl`.
- Format large numbers compactly ("1.4K", "38K") with `Intl.NumberFormat`, and dates with `Intl.DateTimeFormat`.

## 8. Safe areas, scrolling and layout

- Let the header, tab bar and `contentInsetAdjustmentBehavior="automatic"` on `ScrollView`, `FlatList` and `SectionList` handle insets. Otherwise use `react-native-safe-area-context`. Never React Native's removed `SafeAreaView`, and never a hardcoded top margin.
- Account for both top and bottom insets, and for landscape left/right insets.
- A screen whose root is a list does not wrap it in another `ScrollView`. Full-bleed screens (camera, map, canvas) need neither.
- In a stack route, make the scroll view the first child so large titles collapse correctly.
- Use flexbox and `useWindowDimensions`, not `Dimensions.get()`. On tablets and foldables, constrain content width and use two panes where the platform would.
- Support both orientations unless the product truly cannot (camera, games).

## 9. Keyboard and forms

- The focused field and the primary action stay visible when the keyboard opens. Use `react-native-keyboard-controller` (`KeyboardAwareScrollView`, `KeyboardStickyView`) to follow the real keyboard frame. Avoid `Keyboard.addListener` plus a timed animation.
- Set `keyboardShouldPersistTaps="handled"` on scrollable forms and search results so buttons receive the first tap.
- Give every input the right `keyboardType`, `textContentType` (iOS), `autoComplete`, `autoCapitalize`, `autoCorrect` and `returnKeyType`, and move focus to the next field on submit.
- Never block paste. Turn off autocorrect and capitalization for emails, codes and usernames.
- Labels sit above fields, not only as placeholders. Errors appear inline under the field, and focus moves to the first error on submit.
- Keep the submit button enabled until the request starts, then show progress in place. Do not dismiss a form until its save succeeds; keep the draft on failure.

## 10. Materials, blur and gradients

- Use the platform's materials for overlays: `expo-blur` for blur, `expo-glass-effect` for iOS liquid glass where available. Keep blur static; crossfade it rather than animating intensity.
- Gradients are a design choice, not a default. Use them to say something (a brand moment, a photo scrim for legible text), not to fill empty space. On the New Architecture, `experimental_backgroundImage` supports CSS gradients; otherwise `expo-linear-gradient`.
- Use `boxShadow` (React Native 0.76+) instead of legacy shadow props where available; see `design-tokens.md` for elevation levels.

## 11. Library preferences

| Need | Prefer | Avoid |
| --- | --- | --- |
| Images | `expo-image` | `Image` from react-native for remote images, `<img>` |
| Safe areas | `react-native-safe-area-context` | RN `SafeAreaView` |
| Touchables | `Pressable`, Gesture Handler buttons | `TouchableOpacity` and friends |
| Gestures | `react-native-gesture-handler` | `PanResponder` |
| Animation | `react-native-reanimated` | core `Animated` for anything gesture-driven |
| Video / audio | `expo-video`, `expo-audio` | `expo-av` |
| Icons | `expo-symbols` (iOS), Material Symbols (Android) | emoji, mixed icon sets |
| Keyboard | `react-native-keyboard-controller` | manual `Keyboard` listeners |
| Navigation | native stack, native tabs | JS stack, custom tab bars |
| Platform check | `process.env.EXPO_OS` in Expo apps (tree-shakes) | scattered `Platform.OS` branches |

Always check the installed versions; APIs differ between major versions of these libraries.
