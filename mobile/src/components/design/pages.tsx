import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useApi } from "@/api/hooks";
import { useGuides } from "@/api/guides";
import { paths } from "@/api/endpoints";
import type {
  DesignKind,
  DesignLearning,
  DesignProblem,
  DesignSession,
  DesignStats,
  DocumentWithContent,
  LessonRow,
} from "@/api/types";
import { MarkdownText } from "@/components/markdown/MarkdownText";
import { Badge, Body, Card, CardTitle, EmptyState, QueryScreen, Row, Small } from "@/components/ui";
import { briefFromReadme, groupGuides, type Guide } from "@/lib/design";
import { TRACK } from "@/lib/rounds";
import { designStatus, sessionVerdict } from "@/lib/tones";
import { radius, space, useColors } from "@/theme";

/** The app route of a repo markdown file. */
const sourceHref = (path: string) => `/doc/source/${path.split("/").map(encodeURIComponent).join("/")}`;
const docHref = (id: string) => `/doc/${encodeURIComponent(id)}`;

function Label({ children }: { children: string }) {
  return <Small style={{ fontWeight: "600" }}>{children}</Small>;
}

// ─── Sessions ─────────────────────────────────────────────────────────────────

/** The open module's brief: the question, what it asks for, when it's done, and today's step. */
function TaskBrief({ session, problem }: { session: DesignSession; problem: DesignProblem | undefined }) {
  const c = useColors();
  const router = useRouter();
  const readmePath = session.projectPath ? `${session.projectPath}/README.md` : null;
  const readme = useApi<DocumentWithContent>(readmePath ? paths.bySource(readmePath) : null);
  const b = readme.data ? briefFromReadme(readme.data.content, session.task) : { question: null, want: null, doneWhen: null };
  const title = session.project ?? problem?.name ?? session.problem?.name ?? "Current module";
  return (
    <Card highlight>
      <Small>
        Current task · session #{session.number} · {session.date}
        {session.mode ? ` · ${session.mode}` : ""}
      </Small>
      <CardTitle>{title}</CardTitle>
      {b.question ? (
        <View style={styles.block}>
          <Label>Question</Label>
          <MarkdownText basePath={readme.data?.sourcePath}>{b.question}</MarkdownText>
        </View>
      ) : problem ? (
        <View style={styles.block}>
          <Label>Build</Label>
          <Body>
            {problem.name}: {problem.testing}
          </Body>
          {problem.notes ? <Body muted>{problem.notes}</Body> : null}
        </View>
      ) : null}
      {b.want ? (
        <View style={styles.block}>
          <Label>Module asks for</Label>
          <MarkdownText>{b.want}</MarkdownText>
        </View>
      ) : null}
      {b.doneWhen ? (
        <View style={[styles.block, styles.panel, { backgroundColor: c.subtle }]}>
          <Label>Done when</Label>
          <MarkdownText>{b.doneWhen}</MarkdownText>
        </View>
      ) : null}
      <View style={styles.block}>
        <Label>Today&apos;s step</Label>
        <MarkdownText>{session.task}</MarkdownText>
      </View>
      {readme.data && readmePath ? (
        <Text style={{ color: c.primary, fontSize: 15 }} accessibilityRole="link" onPress={() => router.push(sourceHref(readmePath))}>
          Full project README
        </Text>
      ) : null}
    </Card>
  );
}

