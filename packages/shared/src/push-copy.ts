import type { NotificationKind, PassType } from "./types.js";
import { PASS_TYPE_LABELS } from "./types.js";

function typePhrase(type: PassType): string {
  if (type === "DELIVERY") return "доставка";
  if (type === "COURIER") return "курьер";
  return "гость";
}

export function buildPushCopy(input: {
  kind: NotificationKind;
  type: PassType;
  startLabel: string;
  endLabel: string;
  isToday: boolean;
}): { title: string; body: string } {
  const when = input.isToday
    ? `Сегодня с ${input.startLabel} до ${input.endLabel}`
    : `С ${input.startLabel} до ${input.endLabel}`;
  const expected = typePhrase(input.type);

  if (input.kind === "PASS_CREATED") {
    return {
      title: "Новый пропуск",
      body: `${when} ожидается ${expected}. Нажмите, чтобы посмотреть детали.`,
    };
  }
  if (input.kind === "PASS_UPDATED") {
    return {
      title: "Пропуск изменён",
      body: `${when} ожидается ${expected}. Нажмите, чтобы посмотреть детали.`,
    };
  }
  return {
    title: "Пропуск отменён",
    body: `${when} визит больше не ожидается. Нажмите, чтобы посмотреть детали.`,
  };
}

export function passTypeLabel(type: PassType): string {
  return PASS_TYPE_LABELS[type];
}
