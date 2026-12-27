// MCP tool definitions + execution for COD YOU. Pure TypeScript; the Supabase
// client is injected so the same tools run in the edge function (service role
// + API key) and the local stdio runner (user session + RLS). Every query is
// scoped to the authenticated store id.

import { dispatchOrderEvent } from "../app-integrations.ts";
import { CarrierHttpError, safeCarrierError } from "../carriers/http.ts";
import { CARRIER_MESSAGES } from "../carriers/messages.ts";
import { getCarrier, isKnownCarrier, KNOWN_CARRIERS } from "../carriers/registry.ts";
import { checkRateLimit, loadCarrierContext, writeCarrierLog } from "../carriers/server.ts";
import type {
  CarrierHub,
  CarrierKey,
  CarrierRequestContext,
  CarrierTerritory,
  CreatedParcel,
} from "../carriers/types.ts";
import { resolveTerritories } from "../carriers/zrexpress.ts";
import {
  computeFlags,
  createOrder,
  logIntake,
  matchWilaya,
  normalizePhone,
  validateOrderBody,
} from "../helpers.ts";
import type { McpToolCallResult, McpToolDefinition } from "./protocol.ts";
import { isRecord, jsonToolResult, toolErrorResult } from "./protocol.ts";

export interface McpToolContext {
  storeId: string;
  /** Profile id of the acting user when available; recorded on order events. */
  userId?: string | null;
}

export class ToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ToolError";
  }
}

export const ORDER_STATUSES = [
  "new",
  "confirmed",
  "shipped",
  "delivered",
  "returned",
  "canceled",
] as const;

export const CONFIRMATION_RESULTS = ["answered", "no_answer", "postponed", "refused"] as const;

const DELIVERY_TYPES = ["home", "desk"] as const;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ORDER_COLUMNS =
  "id, number, customer_name, phone, wilaya, commune, address, delivery_type, delivery_price, total, status, confirmation_status, source, carrier, tracking_number, notes, flags, created_at, updated_at";

const PRODUCT_LIST_COLUMNS =
  "id, name, sku, category, price, cost, stock, low_stock_threshold, active, updated_at";

const PRODUCT_STOCK_COLUMNS = "id, name, sku, stock, low_stock_threshold, payload";

const SHIPMENT_COLUMNS =
  "id, order_id, carrier, carrier_key, status, provider_status, tracking_number, cod_amount, collected, collected_at, label_url, last_error, last_synced_at, created_at, updated_at";

// ---------------------------------------------------------------------------
// Argument + result helpers
// ---------------------------------------------------------------------------

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function describeError(error: unknown): string {
  if (typeof error === "string") return error;
  if (isRecord(error) && typeof error["message"] === "string") return error["message"];
  if (error instanceof Error && error.message) return error.message;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

async function run(query: unknown, context: string): Promise<any> {
  const res: any = await query;
  if (res && res.error) throw new ToolError(`${context}: ${describeError(res.error)}`);
  return res;
}

function argInt(
  args: Record<string, unknown>,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = args[key];
  if (raw === undefined || raw === null || raw === "") return fallback;
  const n = asNumber(raw);
  if (n === null || !Number.isInteger(n)) throw new ToolError(`${key} must be an integer`);
  return Math.min(max, Math.max(min, n));
}

function argDate(args: Record<string, unknown>, key: string): string | null {
  const raw = args[key];
  if (raw === undefined || raw === null || raw === "") return null;
  const value = String(raw).trim();
  if (!DATE_RE.test(value)) throw new ToolError(`${key} must be a date in YYYY-MM-DD format`);
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new ToolError(`${key} is not a valid calendar date: ${value}`);
  }
  return value;
}

function argEnum<T extends string>(
  args: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
  required: boolean,
): T | null {
  const raw = args[key];
  if (raw === undefined || raw === null || raw === "") {
    if (required) throw new ToolError(`${key} is required (one of: ${allowed.join(", ")})`);
    return null;
  }
  const value = String(raw).trim();
  if (!(allowed as readonly string[]).includes(value)) {
    throw new ToolError(`Invalid ${key}: "${value}". Allowed values: ${allowed.join(", ")}`);
  }
  return value as T;
}

function argBool(args: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const raw = args[key];
  if (typeof raw === "boolean") return raw;
  if (raw === "true") return true;
  if (raw === "false") return false;
  return fallback;
}

