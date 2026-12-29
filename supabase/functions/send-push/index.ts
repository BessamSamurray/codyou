import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk, jsonError, corsHeaders } from "../_shared/helpers.ts";
import { sendStorePush } from "../_shared/push.ts";

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? undefined;
  const cors = corsHeaders(origin, { permissive: true });
  const respond = (res: Response) => {
    for (const [key, value] of Object.entries(cors)) res.headers.set(key, value);
    return res;
  };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return respond(jsonError("Method not allowed", 405));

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

  const result = await sendStorePush(admin, storeId, {
    title,
    body: bodyText,
    data: pushData,
  });

  return respond(jsonOk({ success: result.success, failed: result.failed }, 200));
});
