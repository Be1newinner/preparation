import { Stack } from "expo-router";

/** Every screen behind the password. Screens set their own titles. */
export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: "minimal" }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "Today" }} />
    </Stack>
  );
}
