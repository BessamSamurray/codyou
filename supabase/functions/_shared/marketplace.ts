import {
  createOrder,
  firstNonEmpty,
  jsonError,
  jsonOk,
  logIntake,
  matchWilaya,
  validateOrderBody,
} from "./helpers.ts";
import {
  authenticateStore,
  handleCarrierRequest,
  readJsonObject,
  writeCarrierLog,
} from "./carriers/server.ts";

export type MarketplaceSource = "shopify" | "woocommerce";

export interface MarketplaceSyncResult {
  source: MarketplaceSource;
  fetched: number;
  created: number;
  duplicates: number;
  failed: number;
  skipped: number;
  truncated: boolean;
  errors: string[];
}

interface MappedOrder {
  body: Record<string, unknown>;
  externalId: string;
  wilayaUnverified: boolean;
}

const DEFAULT_LOOKBACK_DAYS = 30;
const DEFAULT_MAX_ORDERS = 200;
const PAGE_SIZES: Record<MarketplaceSource, number> = { shopify: 250, woocommerce: 100 };
const MAX_PAGES = 50;

function normalizeDomain(value: string): string {
  return String(value ?? "")
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
}

/**
 * Fetch recent orders from the platform admin/rest API using credentials that
 * the merchant supplies for this import (never persisted). Returns raw platform
 * orders and whether the result was truncated by the page/order cap.
 */
export async function fetchPlatformOrders(
  source: MarketplaceSource,
  creds: Record<string, string>,
  sinceIso: string,
  maxPages: number,
): Promise<{ orders: any[]; truncated: boolean }> {
  const pageSize = PAGE_SIZES[source];
  const orders: any[] = [];
  let truncated = false;

  for (let page = 1; page <= maxPages; page++) {
    let url: string;
    const headers: Record<string, string> = { Accept: "application/json" };

    if (source === "shopify") {
      const shopDomain = creds["shop_domain"] ?? "";
      const accessToken = creds["access_token"] ?? "";
      if (!shopDomain || !accessToken) {
        throw new Error("Shopify requires shop_domain and access_token");
      }
      const domain = normalizeDomain(shopDomain);
      const params = new URLSearchParams({
        status: "any",
        created_at_min: sinceIso,
        limit: String(pageSize),
        page: String(page),
      });
      url = `https://${domain}/admin/api/2024-01/orders.json?${params.toString()}`;
      headers["X-Shopify-Access-Token"] = accessToken;
    } else {
      const storeUrl = creds["store_url"] ?? "";
      const consumerKey = creds["consumer_key"] ?? "";
      const consumerSecret = creds["consumer_secret"] ?? "";
      if (!storeUrl || !consumerKey || !consumerSecret) {
        throw new Error("WooCommerce requires store_url, consumer_key and consumer_secret");
      }
      const base = normalizeDomain(storeUrl);
      const params = new URLSearchParams({
        per_page: String(pageSize),
        page: String(page),
        date_after: sinceIso,
        status: "any",
      });
      url = `https://${base}/wp-json/wc/v3/orders?${params.toString()}`;
      headers["Authorization"] = `Basic ${btoa(`${consumerKey}:${consumerSecret}`)}`;
    }

    const response = await fetch(url, { headers });
    if (!response.ok) {
      throw new Error(`${source} API responded ${response.status}`);
    }
    const payload = (await response.json()) as any;
    const batch =
      source === "shopify" ? (payload?.orders ?? []) : Array.isArray(payload) ? payload : [];
    orders.push(...batch);
    if (batch.length < pageSize) break;
    if (orders.length >= DEFAULT_MAX_ORDERS) {
      truncated = true;
      break;
    }
  }

  return { orders, truncated };
}

