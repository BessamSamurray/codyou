import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const VAPID_PUBLIC_KEY =
  "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEQ8xPDUJJaLVlHZxWv0cBOFTubvTQ6cxKHGqszssK0ONYFrx8CF-sAzveOswvx2JCIBZ2bk3w_2REQQlqEW2G4A";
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

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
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

    const existing = await registration.pushManager.getSubscription();
    if (existing) {
      await saveSubscription(storeId, existing);
      return true;
    }

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as any,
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
        await (supabase as any)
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
  const json = subscription.toJSON() as PushSubscriptionPayload & { endpoint: string };

  const { error } = await (supabase as any).from("push_subscriptions").upsert(
    {
      store_id: storeId,
      endpoint: json.endpoint,
      expiration_time: json.expirationTime ?? null,
      p256dh_key: json.keys.p256dh,
      auth_key: json.keys.auth,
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
