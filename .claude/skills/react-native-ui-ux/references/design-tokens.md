# Design tokens and components

One visual source of truth: a small token theme and a small set of components. This is what makes an app feel designed rather than assembled.

## Contents

1. Adopt before you build
2. Where tokens live
3. Color
4. Spacing
5. Typography
6. Radius, shadows, motion
7. The component contract
8. Composition over configuration
9. When to extract a component
10. Self-critique pass

## 1. Adopt before you build

- Look for an existing system first: NativeWind/Tailwind config, Tamagui config, Restyle or Unistyles theme, `theme.ts`, `src/theme/`, `constants/Colors.ts`.
- If one exists, extend it in its own names and format. Never add a second token file beside it.
- If there is no system but screens repeat the same values, those values are your raw material: take the most frequent ones, snap them to the 4-point grid, and turn them into tokens.
- Only on a blank project do the defaults below apply as written.
- With NativeWind/Tailwind, keep tokens as CSS variables in `global.css` and the Tailwind config. The scales and names below still apply; only the storage changes.

## 2. Where tokens live

```
src/theme/
  colors.ts
  spacing.ts
  typography.ts
  radius.ts
  shadows.ts
  motion.ts
  index.ts     // re-exports: import { colors, spacing, type } from "@/theme"
```

A new app can start with one `src/theme.ts` and split it once a section grows. Either way there is exactly one entry point.

Rules:

- A visual value used twice is a token.
- Components import tokens. Screens import components (and may use spacing tokens for layout).
- No hex colors, raw font sizes or spacing literals outside `src/theme/`. A genuine one-off (an icon nudged 1 pt for optical alignment) stays inline with a comment saying why.

## 3. Color

Prefer platform semantic colors. They resolve on the device, follow light/dark mode and accessibility contrast settings, and use the user's wallpaper colors on Android 12+.

On Expo SDK 56 and later, `Color` from `expo-router` gives typed access to iOS UIKit colors and Android Material 3 colors:

```tsx
// src/theme/colors.ts
import { Platform } from "react-native";
import { Color } from "expo-router";

const pick = (ios: any, android: any, web: string) =>
  Platform.select({ ios, android, default: web })!;

export const colors = {
  background:       pick(Color.ios.systemBackground,          Color.android.dynamic.surface,          "#ffffff"),
  groupedBackground: pick(Color.ios.systemGroupedBackground,  Color.android.dynamic.surfaceContainer, "#f2f2f7"),
  label:            pick(Color.ios.label,                     Color.android.dynamic.onSurface,        "#000000"),
  secondaryLabel:   pick(Color.ios.secondaryLabel,            Color.android.dynamic.onSurfaceVariant, "#3c3c43"),
  separator:        pick(Color.ios.separator,                 Color.android.dynamic.outlineVariant,   "#c6c6c8"),
  tint:             pick(Color.ios.systemBlue,                Color.android.dynamic.primary,          "#007aff"),
  destructive:      pick(Color.ios.systemRed,                 Color.android.dynamic.error,            "#ff3b30"),
  onTint: "#ffffff",
};
```

Check that each name exists in the installed SDK's types before using it. On older SDKs or bare React Native, use `PlatformColor` with the same roles, or explicit light/dark pairs chosen with `useColorScheme()`.

Brand colors that the platform does not provide go in as explicit light/dark pairs, and the set stays tiny:

```tsx
// src/theme/brand.ts
import { useColorScheme } from "react-native";

const brand = {
  light: { accent: "#2F6B4F", onAccent: "#FFFFFF" },
  dark:  { accent: "#7CC4A0", onAccent: "#0B2117" },
} as const;

export function useBrand() {
  return brand[useColorScheme() === "dark" ? "dark" : "light"];
}
```

Notes:

- Semantic platform colors are safe at module scope. Brand pairs that depend on a hook can only be applied inside components; keep the two kinds in separate files.
- Do not pass `PlatformColor` / `Color` objects into Reanimated animated styles; they are opaque native values. Use plain color strings there.
- On Android, components that render platform colors should call `useColorScheme()` so they re-render when the theme flips.

