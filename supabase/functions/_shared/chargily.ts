import { corsHeaders, jsonOk, logAuthFailureThrottled, logIntake } from "./helpers.ts";
import { loadIntegrationConfig, verifyHmacSha256Hex } from "./app-integrations.ts";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function orderIdFromMetadata(metadata: unknown): string {
  if (Array.isArray(metadata)) {
    for (const item of metadata) {
      const entry = asRecord(item);
      if (text(entry["key"]) === "order_id") return text(entry["value"]);
      if (text(entry["name"]) === "order_id") return text(entry["value"]);
    }
    return "";
  }
  const record = asRecord(metadata);
  return text(record["order_id"]);
}

/**
 * Receives Chargily Pay checkout webhooks. Exposed through the public
 * ingest-order function at `?provider=chargily&store=<storeId>` so it works
 * without changing the project's function JWT configuration.
 */
function fail(message: string, status: number, cors: Record<string, string>): Response {
  return jsonOk({ error: message }, status, cors);
}

export async function handleChargilyWebhook(req: Request, admin: any): Promise<Response> {
  const origin = req.headers.get("origin") ?? undefined;
  const cors = corsHeaders(origin, { permissive: true });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return fail("Method not allowed", 405, cors);

  const url = new URL(req.url);
  const storeId = text(url.searchParams.get("store"));
  if (!storeId) return fail("Missing store param", 400, cors);

  const config = await loadIntegrationConfig(admin, storeId, "chargily");
  if (config.status !== "active" || !config.integrationId) {
    return fail("Integration inactive", 403, cors);
  }
  const secretKey = text(config.secrets["secret_key"]);
  if (!secretKey) return fail("Missing secret", 403, cors);

  const rawBody = await req.text();
  const signature = req.headers.get("signature") ?? "";
  if (!signature) {
    await logAuthFailureThrottled(admin, storeId, "chargily", config.integrationId);
    return fail("Missing signature", 401, cors);
  }
  const valid = await verifyHmacSha256Hex(secretKey, rawBody, signature);
  if (!valid) {
    await logAuthFailureThrottled(admin, storeId, "chargily", config.integrationId);
    return fail("Invalid signature", 401, cors);
  }

  let event: Record<string, unknown>;
  try {
    event = asRecord(JSON.parse(rawBody));
  } catch {
    await logIntake(admin, storeId, "chargily", "rejected", "Invalid JSON", null, null);
    return fail("Invalid JSON", 400, cors);
  }

  const type = text(event["type"]);
  if (!type.startsWith("checkout.")) return jsonOk({ ok: true, ignored: type }, 200, cors);
  const status =
    type === "checkout.paid"
      ? "paid"
      : type === "checkout.failed"
        ? "failed"
        : type === "checkout.canceled"
          ? "canceled"
          : "";
  if (!status) return jsonOk({ ok: true, ignored: type }, 200, cors);

  const checkout = asRecord(event["data"]);
  const checkoutId = text(checkout["id"]);
  const orderId = text(url.searchParams.get("order")) || orderIdFromMetadata(checkout["metadata"]);
  if (!orderId) {
    await logIntake(admin, storeId, "chargily", "rejected", "Missing order id", event, null);
    return jsonOk({ ok: true, ignored: "missing_order" }, 200, cors);
  }

  const { data: order } = await admin
    .from("orders")
    .select("id, store_id, payload, flags, status")
    .eq("id", orderId)
    .eq("store_id", storeId)
    .maybeSingle();
  if (!order) {
    await logIntake(admin, storeId, "chargily", "rejected", "Order not found", event, null);
    return jsonOk({ ok: true, ignored: "order_not_found" }, 200, cors);
  }

  const payload = asRecord(order.payload);
  const previousPayment = asRecord(payload["payment"]);
  if (
    text(previousPayment["checkout_id"]) === checkoutId &&
    text(previousPayment["status"]) === status
  ) {
    return jsonOk({ ok: true, duplicate: true }, 200, cors);
  }

  const amount = Number(checkout["amount"] ?? 0) || 0;
  const nextPayload = {
    ...payload,
    payment: {
      provider: "chargily",
      status,
      checkout_id: checkoutId,
      amount,
      updated_at: new Date().toISOString(),
    },
  };
  const flags = asRecord(order.flags);
  const nextFlags = status === "paid" ? { ...flags, paid: true } : flags;
  const update: Record<string, unknown> = { payload: nextPayload };
  if (status === "paid") update["flags"] = nextFlags;
  const { error: updateError } = await admin
    .from("orders")
    .update(update)
    .eq("id", order.id)
    .eq("store_id", storeId);
  if (updateError) {
    await logIntake(
      admin,
      storeId,
      "chargily",
      "rejected",
      "Could not update order",
      event,
      order.id,
    );
    return fail("Could not update order", 500, cors);
  }

  const note = `Chargily ${status}${checkoutId ? ` · ${checkoutId}` : ""}${amount ? ` · ${amount} DZD` : ""}`;
  await admin.from("order_events").insert({
    order_id: order.id,
    store_id: storeId,
    type: "payment",
    note: note.slice(0, 500),
    to_status: order.status ?? null,
  });
  await logIntake(admin, storeId, "chargily", "accepted", null, event, order.id);
  return jsonOk({ ok: true, status }, 200, cors);
}
