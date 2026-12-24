import { api } from "@/lib/api";

export type PushPermission = "unsupported" | "default" | "granted" | "denied";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export async function getPushPermission(): Promise<PushPermission> {
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function registerServiceWorker(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  await navigator.serviceWorker.register("/sw.js");
}

export async function enablePush(): Promise<{ ok: boolean; reason?: string }> {
  const permissionState = await getPushPermission();
  if (permissionState === "unsupported") {
    return {
      ok: false,
      reason: "Этот браузер не поддерживает Web Push. На iPhone добавьте приложение на экран «Домой» (iOS 16.4+).",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { ok: false, reason: "Уведомления отклонены. Их можно включить позже в настройках браузера." };
  }

  const vapid = await api.vapidKey();
  if (!vapid.publicKey) {
    return { ok: false, reason: "На сервере не заданы ключи VAPID. Уведомления пока недоступны." };
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapid.publicKey),
  });
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    return { ok: false, reason: "Не удалось получить подписку устройства." };
  }
  await api.subscribe({
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
  });
  return { ok: true };
}

export async function currentPushEndpoint(): Promise<string | null> {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  return subscription?.endpoint ?? null;
}

export async function disablePush(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  try {
    await api.unsubscribe(subscription.endpoint);
  } catch {
    // Local unsubscribe still proceeds.
  }
  await subscription.unsubscribe();
}

export function listenForPushNavigation(handler: (url: string) => void): () => void {
  if (!("serviceWorker" in navigator)) return () => {};
  const listener = (event: MessageEvent) => {
    if (event.data?.type === "OPEN_PASS" && typeof event.data.url === "string") {
      handler(event.data.url);
    }
  };
  navigator.serviceWorker.addEventListener("message", listener);
  return () => navigator.serviceWorker.removeEventListener("message", listener);
}

let waitingWorker: ServiceWorker | null = null;

export function listenForAppUpdates(onReady: () => void): () => void {
  if (!("serviceWorker" in navigator)) return () => {};
  const check = async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return;
    if (registration.waiting) {
      waitingWorker = registration.waiting;
      onReady();
    }
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller) {
          waitingWorker = worker;
          onReady();
        }
      });
    });
  };
  check();
  const interval = window.setInterval(() => {
    navigator.serviceWorker.getRegistration().then((registration) => registration?.update());
  }, 60_000);
  return () => window.clearInterval(interval);
}

export function applyAppUpdate(): void {
  waitingWorker?.postMessage("SKIP_WAITING");
  window.location.reload();
}
