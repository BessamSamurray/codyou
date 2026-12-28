// AI confirmation agent.
// - action=send|draft (Bearer JWT from the dashboard): draft the confirmation
//   message for an order and, for send, deliver it over WhatsApp.
// - action=reply (shared secret): classify an inbound customer reply (WhatsApp
//   text or an IVR transcript) and apply the intent to the order.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, jsonError, jsonOk, normalizePhone } from "../_shared/helpers.ts";
import {
  buildOrderSummary,
  loadIntegrationConfig,
  sendWhatsAppMessage,
} from "../_shared/app-integrations.ts";
import {
  applyConfirmationIntent,
  classifyReply,
  draftConfirmationMessage,
} from "../_shared/ai-confirmation.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WEBHOOK_SECRET = (Deno.env.get("AI_CONFIRM_WEBHOOK_SECRET") ?? "").trim();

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

async function loadStoreName(admin: any, storeId: string): Promise<string> {
  const { data } = await admin.from("stores").select("name").eq("id", storeId).maybeSingle();
  const name = typeof data?.name === "string" ? data.name.trim() : "";
  return name || "COD YOU";
}

async function loadOrderBundle(admin: any, storeId: string, orderId: string) {
  const { data: order, error } = await admin
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .eq("store_id", storeId)
    .maybeSingle();
  if (error || !order) return null;
  const { data: items } = await admin
    .from("order_items")
    .select("name, quantity")
    .eq("order_id", orderId);
  return { order, items: items ?? [] };
}

async function logEvent(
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
  if (error) console.error("Failed to log AI confirmation event:", error.message);
}

async function markConfirmationSent(
  admin: any,
  storeId: string,
  orderId: string,
  draft: { message: string; source: string },
) {
  const { data: order } = await admin
    .from("orders")
    .select("payload")
    .eq("id", orderId)
    .eq("store_id", storeId)
    .single();
  const payload = (order?.payload ?? {}) as Record<string, unknown>;
  const flags = (payload.flags ?? {}) as Record<string, unknown>;
  const { error } = await admin
    .from("orders")
    .update({
      payload: {
        ...payload,
        flags: {
          ...flags,
          ai_confirmation: {
            sent_at: new Date().toISOString(),
            source: draft.source,
            message: draft.message.slice(0, 500),
          },
        },
      },
    })
    .eq("id", orderId)
    .eq("store_id", storeId);
  if (error) console.error("Failed to mark AI confirmation sent:", error.message);
}

async function handleSend(
  admin: any,
  userId: string,
  body: Record<string, unknown>,
  action: "send" | "draft",
): Promise<Response> {
  const storeId = await resolveStoreId(admin, userId);
  if (!storeId) return jsonError("Store not found", 404);

  const orderId = typeof body?.order_id === "string" ? body.order_id.trim() : "";
  if (!orderId) return jsonError("order_id is required", 400);

  const bundle = await loadOrderBundle(admin, storeId, orderId);
  if (!bundle) return jsonError("Order not found", 404);
  const { order, items } = bundle;

  const storeName = await loadStoreName(admin, storeId);
  const summary = buildOrderSummary(order, items);
  const draft = await draftConfirmationMessage({
    customerName: summary.customer_name,
    orderNumber: summary.number,
    product: summary.product,
    total: summary.total,
    storeName,
  });

  if (action === "draft") {
    return jsonOk({
      ok: true,
      order_id: orderId,
      message: draft.message,
      source: draft.source,
      sent: false,
    });
  }

  if (order.status !== "new") {
    return jsonError("Only new orders can be confirmed", 409);
  }

  const config = await loadIntegrationConfig(admin, storeId, "whatsapp");
  let sendResult: { ok: boolean; skipped?: boolean; message?: string } = {
    ok: false,
    skipped: true,
    message: "WhatsApp is not configured",
  };
  if (config.status === "active" && order.phone) {
    sendResult = await sendWhatsAppMessage(
      config.settings,
      config.secrets,
      { to: order.phone, kind: "confirmation", summary, storeName, bodyOverride: draft.message },
      fetch,
    );
  }

  if (sendResult.ok) {
    await markConfirmationSent(admin, storeId, orderId, draft);
    await logEvent(admin, {
      storeId,
      orderId,
      userId,
      type: "ai_confirmation_sent",
      note: `${draft.source} confirmation message`,
    });
  }

  return jsonOk({
    ok: true,
    order_id: orderId,
    message: draft.message,
    source: draft.source,
    sent: sendResult.ok,
    whatsapp: {
      ok: sendResult.ok,
      skipped: sendResult.skipped ?? false,
      message: sendResult.message ?? null,
    },
  });
}