export function DesignSessions({ kind }: { kind: DesignKind }) {
  const t = TRACK[kind];
  const c = useColors();
  const router = useRouter();
  const stats = useApi<DesignStats>(paths.designStats(kind));
  const sessions = useApi<DesignSession[]>(paths.designSessions(kind));
  const problems = useApi<DesignProblem[]>(paths.designProblems(kind));
  return (
    <QueryScreen queries={[stats, sessions, problems]}>
      {() => {
        const s = stats.data!;
        const list = sessions.data!;
        const attempted = list.filter((x) => x.verdict !== "pending" && x.verdict !== "skipped").length;
        const started = s.problems - (s.byStatus.todo ?? 0);
        const latest = s.latestSession;
        const open = latest && (latest.verdict === "pending" || latest.verdict === "skipped") ? latest : null;
        return (
          <>
            <Body muted>
              {t.rep} · {started}/{s.problems} {t.units} started · {attempted}/{s.sessions} sessions ·{" "}
              {s.avgScore === null ? "no scores yet" : `avg ${s.avgScore.toFixed(1)}/5`}
            </Body>
            {open ? <TaskBrief session={open} problem={problems.data!.find((p) => p.number === open.problem?.number)} /> : null}
            <Card>
              <CardTitle>Session log ({list.length})</CardTitle>
              {list.length === 0 ? (
                <EmptyState>
                  No {t.short} sessions yet. They start when the plan schedules the first {t.unit}.
                </EmptyState>
              ) : (
                list.map((x) => {
                  const v = sessionVerdict[x.verdict] ?? { tone: "neutral" as const, label: x.verdict };
                  const name = x.project ?? x.problem?.name ?? "—";
                  const score = x.reviewScore ?? x.selfScore;
                  return (
                    <View key={x.number} style={[styles.session, { borderColor: c.border }]}>
                      <Small>
                        #{x.number} · {x.date}
                        {x.mode ? ` · ${x.mode}` : ""}
                        {x.timeSpent ? ` · ${x.timeSpent}` : ""}
                        {score != null ? ` · score ${score}` : ""}
                      </Small>
                      {x.projectPath ? (
                        <Text
                          style={{ color: c.primary, fontSize: 15, fontWeight: "600" }}
                          accessibilityRole="link"
                          onPress={() => router.push(sourceHref(`${x.projectPath}/README.md`))}
                        >
                          {name}
                        </Text>
                      ) : (
                        <Text style={{ color: c.text, fontSize: 15, fontWeight: "600" }}>{name}</Text>
                      )}
                      <MarkdownText size={14} color={c.muted}>
                        {x.task}
                      </MarkdownText>
                      <Row>
                        <Badge tone={v.tone}>{v.label}</Badge>
                        {x.verdictNote && x.verdict !== "pending" ? (
                          <Small>{x.verdictNote.replace(/^(Wrong \/ incomplete|not attempted|Interview-ready)\s*/i, "")}</Small>
                        ) : null}
                      </Row>
                      {x.mainIssue ? (
                        <View style={styles.block}>
                          <Label>Main issue</Label>
                          <MarkdownText size={14}>{x.mainIssue}</MarkdownText>
                        </View>
                      ) : null}
                      {x.learningRef ? (
                        <Text
                          style={{ color: c.muted, fontSize: 13 }}
                          accessibilityRole="link"
                          onPress={() => router.push(`/design/${kind}/mistakes`)}
                        >
                          Mistakes {x.learningRef}
                        </Text>
                      ) : null}
                    </View>
                  );
                })
              )}
            </Card>
          </>
        );
      }}
    </QueryScreen>
  );
}

// ─── Mistakes ─────────────────────────────────────────────────────────────────

export function DesignMistakes({ kind }: { kind: DesignKind }) {
  const c = useColors();
  const learnings = useApi<DesignLearning[]>(paths.designLearnings(kind));
  return (
    <QueryScreen queries={[learnings]}>
      {() => (
        <>
          <Body muted>Recurring mistakes and the rule that prevents each one.</Body>
          {learnings.data!.length === 0 ? <EmptyState>No {TRACK[kind].short} mistakes logged yet.</EmptyState> : null}
          {learnings.data!.map((l) => (
            <Card key={l.number}>
              <Row>
                <Text style={{ color: c.muted, fontSize: 17, fontWeight: "600" }}>§{l.number}</Text>
                {l.repeatCount > 1 ? <Badge tone="warning">Repeated {l.repeatCount}×</Badge> : null}
              </Row>
              <View style={styles.block}>
                <Label>Mistake</Label>
                <MarkdownText>{l.mistake}</MarkdownText>
                <MarkdownText size={13} color={c.muted}>{`Seen in: ${l.seenIn}`}</MarkdownText>
              </View>
              <View style={[styles.block, styles.panel, { backgroundColor: c.subtle }]}>
                <Label>Rule</Label>
                <MarkdownText>{l.rule}</MarkdownText>
              </View>
            </Card>
          ))}
        </>
      )}
    </QueryScreen>
  );
}

// ─── Plan ─────────────────────────────────────────────────────────────────────

