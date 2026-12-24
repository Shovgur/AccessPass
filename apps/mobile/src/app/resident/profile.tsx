import { StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Subtitle, Title } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

export default function ResidentProfile() {
  const { user, logout } = useAuth();
  return (
    <SafeAreaView style={styles.safe}>
      <Title>Профиль</Title>
      <Card>
        <Text style={styles.name}>{user?.name}</Text>
        <Subtitle>{user?.email}</Subtitle>
        <Subtitle>
          {user?.complex.name}, кв. {user?.apartment}
        </Subtitle>
        <Subtitle>{user?.complex.address}</Subtitle>
      </Card>
      <Button label="Выйти" tone="secondary" onPress={() => logout()} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, padding: 20, gap: 14, width: "100%", maxWidth: 560, alignSelf: "center" },
  name: { fontSize: 22, fontWeight: "700", color: colors.text },
});
