import { supabase } from "@/integrations/supabase/client";

// Raw uncompressed P-256 public point (base64url), the format pushManager.subscribe expects.
const VAPID_PUBLIC_KEY =
  "BNjGhb-LQ9jqrGallkHAhR-efEPBwYcRnIJ0ywpm5ToHWuV-PZWBrAqOXiwRQ3dymqgj5prBcTpUOxmtbeoe3J4";
const SW_PATH = "/sw.js";
const SUBSCRIPTION_STORAGE_KEY = "coddz_push_subscribed";

export interface PushSubscriptionPayload {
  endpoint: string;
  expirationTime: number | null;
  keys: { p256dh: string; auth: string };
}

export function isPushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "serviceWorker" in navigator && "PushManager" in window;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function isSameKey(subscription: PushSubscription, expected: Uint8Array): boolean {
  const current = subscription.options?.applicationServerKey;
  if (!current) return false;
  const bytes = new Uint8Array(current);
  return bytes.length === expected.length && bytes.every((byte, i) => byte === expected[i]);
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.register(SW_PATH, { scope: "/" });
    return registration;
  } catch {
    return null;
  }
}

export async function getSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export async function isSubscribed(): Promise<boolean> {
  try {
    const sub = await getSubscription();
    return sub !== null;
  } catch {
    return false;
  }
}

export async function subscribeToPush(storeId: string): Promise<boolean> {
  if (!isPushSupported()) return false;
  try {
    const registration = await registerServiceWorker();
    if (!registration) return false;

    const applicationServerKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
    const existing = await registration.pushManager.getSubscription();
    if (existing && isSameKey(existing, applicationServerKey)) {
      await saveSubscription(storeId, existing);
      return true;
    }
    // A key rotation or a different VAPID key leaves an unusable subscription behind.
    if (existing) await existing.unsubscribe();

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });

    await saveSubscription(storeId, subscription);
    try {
      window.localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    return true;
  } catch {
    return false;
  }
}

export async function unsubscribeFromPush(storeId: string | null): Promise<boolean> {
  if (!isPushSupported()) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
      if (storeId) {
        await supabase
          .from("push_subscriptions")
          .delete()
          .eq("store_id", storeId)
          .eq("endpoint", subscription.endpoint);
      }
    }
    try {
      window.localStorage.removeItem(SUBSCRIPTION_STORAGE_KEY);
    } catch {
      // ignore
    }
    return true;
  } catch {
    return false;
  }
}

async function saveSubscription(storeId: string, subscription: PushSubscription): Promise<void> {
  const json = subscription.toJSON() as PushSubscriptionPayload;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!p256dh || !auth) throw new Error("Push subscription is missing keys");

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      store_id: storeId,
      endpoint: json.endpoint ?? subscription.endpoint,
      expiration_time: json.expirationTime ? new Date(json.expirationTime).toISOString() : null,
      p256dh_key: p256dh,
      auth_key: auth,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );

  if (error) throw error;
}

export async function requestPermissionAndSubscribe(storeId: string): Promise<{
  granted: boolean;
  subscribed: boolean;
}> {
  if (!isPushSupported()) return { granted: false, subscribed: false };

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { granted: false, subscribed: false };

  const subscribed = await subscribeToPush(storeId);
  return { granted: true, subscribed };
}

export function getVapidPublicKey(): string {
  return VAPID_PUBLIC_KEY;
}
