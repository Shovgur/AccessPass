import webpush from "web-push";
import { env } from "../env.js";
import { logger } from "../logger.js";
import type { NotificationChannel, PushPayload, PushSendResult } from "./types.js";

let configured = false;

export function vapidConfigured(): boolean {
  return Boolean(env.vapidPublicKey && env.vapidPrivateKey);
}

function ensureVapid() {
  if (configured || !vapidConfigured()) return;
  webpush.setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);
  configured = true;
}

export class WebPushChannel implements NotificationChannel {
  readonly name = "web-push";

  async send(
    subscription: { endpoint: string; p256dh: string; auth: string },
    payload: PushPayload,
  ): Promise<PushSendResult> {
    if (!vapidConfigured()) {
      return { ok: false, gone: false, retryable: true, error: "vapid_not_configured" };
    }
    ensureVapid();
    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        JSON.stringify(payload),
        { TTL: 60 * 60, urgency: "high" },
      );
      return { ok: true };
    } catch (error) {
      const statusCode = typeof error === "object" && error && "statusCode" in error
        ? Number((error as { statusCode?: number }).statusCode)
        : 0;
      const gone = statusCode === 404 || statusCode === 410;
      const retryable = !gone && (statusCode === 0 || statusCode === 429 || statusCode >= 500);
      logger.warn("push_delivery_failed", { statusCode, gone, retryable });
      return {
        ok: false,
        gone,
        retryable,
        error: gone ? "subscription_gone" : `status_${statusCode || "network"}`,
      };
    }
  }
}

export class NativePushChannel implements NotificationChannel {
  readonly name = "native-push";

  async send(): Promise<PushSendResult> {
    return { ok: false, gone: false, retryable: false, error: "native_push_not_enabled" };
  }
}
