import Constants from "expo-constants";
import { Alert } from "react-native";
import { useSession } from "@/auth/session";
import { Button, Card, CardTitle, LinkRow, Screen, Small } from "@/components/ui";
import { space } from "@/theme";

/** Everything that isn't a tab (the rest of the web sidebar), and signing out. */
export default function MoreScreen() {
  const { state, signOut } = useSession();
  const origin = state.status === "signedIn" ? state.origin : null;

  const confirmSignOut = () =>
    Alert.alert("Sign out?", "The password is removed from this phone. You'll need it to sign in again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void signOut() },
    ]);

  return (
    <Screen>
      <Card style={{ paddingVertical: space.xs }}>
        <LinkRow href="/lessons" title="Daily lessons" subtitle="Every lesson, its problems and check-in" />
        <LinkRow href="/review" title="Recall cards" subtitle="Every card and when it's due" />
        <LinkRow href="/team" title="Team" subtitle="Tonight's AI team: decisions, needs, your messages" />
        <LinkRow href="/scheduler" title="Scheduler" subtitle="What the next lesson waits for, and the timers" />
        <LinkRow href="/library" title="Library" subtitle="Every document by kind" />
      </Card>
      <Card>
        <CardTitle>Signed in</CardTitle>
        {origin ? <Small>{origin}</Small> : null}
        <Button label="Sign out" variant="outline" icon="log-out-outline" onPress={confirmSignOut} />
      </Card>
      <Small style={{ textAlign: "center" }}>Prep {Constants.expoConfig?.version ?? ""}</Small>
    </Screen>
  );
}