## 4. Spacing

One scale on a 4-point grid, named by size, not by use:

```ts
// src/theme/spacing.ts
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;
```

- Lay out with `gap` and padding; avoid margins where `gap` works.
- Pick one screen edge padding (usually `spacing.md`) and use it everywhere.
- Make proximity meaningful: gap inside a row < gap between rows < gap between sections.
- If an in-between value (12, 20) keeps coming back, add it as a named step instead of scattering literals.
- When padding a `ScrollView`, put padding and `gap` on `contentContainerStyle`, not on the `ScrollView`, so content does not clip.

## 5. Typography

Name text styles; screens never set `fontSize` directly. Mirror the platform ramp so sizes feel native:

```ts
// src/theme/typography.ts
import type { TextStyle } from "react-native";
import { colors } from "./colors";

export const type = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: "700", color: colors.label },
  title:      { fontSize: 22, lineHeight: 28, fontWeight: "600", color: colors.label },
  headline:   { fontSize: 17, lineHeight: 22, fontWeight: "600", color: colors.label },
  body:       { fontSize: 17, lineHeight: 22, fontWeight: "400", color: colors.label },
  subhead:    { fontSize: 15, lineHeight: 20, fontWeight: "400", color: colors.secondaryLabel },
  caption:    { fontSize: 12, lineHeight: 16, fontWeight: "400", color: colors.secondaryLabel },
} as const satisfies Record<string, TextStyle>;
```

```tsx
// src/components/text.tsx
import { Text as RNText, type TextProps } from "react-native";
import { type } from "@/theme";

export function Text({ variant = "body", style, ...rest }: TextProps & { variant?: keyof typeof type }) {
  return <RNText style={[type[variant], style]} {...rest} />;
}
```

- With a custom font shipped as one file per weight, set the weight through `fontFamily` ("Brand-Semibold") and drop `fontWeight`.
- Text scales with the user's setting. Leave room for it: padding and `minHeight` instead of fixed heights. Use `maxFontSizeMultiplier` only on tightly constrained chrome, and never disable scaling app-wide.
- Make important or copyable text `selectable`.
- Use `fontVariant: ["tabular-nums"]` for numbers that change or line up.

## 6. Radius, shadows, motion

```ts
// src/theme/radius.ts
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 9999 } as const;
```

Pair every non-capsule radius with `borderCurve: "continuous"` for iOS-style smooth corners. Nest radii correctly: an inner element's radius equals the outer radius minus the padding between them.

```ts
// src/theme/shadows.ts  (React Native 0.76+ boxShadow)
export const shadows = {
  low:    "0 1px 2px rgba(0, 0, 0, 0.05)",
  medium: "0 4px 12px rgba(0, 0, 0, 0.10)",
  high:   "0 8px 24px rgba(0, 0, 0, 0.18)",
} as const;
```

- Two or three levels are enough. iOS is a low-shadow platform; Android uses tonal surfaces more than shadows. Do not use heavy shadows to separate white-on-white surfaces; use background contrast and grouping.
- On older React Native without `boxShadow`, keep one shadow helper in the theme that sets the iOS shadow props and Android `elevation` together.
- In dark mode, raise surfaces with a lighter background, not a darker shadow.

```ts
// src/theme/motion.ts
import { Easing } from "react-native-reanimated";

export const motion = {
  duration: { press: 120, small: 180, base: 250, large: 400 },
  easing: {
    out: Easing.bezier(0.23, 1, 0.32, 1),      // enter, exit, default
    inOut: Easing.bezier(0.77, 0, 0.175, 1),   // moving on screen
    sheet: Easing.bezier(0.32, 0.72, 0, 1),    // iOS-like sheet
  },
  spring: {
    settle: { duration: 400, dampingRatio: 1 },
    snap:   { duration: 400, dampingRatio: 0.8 },
    sheet:  { duration: 300, dampingRatio: 0.8 },
  },
} as const;
```

