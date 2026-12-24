import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import type { PassDto } from "@accesspass/shared";
import { PassCard } from "@/components/pass-card";
import { Button, EmptyState, ErrorState, Field, LoadingState, Subtitle, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

export function SecurityList({
  scope,
  title,
  empty,
}: {
  scope: "today" | "upcoming" | "history";
  title: string;
  empty: string;
}) {
  const { user } = useAuth();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [passes, setPasses] = useState<PassDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const result = await api.securityPasses(scope, query);
      setPasses(result.passes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, [query, scope]);

  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, 20000);
      return () => clearInterval(timer);
    }, [load]),
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
        <Title>{title}</Title>
        <Subtitle>{user?.complex.name}</Subtitle>
        <Field
          label="Поиск по имени, номеру машины или пропуска"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
        />
        <Button label="Обновить список" tone="secondary" onPress={load} />
        {loading && passes.length === 0 ? <LoadingState /> : null}
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {!loading && !error && passes.length === 0 ? <EmptyState title="Никого нет в списке" text={empty} /> : null}
        <View style={styles.list}>
          {passes.map((pass) => (
            <PassCard
              key={pass.id}
              pass={pass}
              emphasizePlate
              timeZone={user?.complex.timezone ?? "Europe/Moscow"}
              onPress={() => router.push(`/visit/${pass.id}`)}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, width: "100%", maxWidth: 560, alignSelf: "center" },
  content: { padding: 20, gap: 12, paddingBottom: 32 },
  list: { gap: 12 },
});
