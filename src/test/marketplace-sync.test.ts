import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import {
  handleMarketplaceSync,
  mapPlatformOrder,
  fetchPlatformOrders,
} from "../../supabase/functions/_shared/marketplace";

const SHOPIFY_VALID = {
  id: 1001,
  status: "open",
  note: "gift wrap",
  customer: {
    first_name: "Amine",
    last_name: "Benali",
    phone: "0612345678",
    email: "amine@example.com",
  },
  shipping_address: {
    first_name: "Amine",
    last_name: "Benali",
    phone: "0612345678",
    address1: "12 Rue Yacoub",
    address2: "Appt 3",
    city: "Alger",
    province: "Alger",
    province_code: "16",
  },
  billing_address: { phone: "0612345678" },
  shipping_lines: [{ price: "600" }],
  line_items: [{ title: "T-shirt", sku: "TS-01", quantity: 2, price: "1500" }],
};

const WOO_VALID = {
  id: 2001,
  status: "processing",
  billing: {
    first_name: "Sara",
    last_name: "Mohamed",
    phone: "0770123456",
    address_1: "5 Rue Omar",
    city: "Oran",
    state: "Oran",
    email: "sara@example.com",
  },
  shipping: { phone: "0770123456", address_1: "5 Rue Omar", city: "Oran", state: "Oran" },
  shipping_lines: [{ total: "500" }],
  line_items: [{ name: "Cap", sku: "CAP-1", quantity: 1, price: "800" }],
  customer_note: "please ring",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const body = (mapped: any) => mapped.body as any;

describe("mapPlatformOrder", () => {
  it("maps a Shopify order and resolves the wilaya", () => {
    const mapped = mapPlatformOrder("shopify", SHOPIFY_VALID);
    expect(mapped).not.toBeNull();
    expect(mapped!.externalId).toBe("1001");
    expect(body(mapped).customer_name).toBe("Amine Benali");
    expect(body(mapped).phone).toBe("0612345678");
    expect(body(mapped).delivery_price).toBe(600);
    expect(body(mapped).items).toHaveLength(1);
    expect(body(mapped).items[0]).toMatchObject({
      name: "T-shirt",
      quantity: 2,
      price: 1500,
      sku: "TS-01",
    });
    expect(body(mapped).notes).toBe("gift wrap");
    expect(body(mapped).external_id).toBe("1001");
    expect(mapped!.wilayaUnverified).toBe(false);
    expect(body(mapped).commune).toBe("Alger");
  });

  it("skips cancelled Shopify orders", () => {
    expect(mapPlatformOrder("shopify", { ...SHOPIFY_VALID, status: "cancelled" })).toBeNull();
    expect(mapPlatformOrder("shopify", { ...SHOPIFY_VALID, status: "archived" })).toBeNull();
  });

  it("marks an unverified Shopify wilaya when the province is unknown", () => {
    const mapped = mapPlatformOrder("shopify", {
      ...SHOPIFY_VALID,
      shipping_address: { ...SHOPIFY_VALID.shipping_address, province: "Nowhere Unknown" },
    });
    expect(mapped!.wilayaUnverified).toBe(true);
  });

  it("maps a WooCommerce order", () => {
    const mapped = mapPlatformOrder("woocommerce", WOO_VALID);
    expect(mapped).not.toBeNull();
    expect(mapped!.externalId).toBe("2001");
    expect(body(mapped).customer_name).toBe("Sara Mohamed");
    expect(body(mapped).delivery_price).toBe(500);
    expect(body(mapped).items[0]).toMatchObject({
      name: "Cap",
      quantity: 1,
      price: 800,
      sku: "CAP-1",
    });
    expect(body(mapped).notes).toBe("please ring");
    expect(mapped!.wilayaUnverified).toBe(false);
  });

  it("skips trashed/refunded WooCommerce orders", () => {
    expect(mapPlatformOrder("woocommerce", { ...WOO_VALID, status: "trash" })).toBeNull();
    expect(mapPlatformOrder("woocommerce", { ...WOO_VALID, status: "refunded" })).toBeNull();
  });
});

describe("fetchPlatformOrders", () => {
  it("unwraps the Shopify { orders } envelope and stops on a short page", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ orders: [SHOPIFY_VALID] }));
    const { orders, truncated } = await fetchPlatformOrders(
      "shopify",
      { shop_domain: "test.myshopify.com", access_token: "tok" },
      new Date(Date.now() - 86400000).toISOString(),
      5,
    );
    expect(orders).toHaveLength(1);
    expect(truncated).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("requires Shopify credentials", async () => {
    await expect(
      fetchPlatformOrders("shopify", { shop_domain: "x" }, new Date().toISOString(), 1),
    ).rejects.toThrow(/access_token/);
  });

  it("requires WooCommerce credentials", async () => {
    await expect(
      fetchPlatformOrders(
        "woocommerce",
        { store_url: "https://s.test" },
        new Date().toISOString(),
        1,
      ),
    ).rejects.toThrow(/consumer_key/);
  });

  it("throws when the platform API responds with an error", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: "unauthorized" }, 401));
    await expect(
      fetchPlatformOrders(
        "woocommerce",
        { store_url: "https://s.test", consumer_key: "k", consumer_secret: "s" },
        new Date().toISOString(),
        1,
      ),
    ).rejects.toThrow(/401/);
  });
});

