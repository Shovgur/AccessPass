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
import { Button, ErrorState, LoadingState, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

function formatRange(pass: PassDto, timeZone: string) {
  const start = new Date(pass.windowStart);
  const end = new Date(pass.windowEnd);
  const date = new Intl.DateTimeFormat("ru-RU", { timeZone, day: "numeric", month: "long" }).format(start);
  const time = new Intl.DateTimeFormat("ru-RU", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return `${date}, ${time.format(start)}–${time.format(end)}`;
}

export default function VisitScreen() {
  const { user, ready } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [pass, setPass] = useState<PassDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const result = await api.securityPass(id);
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

  if (ready && !user) return <Redirect href="/login" />;
  if (user?.role === "RESIDENT") return <Redirect href={`/pass/${id}`} />;

  const decide = async (action: "admit" | "reject") => {
    if (!pass) return;
    setBusy(true);
    try {
      const result = action === "admit" ? await api.admit(pass.id) : await api.reject(pass.id);
      setPass(result.pass);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить решение");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {!pass && !error ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {pass ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.kicker}>{PASS_TYPE_LABELS[pass.type]} · {PASS_STATUS_LABELS[pass.status]}</Text>
          <Title>{pass.guestName}</Title>
          {pass.vehiclePlate ? <Text style={styles.plate}>{pass.vehiclePlate}</Text> : null}
          <Text style={styles.meta}>{formatRange(pass, user?.complex.timezone ?? "Europe/Moscow")}</Text>
          <Text style={styles.meta}>{pass.complex.address}</Text>
          <Text style={styles.meta}>
            {pass.resident.name}, кв. {pass.resident.apartment ?? "—"}
          </Text>
          <Text style={styles.meta}>{ACCESS_MODE_LABELS[pass.accessMode]} · {pass.number}</Text>
          {pass.comment ? <Text style={styles.meta}>{pass.comment}</Text> : null}
          {pass.orderUrl ? <Text style={styles.meta}>Ссылка на заказ сохранена, автоматически не открывается.</Text> : null}
          {pass.decidedAt ? (
            <Text style={styles.meta}>
              Решение: {new Intl.DateTimeFormat("ru-RU", {
                timeZone: user?.complex.timezone ?? "Europe/Moscow",
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                hourCycle: "h23",
              }).format(new Date(pass.decidedAt))}
              {pass.decidedBy ? ` · ${pass.decidedBy.name}` : ""}
            </Text>
          ) : null}
          {pass.status === "ACTIVE" ? (
            <View style={styles.actions}>
              <Button label={busy ? "Сохраняем…" : "Пропустить"} disabled={busy} onPress={() => decide("admit")} />
              <Button label="Отказать" tone="danger" disabled={busy} onPress={() => decide("reject")} />
            </View>
          ) : (
            <Text style={styles.meta}>Этот пропуск больше нельзя использовать.</Text>
          )}
          <Button label="К списку" tone="secondary" onPress={() => router.replace("/security")} />
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, width: "100%", maxWidth: 560, alignSelf: "center" },
  content: { padding: 20, gap: 10 },
  kicker: { color: colors.primary, fontWeight: "700" },
  plate: { fontSize: 32, fontWeight: "800", color: colors.text, letterSpacing: 1 },
  meta: { fontSize: 17, color: colors.muted, lineHeight: 24 },
  actions: { gap: 10, marginTop: 12 },
});
