import { Stack, useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { Grade, ReviewCard } from "@/api/types";
import { MarkdownText } from "@/components/markdown/MarkdownText";
import { Badge, Body, Button, Card, CardTitle, Collapsible, EmptyState, QueryScreen, Row, Small } from "@/components/ui";
import { todayIso } from "@/lib/dates";
import { dueCards } from "@/lib/today";
import type { Tone } from "@/lib/tones";
import { space, useColors } from "@/theme";

const RESULT: Record<Grade, { tone: Tone; label: string }> = {
  correct: { tone: "success", label: "✅ last" },
  partial: { tone: "warning", label: "🟡 last" },
  missed: { tone: "danger", label: "❌ last" },
};

/** Recall cards (web: /review): every card and where it is. */
export default function ReviewScreen() {
  const cards = useApi<ReviewCard[]>(paths.reviewCards);
  const router = useRouter();
  const today = todayIso();
  return (
    <>
      <Stack.Screen options={{ title: "Recall cards" }} />
      <QueryScreen queries={[cards]}>
        {() => {
          const due = dueCards(cards.data!, today);
          const later = cards.data!.filter((c) => !due.includes(c));
          return (
            <>
              <Body muted>
                ✅ moves a card up a box, 🟡 or ❌ sends it back to box 1. Each day holds at most 10 cards; ones you skip roll to the
                next day with room, so they never pile up.
              </Body>
              <Button label="Practise the due ones" icon="arrow-forward" onPress={() => router.push("/practice")} />
              <Card>
                <CardTitle>Due ({due.length})</CardTitle>
                <Small>Oldest due first, then the lowest box</Small>
                {due.length === 0 ? <EmptyState>No cards due.</EmptyState> : due.map((c) => <CardRow key={c.code} card={c} today={today} />)}
              </Card>
              <Collapsible title={`Later and on hold (${later.length})`}>
                {later.map((c) => (
                  <CardRow key={c.code} card={c} today={today} />
                ))}
              </Collapsible>
            </>
          );
        }}
      </QueryScreen>
    </>
  );
}

function CardRow({ card: c, today }: { card: ReviewCard; today: string }) {
  const colors = useColors();
  const overdue = c.nextDue !== null && c.nextDue < today;
  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <Row>
        <Small>{c.code}</Small>
        <Badge>{c.type}</Badge>
        <Small>box {c.box}</Small>
        {c.retired ? (
          <Badge tone="success">retired</Badge>
        ) : c.holdNote ? (
          <Small>on hold</Small>
        ) : c.nextDue ? (
          <Text style={{ fontSize: 13, color: overdue ? colors.warning : colors.muted }}>due {c.nextDue}</Text>
        ) : null}
        {c.lastResult ? <Badge tone={RESULT[c.lastResult].tone}>{RESULT[c.lastResult].label}</Badge> : null}
      </Row>
      <MarkdownText>{c.cue}</MarkdownText>
      {c.holdNote ? <Small>{c.holdNote}</Small> : null}
      {c.sourceMd ? (
        <MarkdownText size={13} color={colors.muted} basePath="interviews/plan/review-queue.md">
          {c.sourceMd}
        </MarkdownText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 6, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
