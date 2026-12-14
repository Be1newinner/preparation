import { Ionicons } from "@expo/vector-icons";
import { Link, Stack } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { DsaPlanWeek, DsaStats } from "@/api/types";
import { MarkdownText } from "@/components/markdown/MarkdownText";
import { Badge, Card, QueryScreen, Row, Small } from "@/components/ui";
import { problemHref } from "@/lib/dsa";
import { levelTone, shortTitle } from "@/lib/tones";
import { radius, space, useColors } from "@/theme";

/** DSA plan (web: /dsa/plan): what each day practises and its problems, week by week. */
export default function DsaPlan() {
  const weeks = useApi<DsaPlanWeek[]>(paths.dsaPlan);
  const stats = useApi<DsaStats>(paths.stats);
  return (
    <>
      <Stack.Screen options={{ title: "DSA plan" }} />
      <QueryScreen queries={[weeks, stats]}>
        {() => weeks.data!.map((w) => <PlanWeek key={w.week} week={w} nextId={stats.data!.upNext?.id} />)}
      </QueryScreen>
    </>
  );
}

function PlanWeek({ week: w, nextId }: { week: DsaPlanWeek; nextId: string | undefined }) {
  const c = useColors();
  const inPlan = w.problems.filter((p) => p.slot !== "W");
  const cleared = inPlan.filter((p) => p.status === "Cleared").length;
  const done = cleared === inPlan.length && inPlan.length > 0;
  // Finished weeks start folded so the open week is on screen
  const [open, setOpen] = useState(!done);
  return (
    <Card>
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.head}>
        <Ionicons name={open ? "chevron-down" : "chevron-forward"} size={16} color={c.muted} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: c.text }]}>
            Week {w.week}: {w.title}
          </Text>
          <Small>
            {cleared} / {inPlan.length} cleared{done ? " ✓" : ""}
          </Small>
        </View>
      </Pressable>
      {open ? (
        <>
          {w.intro ? <MarkdownText color={c.muted} size={14}>{w.intro}</MarkdownText> : null}
          {w.days.map((d) => (
            <View key={d.day} style={[styles.day, { borderColor: c.border }]}>
              <Text style={{ color: c.text, fontWeight: "600", fontSize: 15 }}>
                Day {d.day}: {d.title}
              </Text>
              {w.problems
                .filter((p) => p.day === d.day)
                .map((p) => (
                  <Link key={p.id} href={problemHref(p)} asChild>
                    <Pressable accessibilityRole="link" style={({ pressed }) => [styles.problem, { opacity: pressed ? 0.6 : 1 }]}>
                      <Ionicons
                        name={p.status === "Cleared" ? "checkmark-circle" : "ellipse-outline"}
                        size={16}
                        color={p.status === "Cleared" ? c.success : c.muted}
                      />
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={{ color: c.text, fontSize: 15, fontWeight: "500" }}>
                          {p.lcNumber ? `LC ${p.lcNumber} ` : ""}
                          {shortTitle(p.title)}
                        </Text>
                        <Row>
                          <Badge tone={levelTone(p.level)}>{p.level}</Badge>
                          {p.id === nextId ? <Badge tone="success">up next</Badge> : null}
                          <Small>{p.pattern}</Small>
                        </Row>
                      </View>
                    </Pressable>
                  </Link>
                ))}
              {d.focusMd ? (
                <View style={[styles.focus, { backgroundColor: c.subtle }]}>
                  <MarkdownText size={14}>{`**Focus:** ${d.focusMd}`}</MarkdownText>
                </View>
              ) : null}
            </View>
          ))}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { fontSize: 17, fontWeight: "600" },
  day: { borderLeftWidth: 2, paddingLeft: space.md, gap: space.sm },
  problem: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  focus: { borderRadius: radius.md, padding: space.sm },
});
