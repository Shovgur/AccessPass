import type { PassStatus } from "./types.js";

export type PassWindow = {
  status: PassStatus;
  windowStart: Date;
  windowEnd: Date;
};

export function effectiveStatus(pass: PassWindow, now: Date): PassStatus {
  if (pass.status === "ACTIVE" && pass.windowEnd.getTime() < now.getTime()) {
    return "EXPIRED";
  }
  return pass.status;
}

export function canResidentModify(pass: PassWindow, now: Date): boolean {
  return effectiveStatus(pass, now) === "ACTIVE";
}

export function canSecurityDecide(pass: PassWindow, now: Date): {
  ok: boolean;
  reason?: string;
} {
  const status = effectiveStatus(pass, now);
  if (status === "USED") {
    return { ok: false, reason: "Пропуск уже использован" };
  }
  if (status === "CANCELLED") {
    return { ok: false, reason: "Пропуск отменён жителем" };
  }
  if (status === "REJECTED") {
    return { ok: false, reason: "По пропуску уже отказано" };
  }
  if (status === "EXPIRED") {
    return { ok: false, reason: "Срок действия пропуска истёк" };
  }
  if (now.getTime() < pass.windowStart.getTime()) {
    return { ok: false, reason: "Интервал действия пропуска ещё не начался" };
  }
  if (now.getTime() > pass.windowEnd.getTime()) {
    return { ok: false, reason: "Срок действия пропуска истёк" };
  }
  return { ok: true };
}

export function isReusable(status: PassStatus): boolean {
  return status === "ACTIVE";
}