// ---- fake admin for the handler ----

const STORE_ID = "123e4567-e89b-12d3-a456-426614174000";
const OTHER_STORE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function createFakeAdmin(opts: { existingExternalIds?: string[] } = {}) {
  const userId = "user-1";
  const storeId = STORE_ID;
  const orders: any[] = (opts.existingExternalIds ?? []).map((ext, i) => ({
    id: `existing-${i}`,
    number: `EX-${i}`,
    status: "new",
    store_id: storeId,
    source: "shopify",
    external_order_id: ext,
    phone: "0600000000",
  }));
  const intakeLogs: any[] = [];
  const carrierLogs: any[] = [];

  const makeChain = (table: string) => {
    const filters: Record<string, unknown> = {};
    let op: "select" | "insert" | "delete" = "select";
    let returningSingle = false;
    let insertPayload: any = null;
    let countExact = false;

    const chain: any = {
      select: (...args: any[]) => {
        if (args.some((a: any) => a && typeof a === "object" && a.count === "exact"))
          countExact = true;
        if (op === "insert") returningSingle = true;
        else op = "select";
        return chain;
      },
      eq: (c: string, v: unknown) => {
        filters[c] = v;
        return chain;
      },
      in: (c: string, v: unknown) => {
        filters[c] = v;
        return chain;
      },
      gte: (c: string, v: unknown) => {
        filters[c] = v;
        return chain;
      },
      lte: (c: string, v: unknown) => {
        filters[c] = v;
        return chain;
      },
      limit: () => chain,
      order: () => chain,
      single: () => Promise.resolve(resolveResult()),
      maybeSingle: () => Promise.resolve(resolveResult()),
      insert: (payload: any) => {
        op = "insert";
        insertPayload = payload;
        returningSingle = false;
        return chain;
      },
      delete: () => {
        op = "delete";
        return chain;
      },
      then: (res: any, rej: any) => Promise.resolve(resolveResult()).then(res, rej),
    };

    function resolveResult() {
      if (op === "insert") {
        if (table === "orders") {
          if (returningSingle) {
            const row = {
              id: `new-${orders.length + 1}`,
              number: `ORD-${orders.length + 1}`,
              status: "new",
            };
            orders.push({ ...insertPayload, id: row.id, number: row.number, status: "new" });
            return { data: row, error: null };
          }
          orders.push({
            ...insertPayload,
            id: `new-${orders.length + 1}`,
            number: `ORD-${orders.length + 1}`,
            status: "new",
          });
          return { data: [insertPayload], error: null };
        }
        if (table === "intake_logs") intakeLogs.push(insertPayload);
        if (table === "carrier_logs") carrierLogs.push(insertPayload);
        return { data: [], error: null };
      }
      if (op === "delete") return { data: [], error: null };
      // select
      if (table === "stores") {
        const owned = filters["id"] === storeId && filters["owner_id"] === userId;
        return { data: owned ? { id: storeId } : null, error: null };
      }
      if (table === "orders") {
        if (filters["external_order_id"]) {
          const found = orders.find(
            (o) =>
              o.store_id === filters["store_id"] &&
              o.source === filters["source"] &&
              o.external_order_id === filters["external_order_id"],
          );
          return { data: found ?? null, error: null };
        }
        if (countExact) {
          const phone = filters["phone"];
          const count = orders.filter(
            (o) =>
              o.store_id === filters["store_id"] && o.phone === phone && o.status === "returned",
          ).length;
          return { data: [], count, error: null };
        }
        return { data: [], error: null }; // computeFlags dup-by-phone etc.
      }
      if (table === "products" || table === "blacklist") return { data: [], error: null };
      return { data: [], error: null };
    }

    return chain;
  };

  const admin: any = {
    auth: { getUser: () => Promise.resolve({ data: { user: { id: userId } }, error: null }) },
    from: (table: string) => makeChain(table),
  };
  return { admin, orders, intakeLogs, carrierLogs };
}

