import { Link, Stack } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Body, H1 } from "@/components/ui";
import { space, useColors } from "@/theme";

export default function NotFound() {
  const c = useColors();
  return (
    <>
      <Stack.Screen options={{ title: "Not found", headerShown: true }} />
      <View style={[styles.body, { backgroundColor: c.background }]}>
        <H1>This screen doesn&apos;t exist</H1>
        <Body muted>The link may point to a page that only the website has.</Body>
        <Link href="/" style={{ color: c.primary, fontSize: 16 }}>
          Go to Today
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, padding: space.xl, gap: space.md, justifyContent: "center" },
});
