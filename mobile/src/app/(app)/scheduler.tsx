import { Stack } from "expo-router";
import { Platform, StyleSheet, Text, View } from "react-native";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { LessonGate, Scheduler } from "@/api/types";
import { Badge, Body, Card, CardTitle, Collapsible, Notice, QueryScreen, Row, Small } from "@/components/ui";
import { addDays, dateTime, relative, todayIso } from "@/lib/dates";
import { GATE_LABEL, soonest, statusOf, trackLabel, trackTone } from "@/lib/scheduler";
import { radius, space, useColors } from "@/theme";

const mono = Platform.select({ ios: "Menlo", default: "monospace" });

/** Scheduler (web: /scheduler): what the next lesson waits for, and every timer on the machine. */
export default function SchedulerScreen() {
  const schedulers = useApi<Scheduler[]>(paths.schedulers);
  const gate = useApi<LessonGate>(paths.lessonGate(addDays(todayIso(), 1)));
  return (
    <>
      <Stack.Screen options={{ title: "Scheduler" }} />
      <QueryScreen queries={[schedulers, gate]}>
        {() => {
          const list = schedulers.data!;
          const next = soonest(list);
          const failing = list.filter((s) => statusOf(s).tone === "danger").length;
          return (
            <>
              <Body muted>Every systemd timer and cron job that runs something in this repo, read live from the machine.</Body>
              <View style={styles.stats}>
                <Stat label="Schedulers" value={String(list.length)} hint={`${list.filter((s) => s.enabled).length} enabled`} />
                <Stat label="Next run" value={next ? relative(next) : "—"} hint={dateTime(next)} />
                <Stat label="Needs attention" value={String(failing)} hint="disabled or last run failed" />
                <Stat label="Next lesson" value={gate.data!.ready ? "ready" : "waiting"} hint="for an open class to finish" />
              </View>
              <GateCard gate={gate.data!} />
              {list.length === 0 ? (
                <Notice>No timers or cron jobs point at this repo. Install the nightly lesson with scripts/daily-lesson/install.sh.</Notice>
              ) : (
                list.map((s) => <SchedulerCard key={s.id} s={s} />)
              )}
            </>
          );
        }}
      </QueryScreen>
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  const c = useColors();
  return (
    <View style={[styles.stat, { backgroundColor: c.card, borderColor: c.border }]}>
      <Small>{label}</Small>
      <Text style={{ color: c.text, fontSize: 20, fontWeight: "700" }}>{value}</Text>
      <Small>{hint}</Small>
    </View>
  );
}

function GateCard({ gate }: { gate: LessonGate }) {
  const c = useColors();
  return (
    <Card>
      <Row>
        <CardTitle>Next lesson ({gate.date})</CardTitle>
        <Badge tone={gate.ready ? "success" : "warning"}>{gate.ready ? "will be built" : "waiting"}</Badge>
      </Row>
      <Small>
        One class at a time: a track gets a new class only when its previous one is over. While every track is still open, no new
        lesson is built and today.md stays on {gate.previousLesson?.date ?? "the last lesson"}. {gate.reason}.
      </Small>
      {gate.tracks.map((t) => (
        <View key={t.track} style={[styles.track, { borderColor: c.border }]}>
          <Row>
            <Text style={{ color: c.text, fontWeight: "600" }}>{GATE_LABEL[t.track] ?? t.track}</Text>
            <Badge tone={trackTone(t.over)}>{trackLabel(t.over)}</Badge>
          </Row>
          {t.open.map((x) => (
            <Body key={`o-${x}`}>⬜ {x}</Body>
          ))}
          {t.done.map((x) => (
            <Body key={`d-${x}`} muted>
              ✅ {x}
            </Body>
          ))}
        </View>
      ))}
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 2 }}>
      <Small>{label}</Small>
      {children}
    </View>
  );
}

function SchedulerCard({ s }: { s: Scheduler }) {
  const c = useColors();
  const status = statusOf(s);
  const code = { color: c.text, fontFamily: mono, fontSize: 12 } as const;
  return (
    <Card>
      <Text style={[code, { fontSize: 15, fontWeight: "600" }]}>{s.name}</Text>
      <Row>
        <Badge tone={status.tone}>{status.label}</Badge>
        <Badge>{s.source === "systemd" ? "systemd user timer" : "cron"}</Badge>
      </Row>
      {s.description ? <Small>{s.description}</Small> : null}
      <Field label="Runs">
        <Row>
          {s.schedules.map((x) => (
            <Text key={x} style={[code, styles.chip, { backgroundColor: c.subtle }]}>
              {x}
            </Text>
          ))}
        </Row>
        {s.persistent ? <Small>Catches up a run missed while the machine was off</Small> : null}
      </Field>
      <Field label="Next run">
        <Body>
          {dateTime(s.nextRun)} <Text style={{ color: c.muted, fontSize: 13 }}>{relative(s.nextRun)}</Text>
        </Body>
      </Field>
      <Field label="Last run">
        <Body>
          {dateTime(s.lastRun)}{" "}
          <Text style={{ color: c.muted, fontSize: 13 }}>
            {relative(s.lastRun)}
            {s.lastResult ? ` · ${s.lastResult}${s.lastExitCode ? ` (exit ${s.lastExitCode})` : ""}` : ""}
          </Text>
        </Body>
      </Field>
      <Field label="Command">
        <Text style={code} selectable>
          {s.command}
        </Text>
      </Field>
      {s.unitFile ? (
        <Field label="Unit file">
          <Text style={code} selectable>
            {s.unitFile}
          </Text>
        </Field>
      ) : null}
      {s.about ? (
        <Collapsible title="What it does">
          <Text style={[code, { color: c.muted }]}>{s.about}</Text>
        </Collapsible>
      ) : null}
      {s.recentLog.length > 0 ? (
        <Collapsible title={`Recent log (${s.recentLog.length} lines)`}>
          {[...s.recentLog].reverse().map((l, i) => (
            <Text key={i} style={[code, /FAILED|gave up|error/i.test(l.message) && { color: c.danger }]}>
              <Text style={{ color: c.muted }}>{dateTime(l.time)} </Text>
              {l.message}
            </Text>
          ))}
        </Collapsible>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  stat: { flexBasis: "47%", flexGrow: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.md, gap: 2 },
  track: { gap: 4, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  chip: { borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, overflow: "hidden" },
});
