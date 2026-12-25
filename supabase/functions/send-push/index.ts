import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk, jsonError, corsHeaders } from "../_shared/helpers.ts";
import { buildPushRequest, type VapidConfig } from "../_shared/webpush.ts";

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

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? undefined;
  const cors = corsHeaders(origin, { permissive: true });
  const respond = (res: Response) => {
    for (const [key, value] of Object.entries(cors)) res.headers.set(key, value);
    return res;
  };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return respond(jsonError("Method not allowed", 405));

  const vapid = readVapidConfig();
  if (!vapid) return respond(jsonError("Push is not configured", 500));

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceRoleKey);

  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return respond(jsonError("Missing authorization", 401));
  const { data: userData, error: userError } = await admin.auth.getUser(authHeader.slice(7));
  if (userError || !userData.user) return respond(jsonError("Invalid token", 401));
  const userId = userData.user.id;

  // Owners notify their own store; managers and other owners can notify a store they belong to.
  let storeId: string | null = null;
  const { data: ownedStore } = await admin
    .from("stores")
    .select("id")
    .eq("owner_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (ownedStore) {
    storeId = ownedStore.id;
  } else {
    const { data: membership } = await admin
      .from("user_roles")
      .select("store_id")
      .eq("user_id", userId)
      .in("role", ["owner", "manager"])
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (membership) storeId = membership.store_id;
  }
  if (!storeId) return respond(jsonError("Store not found", 404));

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return respond(jsonError("Invalid JSON body", 400));
  }
  const input = (body ?? {}) as Record<string, unknown>;
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const bodyText = typeof input.body === "string" ? input.body.trim() : "";
  if (!title || !bodyText) return respond(jsonError("title and body are required", 400));
  const pushData =
    input.data && typeof input.data === "object" && !Array.isArray(input.data)
      ? (input.data as Record<string, unknown>)
      : {};

  const { data: subs, error: subsError } = await admin
    .from("push_subscriptions")
    .select("endpoint, p256dh_key, auth_key, expiration_time")
    .eq("store_id", storeId);
  if (subsError) return respond(jsonError("Failed to load subscriptions", 500));

  const payload = { title, body: bodyText, data: pushData };
  let success = 0;
  let failed = 0;

  for (const sub of subs ?? []) {
    try {
      // Each push service origin needs its own VAPID audience, so build the request per endpoint.
      const request = await buildPushRequest(payload, sub, vapid, { ttl: 86400, topic: "codyou" });
      const resp = await fetch(sub.endpoint, {
        method: "POST",
        body: request.body,
        headers: request.headers,
      });
      if (resp.status === 410 || resp.status === 404) {
        await admin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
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

  return respond(jsonOk({ success, failed }, 200));
});
