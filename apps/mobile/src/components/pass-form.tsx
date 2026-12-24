import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { passWriteSchema, type AccessMode, type PassDto, type PassType } from "@accesspass/shared";
import { Button, Chip, Field } from "./ui";
import { colors } from "@/lib/theme";

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function fromPass(pass?: PassDto) {
  if (!pass) {
    return {
      type: "DELIVERY" as PassType,
      accessMode: "WALK" as AccessMode,
      visitDate: todayIso(),
      startTime: "15:00",
      endTime: "16:00",
      guestName: "",
      vehiclePlate: "",
      orderUrl: "",
      comment: "",
    };
  }
  const start = new Date(pass.windowStart);
  const end = new Date(pass.windowEnd);
  const time = (value: Date) =>
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(value);
  return {
    type: pass.type,
    accessMode: pass.accessMode,
    visitDate: pass.visitDate,
    startTime: time(start),
    endTime: time(end),
    guestName: pass.guestName,
    vehiclePlate: pass.vehiclePlate ?? "",
    orderUrl: pass.orderUrl ?? "",
    comment: pass.comment ?? "",
  };
}

export function PassForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: PassDto;
  submitLabel: string;
  onSubmit: (value: ReturnType<typeof fromPass>) => Promise<void>;
}) {
  const [form, setForm] = useState(fromPass(initial));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.label}>Тип</Text>
      <View style={styles.row}>
        <Chip label="Доставка" selected={form.type === "DELIVERY"} onPress={() => set({ type: "DELIVERY" })} />
        <Chip label="Гость" selected={form.type === "GUEST"} onPress={() => set({ type: "GUEST" })} />
        <Chip label="Курьер" selected={form.type === "COURIER"} onPress={() => set({ type: "COURIER" })} />
      </View>

      <Text style={styles.label}>Способ</Text>
      <View style={styles.row}>
        <Chip label="Пешком" selected={form.accessMode === "WALK"} onPress={() => set({ accessMode: "WALK" })} />
        <Chip label="На автомобиле" selected={form.accessMode === "CAR"} onPress={() => set({ accessMode: "CAR" })} />
      </View>

      <Field label="Дата" value={form.visitDate} onChangeText={(visitDate) => set({ visitDate })} placeholder="ГГГГ-ММ-ДД" />
      <Field label="Начало" value={form.startTime} onChangeText={(startTime) => set({ startTime })} placeholder="15:00" />
      <Field label="Окончание" value={form.endTime} onChangeText={(endTime) => set({ endTime })} placeholder="16:00" />
      <Field
        label="Имя гостя или служба доставки"
        value={form.guestName}
        onChangeText={(guestName) => set({ guestName })}
      />
      {form.accessMode === "CAR" ? (
        <Field
          label="Госномер"
          autoCapitalize="characters"
          value={form.vehiclePlate}
          onChangeText={(vehiclePlate) => set({ vehiclePlate })}
        />
      ) : null}
      <Field
        label="Ссылка на заказ (необязательно)"
        autoCapitalize="none"
        value={form.orderUrl}
        onChangeText={(orderUrl) => set({ orderUrl })}
      />
      <Field
        label="Комментарий (необязательно)"
        value={form.comment}
        onChangeText={(comment) => set({ comment })}
        multiline
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        label={saving ? "Сохраняем…" : submitLabel}
        disabled={saving}
        onPress={async () => {
          const parsed = passWriteSchema.safeParse(form);
          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? "Проверьте форму");
            return;
          }
          setSaving(true);
          setError(null);
          try {
            await onSubmit(form);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Не удалось сохранить");
          } finally {
            setSaving(false);
          }
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12, paddingBottom: 40 },
  label: { fontSize: 14, fontWeight: "700", color: colors.text },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  error: { color: colors.danger, fontSize: 15 },
});
