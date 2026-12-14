import { Ionicons } from "@expo/vector-icons";
import { Link, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAction, useApi } from "@/api/hooks";
import { paths, writes } from "@/api/endpoints";
import type { ApiClient } from "@/api/client";
import type { HldCheck } from "@/api/types";
import { MarkdownText } from "@/components/markdown/MarkdownText";
import { Badge, Body, Button, Card, CardTitle, ErrorText, QueryScreen, Row, Small, TextArea } from "@/components/ui";
import { positiveInt } from "@/lib/params";
import { ROUND } from "@/lib/rounds";
import { gradeTone } from "@/lib/tones";
import { radius, space, useColors } from "@/theme";

const checkGradeLabel = { correct: "Correct", partial: "Partial", missed: "Missed" } as const;

/**
 * One story's check (web: /hld/check/[n] and /fsd/check/[n]): write the story in your own words,
 * then answer Claude's questions until it passes.
 */
export default function CheckScreen() {
  const params = useLocalSearchParams<{ number: string }>();
  const n = positiveInt(params.number);
  const check = useApi<HldCheck>(n === null ? null : paths.hldCheck(n));
  const track = check.data?.story.track;
  return (
    <>
      <Stack.Screen options={{ title: track ? `${ROUND[track].check} · #${n}` : "Check" }} />
      {n === null ? (
        <View style={{ padding: space.lg }}>
          <ErrorText>That story number isn&apos;t valid.</ErrorText>
        </View>
      ) : (
        <QueryScreen queries={[check]}>
          {() => <CheckView state={check.data!} onState={(s) => void check.mutate(s, { revalidate: false })} />}
        </QueryScreen>
      )}
    </>
  );
}

function TextBox({
  label,
  placeholder,
  submitLabel,
  busy,
  onSubmit,
}: {
  label: string;
  placeholder: string;
  submitLabel: string;
  busy: boolean;
  onSubmit: (text: string) => void;
}) {
  const [text, setText] = useState("");
  return (
    <View style={{ gap: space.sm }}>
      <TextArea label={label} value={text} onChangeText={setText} placeholder={placeholder} editable={!busy} />
      <Button
        label={busy ? "Claude is reading it…" : submitLabel}
        loading={busy}
        disabled={!text.trim()}
        onPress={() => onSubmit(text.trim())}
      />
      <Small>{busy ? "About 10–20 seconds" : "Closed book"}</Small>
    </View>
  );
}

function CheckView({ state, onState }: { state: HldCheck; onState: (s: HldCheck) => void }) {
  const c = useColors();
  const { run, busy, error } = useAction();
  const n = state.story.number;
  const passed = state.story.status === "passed";
  const round = ROUND[state.story.track];

  const act = async (fn: (cl: ApiClient) => Promise<HldCheck>) => {
    const r = await run(fn);
    if (r.ok) onState(r.data);
  };

  return (
    <>
      <View style={{ gap: space.sm }}>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: "700" }}>{state.story.title}</Text>
        <Row>
          {state.story.source === "own" ? <Badge>Custom</Badge> : null}
          <Badge tone={passed ? "success" : "warning"}>
            {passed ? "Passed" : state.story.status === "written" ? "Written" : "Not written"}
          </Badge>
          <Link href={`/doc/${encodeURIComponent(state.story.id)}`} asChild>
            <Pressable accessibilityRole="link" hitSlop={8}>
              <Text style={{ color: c.primary, fontSize: 14 }}>Read story</Text>
            </Pressable>
          </Link>
        </Row>
      </View>

      {passed ? (
        <View style={[styles.passed, { backgroundColor: c.successBg }]}>
          <Ionicons name="checkmark-circle" size={20} color={c.success} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: c.text, fontWeight: "700" }}>Passed on {state.story.passedAt}: this story is learnt.</Text>
            {state.lastNote ? <Body>{state.lastNote}</Body> : null}
            <Body>That counts as your {round.section} class being over.</Body>
            <Row>
              <Link href="/scheduler" style={{ color: c.primary }}>
                What the next lesson waits for
              </Link>
              <Link href={`/checks/${state.story.track}`} style={{ color: c.primary }}>
                Next story
              </Link>
            </Row>
          </View>
        </View>
      ) : null}

      {state.turns.map((t, i) => (
        <Card key={t.id}>
          <Small>Question {i + 1}</Small>
          <Text style={{ color: c.text, fontSize: 16, fontWeight: "500" }}>{t.question}</Text>
          <View style={[styles.answer, { backgroundColor: c.subtle }]}>
            <Text style={{ color: c.text, fontSize: 15 }}>{t.answer}</Text>
          </View>
          <Badge tone={gradeTone[t.grade]}>{checkGradeLabel[t.grade]}</Badge>
          {t.feedback ? <MarkdownText>{t.feedback}</MarkdownText> : null}
        </Card>
      ))}

      {!passed && state.needsWriteUp ? (
        <Card>
          <CardTitle>Step 1 · Write it in your own words</CardTitle>
          <Small>
            Closed book, about 4 lines: (1) what breaks and why, with a number · (2) the fix · (3) one trade-off. It&apos;s saved
            exactly as you type it, then the questions start.
          </Small>
          <TextBox
            label="Your write-up"
            placeholder="What breaks and why… the fix… one trade-off…"
            submitLabel="Save and start the questions"
            busy={busy}
            onSubmit={(text) => void act((cl) => writes.submitWriteUp(cl, n, text))}
          />
        </Card>
      ) : null}

      {!passed && state.pendingQuestion ? (
        <Card highlight>
          <Small>Question {state.turns.length + 1}</Small>
          <Text style={{ color: c.text, fontSize: 16, fontWeight: "500" }}>{state.pendingQuestion}</Text>
          {/* key: a fresh, empty box for every new question */}
          <TextBox
            key={state.pendingQuestion + state.turns.length}
            label="Your answer"
            placeholder="Say it like you would in the interview: the mechanism and the reason."
            submitLabel="Submit answer"
            busy={busy}
            onSubmit={(text) => void act((cl) => writes.submitAnswer(cl, n, text))}
          />
        </Card>
      ) : null}

      {!passed && !state.needsWriteUp && !state.pendingQuestion ? (
        <Card>
          <CardTitle>
            {state.stopped
              ? "Enough for today: the check stays open"
              : state.turns.length
                ? "Ready for the next question"
                : "Step 2 · The questions"}
          </CardTitle>
          <Small>
            {state.stopped
              ? "It comes back in your next lessons. Read the feedback above, then try again later or tomorrow."
              : `Claude asks one question at a time and grades each answer. The story is learnt once at least ${state.minQuestions} questions each end on a correct answer and Claude is satisfied.`}
          </Small>
          {state.lastNote ? <Small>{state.lastNote}</Small> : null}
          <Button
            label={busy ? "Claude is picking a question…" : state.stopped ? "Try again anyway" : "Ask me"}
            loading={busy}
            onPress={() => void act((cl) => writes.startCheck(cl, n))}
          />
        </Card>
      ) : null}

      <ErrorText>{error}</ErrorText>

      {!passed && state.turns.length > 0 && state.blockers.length > 0 ? (
        <View style={{ gap: 4 }}>
          <Small style={{ fontWeight: "600" }}>Still needed to pass:</Small>
          {state.blockers.map((b) => (
            <Small key={b}>• {b.replace(" (POST /stories/<n>/write-up)", "")}</Small>
          ))}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  passed: { flexDirection: "row", gap: space.md, borderRadius: radius.lg, padding: space.lg },
  answer: { borderRadius: radius.md, padding: space.md },
});
