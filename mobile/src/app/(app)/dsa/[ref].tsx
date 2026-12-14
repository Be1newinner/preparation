import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { DsaAttempt, DsaProblem } from "@/api/types";
import { MarkdownText } from "@/components/markdown/MarkdownText";
import { Badge, Card, CardTitle, H1, QueryScreen, Row, Small } from "@/components/ui";
import { attemptMarkdown, bySession } from "@/lib/dsa";
import { levelTone, verdictTone } from "@/lib/tones";
import { space, useColors } from "@/theme";

/** One DSA problem (web: /dsa/[ref]): takeaway, retention, retrospective and every trial. */
export default function ProblemScreen() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const problem = useApi<DsaProblem & { attempts: DsaAttempt[] }>(ref ? paths.problem(String(ref)) : null);
  return (
    <>
      <Stack.Screen options={{ title: problem.data?.lcNumber ? `LC ${problem.data.lcNumber}` : "Problem" }} />
      <QueryScreen queries={[problem]}>{() => <Problem p={problem.data!} />}</QueryScreen>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.field}>
      <Small>{label}</Small>
      <Text style={{ color: c.text, fontSize: 15 }}>{children}</Text>
    </View>
  );
}

function Problem({ p }: { p: DsaProblem & { attempts: DsaAttempt[] } }) {
  const c = useColors();
  const url = p.url && /^https?:\/\//i.test(p.url) ? p.url : null;
  return (
    <>
      <View style={{ gap: space.sm }}>
        <Small>
          Week {p.week} · Day {p.day}
        </Small>
        <H1>
          {p.lcNumber ? `LC ${p.lcNumber} ` : ""}
          {p.title}
        </H1>
        <Row>
          <Badge tone={levelTone(p.level)}>{p.level}</Badge>
          <Badge tone={p.status === "Cleared" ? "success" : "neutral"}>{p.status}</Badge>
          <Badge>{p.pattern}</Badge>
          {url ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Open on LeetCode"
              onPress={() => void WebBrowser.openBrowserAsync(url).catch(() => undefined)}
              style={styles.leet}
            >
              <Text style={{ color: c.primary, fontSize: 14 }}>LeetCode</Text>
              <Ionicons name="open-outline" size={14} color={c.primary} />
            </Pressable>
          ) : null}
        </Row>
      </View>

      {p.keyTakeaway ? (
        <Card>
          <Small>Key takeaway</Small>
          <MarkdownText>{p.keyTakeaway}</MarkdownText>
        </Card>
      ) : null}

      <Card>
        <CardTitle>Retention</CardTitle>
        <View style={styles.grid}>
          <Field label="Solved">{p.dateSolved ?? "—"}</Field>
          <Field label="Got it cold">
            {p.gotItCold === null ? "—" : p.gotItCold ? "Y" : "N"}
            {p.gotItColdNote ? <Text style={{ color: c.muted }}> ({p.gotItColdNote})</Text> : null}
          </Field>
          <Field label="First re-solve">{p.resolveDue ?? "—"}</Field>
          <Field label="Next due">{p.recallCard ? `Recall card ${p.recallCard}` : (p.nextDue ?? "—")}</Field>
        </View>
        {p.solvedCold ? <Field label="Latest re-solve">{p.solvedCold}</Field> : null}
        {p.retentionNotes ? <MarkdownText>{p.retentionNotes}</MarkdownText> : null}
      </Card>

      {p.retroMd ? (
        <Card>
          <CardTitle>Retrospective</CardTitle>
          <MarkdownText>{p.retroMd}</MarkdownText>
        </Card>
      ) : null}

      {bySession(p.attempts).map((g, i) => (
        <Card key={`${g.session ?? "first"}-${i}`}>
          <CardTitle>{g.session ?? "First solve"}</CardTitle>
          {g.attempts.map((a, j) => (
            <View key={a.id} style={[styles.attempt, j > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
              <Row>
                {a.n > 0 ? <Small>Trial {a.n}</Small> : null}
                <Text style={{ color: c.text, fontWeight: "600", fontSize: 15 }}>{a.name}</Text>
                {a.verdict ? <Badge tone={verdictTone(a.verdict)}>{a.verdict}</Badge> : null}
              </Row>
              {a.note ? <Small>{a.note}</Small> : null}
              <MarkdownText>{attemptMarkdown(a)}</MarkdownText>
            </View>
          ))}
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  field: { minWidth: "45%", flexGrow: 1, gap: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  attempt: { gap: 6, paddingTop: space.md },
  leet: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32 },
});
