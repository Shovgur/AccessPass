import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Field, Subtitle, Title } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

export default function LoginScreen() {
  const { user, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Redirect href="/" />;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.wrap}>
        <View style={styles.hero}>
          <Text style={styles.kicker}>Жилой комплекс</Text>
          <Title>AccessPass</Title>
          <Subtitle>Электронный пропуск для курьера, доставки или гостя. Охрана видит заявку заранее.</Subtitle>
        </View>
        <Field
          label="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Field label="Пароль" secureTextEntry value={password} onChangeText={setPassword} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button
          label={busy ? "Входим…" : "Войти"}
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            setError(null);
            try {
              const next = await login(email.trim(), password);
              router.replace(next.role === "SECURITY" ? "/security" : "/resident");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Не удалось войти");
            } finally {
              setBusy(false);
            }
          }}
        />
        <Text style={styles.hint}>
          Учётную запись выдаёт управляющая компания. Житель не может сам получить доступ охраны.
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  wrap: { flex: 1, padding: 24, justifyContent: "center", gap: 14, maxWidth: 480, width: "100%", alignSelf: "center" },
  hero: { gap: 8, marginBottom: 12 },
  kicker: { color: colors.primary, fontWeight: "700", letterSpacing: 0.4 },
  error: { color: colors.danger },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 20 },
});