See `motion-and-gestures.md` for when to use each.

## 7. The component contract

Every design-system primitive defines these explicitly:

- **Variants:** visual intent, such as `primary`, `secondary`, `ghost`, `destructive`. Add one only when a real screen needs it.
- **Sizes:** `sm`, `md`, `lg`, mapped to spacing and type tokens. Default `md`.
- **States:** default, pressed, disabled, loading (and selected where it applies). This is touch: there is no hover state, so pressed feedback is mandatory.
- **Style override:** accept `style` and merge it last, so callers can adjust layout (margin, flex, alignment). If callers start overriding colors, a variant is missing.
- **Accessibility:** role, label, and state (`disabled`, `busy`, `selected`, `checked`). Icon-only controls and buttons that swap their label for a spinner need an explicit label.

```tsx
// src/components/button.tsx
import { ActivityIndicator, Pressable, type StyleProp, type ViewStyle } from "react-native";
import { colors, radius, spacing } from "@/theme";
import { Text } from "./text";

const variants = {
  primary:   { bg: colors.tint,      fg: colors.onTint },
  secondary: { bg: colors.groupedBackground, fg: colors.label },
  destructive: { bg: colors.destructive, fg: colors.onTint },
} as const;

const sizes = {
  sm: { paddingVertical: spacing.xs + 2, paddingHorizontal: spacing.sm + 4, minHeight: 36 },
  md: { paddingVertical: spacing.sm + 4, paddingHorizontal: spacing.md, minHeight: 48 },
} as const;

type Props = {
  title: string;
  onPress?: () => void;
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = "primary", size = "md", disabled, loading, style }: Props) {
  const v = variants[variant];
  const inactive = !!(disabled || loading);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      hitSlop={size === "sm" ? 6 : 0}
      style={({ pressed }) => [
        {
          backgroundColor: v.bg,
          borderRadius: radius.md,
          borderCurve: "continuous",
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
          transform: [{ scale: pressed && !inactive ? 0.97 : 1 }],
          ...sizes[size],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg as string} />
      ) : (
        <Text variant="headline" style={{ color: v.fg }}>{title}</Text>
      )}
    </Pressable>
  );
}
```

For a smooth, interruptible press scale, drive it with a Reanimated CSS transition or shared value instead of the instant `pressed` swap (see `motion-and-gestures.md`).

Do not wrap platform components that already carry the design language (native `Switch`, date pickers, stack headers, `@expo/ui` views) just to route them through the system. Native styling is the system for those.

## 8. Composition over configuration

When a component's props start describing content (`leftIcon`, `subtitle`, `footerText`, `badgeCount`, `rightAccessory`), stop adding props and accept `children` or compound parts instead:

```tsx
<ListRow onPress={openAccount}>
  <ListRow.Icon name="person.crop.circle" />
  <ListRow.Title>Account</ListRow.Title>
  <ListRow.Detail>Shipsar</ListRow.Detail>
  <ListRow.Chevron />
</ListRow>
```

Keep props for the contract: variant, size, state, style.

## 9. When to extract a component

Move a view into `src/components/` only when all three hold:

1. It appears (or is about to appear) on two or more screens.
2. It has a nameable role: Card, EmptyState, Badge, ListRow.
3. Its API is smaller than its implementation.

Path: inline JSX → component inside the screen's folder → `src/components/`. Move one step at a time. A second copy of a view is cheaper than a primitive with the wrong API.

## 10. Self-critique pass

After building or changing a screen, look at it (screenshot if you can) and check four design principles. Each failure maps to a system fix, not a local tweak:

- **Hierarchy and contrast:** is the most important thing obviously first? Fix with type ramp steps and color roles.
- **Proximity:** do related items sit closer than unrelated ones? Fix with spacing steps and `gap`.
- **Repetition:** do corners, shadows, icon weights and accents match everywhere? If not, a value escaped the theme.
- **Alignment:** do edges share axes across the screen and across screens? Fix with one edge padding.

If the same defect appears on several screens, fix the token or component, not each screen.
