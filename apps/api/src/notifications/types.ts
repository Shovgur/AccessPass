export type PushPayload = {
  title: string;
  body: string;
  passId: string;
  url: string;
};

export type PushSendResult =
  | { ok: true }
  | { ok: false; gone: boolean; retryable: boolean; error: string };

export interface NotificationChannel {
  readonly name: string;
  send(
    subscription: { endpoint: string; p256dh: string; auth: string },
    payload: PushPayload,
  ): Promise<PushSendResult>;
}
