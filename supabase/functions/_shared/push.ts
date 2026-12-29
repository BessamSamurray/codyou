// Shared push-notification helper for server-side triggers (new order, return, low stock).
// Fire-and-forget: never throws; logs errors to console.
import { buildPushRequest, type VapidConfig } from "./webpush.ts";

function readVapidConfig(): VapidConfig | null {
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  if (!privateKey || !publicKey) return null;
  return {
    privateKey,
    publicKey,
    subject: Deno.env.get("VAPID_SUBJECT") || "mailto:admin@codyou.app",
  };
}

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

/**
 * Sends a push notification to all subscribed devices for a store.
 * Fire-and-forget: never throws. Returns counts of success/failed.
 */
export async function sendStorePush(
  admin: any,
  storeId: string,
  payload: PushPayload,
): Promise<{ success: number; failed: number }> {
  const vapid = readVapidConfig();
  if (!vapid) return { success: 0, failed: 0 };

  let subs: any[] = [];
  try {
    const { data, error } = await admin
      .from("push_subscriptions")
      .select("endpoint, p256dh_key, auth_key, expiration_time")
      .eq("store_id", storeId);
    if (error) {
      console.error("push: failed to load subscriptions", error.message);
      return { success: 0, failed: 0 };
    }
    subs = Array.isArray(data) ? data : [];
  } catch (e) {
    console.error("push: subscription query failed", e);
    return { success: 0, failed: 0 };
  }

  const pushPayload = { title: payload.title, body: payload.body, data: payload.data ?? {} };
  let success = 0;
  let failed = 0;

  for (const sub of subs) {
    try {
      const request = await buildPushRequest(pushPayload, sub, vapid, {
        ttl: 86400,
        topic: "codyou",
      });
      const resp = await fetch(sub.endpoint, {
        method: "POST",
        body: request.body,
        headers: request.headers,
      });
      if (resp.status === 410 || resp.status === 404) {
        try {
          await admin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        } catch {
          // best effort
        }
        failed++;
      } else if (resp.ok) {
        success++;
      } else {
        failed++;
      }
    } catch {
      failed++;
    }
  }

  return { success, failed };
}
