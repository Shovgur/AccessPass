import { Redirect, Tabs } from "expo-router";
import { Text } from "react-native";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

function TabLabel({ label, focused }: { label: string; focused: boolean }) {
  return <Text style={{ fontSize: 12, fontWeight: "700", color: focused ? colors.primary : colors.muted }}>{label}</Text>;
}

export default function SecurityLayout() {
  const { ready, user } = useAuth();
  if (ready && !user) return <Redirect href="/login" />;
  if (ready && user?.role === "RESIDENT") return <Redirect href="/resident" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarIcon: () => null,
        tabBarIconStyle: { display: "none" },
        tabBarStyle: {
          backgroundColor: "#fff",
          borderTopColor: colors.line,
          height: 68,
          paddingBottom: 10,
          paddingTop: 8,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Сегодня", tabBarLabel: ({ focused }) => <TabLabel label="Сегодня" focused={focused} /> }} />
      <Tabs.Screen name="upcoming" options={{ title: "Далее", tabBarLabel: ({ focused }) => <TabLabel label="Далее" focused={focused} /> }} />
      <Tabs.Screen name="history" options={{ title: "История", tabBarLabel: ({ focused }) => <TabLabel label="История" focused={focused} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Профиль", tabBarLabel: ({ focused }) => <TabLabel label="Профиль" focused={focused} /> }} />
    </Tabs>
  );
}
