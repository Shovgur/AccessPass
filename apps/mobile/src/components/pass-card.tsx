import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  ACCESS_MODE_LABELS,
  PASS_STATUS_LABELS,
  PASS_TYPE_LABELS,
  type PassDto,
} from "@accesspass/shared";
import { colors, statusTone } from "@/lib/theme";

function formatWindow(pass: PassDto, timeZone: string) {
  const start = new Date(pass.windowStart);
  const end = new Date(pass.windowEnd);
  const date = new Intl.DateTimeFormat("ru-RU", {
    timeZone,
    day: "numeric",
    month: "long",
  }).format(start);
  const time = new Intl.DateTimeFormat("ru-RU", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return `${date}, ${time.format(start)}–${time.format(end)}`;
}

export function PassCard({
  pass,
  timeZone,
  onPress,
  emphasizePlate,
}: {
  pass: PassDto;
  timeZone: string;
  onPress: () => void;
  emphasizePlate?: boolean;
}) {
  const tone = statusTone[pass.status] ?? statusTone.ACTIVE;
  return (
    <Pressable onPress={onPress} style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.type}>{PASS_TYPE_LABELS[pass.type]}</Text>
        <View style={[styles.badge, { backgroundColor: tone.bg }]}>
          <Text style={[styles.badgeText, { color: tone.fg }]}>{PASS_STATUS_LABELS[pass.status]}</Text>
        </View>
      </View>
      <Text style={styles.name}>{pass.guestName}</Text>
      <Text style={styles.meta}>{formatWindow(pass, timeZone)}</Text>
      <Text style={styles.meta}>
        {ACCESS_MODE_LABELS[pass.accessMode]}
        {pass.vehiclePlate ? ` · ${pass.vehiclePlate}` : ""}
        {` · кв. ${pass.resident.apartment ?? "—"}`}
      </Text>
      {emphasizePlate && pass.vehiclePlate ? <Text style={styles.plate}>{pass.vehiclePlate}</Text> : null}
      <Text style={styles.number}>{pass.number}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
  },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  type: { color: colors.muted, fontWeight: "600" },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 13, fontWeight: "700" },
  name: { fontSize: 22, fontWeight: "700", color: colors.text },
  meta: { fontSize: 15, color: colors.muted },
  plate: { fontSize: 24, fontWeight: "800", letterSpacing: 1, color: colors.primary },
  number: { fontSize: 13, color: colors.muted, marginTop: 4 },
});
