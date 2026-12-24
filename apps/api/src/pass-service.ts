import crypto from "node:crypto";
import {
  canResidentModify,
  canSecurityDecide,
  passWriteSchema,
  type PassWriteInput,
} from "@accesspass/shared";
import type { AuthedUser } from "./auth.js";
import { writeAudit } from "./audit.js";
import { prisma } from "./db.js";
import { enqueuePassNotification } from "./notifications/dispatcher.js";
import { passInclude, toPassDto } from "./pass-mapper.js";
import { expirePasses, piiPurgeDate } from "./retention.js";
import { todayInZone, zonedLocalToUtc } from "./time.js";

function httpError(status: number, message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = status;
  return error;
}

function emptyToNull(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

async function nextPassNumber() {
  return `П-${crypto.randomInt(100000, 999999)}`;
}

function windowsFromInput(input: PassWriteInput, timeZone: string) {
  return {
    windowStart: zonedLocalToUtc(input.visitDate, input.startTime, timeZone),
    windowEnd: zonedLocalToUtc(input.visitDate, input.endTime, timeZone),
  };
}

export async function createResidentPass(user: AuthedUser, raw: unknown) {
  const input = passWriteSchema.parse(raw);
  const { windowStart, windowEnd } = windowsFromInput(input, user.complex.timezone);
  if (windowEnd.getTime() <= Date.now()) {
    throw httpError(400, "Нельзя создать пропуск с уже истёкшим интервалом");
  }

  const pass = await prisma.pass.create({
    data: {
      number: await nextPassNumber(),
      complexId: user.complexId,
      residentId: user.id,
      type: input.type,
      accessMode: input.accessMode,
      visitDate: input.visitDate,
      windowStart,
      windowEnd,
      guestName: input.guestName,
      vehiclePlate: input.accessMode === "CAR" ? emptyToNull(input.vehiclePlate)?.toUpperCase() ?? null : null,
      orderUrl: emptyToNull(input.orderUrl),
      comment: emptyToNull(input.comment),
      piiPurgeAt: piiPurgeDate(windowEnd),
    },
    include: passInclude,
  });

  await writeAudit({
    complexId: user.complexId,
    actorId: user.id,
    action: "PASS_CREATED",
    entity: "Pass",
    entityId: pass.id,
  });

  await enqueuePassNotification({
    complexId: user.complexId,
    passId: pass.id,
    kind: "PASS_CREATED",
    type: pass.type,
    windowStart: pass.windowStart,
    windowEnd: pass.windowEnd,
    timezone: user.complex.timezone,
    visitDate: pass.visitDate,
  });

  return toPassDto(pass);
}

export async function updateResidentPass(user: AuthedUser, passId: string, raw: unknown) {
  await expirePasses();
  const input = passWriteSchema.parse(raw);
  const existing = await prisma.pass.findFirst({
    where: { id: passId, residentId: user.id, complexId: user.complexId },
  });
  if (!existing) throw httpError(404, "Пропуск не найден");
  if (!canResidentModify(existing, new Date())) {
    throw httpError(409, "Изменить можно только неиспользованный активный пропуск");
  }

  const { windowStart, windowEnd } = windowsFromInput(input, user.complex.timezone);
  if (windowEnd.getTime() <= Date.now()) {
    throw httpError(400, "Нельзя сохранить пропуск с уже истёкшим интервалом");
  }

  const updated = await prisma.pass.updateMany({
    where: { id: passId, residentId: user.id, status: "ACTIVE" },
    data: {
      type: input.type,
      accessMode: input.accessMode,
      visitDate: input.visitDate,
      windowStart,
      windowEnd,
      guestName: input.guestName,
      vehiclePlate: input.accessMode === "CAR" ? emptyToNull(input.vehiclePlate)?.toUpperCase() ?? null : null,
      orderUrl: emptyToNull(input.orderUrl),
      comment: emptyToNull(input.comment),
      piiPurgeAt: piiPurgeDate(windowEnd),
    },
  });
  if (updated.count !== 1) {
    throw httpError(409, "Пропуск уже нельзя изменить");
  }

  const pass = await prisma.pass.findUniqueOrThrow({ where: { id: passId }, include: passInclude });
  await writeAudit({
    complexId: user.complexId,
    actorId: user.id,
    action: "PASS_UPDATED",
    entity: "Pass",
    entityId: pass.id,
  });
  await enqueuePassNotification({
    complexId: user.complexId,
    passId: pass.id,
    kind: "PASS_UPDATED",
    type: pass.type,
    windowStart: pass.windowStart,
    windowEnd: pass.windowEnd,
    timezone: user.complex.timezone,
    visitDate: pass.visitDate,
  });
  return toPassDto(pass);
}

export async function cancelResidentPass(user: AuthedUser, passId: string) {
  await expirePasses();
  const existing = await prisma.pass.findFirst({
    where: { id: passId, residentId: user.id, complexId: user.complexId },
  });
  if (!existing) throw httpError(404, "Пропуск не найден");
  if (!canResidentModify(existing, new Date())) {
    throw httpError(409, "Отменить можно только неиспользованный активный пропуск");
  }

  const updated = await prisma.pass.updateMany({
    where: { id: passId, residentId: user.id, status: "ACTIVE" },
    data: { status: "CANCELLED" },
  });
  if (updated.count !== 1) {
    throw httpError(409, "Пропуск уже нельзя отменить");
  }

  const pass = await prisma.pass.findUniqueOrThrow({ where: { id: passId }, include: passInclude });
  await writeAudit({
    complexId: user.complexId,
    actorId: user.id,
    action: "PASS_CANCELLED",
    entity: "Pass",
    entityId: pass.id,
  });
  await enqueuePassNotification({
    complexId: user.complexId,
    passId: pass.id,
    kind: "PASS_CANCELLED",
    type: pass.type,
    windowStart: pass.windowStart,
    windowEnd: pass.windowEnd,
    timezone: user.complex.timezone,
    visitDate: pass.visitDate,
  });
  return toPassDto(pass);
}

export async function listResidentPasses(user: AuthedUser, scope: "upcoming" | "history") {
  await expirePasses();
  const now = new Date();
  const passes = await prisma.pass.findMany({
    where: {
      residentId: user.id,
      complexId: user.complexId,
      ...(scope === "upcoming"
        ? { status: "ACTIVE", windowEnd: { gte: now } }
        : { OR: [{ status: { not: "ACTIVE" } }, { windowEnd: { lt: now } }] }),
    },
    include: passInclude,
    orderBy: { windowStart: scope === "upcoming" ? "asc" : "desc" },
  });
  return passes.map((pass) => toPassDto(pass, now));
}

export async function getResidentPass(user: AuthedUser, passId: string) {
  await expirePasses();
  const pass = await prisma.pass.findFirst({
    where: { id: passId, residentId: user.id, complexId: user.complexId },
    include: passInclude,
  });
  if (!pass) throw httpError(404, "Пропуск не найден");
  return toPassDto(pass);
}

export async function listSecurityPasses(
  user: AuthedUser,
  scope: "today" | "upcoming" | "history",
  query?: string,
) {
  await expirePasses();
  const now = new Date();
  const today = todayInZone(user.complex.timezone, now);
  const q = query?.trim();

  const search = q
    ? {
        OR: [
          { guestName: { contains: q, mode: "insensitive" as const } },
          { vehiclePlate: { contains: q, mode: "insensitive" as const } },
          { number: { contains: q, mode: "insensitive" as const } },
        ],
      }
    : {};

  const scopeWhere =
    scope === "today"
      ? { visitDate: today, status: "ACTIVE" as const, windowEnd: { gte: now } }
      : scope === "upcoming"
        ? { status: "ACTIVE" as const, windowEnd: { gte: now } }
        : { OR: [{ status: { not: "ACTIVE" as const } }, { windowEnd: { lt: now } }] };

  const passes = await prisma.pass.findMany({
    where: {
      complexId: user.complexId,
      ...scopeWhere,
      ...search,
    },
    include: passInclude,
    orderBy: { windowStart: scope === "history" ? "desc" : "asc" },
  });
  return passes.map((pass) => toPassDto(pass, now));
}

export async function getSecurityPass(user: AuthedUser, passId: string) {
  await expirePasses();
  const pass = await prisma.pass.findFirst({
    where: { id: passId, complexId: user.complexId },
    include: passInclude,
  });
  if (!pass) throw httpError(404, "Пропуск не найден");
  return toPassDto(pass);
}

export async function decidePass(
  user: AuthedUser,
  passId: string,
  decision: "USED" | "REJECTED",
  note?: string,
) {
  await expirePasses();
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.pass.findFirst({
      where: { id: passId, complexId: user.complexId },
    });
    if (!existing) throw httpError(404, "Пропуск не найден");

    const check = canSecurityDecide(existing, now);
    if (!check.ok) throw httpError(409, check.reason ?? "Пропуск нельзя использовать");

    const updated = await tx.pass.updateMany({
      where: {
        id: passId,
        complexId: user.complexId,
        status: "ACTIVE",
        windowStart: { lte: now },
        windowEnd: { gte: now },
      },
      data: {
        status: decision,
        decidedAt: now,
        decidedById: user.id,
        decisionNote: emptyToNull(note),
      },
    });
    if (updated.count !== 1) {
      throw httpError(409, "Пропуск уже обработан или срок действия истёк");
    }
    return tx.pass.findUniqueOrThrow({ where: { id: passId }, include: passInclude });
  });

  await writeAudit({
    complexId: user.complexId,
    actorId: user.id,
    action: decision === "USED" ? "PASS_ADMITTED" : "PASS_REJECTED",
    entity: "Pass",
    entityId: passId,
  });

  return toPassDto(result, now);
}
