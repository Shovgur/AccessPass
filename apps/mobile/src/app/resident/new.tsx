import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { PassForm } from "@/components/pass-form";
import { Title } from "@/components/ui";
import { api } from "@/lib/api";
import { colors } from "@/lib/theme";
import { StyleSheet, View } from "react-native";

export default function NewPassScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Title>Новый пропуск</Title>
      </View>
      <PassForm
        submitLabel="Создать пропуск"
        onSubmit={async (value) => {
          const result = await api.createPass(value);
          router.replace(`/pass/${result.pass.id}`);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, width: "100%", maxWidth: 560, alignSelf: "center" },
  header: { paddingHorizontal: 20, paddingTop: 8 },
});
