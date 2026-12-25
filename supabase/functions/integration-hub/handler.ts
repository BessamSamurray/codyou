import { corsHeaders, jsonOk } from "../_shared/helpers.ts";
import { authenticateStore } from "../_shared/carriers/server.ts";
import { CarrierHttpError } from "../_shared/carriers/http.ts";
import {
  type AppType,
  type FetchLike,
  createChargilyCheckout,
  dispatchOrderEvent,
  isAppType,
  loadIntegrationConfig,
  mergeAppConfig,
  saveIntegrationConfig,
  syncApp,
  testAppConnection,
} from "../_shared/app-integrations.ts";

const ORDER_EVENTS = new Set([
  "order.created",
  "order.updated",
  "order.status_changed",
  "order.returned",
]);

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function statusForError(error: CarrierHttpError): number {
  switch (error.messageKey) {
    case "unauthorized":
    case "authFailed":
      return 401;
    case "storeRequired":
      return 403;
    case "notFound":
      return 404;
    case "rateLimit":
      return 429;
    case "invalidInput":
    case "invalidTenant":
    case "invalidApiKey":
      return 400;
    default:
      return 500;
  }
}

function fail(message: string, status: number, cors: Record<string, string>): Response {
  return jsonOk({ error: message }, status, cors);
}

export async function handleIntegrationHub(
  req: Request,
  admin: any,
  fetchImpl: FetchLike = fetch,
): Promise<Response> {
  const origin = req.headers.get("origin") ?? undefined;
  const cors = corsHeaders(origin);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return fail("Method not allowed", 405, cors);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    body = asRecord(parsed);
  } catch {
    return fail("Invalid JSON body", 400, cors);
  }

  const action = text(body["action"]);
  const storeIdRaw = body["store_id"];

  try {
    if (action === "order-event") {
      const auth = await authenticateStore(req, admin, storeIdRaw);
      const event = text(body["event"]);
      const orderId = text(body["order_id"]);
      const fromStatus = text(body["from_status"]);
      const toStatus = text(body["to_status"]);
      if (!ORDER_EVENTS.has(event) || !orderId) {
        return fail("Invalid event payload", 400, cors);
      }
      const result = await dispatchOrderEvent(
        admin,
        auth.storeId,
        {
          event,
          orderId,
          ...(fromStatus ? { fromStatus } : {}),
          ...(toStatus ? { toStatus } : {}),
        },
        fetchImpl,
      );
      return jsonOk(result, 200, cors);
    }

    const appRaw = body["app"];
    if (!isAppType(appRaw)) return fail("Unknown app", 400, cors);
    const app: AppType = appRaw;
    const auth = await authenticateStore(req, admin, storeIdRaw, {
      roles: ["owner", "manager"],
    });
    const storeId = auth.storeId;

    if (action === "save") {
      const saved = await saveIntegrationConfig(
        admin,
        storeId,
        app,
        body["settings"],
        body["secrets"],
        { active: body["active"] !== false },
      );
      if (!saved.ok) return fail(saved.error, 400, cors);
      return jsonOk({ ok: true, status: saved.status, settings: saved.settings }, 200, cors);
    }

    if (action === "disconnect") {
      const { error } = await admin
        .from("integrations")
        .update({ status: "paused" })
        .eq("store_id", storeId)
        .eq("type", app);
      if (error) return fail("Could not update integration", 500, cors);
      return jsonOk({ ok: true, status: "paused" }, 200, cors);
    }

    if (action === "test") {
      const stored = await loadIntegrationConfig(admin, storeId, app);
      const merged = mergeAppConfig(
        app,
        stored.settings,
        stored.secrets,
        body["settings"],
        body["secrets"],
      );
      const result = await testAppConnection(
        app,
        merged.settings,
        merged.secrets,
        { ...body, store_id: storeId },
        fetchImpl,
      );
      return jsonOk(
        {
          ok: result.ok,
          message: result.message ?? (result.ok ? "Connection OK" : "Connection failed"),
          skipped: result.skipped === true,
        },
        200,
        cors,
      );
    }

    if (action === "sync") {
      const stored = await loadIntegrationConfig(admin, storeId, app);
      if (stored.status !== "active") {
        return fail("Activate the integration first", 400, cors);
      }
      const merged = mergeAppConfig(
        app,
        stored.settings,
        stored.secrets,
        body["settings"],
        body["secrets"],
      );
      const result = await syncApp(admin, storeId, app, merged.settings, merged.secrets, fetchImpl);
      return jsonOk(result, 200, cors);
    }

    if (action === "create_checkout") {
      if (app !== "chargily") return fail("Unknown action", 400, cors);
      const orderId = text(body["order_id"]);
      if (!orderId) return fail("Choose an order first", 400, cors);
      const stored = await loadIntegrationConfig(admin, storeId, "chargily");
      if (stored.status !== "active") {
        return fail("Activate Chargily first", 400, cors);
      }
      const { data: order } = await admin
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .eq("store_id", storeId)
        .maybeSingle();
      if (!order) return fail("Order not found", 404, cors);
      const originUrl = new URL(req.url).origin;
      const webhookUrl = `${originUrl}/functions/v1/ingest-order?provider=chargily&store=${storeId}&order=${order.id}`;
      const result = await createChargilyCheckout(
        stored.settings,
        stored.secrets,
        {
          id: String(order.id),
          number: text(order.number) || String(order.id),
          total: Number(order.total ?? 0) || 0,
        },
        webhookUrl,
        fetchImpl,
      );
      if (!result.ok || !result.checkoutUrl) {
        return fail(result.message ?? "Chargily checkout creation failed", 400, cors);
      }
      const payload = asRecord(order.payload);
      const nextPayload = {
        ...payload,
        chargily_checkout: {
          checkout_id: result.checkoutId ?? "",
          checkout_url: result.checkoutUrl,
          created_at: new Date().toISOString(),
        },
      };
      await admin
        .from("orders")
        .update({ payload: nextPayload })
        .eq("id", order.id)
        .eq("store_id", storeId);
      await admin.from("order_events").insert({
        order_id: order.id,
        store_id: storeId,
        type: "payment",
        note: "Chargily checkout link created",
        to_status: order.status ?? null,
      });
      return jsonOk(
        { ok: true, checkout_url: result.checkoutUrl, checkout_id: result.checkoutId ?? "" },
        200,
        cors,
      );
    }

    return fail("Unknown action", 400, cors);
  } catch (error) {
    if (error instanceof CarrierHttpError) {
      return fail(error.message, statusForError(error), cors);
    }
    return fail("Request failed", 500, cors);
  }
}
