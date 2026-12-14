import { Ionicons } from "@expo/vector-icons";
import type { ColorValue } from "react-native";
import { Tabs } from "expo-router/js-tabs";
import { useColors } from "@/theme";

type IconName = keyof typeof Ionicons.glyphMap;

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ color, size }: { color: ColorValue; size: number }) => (
    <Ionicons name={icon} size={size} color={typeof color === "string" ? color : undefined} />
  ),
});

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: c.primary, tabBarInactiveTintColor: c.muted }}>
      <Tabs.Screen name="index" options={tab("Today", "today-outline")} />
      <Tabs.Screen name="practice" options={tab("Recall", "bulb-outline")} />
      <Tabs.Screen name="dsa" options={tab("DSA", "code-slash-outline")} />
      <Tabs.Screen name="design" options={tab("Design", "git-network-outline")} />
      <Tabs.Screen name="more" options={tab("More", "menu-outline")} />
    </Tabs>
  );
}