/** Strips characters that would break a PostgREST `.or()` filter expression. */
function sanitizeSearch(raw: string): string {
  return raw
    .replace(/[,()*"\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function phoneVariants(normalized: string): string[] {
  const cc = `213${normalized.slice(1)}`;
  return [normalized, `+${cc}`, cc, `00213${normalized.slice(1)}`];
}

function firstRow(data: unknown): any {
  if (Array.isArray(data)) return data[0] ?? null;
  return data ?? null;
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

type OrderItemLite = { name: string; quantity: number; price: number };

function orderSummary(row: any, items: OrderItemLite[]): Record<string, unknown> {
  return {
    id: row.id,
    number: row.number ?? null,
    customer_name: row.customer_name ?? null,
    phone: row.phone ?? null,
    wilaya: row.wilaya ?? null,
    commune: row.commune ?? null,
    address: row.address ?? null,
    delivery_type: row.delivery_type ?? "home",
    delivery_price: Number(row.delivery_price ?? 0) || 0,
    total: Number(row.total ?? 0) || 0,
    status: row.status ?? "new",
    confirmation_status: row.confirmation_status ?? "pending",
    source: row.source ?? null,
    carrier: row.carrier ?? null,
    tracking_number: row.tracking_number ?? null,
    notes: row.notes ?? null,
    flags: isRecord(row.flags) ? row.flags : {},
    product: items.length ? items.map((item) => `${item.name} x${item.quantity}`).join(", ") : null,
    items,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  };
}

function orderNumberCandidates(ref: string): string[] {
  const base = ref.trim().replace(/^#+/, "").trim();
  if (!base) return [];
  const out = new Set<string>();
  const dzMatch = /^dz[-\s]?(\d+)$/i.exec(base);
  const digits = dzMatch?.[1] ?? (/^\d+$/.test(base) ? base : null);
  if (digits) out.add(`DZ-${digits}`);
  out.add(base);
  out.add(base.toUpperCase());
  return [...out];
}

async function findOrderRow(client: any, storeId: string, ref: unknown): Promise<any> {
  const raw = asText(ref);
  if (!raw) throw new ToolError("order is required (order UUID or order number like DZ-1042)");
  if (UUID_RE.test(raw)) {
    const res = await run(
      client
        .from("orders")
        .select(ORDER_COLUMNS)
        .eq("store_id", storeId)
        .eq("id", raw)
        .maybeSingle(),
      "Failed to load order",
    );
    if (!res.data) throw new ToolError(`Order not found: ${raw}`);
    return res.data;
  }
  const candidates = orderNumberCandidates(raw);
  const res = await run(
    client
      .from("orders")
      .select(ORDER_COLUMNS)
      .eq("store_id", storeId)
      .in("number", candidates)
      .limit(1)
      .maybeSingle(),
    "Failed to load order",
  );
  if (!res.data) throw new ToolError(`Order not found: ${raw}`);
  return res.data;
}

async function loadItemsForOrders(
  client: any,
  storeId: string,
  orderIds: string[],
): Promise<Map<string, OrderItemLite[]>> {
  const map = new Map<string, OrderItemLite[]>();
  if (orderIds.length === 0) return map;
  const res = await run(
    client
      .from("order_items")
      .select("order_id, name, quantity, price")
      .eq("store_id", storeId)
      .in("order_id", orderIds),
    "Failed to load order items",
  );
  const rows: any[] = Array.isArray(res.data) ? res.data : [];
  for (const row of rows) {
    const key = String(row?.order_id ?? "");
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push({
      name: String(row?.name ?? ""),
      quantity: Number(row?.quantity ?? 0) || 0,
      price: Number(row?.price ?? 0) || 0,
    });
    map.set(key, list);
  }
  return map;
}

// ---------------------------------------------------------------------------
// Tool execution
// ---------------------------------------------------------------------------

async function listOrders(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const status = argEnum(args, "status", ORDER_STATUSES, false);
  const confirmation = argEnum(
    args,
    "confirmation_status",
    ["pending", ...CONFIRMATION_RESULTS] as const,
    false,
  );
  const carrier = asText(args["carrier"]);
  const wilayaRaw = asText(args["wilaya"]);
  let wilaya: string | null = null;
  if (wilayaRaw) {
    wilaya = matchWilaya(wilayaRaw);
    if (!wilaya) throw new ToolError(`Invalid wilaya: ${wilayaRaw}`);
  }
  const from = argDate(args, "from");
  const to = argDate(args, "to");
  const limit = argInt(args, "limit", 20, 1, 50);

  let query: any = client.from("orders").select(ORDER_COLUMNS).eq("store_id", ctx.storeId);
  if (status) query = query.eq("status", status);
  if (confirmation) query = query.eq("confirmation_status", confirmation);
  if (carrier) query = query.ilike("carrier", carrier);
  if (wilaya) query = query.eq("wilaya", wilaya);
  if (from) query = query.gte("created_at", `${from}T00:00:00+01:00`);
  if (to) query = query.lte("created_at", `${to}T23:59:59.999999+01:00`);
  const search = sanitizeSearch(asText(args["search"]));
  if (search) {
    const pattern = `%${search}%`;
    query = query.or(
      [
        `number.ilike.${pattern}`,
        `customer_name.ilike.${pattern}`,
        `phone.ilike.${pattern}`,
        `commune.ilike.${pattern}`,
        `address.ilike.${pattern}`,
      ].join(","),
    );
  }
  query = query.order("created_at", { ascending: false }).limit(limit);
  const res = await run(query, "Failed to list orders");
  const rows: any[] = Array.isArray(res.data) ? res.data : [];
  const itemsByOrder = await loadItemsForOrders(
    client,
    ctx.storeId,
    rows.map((row) => String(row.id)).filter(Boolean),
  );
  const orders = rows.map((row) => orderSummary(row, itemsByOrder.get(String(row.id)) ?? []));
  return { count: orders.length, orders };
}

async function getOrder(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const row = await findOrderRow(client, ctx.storeId, args["order"]);

  const itemsRes = await run(
    client
      .from("order_items")
      .select("id, product_id, name, quantity, price, cost")
      .eq("store_id", ctx.storeId)
      .eq("order_id", row.id),
    "Failed to load order items",
  );
  const itemRows: any[] = Array.isArray(itemsRes.data) ? itemsRes.data : [];
  const items = itemRows.map((item) => ({
    id: item.id,
    product_id: item.product_id ?? null,
    name: String(item.name ?? ""),
    quantity: Number(item.quantity ?? 0) || 0,
    price: Number(item.price ?? 0) || 0,
    cost: Number(item.cost ?? 0) || 0,
  }));
  const liteItems: OrderItemLite[] = items.map((item) => ({
    name: item.name,
    quantity: item.quantity,
    price: item.price,
  }));

  const eventsRes = await run(
    client
      .from("order_events")
      .select("id, type, from_status, to_status, note, user_id, created_at")
      .eq("store_id", ctx.storeId)
      .eq("order_id", row.id)
      .order("created_at", { ascending: false })
      .limit(20),
    "Failed to load order events",
  );
  const shipmentsRes = await run(
    client
      .from("shipments")
      .select(SHIPMENT_COLUMNS)
      .eq("store_id", ctx.storeId)
      .eq("order_id", row.id)
      .order("created_at", { ascending: false }),
    "Failed to load shipments",
  );

  return {
    order: { ...orderSummary(row, liteItems), items },
    events: Array.isArray(eventsRes.data) ? eventsRes.data : [],
    shipments: Array.isArray(shipmentsRes.data) ? shipmentsRes.data : [],
  };
}

async function profitSummary(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const from = argDate(args, "from");
  const to = argDate(args, "to");
  if (from && to && from > to) throw new ToolError("from must be before or equal to to");

  const params: Record<string, unknown> = { _store_id: ctx.storeId };
  if (from) params["_from"] = from;
  if (to) params["_to"] = to;
  const res = await run(
    client.rpc("get_dashboard_stats", params),
    "Failed to load dashboard stats",
  );
  const stats = firstRow(res.data) ?? {};
  const statusCounts = asRecord(stats.orders_by_status);
  const num = (value: unknown) => Number(value ?? 0) || 0;
  const totalOrders = num(stats.total_orders);
  const delivered = num(statusCounts["delivered"]);
  const returned = num(statusCounts["returned"]);
  const canceled = num(statusCounts["canceled"]);
  const pct = (count: number) => (totalOrders ? Math.round((count / totalOrders) * 100) : 0);

  return {
    range: { from, to },
    currency: "DZD",
    total_orders: totalOrders,
    revenue: num(stats.revenue),
    product_costs: num(stats.product_costs),
    delivery_costs: num(stats.delivery_costs),
    ad_spend: num(stats.ad_spend),
    expenses: num(stats.expenses),
    net_profit: num(stats.net_profit),
    orders_by_status: statusCounts,
    delivered_count: delivered,
    returned_count: returned + canceled,
    delivery_rate: pct(delivered),
    return_rate: pct(returned + canceled),
  };
}

async function listProducts(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const limit = argInt(args, "limit", 50, 1, 100);
  const lowStockOnly = argBool(args, "low_stock_only", false);
  const activeOnly = argBool(args, "active_only", true);
  const search = sanitizeSearch(asText(args["search"]));

  let query: any = client.from("products").select(PRODUCT_LIST_COLUMNS).eq("store_id", ctx.storeId);
  if (activeOnly) query = query.eq("active", true);
  if (search) {
    const pattern = `%${search}%`;
    query = query.or(
      [`name.ilike.${pattern}`, `sku.ilike.${pattern}`, `category.ilike.${pattern}`].join(","),
    );
  }
  query = query.order("name", { ascending: true });
  if (lowStockOnly) query = query.limit(1000);
  const res = await run(query, "Failed to list products");
  let rows: any[] = Array.isArray(res.data) ? res.data : [];
  if (lowStockOnly) {
    rows = rows.filter((row) => Number(row.stock ?? 0) <= Number(row.low_stock_threshold ?? 0));
  }
  rows = rows.slice(0, limit);
  const products = rows.map((row) => {
    const stock = Number(row.stock ?? 0) || 0;
    const threshold = Number(row.low_stock_threshold ?? 0) || 0;
    return {
      id: row.id,
      name: row.name ?? null,
      sku: row.sku ?? null,
      category: row.category ?? null,
      price: Number(row.price ?? 0) || 0,
      cost: Number(row.cost ?? 0) || 0,
      stock,
      low_stock_threshold: threshold,
      low_stock: stock <= threshold,
      active: row.active !== false,
      updated_at: row.updated_at ?? null,
    };
  });
  return { count: products.length, products };
}

async function getCustomer(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const rawPhone = asText(args["phone"]);
  if (!rawPhone) throw new ToolError("phone is required");
  const phone = normalizePhone(rawPhone);
  if (!phone) throw new ToolError(`Invalid Algerian phone number: ${rawPhone}`);
  const variants = phoneVariants(phone);

  const ordersRes = await run(
    client
      .from("orders")
      .select(ORDER_COLUMNS)
      .eq("store_id", ctx.storeId)
      .in("phone", variants)
      .order("created_at", { ascending: false })
      .limit(100),
    "Failed to load customer orders",
  );
  const orders: any[] = Array.isArray(ordersRes.data) ? ordersRes.data : [];
  const count = (status: string) => orders.filter((o) => o.status === status).length;
  const delivered = count("delivered");
  const totalSpent = orders
    .filter((o) => o.status === "delivered")
    .reduce((sum, o) => sum + (Number(o.total ?? 0) || 0), 0);

  const recentRows = orders.slice(0, 10);
  const itemsByOrder = await loadItemsForOrders(
    client,
    ctx.storeId,
    recentRows.map((row) => String(row.id)).filter(Boolean),
  );

  const blacklistRes = await run(
    client
      .from("blacklist")
      .select("id, phone, reason, created_at")
      .eq("store_id", ctx.storeId)
      .in("phone", variants)
      .limit(5),
    "Failed to load blacklist",
  );
  const blacklistEntries: any[] = Array.isArray(blacklistRes.data) ? blacklistRes.data : [];

  const notesRes = await run(
    client
      .from("customer_notes")
      .select("id, body, created_at, updated_at")
      .eq("store_id", ctx.storeId)
      .in("customer_phone", variants)
      .order("created_at", { ascending: false })
      .limit(20),
    "Failed to load customer notes",
  );

  return {
    phone,
    stats: {
      total_orders: orders.length,
      delivered,
      returned: count("returned"),
      canceled: count("canceled"),
      open: count("new") + count("confirmed") + count("shipped"),
      total_spent: totalSpent,
      currency: "DZD",
      first_order_at: orders.length ? (orders[orders.length - 1]?.created_at ?? null) : null,
      last_order_at: orders.length ? (orders[0]?.created_at ?? null) : null,
    },
    blacklisted: blacklistEntries.length > 0,
    blacklist: blacklistEntries,
    notes: Array.isArray(notesRes.data) ? notesRes.data : [],
    recent_orders: recentRows.map((row) =>
      orderSummary(row, itemsByOrder.get(String(row.id)) ?? []),
    ),
  };
}

async function trackShipment(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const limit = argInt(args, "limit", 10, 1, 50);
  const trackingNumber = asText(args["tracking_number"]);
  const orderRef = asText(args["order"]);

  let query: any = client.from("shipments").select(SHIPMENT_COLUMNS).eq("store_id", ctx.storeId);
  if (trackingNumber) {
    query = query.eq("tracking_number", trackingNumber);
  } else if (orderRef) {
    const order = await findOrderRow(client, ctx.storeId, orderRef);
    query = query.eq("order_id", order.id);
  }
  const res = await run(
    query.order("updated_at", { ascending: false }).limit(limit),
    "Failed to load shipments",
  );
  const shipments: any[] = Array.isArray(res.data) ? res.data : [];

  const orderIds = [...new Set(shipments.map((row) => String(row.order_id ?? "")).filter(Boolean))];
  const ordersById = new Map<string, any>();
  if (orderIds.length) {
    const ordersRes = await run(
      client
        .from("orders")
        .select("id, number, customer_name, phone, status, wilaya")
        .eq("store_id", ctx.storeId)
        .in("id", orderIds),
      "Failed to load shipment orders",
    );
    for (const row of Array.isArray(ordersRes.data) ? ordersRes.data : []) {
      if (row?.id) ordersById.set(String(row.id), row);
    }
  }

  return {
    count: shipments.length,
    shipments: shipments.map((shipment) => {
      const order = ordersById.get(String(shipment.order_id ?? ""));
      return {
        ...shipment,
        order_number: order?.number ?? null,
        customer_name: order?.customer_name ?? null,
        order_status: order?.status ?? null,
        wilaya: order?.wilaya ?? null,
      };
    }),
  };
}

async function listExpenses(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const from = argDate(args, "from");
  const to = argDate(args, "to");
  if (from && to && from > to) throw new ToolError("from must be before or equal to to");
  const category = asText(args["category"]);
  const limit = argInt(args, "limit", 30, 1, 100);

  let query: any = client
    .from("expenses")
    .select("id, date, category, amount, note, created_at")
    .eq("store_id", ctx.storeId);
  if (from) query = query.gte("date", from);
  if (to) query = query.lte("date", to);
  if (category) query = query.ilike("category", category);
  const res = await run(
    query.order("date", { ascending: false }).order("created_at", { ascending: false }).limit(5000),
    "Failed to list expenses",
  );
  const rows: any[] = Array.isArray(res.data) ? res.data : [];
  const total = rows.reduce((sum, row) => sum + (Number(row.amount ?? 0) || 0), 0);
  return {
    range: { from, to },
    category: category || null,
    currency: "DZD",
    count: rows.length,
    total_amount: total,
    expenses: rows.slice(0, limit),
  };
}

const SETTINGS_SECRET_KEY_RE =
  /(secret|token|password|passwd|api[_-]?key|credential|private[_-]?key|authorization)/i;

function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = SETTINGS_SECRET_KEY_RE.test(key) ? "[redacted]" : redactSecrets(entry);
    }
    return out;
  }
  return value;
}

async function listCarriers(client: any, ctx: McpToolContext): Promise<Record<string, unknown>> {
  const res = await run(
    client
      .from("carrier_connections")
      .select("id, carrier, status, last_error, last_checked_at, settings, created_at, updated_at")
      .eq("store_id", ctx.storeId)
      .order("carrier", { ascending: true }),
    "Failed to list carrier connections",
  );
  const rows: any[] = Array.isArray(res.data) ? res.data : [];
  return {
    count: rows.length,
    carriers: rows.map((row) => ({
      id: row.id,
      carrier: row.carrier ?? null,
      status: row.status ?? null,
      last_error: row.last_error ?? null,
      last_checked_at: row.last_checked_at ?? null,
      settings: redactSecrets(row.settings ?? {}),
      updated_at: row.updated_at ?? null,
    })),
  };
}

async function createOrderTool(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const validation = validateOrderBody(args);
  if (!validation.ok) throw new ToolError(validation.message);
  const { order, externalId } = validation;
  if (order.items.length > 100) throw new ToolError("Too many items (max 100)");
  for (const item of order.items) {
    if (!Number.isInteger(item.quantity)) {
      throw new ToolError(`Item quantity must be a positive integer: ${item.name}`);
    }
  }

  const flags = await computeFlags(client, ctx.storeId, order.phone);
  const result = await createOrder(
    client,
    ctx.storeId,
    order,
    "mcp",
    externalId,
    { ...args, source: "mcp" },
    flags,
  );
  try {
    await logIntake(
      client,
      ctx.storeId,
      "mcp",
      result.duplicate ? "duplicate" : "accepted",
      null,
      { ...args, source: "mcp" },
      result.order_id,
    );
  } catch {
    // Intake logging is best effort.
  }

  return {
    order_id: result.order_id,
    order_number: result.order_number,
    status: result.status,
    total: order.total,
    duplicate: result.duplicate,
    flags,
  };
}

async function updateOrderStatus(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const status = argEnum(args, "status", ORDER_STATUSES, true)!;
  const note = asText(args["note"]);
  const restock = args["restock"];
  const order = await findOrderRow(client, ctx.storeId, args["order"]);
  const fromStatus = String(order.status ?? "new");
  if (fromStatus === status) {
    return {
      order_id: order.id,
      order_number: order.number ?? null,
      from_status: fromStatus,
      to_status: status,
      changed: false,
    };
  }

  const patch: Record<string, unknown> = {
    status,
    payload: { ...asRecord(order.payload), status },
  };
  if (status === "returned" && typeof restock === "boolean") {
    patch["return_restock"] = restock;
  }
  await run(
    client.from("orders").update(patch).eq("id", order.id).eq("store_id", ctx.storeId),
    "Failed to update order status",
  );
  await run(
    client.from("order_events").insert({
      order_id: order.id,
      store_id: ctx.storeId,
      type: "status_change",
      from_status: fromStatus,
      to_status: status,
      note: note || null,
      user_id: ctx.userId ?? null,
    }),
    "Failed to record status change event",
  );

  const event = status === "returned" ? "order.returned" : "order.status_changed";
  try {
    await dispatchOrderEvent(client, ctx.storeId, {
      event,
      orderId: order.id,
      fromStatus,
      toStatus: status,
    });
  } catch {
    // Notification failures must not fail the status change.
  }

  return {
    order_id: order.id,
    order_number: order.number ?? null,
    from_status: fromStatus,
    to_status: status,
    changed: true,
  };
}

async function recordConfirmationTool(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const result = argEnum(args, "result", CONFIRMATION_RESULTS, true)!;
  const order = await findOrderRow(client, ctx.storeId, args["order"]);
  await run(
    client
      .from("orders")
      .update({ confirmation_status: result })
      .eq("id", order.id)
      .eq("store_id", ctx.storeId),
    "Failed to record confirmation",
  );
  await run(
    client.from("order_events").insert({
      order_id: order.id,
      store_id: ctx.storeId,
      type: "confirmation",
      note: result,
      user_id: ctx.userId ?? null,
    }),
    "Failed to record confirmation event",
  );
  return {
    order_id: order.id,
    order_number: order.number ?? null,
    confirmation_status: result,
    status: order.status ?? "new",
  };
}

async function updateOrder(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const order = await findOrderRow(client, ctx.storeId, args["order"]);
  const patch: Record<string, unknown> = {};
  const updatedFields: string[] = [];

  if ("customer_name" in args && args["customer_name"] !== undefined) {
    const value = asText(args["customer_name"]);
    if (!value) throw new ToolError("customer_name cannot be empty");
    patch["customer_name"] = value;
    updatedFields.push("customer_name");
  }
  if ("phone" in args && args["phone"] !== undefined) {
    const raw = asText(args["phone"]);
    const phone = normalizePhone(raw);
    if (!phone) throw new ToolError(`Invalid Algerian phone number: ${raw}`);
    patch["phone"] = phone;
    updatedFields.push("phone");
  }
  if ("wilaya" in args && args["wilaya"] !== undefined) {
    const raw = asText(args["wilaya"]);
    const wilaya = matchWilaya(raw);
    if (!wilaya) throw new ToolError(`Invalid wilaya: ${raw}`);
    patch["wilaya"] = wilaya;
    updatedFields.push("wilaya");
  }
  if ("commune" in args && args["commune"] !== undefined) {
    patch["commune"] = asText(args["commune"]) || null;
    updatedFields.push("commune");
  }
  if ("address" in args && args["address"] !== undefined) {
    patch["address"] = asText(args["address"]) || null;
    updatedFields.push("address");
  }
  if ("notes" in args && args["notes"] !== undefined) {
    patch["notes"] = asText(args["notes"]) || null;
    updatedFields.push("notes");
  }
  if ("carrier" in args && args["carrier"] !== undefined) {
    patch["carrier"] = asText(args["carrier"]) || null;
    updatedFields.push("carrier");
  }
  if ("delivery_type" in args && args["delivery_type"] !== undefined) {
    patch["delivery_type"] = argEnum(args, "delivery_type", DELIVERY_TYPES, true);
    updatedFields.push("delivery_type");
  }
  if ("delivery_price" in args && args["delivery_price"] !== undefined) {
    const price = asNumber(args["delivery_price"]);
    if (price === null || price < 0) throw new ToolError("delivery_price must be a number >= 0");
    patch["delivery_price"] = price;
    updatedFields.push("delivery_price");
  }
  if (updatedFields.length === 0) {
    throw new ToolError(
      "No fields to update. Provide at least one of: customer_name, phone, wilaya, commune, address, notes, carrier, delivery_type, delivery_price",
    );
  }

  const itemsRes = await run(
    client
      .from("order_items")
      .select("quantity, price")
      .eq("store_id", ctx.storeId)
      .eq("order_id", order.id),
    "Failed to load order items",
  );
  const itemsTotal = (Array.isArray(itemsRes.data) ? itemsRes.data : []).reduce(
    (sum: number, item: any) =>
      sum + (Number(item?.price ?? 0) || 0) * (Number(item?.quantity ?? 0) || 0),
    0,
  );
  const deliveryPrice =
    "delivery_price" in patch
      ? Number(patch["delivery_price"])
      : Number(order.delivery_price ?? 0) || 0;
  const total = itemsTotal + deliveryPrice;
  patch["total"] = total;

  await run(
    client.from("orders").update(patch).eq("id", order.id).eq("store_id", ctx.storeId),
    "Failed to update order",
  );
  await run(
    client.from("order_events").insert({
      order_id: order.id,
      store_id: ctx.storeId,
      type: "note",
      note: `Updated via MCP: ${updatedFields.join(", ")}`,
      to_status: order.status ?? null,
      user_id: ctx.userId ?? null,
    }),
    "Failed to record update event",
  );
  try {
    await dispatchOrderEvent(client, ctx.storeId, {
      event: "order.updated",
      orderId: order.id,
      toStatus: String(order.status ?? "new"),
    });
  } catch {
    // Notification failures must not fail the update.
  }

  return {
    order_id: order.id,
    order_number: order.number ?? null,
    updated_fields: updatedFields,
    delivery_price: deliveryPrice,
    total,
  };
}

async function resolveProduct(client: any, storeId: string, ref: unknown): Promise<any> {
  const raw = asText(ref);
  if (!raw) throw new ToolError("product is required (UUID, SKU or exact product name)");
  if (UUID_RE.test(raw)) {
    const res = await run(
      client
        .from("products")
        .select(PRODUCT_STOCK_COLUMNS)
        .eq("store_id", storeId)
        .eq("id", raw)
        .maybeSingle(),
      "Failed to load product",
    );
    if (!res.data) throw new ToolError(`Product not found: ${raw}`);
    return res.data;
  }
  const res = await run(
    client.from("products").select(PRODUCT_STOCK_COLUMNS).eq("store_id", storeId),
    "Failed to load products",
  );
  const rows: any[] = Array.isArray(res.data) ? res.data : [];
  const target = raw.toLowerCase();
  const bySku = rows.filter((p) => asText(p.sku).toLowerCase() === target && target !== "");
  const exactMatches = bySku.length
    ? bySku
    : rows.filter((p) => asText(p.name).toLowerCase() === target);
  const matches = exactMatches.length
    ? exactMatches
    : rows.filter((p) => asText(p.name).toLowerCase().includes(target));
  if (matches.length === 0) throw new ToolError(`Product not found: ${raw}`);
  if (matches.length > 1) {
    const names = matches
      .slice(0, 5)
      .map((p) => `${p.name}${asText(p.sku) ? ` (${asText(p.sku)})` : ""}`)
      .join(", ");
    throw new ToolError(
      `Product "${raw}" is ambiguous; matches: ${names}. Use the product UUID or SKU.`,
    );
  }
  return matches[0];
}

async function adjustStockTool(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const rawChange = asNumber(args["change"]);
  if (rawChange === null || !Number.isInteger(rawChange)) {
    throw new ToolError("change is required and must be an integer (e.g. -3 or 12)");
  }
  if (rawChange === 0) throw new ToolError("change cannot be zero");
  const reason = asText(args["reason"]) || "MCP adjustment";
  const product = await resolveProduct(client, ctx.storeId, args["product"]);
  const previousStock = Number(product.stock ?? 0) || 0;
  const newStock = previousStock + rawChange;
  if (newStock < 0) {
    throw new ToolError(`Stock cannot go negative (current ${previousStock}, change ${rawChange})`);
  }
  const payload: Record<string, unknown> = { ...asRecord(product.payload), stock: newStock };
  await run(
    client
      .from("products")
      .update({ stock: newStock, payload })
      .eq("id", product.id)
      .eq("store_id", ctx.storeId),
    "Failed to update stock",
  );
  await run(
    client.from("stock_movements").insert({
      store_id: ctx.storeId,
      product_id: product.id,
      change: rawChange,
      reason,
      created_by: ctx.userId ?? null,
      order_id: null,
    }),
    "Failed to record stock movement",
  );
  return {
    product_id: product.id,
    name: product.name ?? null,
    sku: product.sku ?? null,
    change: rawChange,
    reason,
    previous_stock: previousStock,
    new_stock: newStock,
  };
}

async function addExpense(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const amount = asNumber(args["amount"]);
  if (amount === null || amount <= 0) throw new ToolError("amount is required and must be > 0");
  const category = asText(args["category"]);
  if (!category) throw new ToolError("category is required (e.g. ads, delivery, packaging)");
  const date = argDate(args, "date") ?? new Date().toISOString().slice(0, 10);
  const note = asText(args["note"]) || null;

  const res = await run(
    client
      .from("expenses")
      .insert({ store_id: ctx.storeId, amount, category, note, date })
      .select("id, date, category, amount, note")
      .single(),
    "Failed to add expense",
  );
  return {
    expense: res.data ?? { amount, category, note, date },
    currency: "DZD",
  };
}

// ---------------------------------------------------------------------------
// Carrier dispatch
// ---------------------------------------------------------------------------

const CARRIER_ERROR_HINTS: Partial<Record<string, string>> = {
  noCredentials:
    "the carrier is not connected for this store; connect it in COD YOU → Integrations first",
  rateLimit: "too many carrier requests in the last minute; try again in a minute",
  hubMissing: "a pickup hub (hub_id) is required for desk delivery",
  territoryMissing:
    "the wilaya or commune was not found at the carrier; retry with city_territory_id and district_territory_id",
  trackingMissing: "the carrier accepted the parcel but did not return a tracking number yet",
};

function carrierFailure(error: unknown): ToolError {
  if (error instanceof CarrierHttpError) {
    const hint = CARRIER_ERROR_HINTS[error.messageKey];
    const detail = CARRIER_MESSAGES[error.messageKey];
    return new ToolError(
      `Carrier error (${error.messageKey}): ${hint ? `${hint} — ${detail}` : detail}`,
    );
  }
  return new ToolError(`Carrier request failed: ${safeCarrierError(error)}`);
}

function carrierTerritoryLevel(territory: CarrierTerritory): string {
  return String(territory.level ?? "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

function describeTerritories(choices: CarrierTerritory[], emptyText: string): string {
  if (choices.length === 0) return emptyText;
  const shown = choices.slice(0, 30).map((territory) => {
    const code = territory.code ? `, code ${territory.code}` : "";
    return `${territory.name} (${territory.level || "territory"}${code}, id ${territory.id})`;
  });
  const more = choices.length > 30 ? `; … and ${choices.length - 30} more` : "";
  return shown.join("; ") + more;
}

async function sendOrderToCarrier(
  client: any,
  ctx: McpToolContext,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const order = await findOrderRow(client, ctx.storeId, args["order"]);
  const carrierRaw = asText(args["carrier"]) || "zrexpress";
  if (!isKnownCarrier(carrierRaw)) {
    throw new ToolError(
      `Invalid carrier: "${carrierRaw}". Allowed values: ${KNOWN_CARRIERS.join(", ")}`,
    );
  }
  const carrier: CarrierKey = carrierRaw;
  const adapter = getCarrier(carrier);
  if (!adapter) throw new ToolError(`Carrier not supported: ${carrier}`);
  const carrierLabel = adapter.displayName ?? carrier;

  const existing = await run(
    client
      .from("shipments")
      .select(SHIPMENT_COLUMNS)
      .eq("store_id", ctx.storeId)
      .eq("order_id", order.id)
      .eq("carrier_key", carrier)
      .maybeSingle(),
    "Failed to check existing shipments",
  );
  if (existing.data) {
    return {
      already_sent: true,
      order_id: order.id,
      order_number: order.number ?? null,
      carrier: existing.data.carrier ?? carrierLabel,
      carrier_key: carrier,
      tracking_number: existing.data.tracking_number ?? null,
      provider_status: existing.data.provider_status ?? null,
      label_url: existing.data.label_url ?? null,
      shipment_id: existing.data.id ?? null,
      order_status: order.status ?? null,
    };
  }

  const deliveryTypeOverride = argEnum(args, "delivery_type", DELIVERY_TYPES, false);
  const currentDeliveryType = String(order.delivery_type ?? "home") === "desk" ? "desk" : "home";
  const deliveryType = deliveryTypeOverride ?? currentDeliveryType;

  let context: CarrierRequestContext;
  let territories: CarrierTerritory[];
  try {
    const loaded = await loadCarrierContext(client, ctx.storeId, carrier);
    context = { credentials: loaded.credentials, settings: loaded.settings };
    territories = await adapter.listTerritories(context);
  } catch (error) {
    throw carrierFailure(error);
  }

  const explicitCity = asText(args["city_territory_id"]);
  const explicitDistrict = asText(args["district_territory_id"]);
  let cityId = explicitCity;
  let districtId = explicitDistrict;
  if (!cityId || !districtId) {
    const resolution = resolveTerritories(
      territories,
      String(order.wilaya ?? ""),
      order.commune ? String(order.commune) : null,
    );
    if (!cityId) cityId = resolution.cityTerritoryId ?? "";
    if (!districtId && (!explicitCity || explicitCity === resolution.cityTerritoryId)) {
      districtId = resolution.districtTerritoryId ?? "";
    }
    if (!cityId) {
      throw new ToolError(
        `Could not match wilaya "${order.wilaya ?? ""}" at ${carrierLabel}. Candidate wilayas: ${describeTerritories(resolution.choices, "none returned by the carrier")}. Retry with city_territory_id and district_territory_id.`,
      );
    }
    if (!districtId) {
      const candidates =
        resolution.cityTerritoryId === cityId && resolution.choices.length > 0
          ? resolution.choices
          : territories.filter(
              (territory) =>
                carrierTerritoryLevel(territory) === "commune" && territory.parentId === cityId,
            );
      const communeLabel = order.commune ? `"${order.commune}"` : "(none)";
      throw new ToolError(
        `Could not match commune ${communeLabel} in wilaya "${order.wilaya ?? ""}" at ${carrierLabel}. Candidate communes: ${describeTerritories(candidates, "none returned by the carrier")}. Retry with district_territory_id (and city_territory_id if needed).`,
      );
    }
  }

  const hubId = asText(args["hub_id"]) || null;
  if (deliveryType === "desk" && !hubId) {
    let hubs: CarrierHub[];
    try {
      hubs = await adapter.listHubs(context, cityId);
    } catch (error) {
      throw carrierFailure(error);
    }
    const choices = hubs
      .slice(0, 30)
      .map((hub) => `${hub.name} (id ${hub.id}${hub.address ? `, ${hub.address}` : ""})`)
      .join("; ");
    const more = hubs.length > 30 ? `; … and ${hubs.length - 30} more` : "";
    throw new ToolError(
      `Desk delivery requires hub_id. Pickup hubs: ${hubs.length ? choices + more : "none returned by the carrier"}. Retry with hub_id.`,
    );
  }

  const itemsRes = await run(
    client
      .from("order_items")
      .select("name, price, quantity")
      .eq("order_id", order.id)
      .eq("store_id", ctx.storeId),
    "Failed to load order items",
  );
  const items = ((itemsRes.data ?? []) as any[]).map((row) => ({
    name: asText(row.name),
    sku: null,
    quantity: Number(row.quantity ?? 0),
    price: Number(row.price ?? 0),
  }));
  if (items.length === 0) {
    throw new ToolError(`Order ${order.number ?? order.id} has no items to send`);
  }

  try {
    await checkRateLimit(client, ctx.storeId, carrier, "send");
  } catch (error) {
    throw carrierFailure(error);
  }

  if (deliveryType !== currentDeliveryType) {
    await run(
      client
        .from("orders")
        .update({ delivery_type: deliveryType })
        .eq("id", order.id)
        .eq("store_id", ctx.storeId),
      "Failed to update delivery type",
    );
  }

  const previousStatus = asText(order.status) || null;
  let created: CreatedParcel;
  try {
    created = await adapter.createParcel(context, {
      orderId: order.id,
      orderNumber: order.number ?? null,
      customerName: String(order.customer_name ?? ""),
      phone: String(order.phone ?? ""),
      wilaya: String(order.wilaya ?? ""),
      commune: order.commune ?? null,
      address: order.address ?? null,
      deliveryType,
      amount: Number(order.total ?? 0),
      items,
      cityTerritoryId: cityId,
      districtTerritoryId: districtId,
      hubId,
    });
  } catch (error) {
    await writeCarrierLog(client, {
      storeId: ctx.storeId,
      carrier,
      action: "send",
      status: "error",
      message: safeCarrierError(error),
      orderId: order.id,
    });
    throw carrierFailure(error);
  }

  let labelUrl: string | null = null;
  if (created.trackingNumber) {
    try {
      labelUrl = await adapter.generateLabel(context, created.trackingNumber);
    } catch {
      // A label failure does not undo a successfully created parcel.
      await writeCarrierLog(client, {
        storeId: ctx.storeId,
        carrier,
        action: "label",
        status: "error",
        message: CARRIER_MESSAGES.labelFailed,
        orderId: order.id,
      });
    }
  }

  const shipmentRes = await run(
    client
      .from("shipments")
      .insert({
        store_id: ctx.storeId,
        order_id: order.id,
        carrier: carrierLabel,
        carrier_key: carrier,
        cod_amount: Number(order.total ?? 0),
        collected: false,
        status: "created",
        provider_id: created.providerId,
        tracking_number: created.trackingNumber,
        provider_status: created.providerStatus,
        label_url: labelUrl,
      })
      .select(SHIPMENT_COLUMNS)
      .single(),
    "Failed to save shipment",
  );
  await run(
    client
      .from("orders")
      .update({
        carrier: carrierLabel,
        tracking_number: created.trackingNumber,
        status: "shipped",
      })
      .eq("id", order.id)
      .eq("store_id", ctx.storeId),
    "Failed to update order after sending to carrier",
  );
  if (previousStatus !== "shipped") {
    await run(
      client.from("order_events").insert({
        store_id: ctx.storeId,
        order_id: order.id,
        type: "status",
        from_status: previousStatus,
        to_status: "shipped",
        note: carrierLabel,
      }),
      "Failed to record shipping event",
    );
  }
  await writeCarrierLog(client, {
    storeId: ctx.storeId,
    carrier,
    action: "send",
    status: "ok",
    orderId: order.id,
  });

  return {
    already_sent: false,
    order_id: order.id,
    order_number: order.number ?? null,
    carrier: carrierLabel,
    carrier_key: carrier,
    status: "shipped",
    from_status: previousStatus,
    delivery_type: deliveryType,
    tracking_number: created.trackingNumber,
    provider_status: created.providerStatus,
    label_url: labelUrl,
    shipment_id: shipmentRes.data?.id ?? null,
    cod_amount: Number(order.total ?? 0),
  };
}

// ---------------------------------------------------------------------------
// Tool catalog
// ---------------------------------------------------------------------------

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: "list_orders",
    title: "List orders",
    description:
      "List orders of the store, newest first, with customer info, totals, status, confirmation status, flags and items. Supports free-text search (order number, customer name, phone, commune, address) and filters. Dates are YYYY-MM-DD in Algeria time.",
    inputSchema: {
      type: "object",
      properties: {
        search: {
          type: "string",
          description: "Free text: order number, customer name, phone, commune or address",
        },
        status: { type: "string", enum: [...ORDER_STATUSES], description: "Order status filter" },
        confirmation_status: {
          type: "string",
          enum: ["pending", ...CONFIRMATION_RESULTS],
          description: "Confirmation status filter",
        },
        carrier: {
          type: "string",
          description: "Carrier name filter (partial match, e.g. Yalidine)",
        },
        wilaya: {
          type: "string",
          description: "Wilaya name, code or DZ code (e.g. Alger, 16, DZ-31)",
        },
        from: { type: "string", description: "Created on/after date (YYYY-MM-DD)" },
        to: { type: "string", description: "Created on/before date (YYYY-MM-DD)" },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
      },
    },
    annotations: {
      title: "List orders",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_order",
    title: "Get order details",
    description:
      "Get one order by UUID or order number (e.g. DZ-1042 or #DZ-1042) including its items with cost, the latest 20 timeline events and any shipments.",
    inputSchema: {
      type: "object",
      properties: {
        order: { type: "string", description: "Order UUID or order number like DZ-1042" },
      },
      required: ["order"],
    },
    annotations: {
      title: "Get order details",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "profit_summary",
    title: "Profit summary",
    description:
      "Revenue, costs, ad spend, expenses, net profit and order counts by status for a date range (or all time). Includes delivery and return rates. Amounts in DZD.",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", description: "Start date (YYYY-MM-DD), optional" },
        to: { type: "string", description: "End date (YYYY-MM-DD), optional" },
      },
    },
    annotations: {
      title: "Profit summary",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "list_products",
    title: "List products",
    description:
      "List products with price, cost, stock and low-stock flag. Filter by search text (name, SKU, category), low stock only, or include inactive products.",
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string", description: "Search name, SKU or category" },
        low_stock_only: {
          type: "boolean",
          default: false,
          description: "Only products with stock <= low_stock_threshold",
        },
        active_only: {
          type: "boolean",
          default: true,
          description: "Exclude inactive products (default true)",
        },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 50 },
      },
    },
    annotations: {
      title: "List products",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_customer",
    title: "Get customer profile",
    description:
      "Look up a customer by Algerian phone number (05/06/07... or +213...). Returns order statistics, recent orders, blacklist status and internal notes.",
    inputSchema: {
      type: "object",
      properties: {
        phone: {
          type: "string",
          description: "Algerian phone number, e.g. 0551234567 or +213551234567",
        },
      },
      required: ["phone"],
    },
    annotations: {
      title: "Get customer profile",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "track_shipment",
    title: "Track shipments",
    description:
      "Get shipment status and tracking numbers. Filter by order (UUID or number like DZ-1042), by tracking number, or omit both for the most recently updated shipments.",
    inputSchema: {
      type: "object",
      properties: {
        order: { type: "string", description: "Order UUID or order number like DZ-1042" },
        tracking_number: { type: "string", description: "Carrier tracking number" },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 10 },
      },
    },
    annotations: {
      title: "Track shipments",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "list_expenses",
    title: "List expenses",
    description:
      "List recorded expenses with their total for a date range, optionally filtered by category. Amounts in DZD.",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", description: "Start date (YYYY-MM-DD)" },
        to: { type: "string", description: "End date (YYYY-MM-DD)" },
        category: { type: "string", description: "Expense category filter (partial match)" },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 30 },
      },
    },
    annotations: {
      title: "List expenses",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "list_carriers",
    title: "List carrier connections",
    description:
      "List the delivery carriers connected to the store with their connection status, last error and last check time. Secrets are redacted.",
    inputSchema: { type: "object", properties: {} },
    annotations: {
      title: "List carrier connections",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "create_order",
    title: "Create order",
    description:
      "Create a new COD order (status new, confirmation pending) with items, delivery type and price. Phone and wilaya are validated and normalized. Pass external_id to make retries idempotent. Total is computed as sum(price * quantity) + delivery_price.",
    inputSchema: {
      type: "object",
      properties: {
        customer_name: { type: "string", description: "Customer full name" },
        phone: { type: "string", description: "Algerian phone number (05/06/07... or +213...)" },
        wilaya: {
          type: "string",
          description: "Wilaya name, code or DZ code (e.g. Alger, 16, DZ-31)",
        },
        commune: { type: "string" },
        address: { type: "string" },
        delivery_type: { type: "string", enum: ["home", "desk"], default: "home" },
        delivery_price: {
          type: "number",
          minimum: 0,
          default: 0,
          description: "Delivery fee in DZD",
        },
        notes: { type: "string" },
        external_id: { type: "string", description: "Optional idempotency key from the caller" },
        items: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              sku: { type: "string" },
              quantity: { type: "integer", minimum: 1 },
              price: { type: "number", minimum: 0, description: "Unit price in DZD" },
            },
            required: ["name", "quantity", "price"],
          },
        },
      },
      required: ["customer_name", "phone", "wilaya", "items"],
    },
    annotations: {
      title: "Create order",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "update_order_status",
    title: "Update order status",
    description:
      "Move an order to another status (new, confirmed, shipped, delivered, returned, canceled). Logs a status_change event and triggers integrations. Moving to shipped deducts stock; moving to returned accepts restock=true to put stock back when it was previously shipped/delivered.",
    inputSchema: {
      type: "object",
      properties: {
        order: { type: "string", description: "Order UUID or order number like DZ-1042" },
        status: { type: "string", enum: [...ORDER_STATUSES] },
        restock: {
          type: "boolean",
          description:
            "Only when status=returned: restock items if the order was shipped/delivered",
        },
        note: { type: "string", description: "Optional note stored on the status_change event" },
      },
      required: ["order", "status"],
    },
    annotations: {
      title: "Update order status",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "record_confirmation",
    title: "Record confirmation call",
    description:
      "Record the outcome of a confirmation call for an order (answered, no_answer, postponed, refused). Updates confirmation_status and logs a confirmation event. Does not change the order status; use update_order_status to confirm, cancel or ship.",
    inputSchema: {
      type: "object",
      properties: {
        order: { type: "string", description: "Order UUID or order number like DZ-1042" },
        result: { type: "string", enum: [...CONFIRMATION_RESULTS] },
      },
      required: ["order", "result"],
    },
    annotations: {
      title: "Record confirmation call",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "update_order",
    title: "Update order details",
    description:
      "Edit customer or delivery details of an order (customer_name, phone, wilaya, commune, address, notes, carrier, delivery_type, delivery_price). Phone and wilaya are normalized; total is recomputed from order items plus delivery price. Does not change order or confirmation status.",
    inputSchema: {
      type: "object",
      properties: {
        order: { type: "string", description: "Order UUID or order number like DZ-1042" },
        customer_name: { type: "string" },
        phone: { type: "string" },
        wilaya: { type: "string" },
        commune: { type: "string" },
        address: { type: "string" },
        notes: { type: "string" },
        carrier: { type: "string" },
        delivery_type: { type: "string", enum: ["home", "desk"] },
        delivery_price: { type: "number", minimum: 0 },
      },
      required: ["order"],
    },
    annotations: {
      title: "Update order details",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "adjust_stock",
    title: "Adjust product stock",
    description:
      "Change a product's stock by a positive or negative integer and log a stock movement. Product can be identified by UUID, SKU or exact name. Stock cannot go below zero.",
    inputSchema: {
      type: "object",
      properties: {
        product: { type: "string", description: "Product UUID, SKU or exact name" },
        change: { type: "integer", description: "Stock delta, e.g. -2 or 10" },
        reason: {
          type: "string",
          description: "Reason for the adjustment (default: MCP adjustment)",
        },
      },
      required: ["product", "change"],
    },
    annotations: {
      title: "Adjust product stock",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "add_expense",
    title: "Add expense",
    description:
      "Record a store expense (amount in DZD > 0, category such as ads, delivery, packaging, other; optional note and date YYYY-MM-DD, default today).",
    inputSchema: {
      type: "object",
      properties: {
        amount: { type: "number", exclusiveMinimum: 0, description: "Expense amount in DZD" },
        category: {
          type: "string",
          description: "Expense category, e.g. ads, delivery, packaging, other",
        },
        note: { type: "string" },
        date: { type: "string", description: "Expense date (YYYY-MM-DD), default today" },
      },
      required: ["amount", "category"],
    },
    annotations: {
      title: "Add expense",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "send_order_to_carrier",
    title: "Send order to carrier",
    description:
      "Create a real parcel with a connected delivery carrier (default zrexpress) and move the order to shipped with its tracking number and label. The carrier's city and commune territory are auto-resolved from the order's wilaya and commune; if they cannot be matched the error lists candidate ids to retry with city_territory_id and district_territory_id. Desk delivery needs hub_id (omit it to get the hub list). Idempotent: an existing shipment for this order and carrier is returned instead of creating a duplicate. This dispatches a real shipment to the courier; confirm with the merchant before calling.",
    inputSchema: {
      type: "object",
      properties: {
        order: { type: "string", description: "Order UUID or order number like DZ-1042" },
        carrier: {
          type: "string",
          enum: [...KNOWN_CARRIERS],
          default: "zrexpress",
          description: "Connected carrier key (default zrexpress)",
        },
        delivery_type: {
          type: "string",
          enum: ["home", "desk"],
          description: "Override the order's delivery type before sending",
        },
        city_territory_id: {
          type: "string",
          description:
            "Carrier territory id for the wilaya (only needed when auto-resolution fails)",
        },
        district_territory_id: {
          type: "string",
          description:
            "Carrier territory id for the commune (only needed when auto-resolution fails)",
        },
        hub_id: {
          type: "string",
          description: "Carrier pickup hub id (required for desk delivery)",
        },
      },
      required: ["order"],
    },
    annotations: {
      title: "Send order to carrier",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
];

const TOOL_NAMES = new Set(MCP_TOOLS.map((tool) => tool.name));

export async function executeMcpTool(
  client: any,
  ctx: McpToolContext,
  name: string,
  args: Record<string, unknown>,
): Promise<McpToolCallResult> {
  if (!TOOL_NAMES.has(name)) throw new Error(`Unknown tool: ${name}`);
  try {
    let data: Record<string, unknown>;
    switch (name) {
      case "list_orders":
        data = await listOrders(client, ctx, args);
        break;
      case "get_order":
        data = await getOrder(client, ctx, args);
        break;
      case "profit_summary":
        data = await profitSummary(client, ctx, args);
        break;
      case "list_products":
        data = await listProducts(client, ctx, args);
        break;
      case "get_customer":
        data = await getCustomer(client, ctx, args);
        break;
      case "track_shipment":
        data = await trackShipment(client, ctx, args);
        break;
      case "list_expenses":
        data = await listExpenses(client, ctx, args);
        break;
      case "list_carriers":
        data = await listCarriers(client, ctx);
        break;
      case "create_order":
        data = await createOrderTool(client, ctx, args);
        break;
      case "update_order_status":
        data = await updateOrderStatus(client, ctx, args);
        break;
      case "record_confirmation":
        data = await recordConfirmationTool(client, ctx, args);
        break;
      case "update_order":
        data = await updateOrder(client, ctx, args);
        break;
      case "adjust_stock":
        data = await adjustStockTool(client, ctx, args);
        break;
      case "add_expense":
        data = await addExpense(client, ctx, args);
        break;
      case "send_order_to_carrier":
        data = await sendOrderToCarrier(client, ctx, args);
        break;
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
    return jsonToolResult(data);
  } catch (error) {
    if (error instanceof ToolError) return toolErrorResult(error.message);
    return toolErrorResult(`Unexpected error: ${describeError(error)}`);
  }
}
