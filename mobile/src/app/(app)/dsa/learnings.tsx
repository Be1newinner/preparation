import { Link, Stack } from "expo-router";
import { Pressable, Text } from "react-native";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { DsaLearning } from "@/api/types";
import { MarkdownText } from "@/components/markdown/MarkdownText";
import { Badge, Body, Card, EmptyState, QueryScreen, Row, Small } from "@/components/ui";
import { useColors } from "@/theme";

/** DSA mistakes (web: /dsa/learnings): each kind of mistake, why it happened, and the rule. */
export default function DsaLearnings() {
  const learnings = useApi<DsaLearning[]>(paths.learnings);
  const c = useColors();
  return (
    <>
      <Stack.Screen options={{ title: "DSA mistakes" }} />
      <QueryScreen queries={[learnings]}>
        {() => (
          <>
            <Body muted>Each kind of mistake you&apos;ve made, why it happened, and the rule that stops it.</Body>
            {learnings.data!.length === 0 ? <EmptyState>No mistakes logged yet.</EmptyState> : null}
            {learnings.data!.map((l) => (
              <Card key={l.number}>
                <Row>
                  <Text style={{ color: c.muted, fontSize: 17, fontWeight: "600" }}>§{l.number}</Text>
                  {l.repeatCount > 1 ? <Badge tone="warning">repeated {l.repeatCount}×</Badge> : null}
                </Row>
                <MarkdownText size={17}>{`**${l.title.replace(/\*\*/g, "")}**`}</MarkdownText>
                {l.lcRefs.length > 0 ? (
                  <Row>
                    <Small>Mentions:</Small>
                    {l.lcRefs.map((lc) => (
                      <Link key={lc} href={`/dsa/${lc}`} asChild>
                        <Pressable accessibilityRole="link" hitSlop={6}>
                          <Text style={{ color: c.primary, fontSize: 13 }}>LC {lc}</Text>
                        </Pressable>
                      </Link>
                    ))}
                  </Row>
                ) : null}
                <MarkdownText>{l.bodyMd}</MarkdownText>
              </Card>
            ))}
          </>
        )}
      </QueryScreen>
    </>
  );
}
