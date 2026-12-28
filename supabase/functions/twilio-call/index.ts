import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk, jsonError, corsHeaders } from "../_shared/helpers.ts";
import {
  createTwilioCall,
  isTestNumber,
  parseTestNumbers,
  toE164Digits,
} from "../_shared/twilio.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function resolveStoreId(admin: any, userId: string): Promise<string | null> {
  return (async () => {
    const { data: ownedStore } = await admin
      .from("stores")
      .select("id")
      .eq("owner_id", userId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (ownedStore) return ownedStore.id;

    const { data: membership } = await admin
      .from("user_roles")
      .select("store_id")
      .eq("user_id", userId)
      .in("role", ["owner", "manager"])
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    return membership?.store_id ?? null;
  })();
}

async function logCallEvent(
  admin: any,
  input: {
    storeId: string;
    orderId: string;
    userId: string | null;
    type: string;
    note?: string | null;
    toStatus?: string | null;
  },
) {
  const { error } = await admin.from("order_events").insert({
    order_id: input.orderId,
    store_id: input.storeId,
    type: input.type,
    note: input.note ?? null,
    to_status: input.toStatus ?? null,
    user_id: input.userId,
  });
  if (error) console.error("Failed to log call event:", error.message);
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

  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return respond(jsonError("Missing authorization", 401));

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(supabaseUrl, SERVICE_ROLE);
  const { data: userData, error: userError } = await admin.auth.getUser(
    authHeader.slice(7),
  );
  if (userError || !userData.user) return respond(jsonError("Invalid token", 401));

  const storeId = await resolveStoreId(admin, userData.user.id);
  if (!storeId) return respond(jsonError("Store not found", 404));

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return respond(jsonError("Invalid JSON body", 400));
  }
  const orderId = (body as Record<string, unknown>)?.order_id;
  if (typeof orderId !== "string" || !orderId.trim()) {
    return respond(jsonError("order_id is required", 400));
  }

  const { data: order, error: orderError } = await admin
    .from("orders")
    .select("id, number, phone, status, payload, flags")
    .eq("id", orderId)
    .eq("store_id", storeId)
    .maybeSingle();
  if (orderError) return respond(jsonError("Could not load order", 500));
  if (!order) return respond(jsonError("Order not found", 404));
  if (order.status !== "new") {
    return respond(jsonError("Only new orders can be confirmed by call", 409));
  }
  if (!order.phone) return respond(jsonError("Order has no phone number", 400));

  const to = toE164Digits(order.phone);
  if (!to) return respond(jsonError("Invalid phone number", 400));

  const testMode = (Deno.env.get("TWILIO_TEST_MODE") ?? "true").toLowerCase() !== "false";
  if (testMode) {
    const allowed = parseTestNumbers(Deno.env.get("TWILIO_TEST_NUMBERS"));
    if (allowed.length === 0 || !isTestNumber(to, allowed)) {
      return respond(jsonError("Test mode only allows numbers in TWILIO_TEST_NUMBERS", 403));
    }
  }

  const maxCalls = Number(Deno.env.get("TWILIO_MAX_CALLS_PER_ORDER") ?? "3");
  if (Number.isFinite(maxCalls) && maxCalls > 0) {
    const { count, error: countError } = await admin
      .from("order_calls")
      .select("id", { count: "exact", head: true })
      .eq("order_id", order.id);
    if (countError) return respond(jsonError("Could not check call limit", 500));
    if ((count ?? 0) >= maxCalls) {
      return respond(jsonError(`Call limit reached for this order (${maxCalls})`, 429));
    }
  }

  const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
  const from = Deno.env.get("TWILIO_FROM");
  const audioUrl = Deno.env.get("TWILIO_CONFIRM_AUDIO_URL");
  if (!accountSid || !authToken || !from || !audioUrl) {
    return respond(jsonError("Twilio is not fully configured", 500));
  }

  const twimlUrl = `${SUPABASE_URL}/functions/v1/twiml?order_id=${encodeURIComponent(order.id)}`;
  const statusCallback =
    `${SUPABASE_URL}/functions/v1/twilio-status?order_id=${encodeURIComponent(order.id)}`;

  const call = await createTwilioCall(
    {
      accountSid,
      authToken,
      from,
      url: twimlUrl,
      statusCallback,
    },
    fetch,
  );
  if (!call.ok) {
    return respond(jsonError(call.error ?? "Twilio call failed", 502));
  }

  const { data: callRow, error: callError } = await admin
    .from("order_calls")
    .insert({
      order_id: order.id,
      store_id: storeId,
      provider_call_id: call.callSid ?? null,
      from_number: from,
      to_number: to,
      status: call.status ?? "queued",
      attempted_at: new Date().toISOString(),
    })
    .select()
    .single();
  if (callError || !callRow) {
    return respond(jsonError("Call started but could not be recorded", 500));
  }

  await logCallEvent(admin, {
    storeId,
    orderId: order.id,
    userId: userData.user.id,
    type: "call_requested",
    note: `Twilio call ${call.callSid ?? "unknown"}`,
    toStatus: null,
  });

  return respond(
    jsonOk({
      ok: true,
      order_id: order.id,
      call_sid: call.callSid ?? null,
      status: call.status ?? "queued",
      test_mode: testMode,
    }),
  );
});