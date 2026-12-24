import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { applyAppUpdate, listenForAppUpdates, listenForPushNavigation, registerServiceWorker } from "@/platform/push";

function AppShell() {
  const { user } = useAuth();
  const router = useRouter();
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    registerServiceWorker();
    const stopUpdates = listenForAppUpdates(() => setUpdateReady(true));
    const stopPush = listenForPushNavigation((url) => {
      if (!user) {
        router.push("/login");
        return;
      }
      router.push(url as never);
    });
    return () => {
      stopUpdates();
      stopPush();
    };
  }, [router, user]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="dark" />
      {updateReady ? (
        <Pressable onPress={applyAppUpdate} style={{ backgroundColor: colors.primary, padding: 12 }}>
          <Text style={{ color: "#fff", textAlign: "center", fontWeight: "700" }}>
            Доступна новая версия. Нажмите, чтобы обновить.
          </Text>
        </Pressable>
      ) : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="resident" />
        <Stack.Screen name="security" />
        <Stack.Screen name="visit/[id]" />
        <Stack.Screen name="pass/[id]" />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