/** Map a raw platform order to the ingest body shape. Returns null to skip (cancelled/trash/etc). */
export function mapPlatformOrder(source: MarketplaceSource, raw: any): MappedOrder | null {
  if (source === "shopify") {
    const status = String(raw?.status ?? "").toLowerCase();
    if (status === "cancelled" || status === "archived") return null;

    const shipping = raw?.shipping_address ?? {};
    const billing = raw?.billing_address ?? {};
    const customer = raw?.customer ?? {};
    const firstName =
      firstNonEmpty(shipping.first_name, billing.first_name, customer.first_name) ?? "";
    const lastName = firstNonEmpty(shipping.last_name, billing.last_name, customer.last_name) ?? "";
    const name =
      [firstName, lastName].filter(Boolean).join(" ") || customer.email || "Shopify customer";
    const phone = String(
      firstNonEmpty(
        shipping.phone,
        billing.phone,
        customer.phone,
        customer.default_address?.phone,
      ) ?? "",
    );
    const province = firstNonEmpty(
      shipping.province,
      billing.province,
      shipping.province_code,
      billing.province_code,
    );
    const wilaya = matchWilaya(province);
    const wilayaValue = wilaya ?? province ?? "غير محدد";
    const commune = firstNonEmpty(shipping.city, billing.city);
    const address = [
      firstNonEmpty(shipping.address1, billing.address1),
      firstNonEmpty(shipping.address2, billing.address2),
    ]
      .filter(Boolean)
      .join(", ");
    const delivery_price = (raw?.shipping_lines ?? []).reduce(
      (sum: number, line: any) => sum + Number(line?.price ?? 0),
      0,
    );
    const items = (raw?.line_items ?? []).map((li: any) => ({
      name: li?.title ?? li?.name ?? "Item",
      sku: li?.sku ?? undefined,
      quantity: Number(li?.quantity ?? 1),
      price: Number(li?.price ?? 0),
    }));
    return {
      body: {
        customer_name: name,
        phone,
        wilaya: wilayaValue,
        commune,
        address,
        delivery_type: "home",
        delivery_price,
        items,
        external_id: String(raw?.id),
        notes: raw?.note ?? undefined,
      },
      externalId: String(raw?.id),
      wilayaUnverified: !wilaya,
    };
  }

  // WooCommerce
  const status = String(raw?.status ?? "").toLowerCase();
  if (status === "trash" || status === "failed" || status === "refunded") return null;

  const billing = raw?.billing ?? {};
  const shipping = raw?.shipping ?? {};
  const name =
    [billing.first_name, billing.last_name].filter(Boolean).join(" ") ||
    billing.email ||
    "Customer";
  const phone = String(firstNonEmpty(billing.phone, shipping.phone) ?? "");
  const province = firstNonEmpty(billing.state, shipping.state);
  const wilaya = matchWilaya(province);
  const wilayaValue = wilaya ?? province ?? "غير محدد";
  const commune = firstNonEmpty(billing.city, shipping.city);
  const address = [
    firstNonEmpty(billing.address_1, shipping.address_1),
    firstNonEmpty(billing.address_2, shipping.address_2),
  ]
    .filter(Boolean)
    .join(", ");
  const delivery_price = (raw?.shipping_lines ?? []).reduce(
    (sum: number, line: any) => sum + Number(line?.total ?? 0),
    0,
  );
  const items = (raw?.line_items ?? []).map((li: any) => ({
    name: li?.name ?? "Item",
    sku: li?.sku ?? undefined,
    quantity: Number(li?.quantity ?? 1),
    price: Number(li?.price ?? 0),
  }));
  return {
    body: {
      customer_name: name,
      phone,
      wilaya: wilayaValue,
      commune,
      address,
      delivery_type: "home",
      delivery_price,
      items,
      external_id: String(raw?.id),
      notes: raw?.customer_note ?? undefined,
    },
    externalId: String(raw?.id),
    wilayaUnverified: !wilaya,
  };
}

async function runMarketplaceSync(
  admin: any,
  storeId: string,
  source: MarketplaceSource,
  body: Record<string, unknown>,
): Promise<MarketplaceSyncResult> {
  const creds = (body["credentials"] ?? {}) as Record<string, string>;
  const since = body["since"]
    ? new Date(String(body["since"]))
    : new Date(Date.now() - DEFAULT_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  const sinceIso = since.toISOString();
  const requestedMax = Number(body["max_orders"] ?? DEFAULT_MAX_ORDERS);
  const maxOrders = Math.max(
    1,
    Math.min(
      Number.isFinite(requestedMax) && requestedMax > 0 ? requestedMax : DEFAULT_MAX_ORDERS,
      1000,
    ),
  );
  const maxPages = Math.max(1, Math.min(Math.ceil(maxOrders / PAGE_SIZES[source]), MAX_PAGES));

  const { orders, truncated } = await fetchPlatformOrders(source, creds, sinceIso, maxPages);

  const result: MarketplaceSyncResult = {
    source,
    fetched: 0,
    created: 0,
    duplicates: 0,
    failed: 0,
    skipped: 0,
    truncated,
    errors: [],
  };

  for (const raw of orders) {
    if (result.created + result.duplicates + result.failed + result.skipped >= maxOrders) break;
    result.fetched++;
    const mapped = mapPlatformOrder(source, raw);
    if (!mapped) {
      result.skipped++;
      continue;
    }
    const validation = validateOrderBody(mapped.body, {
      allowUnverifiedWilaya: mapped.wilayaUnverified,
    });
    if (!validation.ok) {
      result.failed++;
      await logIntake(admin, storeId, source, "rejected", validation.message, raw, null);
      if (result.errors.length < 10) result.errors.push(validation.message);
      continue;
    }
    try {
      const created = await createOrder(
        admin,
        storeId,
        validation.order,
        source,
        validation.externalId,
        raw,
        mapped.wilayaUnverified ? { wilaya_unverified: true } : undefined,
      );
      if (created.duplicate) result.duplicates++;
      else result.created++;
      await logIntake(
        admin,
        storeId,
        source,
        created.duplicate ? "duplicate" : "accepted",
        null,
        raw,
        created.order_id,
      );
    } catch (e: any) {
      result.failed++;
      const message = e?.message ?? "Failed to create order";
      await logIntake(admin, storeId, source, "rejected", message, raw, null);
      if (result.errors.length < 10) result.errors.push(message);
    }
  }

  await writeCarrierLog(admin, {
    storeId,
    carrier: source,
    action: "sync",
    status: result.failed === 0 ? "ok" : "error",
    message: `${source} sync: +${result.created} dup=${result.duplicates} fail=${result.failed} skip=${result.skipped}`,
  });

  return result;
}

/** Edge handler: authenticates the store, then runs a marketplace import. */
export async function handleMarketplaceSync(req: Request, admin: any): Promise<Response> {
  return handleCarrierRequest(req, "POST", async (req, cors) => {
    const body = await readJsonObject(req);
    const source = String(body["source"] ?? "") as MarketplaceSource;
    if (source !== "shopify" && source !== "woocommerce") {
      return jsonError("Unknown source", 400, cors);
    }
    const auth = await authenticateStore(req, admin, body["store_id"]);
    const result = await runMarketplaceSync(admin, auth.storeId, source, body);
    return jsonOk(result, 200, cors);
  });
}
