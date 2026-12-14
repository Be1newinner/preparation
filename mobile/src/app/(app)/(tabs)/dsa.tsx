import { Link } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { DsaProblem, DsaWeek, DueProblem } from "@/api/types";
import { Badge, Card, CardTitle, LinkRow, QueryScreen, Row, Small } from "@/components/ui";
import { dueLabel, todayIso } from "@/lib/dates";
import { problemHref } from "@/lib/dsa";
import { levelTone, shortTitle } from "@/lib/tones";
import { space, useColors } from "@/theme";

/** DSA tracker (web: /dsa): re-solves due first, then each week's problems. */
export default function DsaScreen() {
  const weeks = useApi<DsaWeek[]>(paths.weeks);
  const due = useApi<DueProblem[]>(paths.due);
  return (
    <QueryScreen queries={[weeks, due]}>
      {() => <Tracker weeks={weeks.data!} due={due.data!} />}
    </QueryScreen>
  );
}

function Tracker({ weeks, due }: { weeks: DsaWeek[]; due: DueProblem[] }) {
  const c = useColors();
  const today = todayIso();
  return (
    <>
      <Card style={{ paddingVertical: space.xs }}>
        <LinkRow href="/dsa/learnings" title="Mistakes" subtitle="Recurring mistakes and the rule for each" />
        <LinkRow href="/dsa/plan" title="Plan" subtitle="Week by week, day by day" />
      </Card>

      {due.length > 0 ? (
        <Card>
          <CardTitle>Re-solves due ({due.length})</CardTitle>
          <Small>Never re-solved first, then oldest.</Small>
          {due.map((p) => (
            <Link key={p.id} href={problemHref(p)} asChild>
              <Pressable accessibilityRole="link" style={({ pressed }) => [styles.due, { borderColor: c.border, opacity: pressed ? 0.6 : 1 }]}>
                <Text style={{ color: c.text, fontSize: 15 }}>
                  <Text style={{ fontWeight: "600" }}>LC {p.lcNumber}</Text> {p.title}
                </Text>
                <Text style={{ fontSize: 13, color: p.due < today ? c.danger : c.muted }}>
                  {dueLabel(p.due, today)}
                  {p.resolves > 0 ? <Text style={{ color: c.warning }}> · tried {p.resolves}×</Text> : null}
                </Text>
              </Pressable>
            </Link>
          ))}
        </Card>
      ) : null}

      {weeks.map((w) => (
        <Week key={w.week} week={w} today={today} />
      ))}
    </>
  );
}

function Week({ week, today }: { week: DsaWeek; today: string }) {
  const c = useColors();
  const inPlan = week.problems.filter((p) => p.slot !== "W");
  const cleared = inPlan.filter((p) => p.status === "Cleared").length;
  const [open, setOpen] = useState(cleared < inPlan.length);
  return (
    <Card>
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.head}>
        <Ionicons name={open ? "chevron-down" : "chevron-forward"} size={16} color={c.muted} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: c.text }]}>
            Week {week.week}: {week.title}
          </Text>
          <Small>
            {cleared} / {inPlan.length} cleared
          </Small>
        </View>
      </Pressable>
      {open
        ? week.problems.map((p) => (
            <LinkRow
              key={p.id}
              href={problemHref(p)}
              title={`${p.lcNumber ? `${p.lcNumber}. ` : ""}${shortTitle(p.title)}`}
              subtitle={`Day ${p.day}${p.slot === "W" ? " · warm-up" : ""} · ${p.pattern}`}
              right={<ProblemBadges p={p} today={today} />}
            />
          ))
        : null}
    </Card>
  );
}

function ProblemBadges({ p, today }: { p: DsaProblem; today: string }) {
  const due = p.status === "Cleared" && !p.recallCard ? (p.nextDue ?? p.resolveDue) : null;
  const dated = due && /^\d{4}-/.test(due) && due <= today ? due : null;
  return (
    <View style={{ alignItems: "flex-end", gap: 4, maxWidth: 130 }}>
      <Row style={{ justifyContent: "flex-end" }}>
        <Badge tone={levelTone(p.level)}>{p.level}</Badge>
        {p.status === "Cleared" ? <Badge tone="success">✓</Badge> : null}
        {p.gotItCold !== null ? <Badge tone={p.gotItCold ? "success" : "warning"}>{p.gotItCold ? "Cold" : "Not cold"}</Badge> : null}
      </Row>
      {dated ? <Badge tone={dated < today ? "danger" : "warning"}>{dueLabel(dated, today)}</Badge> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  due: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, gap: 2 },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { fontSize: 17, fontWeight: "600" },
});
