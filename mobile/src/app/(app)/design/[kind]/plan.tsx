import { Stack, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { DesignPlan } from "@/components/design/pages";
import { ErrorText } from "@/components/ui";
import { firstParam } from "@/lib/params";
import { isDesignKind, TRACK } from "@/lib/rounds";

/** Plan (web: /{kind}/plan): every build or system, week by week. */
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
      <Stack.Screen options={{ title: `${TRACK[kind].short} plan` }} />
      <DesignPlan kind={kind} />
    </>
  );
}
