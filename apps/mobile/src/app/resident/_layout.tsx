import { Redirect, Tabs } from "expo-router";
import { Text } from "react-native";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

function TabLabel({ label, focused }: { label: string; focused: boolean }) {
  return <Text style={{ fontSize: 12, fontWeight: "700", color: focused ? colors.primary : colors.muted }}>{label}</Text>;
}

export default function ResidentLayout() {
  const { ready, user } = useAuth();
  if (ready && !user) return <Redirect href="/login" />;
  if (ready && user?.role === "SECURITY") return <Redirect href="/security" />;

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
      <Tabs.Screen name="index" options={{ title: "Главная", tabBarLabel: ({ focused }) => <TabLabel label="Главная" focused={focused} /> }} />
      <Tabs.Screen name="history" options={{ title: "История", tabBarLabel: ({ focused }) => <TabLabel label="История" focused={focused} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Профиль", tabBarLabel: ({ focused }) => <TabLabel label="Профиль" focused={focused} /> }} />
      <Tabs.Screen name="new" options={{ href: null }} />
    </Tabs>
  );
}
