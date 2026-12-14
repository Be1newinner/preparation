import { Stack, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { DesignSessions } from "@/components/design/pages";
import { ErrorText } from "@/components/ui";
import { firstParam } from "@/lib/params";
import { isDesignKind, TRACK } from "@/lib/rounds";

/** Sessions (web: /lld/tracker, /hld/tracker, /fsd/tracker): the open task and the session log. */
export default function Screen() {
  const kind = firstParam(useLocalSearchParams<{ kind: string }>().kind);
  if (!isDesignKind(kind)) {
    return (
      <View style={{ padding: 16 }}>
        <ErrorText>Unknown track.</ErrorText>
      </View>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: `${TRACK[kind].short} sessions` }} />
      <DesignSessions kind={kind} />
    </>
  );
}
