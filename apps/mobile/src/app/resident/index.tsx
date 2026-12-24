import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import type { PassDto } from "@accesspass/shared";
import { PassCard } from "@/components/pass-card";
import { Button, EmptyState, ErrorState, LoadingState, Subtitle, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

export default function ResidentHome() {
  const { user } = useAuth();
  const router = useRouter();
  const [passes, setPasses] = useState<PassDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const result = await api.residentPasses("upcoming");
      setPasses(result.passes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      >
        <Title>Пропуска</Title>
        <Subtitle>
          {user?.complex.name} · кв. {user?.apartment}
        </Subtitle>
        <Button label="Создать пропуск" onPress={() => router.push("/resident/new")} />
        {loading && passes.length === 0 ? <LoadingState /> : null}
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {!loading && !error && passes.length === 0 ? (
          <EmptyState title="Пока нет предстоящих пропусков" text="Создайте пропуск заранее, чтобы охрана получила уведомление." />
        ) : null}
        <View style={styles.list}>
          {passes.map((pass) => (
            <PassCard
              key={pass.id}
              pass={pass}
              timeZone={user?.complex.timezone ?? "Europe/Moscow"}
              onPress={() => router.push(`/pass/${pass.id}`)}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, width: "100%", maxWidth: 560, alignSelf: "center" },
  content: { padding: 20, gap: 14, paddingBottom: 32 },
  list: { gap: 12 },
});