function makeRequest(body: unknown, token = "test-token") {
  return new Request("http://localhost/functions/v1/marketplace-sync", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("handleMarketplaceSync", () => {
  it("creates new orders, counts duplicates and rejects invalid phones", async () => {
    const { admin, intakeLogs } = createFakeAdmin({ existingExternalIds: ["1002"] });
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        orders: [
          SHOPIFY_VALID, // 1001 new
          { ...SHOPIFY_VALID, id: 1002 }, // duplicate (pre-seeded external id)
          {
            ...SHOPIFY_VALID,
            id: 1003,
            shipping_address: { ...SHOPIFY_VALID.shipping_address, phone: "not-a-phone" },
          }, // rejected
        ],
      }),
    );

    const res = await handleMarketplaceSync(
      makeRequest({
        source: "shopify",
        store_id: STORE_ID,
        credentials: { shop_domain: "test.myshopify.com", access_token: "tok" },
      }),
      admin,
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.source).toBe("shopify");
    expect(body.fetched).toBe(3);
    expect(body.created).toBe(1);
    expect(body.duplicates).toBe(1);
    expect(body.failed).toBe(1);
    expect(body.skipped).toBe(0);
    // intake logs: 1 accepted, 1 duplicate, 1 rejected
    expect(intakeLogs.filter((l) => l.status === "accepted").length).toBe(1);
    expect(intakeLogs.filter((l) => l.status === "duplicate").length).toBe(1);
    expect(intakeLogs.filter((l) => l.status === "rejected").length).toBe(1);
  });

  it("returns 400 for an unknown source", async () => {
    const { admin } = createFakeAdmin();
    const res = await handleMarketplaceSync(
      makeRequest({ source: "amazon", store_id: "store-1" }),
      admin,
    );
    expect(res.status).toBe(400);
  });

  it("works for WooCommerce imports", async () => {
    const { admin, orders } = createFakeAdmin();
    fetchMock.mockResolvedValueOnce(jsonResponse([WOO_VALID]));
    const res = await handleMarketplaceSync(
      makeRequest({
        source: "woocommerce",
        store_id: STORE_ID,
        credentials: { store_url: "https://s.test", consumer_key: "k", consumer_secret: "s" },
      }),
      admin,
    );
    const body = await res.json();
    expect(body.created).toBe(1);
    expect(body.failed).toBe(0);
    expect(orders.filter((o) => o.source === "woocommerce").length).toBe(1);
  });

  it("rejects when the store is not owned by the caller", async () => {
    const { admin } = createFakeAdmin();
    // Point at a store the caller doesn't own by using a different store_id.
    const res = await handleMarketplaceSync(
      makeRequest({
        source: "shopify",
        store_id: OTHER_STORE_ID,
        credentials: { shop_domain: "x", access_token: "y" },
      }),
      admin,
    );
    // stores query returns null for other-store -> not owned -> storeRequired -> error response
    expect(res.ok).toBe(false);
  });
});