function GuideCard({ g, label }: { g: Guide; label?: string | null }) {
  const c = useColors();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(docHref(g.id))}
      style={({ pressed }) => [styles.guide, { borderColor: c.border, opacity: pressed ? 0.6 : 1 }]}
    >
      {label ? <Text style={{ color: c.primary, fontSize: 12, fontWeight: "600" }}>{label}</Text> : null}
      <Text style={{ color: c.text, fontSize: 15, fontWeight: "600" }}>{g.title}</Text>
      {g.summary ? (
        <Text style={{ color: c.muted, fontSize: 13 }} numberOfLines={2}>
          {g.summary}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Weeks in plan order, "extra practice" (no week) last. Exported for tests. */
export const planWeeks = (problems: Pick<DesignProblem, "plannedWeek">[]) =>
  [...new Set(problems.map((p) => p.plannedWeek))].sort((a, b) => (a ?? 99) - (b ?? 99));

export function DesignPlan({ kind }: { kind: DesignKind }) {
  const t = TRACK[kind];
  const c = useColors();
  const router = useRouter();
  const problems = useApi<DesignProblem[]>(paths.designProblems(kind));
  const lessons = useApi<LessonRow[]>(paths.lessons);
  const guides = useGuides(kind);
  return (
    <QueryScreen queries={[problems, lessons, guides]}>
      {() => {
        const list = problems.data!;
        const guideFor = new Map(guides.data!.flatMap((g) => (g.planNumber ? [[g.planNumber, g] as const] : [])));
        const currentWeek = lessons.data!.find((l) => l.week)?.week ?? null;
        return (
          <>
            <Body muted>
              {list.length} {t.units}. {t.rep}.
            </Body>
            {planWeeks(list).map((week) => {
              const isCurrent = week !== null && week === currentWeek;
              return (
                <Card key={week ?? "later"} highlight={isCurrent}>
                  <Row>
                    <Text style={{ color: c.text, fontSize: 17, fontWeight: "600" }}>
                      {week === null ? "Extra practice" : `Week ${week}`}
                    </Text>
                    {isCurrent ? <Badge tone="success">This week</Badge> : null}
                    {week !== null && currentWeek !== null && week < currentWeek ? <Badge tone="warning">Earlier</Badge> : null}
                  </Row>
                  {list
                    .filter((p) => p.plannedWeek === week)
                    .map((p) => {
                      const g = guideFor.get(p.number);
                      const st = designStatus[p.status] ?? { tone: "neutral" as const, label: p.status };
                      return (
                        <View key={p.number} style={[styles.session, { borderColor: c.border }]}>
                          <Text style={{ color: c.text, fontSize: 15, fontWeight: "600" }}>
                            <Text style={{ color: c.muted }}>{p.number}. </Text>
                            {p.name}
                          </Text>
                          <Body>{p.testing}</Body>
                          {p.notes ? <Small>{p.notes.replace(/^Scope: /, "")}</Small> : null}
                          {p.askedAt ? <Small>Asked: {p.askedAt}</Small> : null}
                          <Row>
                            <Badge tone={st.tone}>{st.label}</Badge>
                            {kind === "lld" ? <Badge>{p.track}</Badge> : null}
                            {p.tier ? <Small>{p.tier}</Small> : null}
                            {p._count.sessions > 0 ? (
                              <Text
                                style={{ color: c.muted, fontSize: 13 }}
                                accessibilityRole="link"
                                onPress={() => router.push(`/design/${kind}/sessions`)}
                              >
                                {p._count.sessions} sessions
                              </Text>
                            ) : null}
                          </Row>
                          {g ? (
                            <Text style={{ color: c.primary, fontSize: 13 }} accessibilityRole="link" onPress={() => router.push(docHref(g.id))}>
                              Guide: {g.title}
                            </Text>
                          ) : null}
                        </View>
                      );
                    })}
                </Card>
              );
            })}
            {guides.data!.length > 0 ? (
              <Card>
                <CardTitle>Guides</CardTitle>
                {guides.data!.map((g) => (
                  <GuideCard key={g.id} g={g} />
                ))}
              </Card>
            ) : null}
          </>
        );
      }}
    </QueryScreen>
  );
}

// ─── Guides ───────────────────────────────────────────────────────────────────

export function DesignGuides({ kind }: { kind: Exclude<DesignKind, "lld"> }) {
  const guides = useGuides(kind);
  const problems = useApi<DesignProblem[]>(paths.designProblems(kind));
  return (
    <QueryScreen queries={[guides, problems]}>
      {() => {
        const name = new Map(problems.data!.map((p) => [p.number, p.name]));
        const { walkthroughs, concepts, about } = groupGuides(guides.data!);
        return (
          <>
            <Body muted>
              Study material for {TRACK[kind].name}. {walkthroughs.length} of {problems.data!.length} plan systems have a
              walkthrough.
            </Body>
            <Card>
              <CardTitle>System walkthroughs ({walkthroughs.length})</CardTitle>
              <Small>A full 45-minute design of one system in the plan.</Small>
              {walkthroughs.length === 0 ? <EmptyState>No walkthroughs yet.</EmptyState> : null}
              {walkthroughs.map((g) => (
                <GuideCard key={g.id} g={g} label={`Plan #${g.planNumber} · ${name.get(g.planNumber!) ?? ""}`} />
              ))}
            </Card>
            {concepts.length > 0 ? (
              <Card>
                <CardTitle>Concepts ({concepts.length})</CardTitle>
                <Small>One idea explained on its own, used across many designs.</Small>
                {concepts.map((g) => (
                  <GuideCard key={g.id} g={g} />
                ))}
              </Card>
            ) : null}
            {about.length > 0 ? (
              <Card>
                <CardTitle>About the round</CardTitle>
                {about.map((g) => (
                  <GuideCard key={g.id} g={g} />
                ))}
              </Card>
            ) : null}
          </>
        );
      }}
    </QueryScreen>
  );
}

const styles = StyleSheet.create({
  block: { gap: 4 },
  panel: { borderRadius: radius.md, padding: space.md },
  session: { gap: 6, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  guide: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: 4 },
});
