import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Subtitle, Title } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { isDemoMode } from "@/lib/demo-mode";
import { enablePush, getPushPermission, type PushPermission } from "@/platform/push";

export default function SecurityProfile() {
  const { user, logout } = useAuth();
  const [permission, setPermission] = useState<PushPermission>("default");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    getPushPermission().then(setPermission);
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <Title>Охрана</Title>
      <Card>
        <Text style={styles.name}>{user?.name}</Text>
        <Subtitle>{user?.complex.name}</Subtitle>
        <Subtitle>{user?.complex.address}</Subtitle>
      </Card>
      <Card>
        <Text style={styles.name}>Уведомления</Text>
        <Subtitle>
          Разрешение запрашивается только после нажатия кнопки. На iPhone сначала добавьте AccessPass на экран «Домой».
        </Subtitle>
        <Subtitle>Текущий статус: {permission}</Subtitle>
        {message ? <Subtitle>{message}</Subtitle> : null}
        <Button
          label="Включить уведомления"
          onPress={async () => {
            if (isDemoMode) {
              setMessage("В демо-режиме настоящие push недоступны. Они заработают после запуска API по HTTPS.");
              return;
            }
            const result = await enablePush();
            setPermission(await getPushPermission());
            setMessage(result.ok ? "Уведомления включены на этом устройстве." : result.reason ?? "Не удалось включить");
          }}
        />
      </Card>
      <Button label="Выйти" tone="secondary" onPress={() => logout()} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, padding: 20, gap: 14, width: "100%", maxWidth: 560, alignSelf: "center" },
  name: { fontSize: 22, fontWeight: "700", color: colors.text },
});
