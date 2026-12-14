import { Link, Stack, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { LessonProblem, LessonRow } from "@/api/types";
import { Badge, Body, Card, QueryScreen, Row, Small } from "@/components/ui";
import { todayIso } from "@/lib/dates";
import { space, useColors } from "@/theme";

/** Daily lessons (web: /lessons): one row per lesson with its DSA problems and check-in. */
export default function LessonsScreen() {
  const lessons = useApi<LessonRow[]>(paths.lessons);
  const today = todayIso();
  return (
    <>
      <Stack.Screen options={{ title: "Daily lessons" }} />
      <QueryScreen queries={[lessons]}>
        {() => (
          <>
            <Body muted>
              A problem turns green once the tracker shows it solved (new) or re-solved (↻) on or after that day. Grey = optional.
            </Body>
            <Card style={{ paddingVertical: 0, gap: 0 }}>
              {lessons.data!.map((l, i) => (
                <Lesson key={l.id} l={l} today={today} first={i === 0} />
              ))}
            </Card>
          </>
        )}
      </QueryScreen>
    </>
  );
}

function Lesson({ l, today, first }: { l: LessonRow; today: string; first: boolean }) {
  const c = useColors();
  const router = useRouter();
  const required = l.problems.filter((p) => !p.optional);
  const done = required.filter((p) => p.done).length;
  return (
    <View style={[styles.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
      <Small>
        #{l.number} · {l.date ?? "—"} · {l.weekday}
        {l.week ? ` · W${l.week}` : ""}
        {l.day ? ` · D${l.day}` : ""}
      </Small>
      <Text
        style={{ color: c.primary, fontSize: 16, fontWeight: "600" }}
        accessibilityRole="link"
        onPress={() => router.push(`/doc/${encodeURIComponent(l.id)}`)}
      >
        {l.topic || l.title}
      </Text>
      {l.problems.length > 0 ? (
        <Row>
          {l.problems.map((p) => (
            <Chip key={`${p.batch}-${p.lcNumber}`} p={p} />
          ))}
        </Row>
      ) : null}
      <Row>
        {l.date === today ? <Badge tone="success">today</Badge> : null}
        {required.length ? <Small>Solved {done} / {required.length}</Small> : null}
        <Badge tone={l.checkInDone ? "success" : "neutral"}>{l.checkInDone ? "Check-in done" : "No check-in"}</Badge>
        {l.checkIn?.energy != null ? <Small>⚡{l.checkIn.energy}/5</Small> : null}
        {l.checkIn?.quizScore ? <Small>quiz {l.checkIn.quizScore}</Small> : null}
        {l.readAt ? <Badge tone="success">Read</Badge> : null}
      </Row>
    </View>
  );
}

function Chip({ p }: { p: LessonProblem }) {
  const label = `LC ${p.lcNumber}${p.role === "resolve" ? " ↻" : ""}`;
  const hint = `${p.title ?? `LC ${p.lcNumber}`}, ${p.role === "resolve" ? "re-solve" : "new"}${p.optional ? ", optional" : ""}, ${p.done ? "done" : "not done"}`;
  return (
    <Link href={`/dsa/${p.lcNumber}`} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={hint}>
        <Badge tone={p.done ? "success" : p.optional ? "neutral" : "warning"}>
          {p.done ? "✓ " : ""}
          {label}
        </Badge>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { gap: 6, paddingVertical: space.md },
});
