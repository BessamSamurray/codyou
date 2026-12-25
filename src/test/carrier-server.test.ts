import { describe, expect, it, vi } from "vitest";
import {
  CARRIER_RATE_LIMIT_PER_MINUTE,
  authenticateStore,
  carrierCorsHeaders,
  carrierErrorResponse,
  checkRateLimit,
  handleCarrierRequest,
  quoteCarrierDelivery,
  readJsonObject,
  requireUuid,
  writeCarrierLog,
} from "../../supabase/functions/_shared/carriers/server";
import { CarrierHttpError } from "../../supabase/functions/_shared/carriers/http";
import { CARRIER_MESSAGES } from "../../supabase/functions/_shared/carriers/messages";

const CORS = { "Access-Control-Allow-Origin": "*" };

describe("carrier server helpers", () => {
  it("validates store UUIDs and JSON bodies", async () => {
    expect(requireUuid("5c809fd6-dfca-4f72-a88a-10dd333339de")).toBe(
      "5c809fd6-dfca-4f72-a88a-10dd333339de",
    );
    expect(() => requireUuid("not-a-uuid")).toThrow(CARRIER_MESSAGES.invalidInput);

    const request = new Request("https://example.test/carrier", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ store_id: "s1" }),
    });
    expect(await readJsonObject(request)).toEqual({ store_id: "s1" });

    const arrayRequest = new Request("https://example.test/carrier", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "[]",
    });
    await expect(readJsonObject(arrayRequest)).rejects.toThrow(CARRIER_MESSAGES.invalidInput);
  });

  it("returns safe Arabic errors without leaking details", () => {
    const response = carrierErrorResponse(new CarrierHttpError(401, "unauthorized"), CORS);
    expect(response.status).toBe(401);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const leaked = carrierErrorResponse(new Error("secret-api-key/headers"), CORS);
    expect(leaked.status).toBe(500);
    expect(leaked.text()).resolves.not.toContain("secret-api-key");
  });

  it("uses a 30 per minute limit and handles CORS preflight", async () => {
    expect(CARRIER_RATE_LIMIT_PER_MINUTE).toBe(30);
    const response = await handleCarrierRequest(
      new Request("https://example.test/carrier", { method: "OPTIONS" }),
      "POST",
      async () => new Response("unused"),
    );
    expect(response.status).toBe(204);
  });

  it("never lets a carrier_logs failure mask the carrier result", async () => {
    const admin = {
      from: () => ({
        insert: () => Promise.resolve({ error: { message: "violates check constraint" } }),
      }),
    };
    await expect(
      writeCarrierLog(admin, {
        storeId: "5c809fd6-dfca-4f72-a88a-10dd333339de",
        carrier: "zrexpress",
        action: "connect",
        status: "error",
      }),
    ).resolves.toBeUndefined();
  });

  it("limits send/sync to 30 logged requests per minute", async () => {
    const queryAdmin = (count: number) => {
      const query: Record<string, unknown> = {
        select: () => query,
        eq: () => query,
        gte: () => Promise.resolve({ count, error: null }),
      };
      return { from: () => query };
    };
    const params = ["5c809fd6-dfca-4f72-a88a-10dd333339de", "zrexpress", "send"] as const;
    await expect(checkRateLimit(queryAdmin(29), ...params)).resolves.toBeUndefined();
    await expect(checkRateLimit(queryAdmin(30), ...params)).rejects.toThrow(
      CARRIER_MESSAGES.rateLimit,
    );
  });

  it("allows every header sent by the Supabase browser client", () => {
    const allowed =
      carrierCorsHeaders("http://localhost:5173")["Access-Control-Allow-Headers"] ?? "";
    for (const header of ["authorization", "x-client-info", "apikey", "content-type"]) {
      expect(allowed.toLowerCase()).toContain(header);
    }
    expect(carrierCorsHeaders("http://localhost:5173")["Access-Control-Allow-Origin"]).toBe(
      "http://localhost:5173",
    );
  });
});

