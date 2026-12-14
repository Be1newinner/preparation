import { Stack, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { DesignGuides } from "@/components/design/pages";
import { ErrorText } from "@/components/ui";
import { firstParam } from "@/lib/params";
import { isStoryTrack, TRACK } from "@/lib/rounds";

/** Guides (web: /hld/guides, /fsd/guides): walkthroughs, concepts, and how the round works. */
export default function Screen() {
  const kind = firstParam(useLocalSearchParams<{ kind: string }>().kind);
  if (!isStoryTrack(kind)) {
    return (
      <View style={{ padding: 16 }}>
        <ErrorText>Guides are for HLD and frontend SD.</ErrorText>
      </View>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: `${TRACK[kind].short} guides` }} />
      <DesignGuides kind={kind} />
    </>
  );
}