/** Extracts the first inbound WhatsApp Cloud API message, if present. */
function parseInboundWhatsApp(
  body: Record<string, unknown>,
): { phoneNumberId: string; from: string; text: string } | null {
  const entry = (body?.entry as Array<Record<string, unknown>> | undefined)?.[0];
  const change = (entry?.changes as Array<Record<string, unknown>> | undefined)?.[0];
  const value = change?.value as Record<string, unknown> | undefined;
  const message = (value?.messages as Array<Record<string, unknown>> | undefined)?.[0];
  const metadata = value?.metadata as Record<string, unknown> | undefined;
  const phoneNumberId = metadata?.phone_number_id;
  const from = message?.from;
  if (!phoneNumberId || !from) return null;
  const textMessage = message?.text as Record<string, unknown> | undefined;
  const button = message?.button as Record<string, unknown> | undefined;
  const text = textMessage?.body ?? button?.text ?? "";
  return { phoneNumberId: String(phoneNumberId), from: String(from), text: String(text) };
}

async function handleReply(
  admin: any,
  req: Request,
  body: Record<string, unknown>,
): Promise<Response> {
  if (!WEBHOOK_SECRET) return jsonError("AI_CONFIRM_WEBHOOK_SECRET is not configured", 500);
  const secret = (req.headers.get("x-confirm-secret") ?? "").trim();
  if (secret !== WEBHOOK_SECRET) return jsonError("Invalid secret", 401);

  let orderId = typeof body?.order_id === "string" ? body.order_id.trim() : "";
  let storeId = typeof body?.store_id === "string" ? body.store_id.trim() : "";
  let reply = typeof body?.reply === "string" ? body.reply.trim() : "";
  const inbound = parseInboundWhatsApp(body);

  if (inbound) {
    const { data: integration } = await admin
      .from("integrations")
      .select("store_id")
      .eq("type", "whatsapp")
      .eq("settings->>phone_number_id", inbound.phoneNumberId)
      .maybeSingle();
    storeId = typeof integration?.store_id === "string" ? integration.store_id : storeId;
    reply = inbound.text.trim();
  }

  if (!reply) return jsonError("reply is required", 400);

  if (!orderId) {
    const phone = inbound?.from ?? (typeof body?.phone === "string" ? body.phone.trim() : "");
    const local = phone ? normalizePhone(phone) : null;
    if (local && storeId) {
      const { data: match } = await admin
        .from("orders")
        .select("id")
        .eq("store_id", storeId)
        .eq("phone", local)
        .eq("status", "new")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      orderId = typeof match?.id === "string" ? match.id : "";
    }
  }
  if (!orderId) return jsonError("Order not found", 404);

  if (!storeId) {
    const { data: order } = await admin
      .from("orders")
      .select("store_id")
      .eq("id", orderId)
      .maybeSingle();
    storeId = typeof order?.store_id === "string" ? order.store_id : "";
  }
  if (!storeId) return jsonError("Store not found", 404);

  const classification = await classifyReply(reply);
  const applied = await applyConfirmationIntent(admin, {
    storeId,
    orderId,
    intent: classification.intent,
    reply,
    source: classification.source,
  });

  return jsonOk({
    ok: true,
    order_id: orderId,
    intent: classification.intent,
    confidence: classification.confidence,
    source: classification.source,
    changed: applied.changed,
    status: applied.status ?? null,
    review_needed: applied.reviewNeeded,
  });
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

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const action =
    new URL(req.url).searchParams.get("action") ??
    (typeof body?.action === "string" ? body.action : "send");

  try {
    if (action === "reply") return respond(await handleReply(admin, req, body));

    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) return respond(jsonError("Missing authorization", 401));
    const { data: userData, error: userError } = await admin.auth.getUser(authHeader.slice(7));
    if (userError || !userData.user) return respond(jsonError("Invalid token", 401));

    return respond(
      await handleSend(admin, userData.user.id, body, action === "draft" ? "draft" : "send"),
    );
  } catch (error) {
    console.error("ai-confirm failed:", error);
    return respond(jsonError("Unexpected error", 500));
  }
});