describe("authenticateStore roles", () => {
  const STORE = "5c809fd6-dfca-4f72-a88a-10dd333339de";
  const USER = "user-1";

  function makeAdmin(opts: { owner?: boolean; role?: string } = {}) {
    const query = (table: string) => {
      const filters: Record<string, unknown> = {};
      const chain: any = {
        select: () => chain,
        eq: (column: string, value: unknown) => {
          filters[column] = value;
          return chain;
        },
        maybeSingle: () => {
          if (table === "stores") {
            return Promise.resolve({
              data:
                opts.owner && filters["id"] === STORE && filters["owner_id"] === USER
                  ? { id: STORE }
                  : null,
              error: null,
            });
          }
          if (table === "user_roles") {
            return Promise.resolve({
              data:
                opts.role && filters["store_id"] === STORE && filters["user_id"] === USER
                  ? { role: opts.role }
                  : null,
              error: null,
            });
          }
          return Promise.resolve({ data: null, error: null });
        },
      };
      return chain;
    };
    return {
      auth: { getUser: () => Promise.resolve({ data: { user: { id: USER } }, error: null }) },
      from: (table: string) => query(table),
    };
  }

  const req = new Request("https://example.test/sync", {
    method: "POST",
    headers: { authorization: "Bearer test-token" },
  });

  it("allows the store owner by default", async () => {
    await expect(authenticateStore(req, makeAdmin({ owner: true }), STORE)).resolves.toMatchObject({
      userId: USER,
      storeId: STORE,
    });
  });

  it("applies explicit role allowlists to the owner too", async () => {
    const admin = makeAdmin({ owner: true });
    await expect(
      authenticateStore(req, admin, STORE, { roles: ["owner", "manager"] }),
    ).resolves.toMatchObject({ userId: USER });
    await expect(authenticateStore(req, admin, STORE, { roles: ["manager"] })).rejects.toThrow(
      CARRIER_MESSAGES.storeRequired,
    );
  });

  it("allows only listed team roles", async () => {
    const manager = makeAdmin({ role: "manager" });
    await expect(
      authenticateStore(req, manager, STORE, { roles: ["owner", "manager"] }),
    ).resolves.toMatchObject({ userId: USER });
    for (const role of ["agent", "stock_keeper"]) {
      await expect(
        authenticateStore(req, makeAdmin({ role }), STORE, { roles: ["owner", "manager"] }),
      ).rejects.toThrow(CARRIER_MESSAGES.storeRequired);
    }
  });

  it("rejects callers who are not store members", async () => {
    await expect(authenticateStore(req, makeAdmin(), STORE)).rejects.toThrow(
      CARRIER_MESSAGES.storeRequired,
    );
  });
});

describe("quoteCarrierDelivery", () => {
  const STORE = "5c809fd6-dfca-4f72-a88a-10dd333339de";
  const TENANT = "5c809fd6-dfca-4f72-a88a-10dd333339de";

  function makeAdmin(
    opts: {
      connection?: Record<string, unknown> | null;
      credentials?: Record<string, unknown>;
    } = {},
  ) {
    return {
      from: (table: string) => {
        const chain: any = {
          select: () => chain,
          eq: () => chain,
          maybeSingle: () => {
            if (table === "carrier_connections") {
              return Promise.resolve({
                data:
                  opts.connection === undefined ? { id: "conn-1", settings: {} } : opts.connection,
                error: null,
              });
            }
            if (table === "carrier_credentials") {
              return Promise.resolve({
                data: { credentials: opts.credentials ?? { apiKey: "k", tenantId: TENANT } },
                error: null,
              });
            }
            return Promise.resolve({ data: null, error: null });
          },
        };
        return chain;
      },
    };
  }

  function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  }

  it("loads stored credentials server-side and quotes a ZR Express rate", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (url.includes("/territories/search")) {
        return jsonResponse({
          items: [{ id: "wilaya-alger", code: 16, name: "Alger", level: "wilaya", parentId: null }],
          hasNext: false,
        });
      }
      if (url.includes("/delivery-pricing/rates/wilaya-alger")) {
        return jsonResponse({
          toTerritoryId: "wilaya-alger",
          toTerritoryName: "Alger",
          toTerritoryLevel: "wilaya",
          deliveryPrices: [{ deliveryType: "home", price: 650 }],
        });
      }
      return jsonResponse({}, 404);
    });

    await expect(
      quoteCarrierDelivery(
        makeAdmin(),
        STORE,
        "zrexpress",
        { wilaya: "Alger", deliveryType: "home" },
        fetchImpl as unknown as typeof fetch,
      ),
    ).resolves.toEqual({
      carrier: "zrexpress",
      price: 650,
      deliveryType: "home",
      territoryName: "Alger",
      territoryLevel: "wilaya",
    });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)["X-Api-Key"]).toBe("k");
  });

  it("quotes dzship-backed carriers and passes connection settings", async () => {
    const fetchImpl = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as Record<string, any>;
      expect(body["query"]).toMatchObject({
        toWilaya: 31,
        deliveryType: "stopdesk",
        fromWilaya: 16,
      });
      return jsonResponse({ deliveryFee: 400, currency: "DZD" });
    });
    await expect(
      quoteCarrierDelivery(
        makeAdmin({
          connection: { id: "conn-2", settings: { fromWilaya: 16 } },
          credentials: { token: "osn_tok" },
        }),
        STORE,
        "osenexpress",
        { wilaya: "Oran", deliveryType: "desk" },
        fetchImpl as unknown as typeof fetch,
      ),
    ).resolves.toEqual({ carrier: "osenexpress", price: 400, deliveryType: "desk" });
  });

  it("rejects unknown carriers and stores without a saved connection", async () => {
    await expect(
      quoteCarrierDelivery(makeAdmin(), STORE, "yalidine", {
        wilaya: "Alger",
        deliveryType: "home",
      }),
    ).rejects.toThrow(CARRIER_MESSAGES.invalidInput);
    await expect(
      quoteCarrierDelivery(makeAdmin({ connection: null }), STORE, "zrexpress", {
        wilaya: "Alger",
        deliveryType: "home",
      }),
    ).rejects.toThrow(CARRIER_MESSAGES.noCredentials);
  });
});
