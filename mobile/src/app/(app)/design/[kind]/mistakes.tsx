import { Stack, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { DesignMistakes } from "@/components/design/pages";
import { ErrorText } from "@/components/ui";
import { firstParam } from "@/lib/params";
import { isDesignKind, TRACK } from "@/lib/rounds";

/** Mistakes (web: /{kind}/learnings): recurring mistakes and the rule for each. */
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
      <Stack.Screen options={{ title: `${TRACK[kind].short} mistakes` }} />
      <DesignMistakes kind={kind} />
    </>
  );
}
