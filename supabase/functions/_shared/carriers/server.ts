// Pure server helpers for carrier Edge Functions. No framework/Deno-specific code.
// Callers create the Supabase admin client and pass it in, so these helpers stay unit-testable.
import { corsHeaders } from "../helpers.ts";
import { dispatchOrderEvent } from "../app-integrations.ts";
import { sendStorePush } from "../push.ts";
import { CarrierHttpError } from "./http.ts";
import { CARRIER_MESSAGES, type CarrierMessageKey } from "./messages.ts";
import { getCarrier, isKnownCarrier } from "./registry.ts";
import type {
  CarrierKey,
  CarrierRequestContext,
  DeliveryQuote,
  DeliveryQuoteInput,
  StatusMapping,
} from "./types.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_JSON_BYTES = 64 * 1024;
export const CARRIER_RATE_LIMIT_PER_MINUTE = 30;

function fail(key: CarrierMessageKey): never {
  throw new CarrierHttpError(0, key);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function statusFor(key: CarrierMessageKey): number {
  switch (key) {
    case "unauthorized":
    case "authFailed":
    case "webhookInvalid":
      return 401;
    case "storeRequired":
      return 403;
    case "notFound":
      return 404;
    case "rateNotFound":
      return 404;
    case "territoryMissing":
      return 422;
    case "rateLimit":
      return 429;
    case "invalidInput":
    case "invalidTenant":
    case "invalidApiKey":
      return 400;
    case "network":
    case "apiNotActive":
    case "server":
      return 502;
    default:
      return 500;
  }
}

export function carrierCorsHeaders(
  origin?: string | null,
  options?: { permissive?: boolean | undefined },
): Record<string, string> {
  const base = corsHeaders(origin ?? undefined, { permissive: options?.permissive });
  return {
    ...base,
    "Access-Control-Allow-Headers": `${base["Access-Control-Allow-Headers"]}, X-Carrier-Store-Id`,
  };
}

function jsonResponse(body: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...cors },
  });
}

export function carrierErrorResponse(error: unknown, cors: Record<string, string>): Response {
  if (error instanceof CarrierHttpError) {
    return jsonResponse(
      { error: error.message },
      error.status || statusFor(error.messageKey),
      cors,
    );
  }
  // Never include thrown database/API details or credentials in a response.
  return jsonResponse({ error: CARRIER_MESSAGES.generic }, 500, cors);
}

export async function handleCarrierRequest(
  req: Request,
  allowedMethod: string,
  handler: (req: Request, cors: Record<string, string>) => Promise<Response>,
  options?: { permissiveCors?: boolean | undefined },
): Promise<Response> {
  const cors = carrierCorsHeaders(req.headers.get("origin"), {
    permissive: options?.permissiveCors,
  });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== allowedMethod) {
    return carrierErrorResponse(new CarrierHttpError(0, "invalidInput"), cors);
  }
  try {
    return await handler(req, cors);
  } catch (error) {
    return carrierErrorResponse(error, cors);
  }
}

export function requireUuid(value: unknown): string {
  if (typeof value !== "string" || !UUID_RE.test(value.trim())) fail("invalidInput");
  return value.trim();
}

export function requireNonEmptyString(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) fail("invalidInput");
  return value.trim();
}

export async function readJsonObject(req: Request): Promise<Record<string, unknown>> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_JSON_BYTES) fail("invalidInput");
  const text = await req.text();
  if (text.length > MAX_JSON_BYTES) fail("invalidInput");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    fail("invalidInput");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) fail("invalidInput");
  return parsed as Record<string, unknown>;
}

export interface StoreAuth {
  userId: string;
  storeId: string;
  /** The verified caller JWT, needed for database functions that check auth.uid(). */
  accessToken: string;
}

