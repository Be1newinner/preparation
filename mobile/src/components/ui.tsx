import { Ionicons } from "@expo/vector-icons";
import { Link, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { messageOf } from "@/api/hooks";
import type { Tone } from "@/lib/tones";
import { radius, space, useColors } from "@/theme";

/** Building blocks shared by every screen (the web dashboard's Card, StatusBadge, Button). */

export function Screen({
  children,
  onRefresh,
  refreshing = false,
}: {
  children: ReactNode;
  onRefresh?: () => unknown;
  refreshing?: boolean;
}) {
  const c = useColors();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={c.muted} /> : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

export function H1({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={[styles.h1, { color: c.text }]} accessibilityRole="header">{children}</Text>;
}

export function Body({ children, style, muted, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean; numberOfLines?: number }) {
  const c = useColors();
  return (
    <Text style={[styles.body, { color: muted ? c.muted : c.text }, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export function Small({ children, style, muted = true }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean }) {
  const c = useColors();
  return <Text style={[styles.small, { color: muted ? c.muted : c.text }, style]}>{children}</Text>;
}

export function Card({ children, style, highlight }: { children: ReactNode; style?: StyleProp<ViewStyle>; highlight?: boolean }) {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: highlight ? c.primary : c.border }, style]}>{children}</View>
  );
}

export function CardTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.cardTitleRow}>
      <Text style={[styles.cardTitle, { color: c.text }]} accessibilityRole="header">
        {children}
      </Text>
      {right}
    </View>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  const c = useColors();
  const colors: Record<Tone, [string, string]> = {
    success: [c.successBg, c.success],
    warning: [c.warningBg, c.warning],
    danger: [c.dangerBg, c.danger],
    neutral: [c.neutralBg, c.text],
  };
  const [bg, fg] = colors[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{children}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

type ButtonVariant = "primary" | "outline" | "ghost" | "danger";

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled,
  loading,
  icon,
  small,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  small?: boolean;
}) {
  const c = useColors();
  const bg = variant === "primary" ? c.primary : variant === "danger" ? c.danger : "transparent";
  const fg = variant === "primary" || variant === "danger" ? c.onPrimary : variant === "outline" ? c.text : c.primary;
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: bg, borderColor: variant === "outline" ? c.border : bg, opacity: off ? 0.55 : pressed ? 0.8 : 1 },
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={fg} /> : icon ? <Ionicons name={icon} size={16} color={fg} /> : null}
      <Text style={[styles.buttonText, small && styles.buttonTextSmall, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

/** A tappable row that opens another screen. */
export function LinkRow({ href, title, subtitle, right }: { href: Href; title: string; subtitle?: string | null; right?: ReactNode }) {
  const c = useColors();
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        style={({ pressed }) => [styles.linkRow, { borderColor: c.border, opacity: pressed ? 0.6 : 1 }]}
      >
        <View style={styles.flex}>
          <Text style={[styles.body, { color: c.text, fontWeight: "500" }]}>{title}</Text>
          {subtitle ? <Text style={[styles.small, { color: c.muted }]} numberOfLines={2}>{subtitle}</Text> : null}
        </View>
        {right}
        <Ionicons name="chevron-forward" size={16} color={c.muted} />
      </Pressable>
    </Link>
  );
}

export function TextArea(props: TextInputProps & { label: string }) {
  const c = useColors();
  const { label, style, ...rest } = props;
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      <TextInput
        multiline
        textAlignVertical="top"
        autoCorrect
        placeholderTextColor={c.muted}
        accessibilityLabel={label}
        style={[styles.input, styles.textarea, { color: c.text, borderColor: c.border, backgroundColor: c.card }, style]}
        {...rest}
      />
    </View>
  );
}

export function Input(props: TextInputProps & { label: string }) {
  const c = useColors();
  const { label, style, ...rest } = props;
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      <TextInput
        placeholderTextColor={c.muted}
        accessibilityLabel={label}
        style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.card }, style]}
        {...rest}
      />
    </View>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  const c = useColors();
  if (!children) return null;
  return (
    <View style={[styles.errorBox, { backgroundColor: c.dangerBg }]} accessibilityLiveRegion="polite">
      <Text style={[styles.small, { color: c.danger }]}>{children}</Text>
    </View>
  );
}

export function Notice({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  const c = useColors();
  const bg = tone === "success" ? c.successBg : tone === "warning" ? c.warningBg : tone === "danger" ? c.dangerBg : c.subtle;
  return <View style={[styles.notice, { backgroundColor: bg }]}>{typeof children === "string" ? <Body>{children}</Body> : children}</View>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.empty, { borderColor: c.border }]}>
      <Text style={[styles.small, { color: c.muted, textAlign: "center" }]}>{children}</Text>
    </View>
  );
}

/** A card that folds open on tap (the web pages' <details>). */
export function Collapsible({ title, defaultOpen = false, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  const c = useColors();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.collapsibleHead}
      >
        <Ionicons name={open ? "chevron-down" : "chevron-forward"} size={16} color={c.muted} />
        <Text style={[styles.cardTitle, styles.flex, { color: c.text }]}>{title}</Text>
      </Pressable>
      {open ? <View style={styles.gap}>{children}</View> : null}
    </Card>
  );
}

type Query = { data?: unknown; error?: unknown; mutate: () => unknown };

/**
 * Loading and error states for one or more reads: a spinner until every read has data, a retry
 * box if one failed before it had any, then the screen. A failed refresh keeps the data on
 * screen with a note above it. Pull to refresh re-runs them all.
 */
export function QueryScreen({ queries, children }: { queries: Query[]; children: () => ReactNode }) {
  const c = useColors();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await Promise.allSettled(queries.map((q) => q.mutate()));
    setRefreshing(false);
  };
  const failed = queries.find((q) => q.error && q.data === undefined);
  const stale = queries.find((q) => q.error && q.data !== undefined);
  const loading = queries.some((q) => q.data === undefined);
  let body: ReactNode;
  if (failed) {
    body = (
      <Card>
        <CardTitle>Couldn&apos;t load this page</CardTitle>
        <Body muted>{messageOf(failed.error)}</Body>
        <Button label="Try again" variant="outline" icon="refresh" onPress={() => void refresh()} />
      </Card>
    );
  } else if (loading) {
    body = <ActivityIndicator style={{ marginTop: 48 }} color={c.muted} />;
  } else {
    body = (
      <>
        {stale ? <ErrorText>Couldn&apos;t refresh: {messageOf(stale.error)}</ErrorText> : null}
        {children()}
      </>
    );
  }
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      {body}
    </Screen>
  );
}

export const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: space.sm },
  screen: { padding: space.lg, gap: space.lg, paddingBottom: 48 },
  h1: { fontSize: 24, fontWeight: "700" },
  body: { fontSize: 15, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 18 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  cardTitleRow: { flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
  cardTitle: { fontSize: 17, fontWeight: "600", flexShrink: 1 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, alignSelf: "flex-start" },
  badgeText: { fontSize: 12, fontWeight: "500" },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    minHeight: 44,
    alignSelf: "flex-start",
  },
  buttonSmall: { minHeight: 36, paddingHorizontal: 10 },
  buttonText: { fontSize: 15, fontWeight: "600" },
  buttonTextSmall: { fontSize: 14 },
  linkRow: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: "600" },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  textarea: { minHeight: 130 },
  errorBox: { borderRadius: radius.md, padding: space.md },
  notice: { borderRadius: radius.md, padding: space.md, gap: space.sm },
  empty: { borderWidth: 1, borderStyle: "dashed", borderRadius: radius.md, padding: space.xl },
  collapsibleHead: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 32 },
});
