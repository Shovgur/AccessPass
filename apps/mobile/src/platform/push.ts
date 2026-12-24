export type PushPermission = "unsupported" | "default" | "granted" | "denied";

export async function getPushPermission(): Promise<PushPermission> {
  return "unsupported";
}

export async function enablePush(): Promise<{ ok: boolean; reason?: string }> {
  return { ok: false, reason: "Уведомления доступны в веб-приложении и PWA." };
}

export async function disablePush(): Promise<void> {}

export async function currentPushEndpoint(): Promise<string | null> {
  return null;
}

export function listenForPushNavigation(_handler: (url: string) => void): () => void {
  return () => {};
}

export async function registerServiceWorker(): Promise<void> {}

export function listenForAppUpdates(_onReady: () => void): () => void {
  return () => {};
}

export function applyAppUpdate(): void {}
