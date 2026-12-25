import { describe, expect, it, vi } from "vitest";
import { hmacSha256Base64 } from "../../supabase/functions/_shared/helpers";
import { CarrierHttpError } from "../../supabase/functions/_shared/carriers/http";
import {
  zrexpressAdapter,
  resolveTerritories,
} from "../../supabase/functions/_shared/carriers/zrexpress";
import { CARRIER_MESSAGES } from "../../supabase/functions/_shared/carriers/messages";
import type {
  CarrierRequestContext,
  CarrierTerritory,
} from "../../supabase/functions/_shared/carriers/types";

const UUID = "5c809fd6-dfca-4f72-a88a-10dd333339de";
const PARCEL_ID = "11111111-1111-4111-8111-111111111111";

function ctx(overrides: Partial<CarrierRequestContext> = {}): CarrierRequestContext {
  return {
    credentials: { apiKey: "test-api-key", tenantId: UUID },
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("ZR Express adapter", () => {
  it("sends documented auth headers and rejects an invalid tenant UUID", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ items: [], hasNext: false }));
    await expect(
      zrexpressAdapter.testConnection(ctx({ fetchImpl: fetchImpl as unknown as typeof fetch })),
    ).resolves.toEqual({ ok: true, message: "تم الاتصال بنجاح." });

    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const sentHeaders = init.headers as Record<string, string>;
    expect(sentHeaders["X-Tenant"]).toBe(UUID);
    expect(sentHeaders["X-Api-Key"]).toBe("test-api-key");
    expect(sentHeaders["Authorization"]).toBe("Bearer test-api-key");

    await expect(
      zrexpressAdapter.testConnection(
        ctx({ credentials: { apiKey: "k", tenantId: "not-a-uuid" } }),
      ),
    ).resolves.toEqual({ ok: false, message: CARRIER_MESSAGES.invalidTenant });
  });

  it("maps auth failures to the Arabic support message", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ title: "Unauthorized" }, 401));
    const result = await zrexpressAdapter.testConnection({
      ...ctx(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result.ok).toBe(false);
    expect(result.message).toContain("دعم ZR Express");
  });

  it("retries once on 5xx", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ title: "ServerError" }, 500))
      .mockResolvedValueOnce(jsonResponse({ items: [], hasNext: false }));
    const territories = await zrexpressAdapter.listTerritories({
      ...ctx(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(territories).toEqual([]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("creates a parcel in the documented ready state and fetches its tracking number", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      if (url.includes("/workflows/search")) {
        return jsonResponse({
          items: [{ isDefault: true, states: [{ id: "ready-state-id", name: "pret_a_expedier" }] }],
        });
      }
      if (url.endsWith("/parcels") && init.method === "POST") {
        return jsonResponse({ id: PARCEL_ID }, 201);
      }
      if (url.includes(`/parcels/${PARCEL_ID}`)) {
        return jsonResponse({
          id: PARCEL_ID,
          trackingNumber: "ZR-ALG-2501-000123",
          state: { id: "s1", name: "pret_a_expedier" },
        });
      }
      return jsonResponse({});
    });

    const created = await zrexpressAdapter.createParcel(
      {
        ...ctx(),
        fetchImpl: fetchImpl as unknown as typeof fetch,
      },
      {
        orderId: "22222222-2222-4222-8222-222222222222",
        customerName: "Mohamed Amine",
        phone: "+213550050505",
        wilaya: "Alger",
        deliveryType: "home",
        amount: 5000,
        items: [
          { name: "Chocolat | au lait", quantity: 2, price: 1000 },
          { name: "Café".repeat(40), quantity: 1, price: 1000 },
        ],
        cityTerritoryId: "53c9e062-9c4e-4c77-8b71-55eabf887f83",
        districtTerritoryId: "8d0b6cd9-7712-47d2-9ea4-460246494c32",
      },
    );

    expect(created.trackingNumber).toBe("ZR-ALG-2501-000123");
    expect(created.providerId).toBe(PARCEL_ID);

    const createCall = calls.find(
      (call) => call.url.endsWith("/parcels") && call.init.method === "POST",
    );
    const body = JSON.parse(String(createCall?.init.body)) as Record<string, any>;
    expect(body["stateId"]).toBe("ready-state-id");
    expect(body["customer"].phone.number1).toBe("+213550050505");
    expect(body["orderedProducts"][0].productName).toBe("Chocolat - au lait");
    expect(body["orderedProducts"][0].stockType).toBe("none");
    expect(body["description"].length).toBeLessThanOrEqual(100);
    expect(body["description"]).not.toContain("|");
    expect(body["externalId"]).toBe("22222222-2222-4222-8222-222222222222");
    expect(calls.some((call) => call.url.includes(`/parcels/${PARCEL_ID}`))).toBe(true);
  });

  it("resolves wilaya and commune territory ids and offers choices on no match", () => {
    const territories: CarrierTerritory[] = [
      {
        id: "wilaya-alger",
        code: 16,
        name: "Alger",
        level: "wilaya",
        parentId: null,
        hasHomeDelivery: true,
        hasPickupPoint: false,
      },
      {
        id: "commune-bab",
        code: 1,
        name: "Bab Ezzouar",
        level: "commune",
        parentId: "wilaya-alger",
        hasHomeDelivery: true,
        hasPickupPoint: false,
      },
    ];
    expect(resolveTerritories(territories, "DZ-16", "Bab Ezzouar")).toMatchObject({
      resolved: true,
      cityTerritoryId: "wilaya-alger",
      districtTerritoryId: "commune-bab",
    });
    const missing = resolveTerritories(territories, "Alger", "Commune inconnue");
    expect(missing.resolved).toBe(false);
    expect(missing.reason).toBe("commune");
    expect(missing.cityTerritoryId).toBe("wilaya-alger");
    expect(missing.choices.length).toBeGreaterThan(0);
    expect(resolveTerritories(territories, "Alger", "")).toMatchObject({
      resolved: false,
      cityTerritoryId: "wilaya-alger",
    });
  });

  describe("quoteDelivery", () => {
    const territories = [
      {
        id: "wilaya-alger",
        code: 16,
        name: "Alger",
        level: "wilaya",
        parentId: null,
        delivery: { hasHomeDelivery: true, hasPickupPoint: true },
      },
      {
        id: "commune-bab",
        code: 1,
        name: "Bab Ezzouar",
        level: "commune",
        parentId: "wilaya-alger",
        delivery: { hasHomeDelivery: true, hasPickupPoint: true },
      },
    ];

    function rateFetch(rates: Record<string, unknown>) {
      const calls: Array<{ url: string; init: RequestInit }> = [];
      const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        if (url.includes("/territories/search")) {
          return jsonResponse({ items: territories, hasNext: false });
        }
        const match = /\/delivery-pricing\/rates\/([^/?]+)/.exec(url);
        const rate = match ? rates[match[1] ?? ""] : undefined;
        if (rate) return jsonResponse(rate);
        return jsonResponse({ title: "Not Found" }, 404);
      });
      return { calls, fetchImpl: fetchImpl as unknown as typeof fetch };
    }

    it("quotes the commune rate and maps home and stop desk delivery types", async () => {
      const { calls, fetchImpl } = rateFetch({
        "commune-bab": {
          toTerritoryId: "commune-bab",
          toTerritoryName: "Bab Ezzouar",
          toTerritoryLevel: "commune",
          deliveryPrices: [
            { deliveryType: "home", price: 500 },
            { deliveryType: "pickup-point", price: 350 },
            { deliveryType: "return", price: 200 },
          ],
        },
      });

      await expect(
        zrexpressAdapter.quoteDelivery?.(ctx({ fetchImpl }), {
          wilaya: "16 - Alger",
          commune: "Bab Ezzouar",
          deliveryType: "home",
        }),
      ).resolves.toEqual({
        price: 500,
        deliveryType: "home",
        territoryName: "Bab Ezzouar",
        territoryLevel: "commune",
      });

      await expect(
        zrexpressAdapter.quoteDelivery?.(ctx({ fetchImpl }), {
          wilaya: "Alger",
          commune: "Bab Ezzouar",
          deliveryType: "desk",
        }),
      ).resolves.toMatchObject({ price: 350, deliveryType: "desk" });

      const rateCall = calls.find((call) => call.url.includes("/delivery-pricing/rates/"));
      const sentHeaders = rateCall?.init.headers as Record<string, string>;
      expect(rateCall?.init.method).toBe("GET");
      expect(sentHeaders["X-Tenant"]).toBe(UUID);
      expect(sentHeaders["X-Api-Key"]).toBe("test-api-key");
    });

    it("falls back to the wilaya rate when the commune has no rate", async () => {
      const { calls, fetchImpl } = rateFetch({
        "wilaya-alger": {
          toTerritoryId: "wilaya-alger",
          toTerritoryName: "Alger",
          toTerritoryLevel: "wilaya",
          deliveryPrices: [
            { deliveryType: "home", price: 700 },
            { deliveryType: "pickup-point", price: 450 },
          ],
        },
      });

      await expect(
        zrexpressAdapter.quoteDelivery?.(ctx({ fetchImpl }), {
          wilaya: "Alger",
          commune: "Bab Ezzouar",
          deliveryType: "desk",
        }),
      ).resolves.toEqual({
        price: 450,
        deliveryType: "desk",
        territoryName: "Alger",
        territoryLevel: "wilaya",
      });
      expect(calls.some((call) => call.url.includes("/rates/commune-bab"))).toBe(true);
      expect(calls.some((call) => call.url.includes("/rates/wilaya-alger"))).toBe(true);
    });

    it("quotes the wilaya rate directly when no commune is given", async () => {
      const { calls, fetchImpl } = rateFetch({
        "wilaya-alger": {
          toTerritoryId: "wilaya-alger",
          toTerritoryName: "Alger",
          toTerritoryLevel: "wilaya",
          deliveryPrices: [{ deliveryType: "home", price: 700 }],
        },
      });

      await expect(
        zrexpressAdapter.quoteDelivery?.(ctx({ fetchImpl }), {
          wilaya: "Alger",
          deliveryType: "home",
        }),
      ).resolves.toMatchObject({ price: 700, deliveryType: "home" });
      expect(calls.some((call) => call.url.includes("/rates/commune-bab"))).toBe(false);
    });

    it("fails with rateNotFound when no territory has a price for the delivery type", async () => {
      const { fetchImpl } = rateFetch({
        "wilaya-alger": {
          toTerritoryId: "wilaya-alger",
          toTerritoryName: "Alger",
          toTerritoryLevel: "wilaya",
          deliveryPrices: [{ deliveryType: "home", price: 700 }],
        },
      });

      const error = await zrexpressAdapter
        .quoteDelivery?.(ctx({ fetchImpl }), {
          wilaya: "Alger",
          commune: "Bab Ezzouar",
          deliveryType: "desk",
        })
        .catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(CarrierHttpError);
      expect((error as CarrierHttpError).messageKey).toBe("rateNotFound");
    });

    it("fails with territoryMissing for an unknown wilaya", async () => {
      const { fetchImpl } = rateFetch({});
      const error = await zrexpressAdapter
        .quoteDelivery?.(ctx({ fetchImpl }), {
          wilaya: "Wilaya inconnue",
          deliveryType: "home",
        })
        .catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(CarrierHttpError);
      expect((error as CarrierHttpError).messageKey).toBe("territoryMissing");
    });
  });

  it("maps only documented states and keeps unknown values with the raw value", () => {
    expect(zrexpressAdapter.mapStatus({ stateRaw: "livre" })).toMatchObject({
      orderStatus: "delivered",
      providerStatus: "delivered",
    });
    expect(zrexpressAdapter.mapStatus({ stateRaw: "etat_personnalise" })).toMatchObject({
      providerStatus: "unknown",
      raw: "etat_personnalise",
    });
    expect(
      zrexpressAdapter.mapStatus({ eventType: "parcel.isReturn.updated", isReturn: true }),
    ).toMatchObject({ returnPending: true, orderStatus: null });
    expect(
      zrexpressAdapter.mapStatus({ eventType: "parcel.isReturn.updated", isReturn: false }),
    ).toMatchObject({ returnPending: false, providerStatus: "unknown" });
  });

  it("verifies Svix-style signatures with the documented algorithm", async () => {
    const secret = "whsec_test-secret";
    const body = '{"eventType":"parcel.state.updated","data":{"id":"x"}}';
    const id = "msg_123";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = await hmacSha256Base64("test-secret", `${id}.${timestamp}.${body}`);
    const headers = {
      "svix-id": id,
      "svix-timestamp": timestamp,
      "svix-signature": `v1,${signature}`,
    };
    const verified = await zrexpressAdapter.verifyWebhook(
      ctx({ credentials: { apiKey: "k", tenantId: UUID, webhookSecret: secret } }),
      headers,
      body,
    );
    expect(verified).toBe(true);
    expect(
      await zrexpressAdapter.verifyWebhook(
        ctx({ credentials: { apiKey: "k", tenantId: UUID, webhookSecret: secret } }),
        { ...headers, "svix-signature": "v1,YWJj" },
        body,
      ),
    ).toBe(false);
  });
});
