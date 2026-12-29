import { Ionicons } from "@expo/vector-icons";
import { Link, useRouter, type Href } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type {
  DesignStats,
  DocumentRow,
  DsaStats,
  DueProblem,
  LessonGate,
  LessonProblem,
  LessonRow,
  PracticeProgress,
  ReviewCard,
} from "@/api/types";
import { MarkReadButton, NextProblemsButton } from "@/components/lesson-actions";
import { Badge, Body, Button, Card, H1, QueryScreen, Row, Small } from "@/components/ui";
import { addDays, daysBetween, INTERVIEW_TARGET, istStamp, shortDate, todayIso } from "@/lib/dates";
import { buildToday, type Step, type TodayModel } from "@/lib/today";
import { space, useColors } from "@/theme";

/** The web dashboard's Today page: one checklist for the day. */
export default function Today() {
  const today = todayIso();
  const stats = useApi<DsaStats>(paths.stats);
  const due = useApi<DueProblem[]>(paths.due);
  const lessons = useApi<LessonRow[]>(paths.lessons);
  const openStories = useApi<DocumentRow[]>(paths.documents("story", { status: "open" }));
  const cards = useApi<ReviewCard[]>(paths.reviewCards);
  const gate = useApi<LessonGate>(paths.lessonGate(addDays(today, 1)));
  const practice = useApi<PracticeProgress>(paths.practice);
  const lld = useApi<DesignStats>(paths.designStats("lld"));
  const queries = [stats, due, lessons, openStories, cards, gate, practice, lld];

  return (
    <QueryScreen queries={queries}>
      {() => {
        const model = buildToday({
          today,
          stats: stats.data!,
          lessons: lessons.data!,
          openStories: openStories.data!,
          cards: cards.data!,
          gate: gate.data!,
          practice: practice.data!,
          lld: lld.data!,
        });
        return (
          <TodayView
            today={today}
            model={model}
            stats={stats.data!}
            dueCount={due.data!.length}
            openStories={openStories.data!.length}
          />
        );
      }}
    </QueryScreen>
  );
}

function TodayView({
  today,
  model,
  stats,
  dueCount,
  openStories,
}: {
  today: string;
  model: TodayModel;
  stats: DsaStats;
  dueCount: number;
  openStories: number;
}) {
  const { steps, next, doneCount } = model;
  return (
    <>
      <View style={{ gap: space.xs }}>
        <H1>{shortDate(today)}</H1>
        <Body style={{ fontWeight: "600" }}>
          {doneCount === steps.length ? "All done for today" : `${doneCount} of ${steps.length} done`}
        </Body>
        <Small>
          {daysBetween(today, INTERVIEW_TARGET)} days to interviews · DSA {stats.solved}/{stats.planTotal} ({model.coldPct} cold)
          {dueCount > 0 ? ` · ${dueCount} re-solve${dueCount === 1 ? "" : "s"} due` : ""} · {openStories} stories open
        </Small>
      </View>
      <Card style={{ padding: 0, gap: 0 }}>
        {steps.map((s, i) => (
          <StepRow key={s.id} step={s} index={i} isNext={i === next} last={i === steps.length - 1} model={model} />
        ))}
      </Card>
    </>
  );
}

function StepRow({ step, index, isNext, last, model }: { step: Step; index: number; isNext: boolean; last: boolean; model: TodayModel }) {
  const c = useColors();
  const router = useRouter();
  return (
    <View
      style={[
        styles.step,
        { borderColor: c.border, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth },
        isNext && { backgroundColor: c.subtle },
      ]}
    >
      <View
        style={[
          styles.bullet,
          { borderColor: c.border },
          step.done && { backgroundColor: c.successBg, borderColor: "transparent" },
          isNext && { backgroundColor: c.primary, borderColor: "transparent" },
        ]}
      >
        {step.done ? (
          <Ionicons name="checkmark" size={16} color={c.success} />
        ) : (
          <Text style={{ color: isNext ? c.onPrimary : c.text, fontSize: 13 }}>{index + 1}</Text>
        )}
      </View>
      <View style={[styles.stepBody, step.done && { opacity: 0.6 }]}>
        <Text style={[styles.stepTitle, { color: c.text }, step.done && styles.struck]}>{step.title}</Text>
        {step.detail ? <Small>{step.detail}</Small> : null}
        {step.id === "dsa" ? <DsaSet model={model} /> : null}
        <Row>
          {step.id === "lesson" && model.lesson ? <MarkReadButton lesson={model.lesson} /> : null}
          {step.id === "dsa" && model.lesson && model.dsa.allDone ? <NextProblemsButton lessonId={model.lesson.id} /> : null}
          {step.action && !step.done ? (
            <Button
              small
              label={step.action.label}
              variant={isNext ? "primary" : "outline"}
              onPress={() => router.push(step.action!.href as Href)}
            />
          ) : null}
        </Row>
      </View>
    </View>
  );
}

function DsaSet({ model }: { model: TodayModel }) {
  const { required, earlier, optional } = model.dsa;
  return (
    <View style={{ gap: 6 }}>
      <Chips problems={required} />
      {earlier.length > 0 ? (
        <View style={{ gap: 4 }}>
          <Small>Earlier today:</Small>
          <Chips problems={earlier} />
        </View>
      ) : null}
      {optional.length > 0 ? (
        <View style={{ gap: 4 }}>
          <Small>Optional:</Small>
          <Chips problems={optional} />
        </View>
      ) : null}
    </View>
  );
}

function Chips({ problems }: { problems: LessonProblem[] }) {
  return (
    <Row>
      {problems.map((p) => (
        <Link key={`${p.batch}-${p.lcNumber}`} href={`/dsa/${p.lcNumber}`} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel={`${p.role === "resolve" ? "Re-solve " : ""}LC ${p.lcNumber}${p.done ? ", done" : ""}`}>
            <Badge tone={p.done ? "success" : "neutral"}>
              {p.done ? "✓ " : ""}
              {p.role === "resolve" ? "Re-solve " : ""}LC {p.lcNumber}
              {p.lastUpdated ? ` ${istStamp(p.lastUpdated)}` : ""}
            </Badge>
          </Pressable>
        </Link>
      ))}
    </Row>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: "row", gap: space.md, padding: space.lg, alignItems: "flex-start" },
  bullet: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center", marginTop: 1 },
  stepBody: { flex: 1, gap: 6 },
  stepTitle: { fontSize: 15, fontWeight: "600" },
  struck: { textDecorationLine: "line-through" },
});
