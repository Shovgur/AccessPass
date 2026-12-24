import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ACCESS_MODE_LABELS,
  PASS_STATUS_LABELS,
  PASS_TYPE_LABELS,
  type PassDto,
} from "@accesspass/shared";
import { PassForm } from "@/components/pass-form";
import { Button, ErrorState, LoadingState, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

export default function ResidentPassScreen() {
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [pass, setPass] = useState<PassDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const result = await api.residentPass(id);
      setPass(result.pass);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Пропуск не найден");
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!user) return <Redirect href="/login" />;
  if (user.role === "SECURITY") return <Redirect href={`/visit/${id}`} />;

  return (
    <SafeAreaView style={styles.safe}>
      {!pass && !error ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {pass && !editing ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Title>{pass.guestName}</Title>
          <Text style={styles.meta}>{PASS_TYPE_LABELS[pass.type]} · {PASS_STATUS_LABELS[pass.status]}</Text>
          <Text style={styles.meta}>
            {new Intl.DateTimeFormat("ru-RU", {
              timeZone: user.complex.timezone,
              day: "numeric",
              month: "long",
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
            }).format(new Date(pass.windowStart))}
            {" – "}
            {new Intl.DateTimeFormat("ru-RU", {
              timeZone: user.complex.timezone,
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
            }).format(new Date(pass.windowEnd))}
          </Text>
          <Text style={styles.meta}>{pass.complex.address}</Text>
          <Text style={styles.meta}>
            {ACCESS_MODE_LABELS[pass.accessMode]}
            {pass.vehiclePlate ? ` · ${pass.vehiclePlate}` : ""}
          </Text>
          <Text style={styles.meta}>Номер {pass.number}</Text>
          {pass.orderUrl ? <Text style={styles.meta}>Заказ: {pass.orderUrl}</Text> : null}
          {pass.comment ? <Text style={styles.meta}>{pass.comment}</Text> : null}
          {pass.status === "ACTIVE" ? (
            <View style={styles.actions}>
              <Button label="Изменить" onPress={() => setEditing(true)} />
              <Button
                label="Отменить пропуск"
                tone="danger"
                onPress={async () => {
                  const result = await api.cancelPass(pass.id);
                  setPass(result.pass);
                }}
              />
            </View>
          ) : null}
          <Button label="На главную" tone="secondary" onPress={() => router.replace("/resident")} />
        </ScrollView>
      ) : null}
      {pass && editing ? (
        <PassForm
          initial={pass}
          submitLabel="Сохранить изменения"
          onSubmit={async (value) => {
            const result = await api.updatePass(pass.id, value);
            setPass(result.pass);
            setEditing(false);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, width: "100%", maxWidth: 560, alignSelf: "center" },
  content: { padding: 20, gap: 10 },
  meta: { fontSize: 16, color: colors.muted },
  actions: { gap: 10, marginTop: 8 },
});
