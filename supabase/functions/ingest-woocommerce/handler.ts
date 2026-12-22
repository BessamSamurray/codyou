import {
  corsHeaders,
  firstNonEmpty,
  formatReceivedValue,
  jsonError,
  jsonOk,
  logAuthFailureThrottled,
  logIntake,
  matchWilaya,
  normalizePhone,
  rateLimit,
  validateOrderBody,
  verifyHmacBase64,
  createOrder,
} from "../_shared/helpers.ts";

/**
 * Framework-free WooCommerce webhook handler so the auth flow can be unit
 * tested with an injected Supabase client. The Deno entry point is index.ts.
 */
export async function handleWooCommerceWebhook(req: Request, admin: any): Promise<Response> {
  const origin = req.headers.get("origin") ?? undefined;
  const cors = corsHeaders(origin, { permissive: true });
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "POST") {
    return jsonError("Method not allowed", 405, cors);
  }

  const url = new URL(req.url);
  const storeId = url.searchParams.get("store");
  if (!storeId) {
    return jsonError("Missing store param", 400, cors);
  }

  // ping handling: WooCommerce sends a test ping with no signature? Handle missing topic -> 200
  const topic = req.headers.get("x-wc-webhook-topic");

  const { data: integration } = await admin
    .from("integrations")
    .select("id, store_id, status")
    .eq("store_id", storeId)
    .eq("type", "woocommerce")
    .eq("status", "active")
    .maybeSingle();
  if (!integration) {
    // ping during setup may happen before integration exists; still 200
    if (!topic) {
      return jsonOk({ ok: true }, 200, cors);
    }
    return jsonError("Integration inactive", 403, cors);
  }

  const { data: secretRow } = await admin
    .from("integration_secrets")
    .select("webhook_secret")
    .eq("integration_id", integration.id)
    .maybeSingle();
  const secret = secretRow?.webhook_secret;

  const rawBody = await req.text();

  // ping: empty body or no topic -> 200
  if (!topic || !rawBody) {
    return jsonOk({ ok: true }, 200, cors);
  }

  if (!secret) {
    await logAuthFailureThrottled(
      admin,
      integration.store_id ?? storeId,
      "woocommerce",
      integration.id,
    );
    return jsonError("Missing secret", 403, cors);
  }

  const signature = req.headers.get("x-wc-webhook-signature");
  if (!signature) {
    await logAuthFailureThrottled(
      admin,
      integration.store_id ?? storeId,
      "woocommerce",
      integration.id,
    );
    return jsonError("Missing signature", 401, cors);
  }
  const ok = await verifyHmacBase64(secret, rawBody, signature);
  if (!ok) {
    await logAuthFailureThrottled(
      admin,
      integration.store_id ?? storeId,
      "woocommerce",
      integration.id,
    );
    return jsonError("Invalid signature", 401, cors);
  }

  const verifiedStoreId: string = integration.store_id ?? storeId;

  // rate limit only after HMAC signature verification succeeds
  const limited = await rateLimit(admin, verifiedStoreId);
  if (limited) {
    return jsonError("Rate limit exceeded", 429, cors);
  }

  if (topic !== "order.created") {
    let payload: any = null;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      // non-JSON body is fine here — payload stays null and is logged as-is
    }
    await logIntake(admin, verifiedStoreId, "woocommerce", "accepted", null, payload, null);
    return jsonOk({ ok: true, ignored: topic }, 200, cors);
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    await logIntake(admin, verifiedStoreId, "woocommerce", "rejected", "Invalid JSON", null, null);
    return jsonError("Invalid JSON", 400, cors);
  }

  const billing = payload.billing ?? {};
  const shipping = payload.shipping ?? {};
  const firstName = firstNonEmpty(shipping.first_name, billing.first_name) ?? "";
  const lastName = firstNonEmpty(shipping.last_name, billing.last_name) ?? "";
  const name = `${firstName} ${lastName}`.trim() || "WooCommerce customer";
  const phoneRaw = firstNonEmpty(shipping.phone, billing.phone);
  const phone = normalizePhone(String(phoneRaw ?? ""));
  if (!phone) {
    const message = `Invalid phone: ${formatReceivedValue(phoneRaw ?? "")}`;
    await logIntake(admin, verifiedStoreId, "woocommerce", "rejected", message, payload, null);
    return jsonError(message, 400, cors);
  }
  const state = firstNonEmpty(shipping.state, billing.state);
  const wilaya = matchWilaya(state);
  const wilayaUnverified = !wilaya;
  // Webhooks never drop an order just because the wilaya label is unknown.
  const wilayaValue = wilaya ?? state ?? "غير محدد";
  const commune = firstNonEmpty(shipping.city, billing.city);
  const address = [
    firstNonEmpty(shipping.address_1, billing.address_1),
    firstNonEmpty(shipping.address_2, billing.address_2),
  ]
    .filter(Boolean)
    .join(", ");
  const delivery_price = Number(payload.shipping_total ?? 0);
  const items = (payload.line_items ?? []).map((li: any) => ({
    name: li.name ?? "Item",
    sku: li.sku ?? undefined,
    quantity: Number(li.quantity ?? 1),
    price: Number(li.price ?? 0),
  }));
  const total =
    items.reduce((s: number, it: any) => s + it.price * it.quantity, 0) + delivery_price;

  const body = {
    customer_name: name,
    phone,
    wilaya: wilayaValue,
    commune,
    address,
    delivery_type: "home",
    delivery_price,
    total,
    notes: payload.customer_note ?? undefined,
    items,
    external_id: String(payload.id),
  };

  const validation = validateOrderBody(body, { allowUnverifiedWilaya: wilayaUnverified });
  if (!validation.ok) {
    await logIntake(
      admin,
      verifiedStoreId,
      "woocommerce",
      "rejected",
      validation.message,
      payload,
      null,
    );
    return jsonError(validation.message, 400, cors);
  }

  try {
    const result = await createOrder(
      admin,
      verifiedStoreId,
      validation.order,
      "woocommerce",
      validation.externalId,
      payload,
      { wilaya_unverified: wilayaUnverified },
    );
    const status = result.duplicate ? "duplicate" : "accepted";
    const note = wilayaUnverified ? `Wilaya unverified: ${JSON.stringify(state ?? "")}` : null;
    await logIntake(admin, verifiedStoreId, "woocommerce", status, note, payload, result.order_id);
    return jsonOk(
      { ok: true, order_id: result.order_id, order_number: result.order_number },
      200,
      cors,
    );
  } catch (e: any) {
    const msg = e?.message ?? "Internal error";
    await logIntake(admin, verifiedStoreId, "woocommerce", "rejected", msg, payload, null);
    return jsonError("Failed to create order", 500, cors);
  }
}
