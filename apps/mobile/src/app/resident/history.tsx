import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import type { PassDto } from "@accesspass/shared";
import { PassCard } from "@/components/pass-card";
import { EmptyState, ErrorState, LoadingState, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

export default function ResidentHistory() {
  const { user } = useAuth();
  const router = useRouter();
  const [passes, setPasses] = useState<PassDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const result = await api.residentPasses("history");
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
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
        <Title>История</Title>
        {loading && passes.length === 0 ? <LoadingState /> : null}
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {!loading && !error && passes.length === 0 ? (
          <EmptyState title="История пуста" text="Здесь появятся использованные, отменённые и истёкшие пропуска." />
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
  content: { padding: 20, gap: 14 },
  list: { gap: 12 },
});
