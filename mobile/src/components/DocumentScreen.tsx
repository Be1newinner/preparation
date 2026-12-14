import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import useSWR from "swr";
import { ApiError } from "@/api/client";
import { paths } from "@/api/endpoints";
import { useApi } from "@/api/hooks";
import type { CheckIn, DocumentWithContent, LessonRow } from "@/api/types";
import { useClient } from "@/auth/session";
import { MarkdownDocument } from "@/components/markdown/MarkdownDocument";
import { QueryScreen } from "@/components/ui";
import { MarkReadButton } from "@/components/lesson-actions";
import { documentHeaderHtml, neighbours } from "@/lib/document-header";
import { space, useColors } from "@/theme";

/** A lesson's check-in; null until it's recorded (the API answers 404). */
function useCheckIn(date: string | null) {
  const client = useClient();
  return useSWR<CheckIn | null>(client && date ? paths.checkIn(date) : null, async (p: string) => {
    try {
      return await client!.get<CheckIn>(p);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  });
}

/**
 * One document (web: /doc/[id] and /doc/source/[...path]). The body fills the screen in a web
 * view; lessons get their check-in above and Mark as read / previous / next below.
 */
export function DocumentScreen({ path }: { path: string | null }) {
  const doc = useApi<DocumentWithContent>(path);
  const isLesson = doc.data?.kind === "lesson" && !!doc.data.date;
  const checkIn = useCheckIn(isLesson ? doc.data!.date : null);
  const lessons = useApi<LessonRow[]>(isLesson ? paths.lessons : null);
  const queries = isLesson ? [doc, checkIn, lessons] : [doc];
  const ready = queries.every((q) => q.data !== undefined);

  if (!ready) {
    return (
      <>
        <Stack.Screen options={{ title: doc.data?.title ?? "" }} />
        <QueryScreen queries={queries}>{() => null}</QueryScreen>
      </>
    );
  }
  return <Loaded doc={doc.data!} checkIn={checkIn.data ?? null} lessons={isLesson ? lessons.data! : null} />;
}

function Loaded({ doc, checkIn, lessons }: { doc: DocumentWithContent; checkIn: CheckIn | null; lessons: LessonRow[] | null }) {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const header = useMemo(() => documentHeaderHtml(doc, checkIn), [doc, checkIn]);
  const { prev, next } = lessons ? neighbours(lessons, doc.id) : { prev: null, next: null };
  const storyCheck = doc.story?.number && doc.story.status !== "passed" ? doc.story.number : null;
  const showBar = !!doc.lesson || storyCheck !== null || prev || next;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ title: doc.title }} />
      <MarkdownDocument
        markdown={doc.content}
        raw={doc.format === "json"}
        headerHtml={header}
        basePath={doc.sourcePath}
      />
      {showBar ? (
        <View style={[styles.bar, { borderColor: c.border, backgroundColor: c.card, paddingBottom: Math.max(insets.bottom, space.sm) }]}>
          {lessons ? (
            <NavButton icon="chevron-back" label="Previous lesson" disabled={!prev} onPress={() => prev && router.replace(`/doc/${encodeURIComponent(prev.id)}`)} />
          ) : null}
          <View style={styles.middle}>
            {doc.lesson ? <MarkReadButton lesson={{ id: doc.id, readAt: doc.lesson.readAt }} /> : null}
            {storyCheck !== null ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/check/${storyCheck}`)}
                style={({ pressed }) => [styles.check, { backgroundColor: c.primary, opacity: pressed ? 0.8 : 1 }]}
              >
                <Text style={{ color: c.onPrimary, fontWeight: "600" }}>Take the check</Text>
              </Pressable>
            ) : null}
          </View>
          {lessons ? (
            <NavButton icon="chevron-forward" label="Next lesson" disabled={!next} onPress={() => next && router.replace(`/doc/${encodeURIComponent(next.id)}`)} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function NavButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={[styles.nav, { opacity: disabled ? 0.25 : 1 }]}
    >
      <Ionicons name={icon} size={22} color={c.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.sm, paddingTop: space.sm, gap: space.sm },
  middle: { flex: 1, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
  nav: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  check: { borderRadius: 10, paddingHorizontal: 14, minHeight: 36, justifyContent: "center" },
});
