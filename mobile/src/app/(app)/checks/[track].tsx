import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { DocumentRow, LessonGate, OwnHld, StoryTrack } from "@/api/types";
import { Backlog, byStoryNumber, OwnHldForm, StoryRow } from "@/components/design/stories";
import { Badge, Body, Button, Card, CardTitle, Collapsible, ErrorText, QueryScreen, Row, Small } from "@/components/ui";
import { View } from "react-native";
import { addDays, todayIso } from "@/lib/dates";
import { firstParam } from "@/lib/params";
import { isStoryTrack, ROUND, waitedOnStories } from "@/lib/rounds";

const DESCRIPTION: Record<StoryTrack, string> = {
  hld: "Backend system design. Write a story in your own words, then answer Claude's questions. It counts as learnt once every answer passes.",
  fsd: "Frontend system design (RADIO). Write a story in your own words, then answer Claude's questions. It counts as learnt once every answer passes.",
};

/** A round's check list (web: /hld/check, /fsd/check): stories to learn, your own designs, learnt ones. */
export default function ChecksScreen() {
  const raw = firstParam(useLocalSearchParams<{ track: string }>().track);
  if (!isStoryTrack(raw)) {
    return (
      <View style={{ padding: 16 }}>
        <ErrorText>Unknown round.</ErrorText>
      </View>
    );
  }
  return <CheckList track={raw} />;
}

function CheckList({ track }: { track: StoryTrack }) {
  const r = ROUND[track];
  const router = useRouter();
  const open = useApi<DocumentRow[]>(paths.documents("story", { status: "open", track }));
  const passed = useApi<DocumentRow[]>(paths.documents("story", { status: "passed", track }));
  const own = useApi<OwnHld[]>(paths.ownHlds(track));
  const gate = useApi<LessonGate>(paths.lessonGate(addDays(todayIso(), 1)));

  return (
    <>
      <Stack.Screen options={{ title: r.check }} />
      <QueryScreen queries={[open, passed, own, gate]}>
        {() => {
          const waiting = waitedOnStories(gate.data, track);
          const mine = own.data!;
          const learnt = passed.data!.filter((d) => !mine.some((o) => o.id === d.id)).sort(byStoryNumber);
          return (
            <>
              <Body muted>{DESCRIPTION[track]}</Body>
              <Card>
                <CardTitle>To learn ({open.data!.length})</CardTitle>
                <Small>Write the core trade-off in your own words, then pass the questions.</Small>
                {open.data!.length === 0 ? (
                  <Small>Nothing open in {r.section}. New stories arrive with daily lessons.</Small>
                ) : (
                  [...open.data!]
                    .sort(byStoryNumber)
                    .map((d) => <StoryRow key={d.id} d={d} highlight={waiting.has(d.story?.number ?? 0)} />)
                )}
              </Card>

              <OwnHldForm track={track} />

              {mine.length > 0 ? (
                <Card>
                  <CardTitle>
                    Your own {r.ownPlural} ({mine.length})
                  </CardTitle>
                  {mine.map((o) => (
                    <View key={o.id} style={{ gap: 6, paddingVertical: 6 }}>
                      <Body>
                        #{o.number} {o.title}
                      </Body>
                      <Row>
                        {o.status === "passed" ? (
                          <Badge tone="success">Passed {o.passedAt ?? ""}</Badge>
                        ) : (
                          <Badge tone="warning">Open</Badge>
                        )}
                        <Button
                          small
                          variant="outline"
                          label={o.status === "passed" ? "Read" : "Continue check"}
                          onPress={() =>
                            router.push(o.status === "passed" ? `/doc/${encodeURIComponent(o.id)}` : `/check/${o.number}`)
                          }
                        />
                      </Row>
                    </View>
                  ))}
                </Card>
              ) : null}

              {learnt.length > 0 ? (
                <Collapsible title={`Learnt (${learnt.length})`}>
                  {learnt.map((d) => (
                    <StoryRow key={d.id} d={d} />
                  ))}
                </Collapsible>
              ) : null}

              <Backlog track={track} />
            </>
          );
        }}
      </QueryScreen>
    </>
  );
}
