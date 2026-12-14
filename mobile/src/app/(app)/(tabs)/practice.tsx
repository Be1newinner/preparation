import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAction, useApi } from "@/api/hooks";
import { paths, writes } from "@/api/endpoints";
import type { GradedAnswer, PracticeProgress, ReviewCard } from "@/api/types";
import { MarkdownText } from "@/components/markdown/MarkdownText";
import { Badge, Body, Button, Card, CardTitle, ErrorText, H1, QueryScreen, Row, Small, TextArea } from "@/components/ui";
import { todayIso } from "@/lib/dates";
import { dueCards } from "@/lib/today";
import { gradeLabel, gradeTone } from "@/lib/tones";
import { radius, space, useColors } from "@/theme";

/**
 * Practise recall (web: /review/practice): one due card at a time, answered from memory and
 * graded by Claude. The student never grades themselves; "I don't know" sends an empty answer.
 */
export default function PracticeScreen() {
  const cards = useApi<ReviewCard[]>(paths.reviewCards);
  const progress = useApi<PracticeProgress>(paths.practice);
  // A new round re-reads which cards are due (grading refreshes the data, but the round is frozen)
  const [round, setRound] = useState(0);
  return (
    <QueryScreen queries={[cards, progress]}>
      {() => (
        <Practice
          key={round}
          cards={dueCards(cards.data!, todayIso())}
          initialGraded={progress.data!.graded}
          goal={progress.data!.goal}
          onNewRound={() => setRound((r) => r + 1)}
        />
      )}
    </QueryScreen>
  );
}

function Practice({
  cards: dueAtStart,
  initialGraded,
  goal,
  onNewRound,
}: {
  cards: ReviewCard[];
  initialGraded: number;
  goal: number;
  onNewRound: () => void;
}) {
  const c = useColors();
  // Frozen for the round: grading refreshes the data, and a graded card drops out of "due"
  const [cards] = useState(dueAtStart);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [graded, setGraded] = useState<GradedAnswer | null>(null);
  const [count, setCount] = useState(initialGraded);
  const { run, busy, error } = useAction();
  const card = cards[index];
  const goalMet = goal > 0 && count >= goal;
  const left = Math.max(cards.length - index - (graded ? 1 : 0), 0);

  const submit = async (text: string) => {
    if (!card) return;
    const r = await run((cl) => writes.gradeCard(cl, card.code, text));
    if (r.ok) {
      setGraded(r.data);
      setCount((n) => n + 1);
    }
  };

  const next = () => {
    setGraded(null);
    setAnswer("");
    setIndex((i) => i + 1);
  };

  return (
    <>
      <View style={{ gap: space.sm }}>
        <H1>Practise recall</H1>
        <Row style={{ justifyContent: "space-between" }}>
          <Small>{goalMet ? `${count} done today. Goal met, stop whenever you like.` : `${count} of ${goal} for today`}</Small>
          <Small>{left} due left</Small>
        </Row>
        <View
          style={[styles.track, { backgroundColor: c.neutralBg }]}
          accessibilityRole="progressbar"
          accessibilityLabel="Today's practice goal"
          accessibilityValue={{ min: 0, max: goal, now: Math.min(count, goal) }}
        >
          <View style={[styles.bar, { backgroundColor: c.primary, width: `${goal > 0 ? Math.min((count / goal) * 100, 100) : 100}%` }]} />
        </View>
      </View>

      {!card ? (
        <Card>
          <CardTitle>No cards due</CardTitle>
          <Body muted>Every due card is answered. New ones come due tomorrow.</Body>
          <Button label="Check again" variant="outline" icon="refresh" onPress={onNewRound} />
        </Card>
      ) : (
        <Card>
          <Row>
            <Badge>{card.type}</Badge>
            <Small>
              {card.code} · box {card.box}
            </Small>
          </Row>
          <MarkdownText size={17}>{card.cue}</MarkdownText>
          {!graded ? (
            <>
              <TextArea
                label="Your answer"
                value={answer}
                onChangeText={setAnswer}
                editable={!busy}
                placeholder="Say it out loud first, then type what you said…"
              />
              <Row>
                <Button
                  label={busy ? "Claude is grading…" : "Check my answer"}
                  loading={busy}
                  disabled={!answer.trim()}
                  onPress={() => void submit(answer.trim())}
                />
                <Button label="I don't know" variant="ghost" disabled={busy} onPress={() => void submit("")} />
              </Row>
              <Small>{busy ? "About 10–20 seconds" : "Closed book"}</Small>
            </>
          ) : (
            <View style={{ gap: space.md }}>
              {answer.trim() ? (
                <View style={[styles.answer, { backgroundColor: c.subtle }]}>
                  <Text style={{ color: c.text, fontSize: 15 }}>{answer}</Text>
                </View>
              ) : null}
              <Badge tone={gradeTone[graded.grade]}>{gradeLabel[graded.grade]}</Badge>
              <MarkdownText>{graded.feedback}</MarkdownText>
              <View style={[styles.model, { borderColor: c.border }]}>
                <Small>Model answer</Small>
                <MarkdownText>{graded.modelAnswer}</MarkdownText>
              </View>
              <Small>
                {graded.retired ? "Learnt: this card is retired." : `Now in box ${graded.box} · comes back ${graded.nextDue ?? "later"}`}
              </Small>
              <Button label={index + 1 < cards.length ? "Next card" : "Finish"} icon="arrow-forward" onPress={next} />
            </View>
          )}
          <ErrorText>{error}</ErrorText>
        </Card>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, overflow: "hidden" },
  bar: { height: 8, borderRadius: 4 },
  answer: { borderRadius: radius.md, padding: space.md },
  model: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: 4 },
});