/** Extracts the JWT attached by the Supabase browser client. */
export function bearerToken(req: Request): string {
  const authorization = req.headers.get("authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  if (!token) fail("unauthorized");
  return token;
}

export interface StoreAuthOptions {
  /** When provided, only the store owner or one of these team roles may proceed. */
  roles?: readonly string[];
}

/** The Edge gateway already verified the JWT; this confirms ownership/role access to the store. */
export async function authenticateStore(
  req: Request,
  admin: any,
  storeIdRaw: unknown,
  options: StoreAuthOptions = {},
): Promise<StoreAuth> {
  const storeId = requireUuid(storeIdRaw);
  const token = bearerToken(req);

  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData?.user?.id) fail("unauthorized");
  const userId = String(userData.user.id);

  const { data: owned } = await admin
    .from("stores")
    .select("id")
    .eq("id", storeId)
    .eq("owner_id", userId)
    .maybeSingle();
  if (owned) {
    if (options.roles && !options.roles.includes("owner")) fail("storeRequired");
    return { userId, storeId, accessToken: token };
  }

  const { data: role } = await admin
    .from("user_roles")
    .select("role")
    .eq("store_id", storeId)
    .eq("user_id", userId)
    .maybeSingle();
  const roleName = typeof role?.role === "string" ? role.role : "";
  if (!roleName) fail("storeRequired");
  if (options.roles && !options.roles.includes(roleName)) fail("storeRequired");
  return { userId, storeId, accessToken: token };
}

export interface CarrierContextResult {
  connection: Record<string, unknown>;
  credentials: Record<string, unknown>;
  settings: Record<string, unknown>;
}

/** Loads server-side credentials; never return these objects to the browser. */
export async function loadCarrierContext(
  admin: any,
  storeId: string,
  carrier: string,
): Promise<CarrierContextResult> {
  const { data: connection, error: connectionError } = await admin
    .from("carrier_connections")
    .select("*")
    .eq("store_id", storeId)
    .eq("carrier", carrier)
    .maybeSingle();
  if (connectionError || !connection) fail("noCredentials");

  const { data: credentialRow, error: credentialError } = await admin
    .from("carrier_credentials")
    .select("credentials")
    .eq("connection_id", connection.id)
    .maybeSingle();
  if (credentialError) fail("noCredentials");
  const credentials = asRecord(credentialRow?.credentials);
  if (Object.keys(credentials).length === 0) fail("noCredentials");

  return {
    connection: asRecord(connection),
    credentials,
    settings: asRecord(connection.settings),
  };
}

export interface CarrierDeliveryQuote extends DeliveryQuote {
  carrier: CarrierKey;
}

/** Quotes a delivery price from the merchant's own connected carrier account. */
export async function quoteCarrierDelivery(
  admin: any,
  storeId: string,
  carrierRaw: unknown,
  input: DeliveryQuoteInput,
  fetchImpl?: typeof fetch,
): Promise<CarrierDeliveryQuote> {
  if (typeof carrierRaw !== "string" || !isKnownCarrier(carrierRaw)) fail("invalidInput");
  const carrier: CarrierKey = carrierRaw;
  const adapter = getCarrier(carrier);
  if (!adapter) fail("invalidInput");
  const quoteDelivery = adapter.quoteDelivery;
  if (!quoteDelivery) fail("invalidInput");
  const loaded = await loadCarrierContext(admin, storeId, carrier);
  const context: CarrierRequestContext = {
    credentials: loaded.credentials,
    settings: loaded.settings,
    ...(fetchImpl ? { fetchImpl } : {}),
  };
  const quote = await quoteDelivery(context, input);
  return { carrier, ...quote };
}

// The remote carrier_logs table only allows these two values (CHECK constraint).
export type CarrierLogStatus = "ok" | "error";

/** Logging must never mask the real carrier result; DB logging failures are ignored. */
export async function writeCarrierLog(
  admin: any,
  params: {
    storeId: string;
    carrier: string;
    action: string;
    status: CarrierLogStatus;
    message?: string | null;
    orderId?: string | null;
  },
): Promise<void> {
  const row: Record<string, unknown> = {
    store_id: params.storeId,
    carrier: params.carrier,
    action: params.action,
    status: params.status,
  };
  if (params.message !== undefined) {
    row["message"] = params.message === null ? null : params.message.slice(0, 500);
  }
  if (params.orderId) row["order_id"] = params.orderId;
  try {
    await admin.from("carrier_logs").insert(row);
  } catch {
    // Best effort only.
  }
}

