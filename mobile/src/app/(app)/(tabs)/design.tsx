import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { DesignKind, DesignStats, DocumentRow } from "@/api/types";
import { Badge, Body, Card, CardTitle, LinkRow, QueryScreen, Row, Small } from "@/components/ui";
import { ROUND, TRACK } from "@/lib/rounds";
import { sessionVerdict } from "@/lib/tones";
import { radius, space, useColors } from "@/theme";

const KINDS: DesignKind[] = ["hld", "fsd", "lld"];
const LABEL: Record<DesignKind, string> = { hld: "HLD", fsd: "Frontend SD", lld: "LLD" };

/** The three design rounds (web sidebar: HLD, Frontend SD, LLD), one at a time. */
export default function DesignScreen() {
  const c = useColors();
  const [kind, setKind] = useState<DesignKind>("hld");
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[styles.segments, { backgroundColor: c.neutralBg }]} accessibilityRole="tablist">
        {KINDS.map((k) => (
          <Pressable
            key={k}
            onPress={() => setKind(k)}
            accessibilityRole="tab"
            accessibilityState={{ selected: k === kind }}
            style={[styles.segment, k === kind && { backgroundColor: c.card }]}
          >
            <Text style={{ color: k === kind ? c.text : c.muted, fontWeight: "600", fontSize: 14 }}>{LABEL[k]}</Text>
          </Pressable>
        ))}
      </View>
      <Round key={kind} kind={kind} />
    </View>
  );
}

function Round({ kind }: { kind: DesignKind }) {
  const t = TRACK[kind];
  const stats = useApi<DesignStats>(paths.designStats(kind));
  const story = kind === "lld" ? null : kind;
  const open = useApi<DocumentRow[]>(story ? paths.documents("story", { status: "open", track: story }) : null);
  const queries = story ? [stats, open] : [stats];
  return (
    <QueryScreen queries={queries}>
      {() => {
        const s = stats.data!;
        const latest = s.latestSession;
        const next = s.inProgress[0] ?? s.nextPlanned;
        const started = s.problems - (s.byStatus.todo ?? 0);
        return (
          <>
            <Card>
              <CardTitle>{t.name}</CardTitle>
              <Small>{t.rep}</Small>
              <Body>
                {started}/{s.problems} {t.units} started · {s.sessions} sessions ·{" "}
                {s.avgScore === null ? "no scores yet" : `avg ${s.avgScore.toFixed(1)}/5`}
              </Body>
              {latest ? (
                <Row>
                  <Small>Latest: {latest.project ?? latest.problem?.name ?? latest.task}</Small>
                  <Badge tone={sessionVerdict[latest.verdict]?.tone ?? "neutral"}>
                    {sessionVerdict[latest.verdict]?.label ?? latest.verdict}
                  </Badge>
                </Row>
              ) : null}
              {next ? (
                <Small>
                  Next: #{next.number} {next.name}
                </Small>
              ) : null}
            </Card>
            <Card style={{ paddingVertical: space.xs }}>
              {story ? (
                <LinkRow
                  href={`/checks/${story}`}
                  title={ROUND[story].check}
                  subtitle={`${open.data?.length ?? 0} ${open.data?.length === 1 ? "story" : "stories"} to learn · your own ${ROUND[story].ownPlural}`}
                />
              ) : null}
              <LinkRow href={`/design/${kind}/sessions`} title="Sessions" subtitle="The open task and every session" />
              <LinkRow href={`/design/${kind}/mistakes`} title="Mistakes" subtitle="Recurring mistakes and the rule for each" />
              <LinkRow href={`/design/${kind}/plan`} title="Plan" subtitle={`Every ${t.unit}, week by week`} />
              {story ? (
                <>
                  <LinkRow href={`/design/${story}/guides`} title="Guides" subtitle="Walkthroughs and concepts" />
                  <LinkRow href={`/stories/${story}`} title="All stories" subtitle="Every daily story of the round" />
                </>
              ) : null}
            </Card>
          </>
        );
      }}
    </QueryScreen>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: "row", margin: space.lg, marginBottom: 0, borderRadius: radius.md, padding: 3 },
  segment: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: radius.sm, minHeight: 36, justifyContent: "center" },
});
