import { buildPushCopy, type NotificationKind, type PassType } from "@accesspass/shared";
import { prisma } from "../db.js";
import { logger } from "../logger.js";
import { formatTimeInZone, todayInZone } from "../time.js";
import type { NotificationChannel } from "./types.js";
import { WebPushChannel } from "./web-push-channel.js";

const channels: NotificationChannel[] = [new WebPushChannel()];

export async function enqueuePassNotification(input: {
  complexId: string;
  passId: string;
  kind: NotificationKind;
  type: PassType;
  windowStart: Date;
  windowEnd: Date;
  timezone: string;
  visitDate: string;
}) {
  const copy = buildPushCopy({
    kind: input.kind,
    type: input.type,
    startLabel: formatTimeInZone(input.windowStart, input.timezone),
    endLabel: formatTimeInZone(input.windowEnd, input.timezone),
    isToday: input.visitDate === todayInZone(input.timezone),
  });

  const securityUsers = await prisma.user.findMany({
    where: { complexId: input.complexId, role: "SECURITY", isActive: true },
    include: { subscriptions: true },
  });

  const event = await prisma.notificationEvent.create({
    data: {
      complexId: input.complexId,
      passId: input.passId,
      kind: input.kind,
      title: copy.title,
      body: copy.body,
      deliveries: {
        create: securityUsers.flatMap((user) =>
          user.subscriptions.map((subscription) => ({
            subscriptionId: subscription.id,
            status: "PENDING" as const,
            nextRetryAt: new Date(),
          })),
        ),
      },
    },
  });

  await deliverEvent(event.id);
  return event.id;
}

export async function deliverEvent(eventId: string) {
  const event = await prisma.notificationEvent.findUnique({
    where: { id: eventId },
    include: {
      deliveries: { include: { subscription: true } },
    },
  });
  if (!event) return;

  const payload = {
    title: event.title,
    body: event.body,
    passId: event.passId,
    url: `/visit/${event.passId}`,
  };

  for (const delivery of event.deliveries) {
    if (delivery.status === "SENT" || delivery.status === "GONE") continue;
    if (delivery.nextRetryAt && delivery.nextRetryAt.getTime() > Date.now()) continue;
    await attemptDelivery(delivery.id, payload);
  }
}

async function attemptDelivery(
  deliveryId: string,
  payload: { title: string; body: string; passId: string; url: string },
) {
  const delivery = await prisma.notificationDelivery.findUnique({
    where: { id: deliveryId },
    include: { subscription: true },
  });
  if (!delivery || delivery.status === "SENT" || delivery.status === "GONE") return;

  const channel = channels[0];
  const result = await channel.send(
    {
      endpoint: delivery.subscription.endpoint,
      p256dh: delivery.subscription.p256dh,
      auth: delivery.subscription.auth,
    },
    payload,
  );

  if (result.ok) {
    await prisma.notificationDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "SENT",
        attempts: { increment: 1 },
        sentAt: new Date(),
        lastError: null,
        nextRetryAt: null,
      },
    });
    return;
  }

  if (result.gone) {
    await prisma.$transaction([
      prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: {
          status: "GONE",
          attempts: { increment: 1 },
          lastError: result.error,
          nextRetryAt: null,
        },
      }),
      prisma.pushSubscription.delete({ where: { id: delivery.subscriptionId } }),
    ]);
    return;
  }

  const attempts = delivery.attempts + 1;
  const delayMs = Math.min(30 * 60 * 1000, 15_000 * 2 ** Math.min(attempts, 6));
  await prisma.notificationDelivery.update({
    where: { id: delivery.id },
    data: {
      status: result.retryable ? "PENDING" : "FAILED",
      attempts,
      lastError: result.error,
      nextRetryAt: result.retryable ? new Date(Date.now() + delayMs) : null,
    },
  });
}

export async function retryPendingDeliveries() {
  const pending = await prisma.notificationDelivery.findMany({
    where: {
      status: "PENDING",
      OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: new Date() } }],
    },
    select: { eventId: true },
    take: 100,
  });
  const eventIds = [...new Set(pending.map((item) => item.eventId))];
  for (const eventId of eventIds) {
    await deliverEvent(eventId);
  }
  if (eventIds.length) {
    logger.info("push_retry_cycle", { events: eventIds.length });
  }
}

export function startNotificationWorker() {
  const timer = setInterval(() => {
    retryPendingDeliveries().catch((error) => {
      logger.error("push_retry_failed", { reason: error instanceof Error ? error.name : "unknown" });
    });
  }, 30_000);
  timer.unref();
  return timer;
}
