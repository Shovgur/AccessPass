import { prisma } from "./db.js";
import { env } from "./env.js";
import { logger } from "./logger.js";

export async function expirePasses(now = new Date()) {
  const result = await prisma.pass.updateMany({
    where: {
      status: "ACTIVE",
      windowEnd: { lt: now },
    },
    data: { status: "EXPIRED" },
  });
  return result.count;
}

export async function purgeExpiredPersonalData(now = new Date()) {
  const result = await prisma.pass.updateMany({
    where: {
      piiPurgeAt: { lte: now },
      guestName: { not: "удалено" },
    },
    data: {
      guestName: "удалено",
      vehiclePlate: null,
      orderUrl: null,
      comment: null,
      decisionNote: null,
    },
  });
  await prisma.session.deleteMany({ where: { expiresAt: { lt: now } } });
  if (result.count) {
    logger.info("pii_purged", { count: result.count, retentionDays: env.piiRetentionDays });
  }
  return result.count;
}

export function piiPurgeDate(from = new Date()): Date {
  return new Date(from.getTime() + env.piiRetentionDays * 24 * 60 * 60 * 1000);
}

export function startMaintenanceWorker() {
  const timer = setInterval(() => {
    expirePasses()
      .then(() => purgeExpiredPersonalData())
      .catch((error) => {
        logger.error("maintenance_failed", { reason: error instanceof Error ? error.name : "unknown" });
      });
  }, 60_000);
  timer.unref();
  return timer;
}
