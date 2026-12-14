import { Stack, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { DocumentRow, StoryTrack } from "@/api/types";
import { Backlog, byStoryNumber, StoryRow } from "@/components/design/stories";
import { Body, Card, ErrorText, QueryScreen } from "@/components/ui";
import { firstParam } from "@/lib/params";
import { isStoryTrack, ROUND } from "@/lib/rounds";

/** All stories of one round (web: /hld/stories, /fsd/stories). */
export default function StoriesScreen() {
  const raw = firstParam(useLocalSearchParams<{ track: string }>().track);
  if (!isStoryTrack(raw)) {
    return (
      <View style={{ padding: 16 }}>
        <ErrorText>Unknown round.</ErrorText>
      </View>
    );
  }
  return <StoryList track={raw} />;
}

function StoryList({ track }: { track: StoryTrack }) {
  const docs = useApi<DocumentRow[]>(paths.documents("story", { track }));
  return (
    <>
      <Stack.Screen options={{ title: `${ROUND[track].section} stories` }} />
      <QueryScreen queries={[docs]}>
        {() => (
          <>
            <Body muted>
              {docs.data!.length} {ROUND[track].section} stories.
            </Body>
            <Card>
              {[...docs.data!].sort(byStoryNumber).map((d) => (
                <StoryRow key={d.id} d={d} />
              ))}
            </Card>
            <Backlog track={track} />
          </>
        )}
      </QueryScreen>
    </>
  );
}