/**
 * Fixed-window best-effort limit for send/sync, counted from completed carrier_logs.
 * The table does not allow an "attempt" status, so every ok/error row counts as one request.
 */
export async function checkRateLimit(
  admin: any,
  storeId: string,
  carrier: string,
  action: "send" | "sync" | "label",
): Promise<void> {
  const since = new Date(Date.now() - 60_000).toISOString();
  const { count, error } = await admin
    .from("carrier_logs")
    .select("id", { count: "exact", head: true })
    .eq("store_id", storeId)
    .eq("carrier", carrier)
    .eq("action", action)
    .gte("created_at", since);
  if (error) return; // Never turn a logging outage into a carrier failure.
  if ((count ?? 0) >= CARRIER_RATE_LIMIT_PER_MINUTE) fail("rateLimit");
}

export function webhookHeaders(req: Request): Record<string, string | null> {
  return {
    "svix-id": req.headers.get("svix-id"),
    "svix-timestamp": req.headers.get("svix-timestamp"),
    "svix-signature": req.headers.get("svix-signature"),
  };
}

/** Shared shipment/order update for manual sync and webhook delivery. */
export async function applyStatusUpdate(
  admin: any,
  params: {
    storeId: string;
    shipment: Record<string, unknown>;
    mapping: StatusMapping;
    syncedAt?: string;
  },
): Promise<void> {
  const { storeId, shipment, mapping } = params;
  const shipmentId = String(shipment["id"] ?? "");
  const rawOrderId = shipment["order_id"];
  const orderId = typeof rawOrderId === "string" ? rawOrderId : null;
  if (!shipmentId) fail("notFound");

  const update: Record<string, unknown> = {
    provider_status: mapping.providerStatus,
    status: mapping.providerStatus,
    last_synced_at: params.syncedAt ?? new Date().toISOString(),
  };
  if (mapping.providerStatus === "unknown" && mapping.raw) {
    update["last_error"] = String(mapping.raw).slice(0, 500);
  } else if (mapping.providerStatus !== "unknown") {
    update["last_error"] = null;
  }

  const { error: shipmentError } = await admin
    .from("shipments")
    .update(update)
    .eq("id", shipmentId)
    .eq("store_id", storeId);
  if (shipmentError) fail("generic");
  if (!orderId) return;

  const { data: order } = await admin
    .from("orders")
    .select("status, flags")
    .eq("id", orderId)
    .eq("store_id", storeId)
    .maybeSingle();

  const currentStatus = order?.["status"];
  const orderUpdate: Record<string, unknown> = {};
  if (mapping.orderStatus === "delivered" && currentStatus !== "delivered") {
    orderUpdate["status"] = "delivered";
  }
  if (mapping.returnPending) {
    orderUpdate["flags"] = { ...asRecord(order?.["flags"]), return_pending: true };
    // Merchant push alert: return requested
    void sendStorePush(admin, storeId, {
      title: "Return requested",
      body: `Return pending for order ${orderId ?? shipmentId}`,
      data: { shipmentId, orderId, type: "return" },
    }).catch(() => undefined);
  }
  if (Object.keys(orderUpdate).length === 0) return;

  const { error: orderError } = await admin
    .from("orders")
    .update(orderUpdate)
    .eq("id", orderId)
    .eq("store_id", storeId);
  if (orderError) fail("generic");

  if (orderUpdate["status"] === "delivered") {
    await admin.from("order_events").insert({
      store_id: storeId,
      order_id: orderId,
      type: "status",
      from_status: currentStatus ?? null,
      to_status: "delivered",
      note: "ZR Express",
    });
    void dispatchOrderEvent(
      admin,
      storeId,
      {
        event: "order.status_changed",
        orderId,
        toStatus: "delivered",
        ...(typeof currentStatus === "string" ? { fromStatus: currentStatus } : {}),
      },
      fetch,
    ).catch(() => undefined);
  }
}
