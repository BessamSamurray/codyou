import { describe, expect, it, vi } from "vitest";
import {
  createDzshipAdapter,
  ecomdeliveryAdapter,
  osenexpressAdapter,
  terminaldeliveryAdapter,
  zimouAdapter,
} from "../../supabase/functions/_shared/carriers/dzship";
import { KNOWN_CARRIERS, getCarrier } from "../../supabase/functions/_shared/carriers/registry";
import { CARRIER_MESSAGES } from "../../supabase/functions/_shared/carriers/messages";

describe("airtable save diagnostics", () => {
  it("has a dedicated save-failure message that does not mention ZR Express", () => {
    expect(CARRIER_MESSAGES.airtableSaveFailed).toBeTruthy();
    expect(CARRIER_MESSAGES.airtableSaveFailed).not.toContain("ZR Express");
    expect(CARRIER_MESSAGES.airtableSaveFailed).toContain("Airtable");
  });
});
import type { CarrierRequestContext } from "../../supabase/functions/_shared/carriers/types";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function ctxWith(
  fetchImpl: typeof fetch,
  credentials: Record<string, string>,
): CarrierRequestContext {
  return { credentials, fetchImpl };
}

const baseInput = {
  orderId: "11111111-1111-4111-8111-111111111111",
  orderNumber: "ORD-9",
  customerName: "Sara Benali",
  phone: "0661234567",
  wilaya: "31 - Oran",
  commune: "Oran",
  address: "Cite des Jardins",
  deliveryType: "home" as const,
  amount: 3904,
  items: [{ name: "Robe", quantity: 2, price: 1952 }],
  cityTerritoryId: "31",
  districtTerritoryId: "31:Oran",
};

describe("dzship registry", () => {
  it("registers all four couriers with credential fields", () => {
    expect(KNOWN_CARRIERS).toContain("ecomdelivery");
    expect(KNOWN_CARRIERS).toContain("osenexpress");
    expect(KNOWN_CARRIERS).toContain("terminaldelivery");
    expect(KNOWN_CARRIERS).toContain("zimou");
    expect(getCarrier("zimou")?.displayName).toBe("Zimou Express");
    expect(ecomdeliveryAdapter.credentialFields).toEqual(["apiKey", "apiToken"]);
    expect(osenexpressAdapter.credentialFields).toEqual(["token"]);
  });
});

describe("dzship adapter", () => {
  it("testConnection posts rates with courier credentials", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ ok: true }));
    const adapter = createDzshipAdapter({
      key: "zimou",
      displayName: "Zimou Express",
      courier: "zimou",
      credentialFields: ["token"],
    });
    const result = await adapter.testConnection(ctxWith(fetchImpl as any, { token: "tok" }));
    expect(result.ok).toBe(true);
    const [url, init] = (fetchImpl as any).mock.calls[0];
    expect(String(url)).toContain("/v1/rates");
    expect(JSON.parse((init as RequestInit).body as string)).toMatchObject({
      courier: "zimou",
      credentials: { token: "tok" },
    });
  });

  it("testConnection reports failure on courier refusal (424)", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ error: { code: "COURIER_ERROR", message: "bad token" } }, 424),
    );
    const result = await zimouAdapter.testConnection(ctxWith(fetchImpl as any, { token: "bad" }));
    expect(result.ok).toBe(false);
  });

  it("createParcel rounds Osen COD to multiples of 10", async () => {
    let body: any;
    const fetchImpl = vi.fn(async (_url: any, init: any) => {
      body = JSON.parse(init.body as string);
      return jsonResponse({ trackingNumber: "OSEN-1", status: "created" });
    });
    const created = await osenexpressAdapter.createParcel(
      ctxWith(fetchImpl as any, { token: "osn_x" }),
      baseInput,
    );
    expect(body.order.codAmount).toBe(3900);
    expect(body.courier).toBe("osenexpress");
    expect(created.trackingNumber).toBe("OSEN-1");
    expect(created.providerId).toBe("OSEN-1");
  });

  it("createParcel maps desk delivery to stopdesk with hub id", async () => {
    let body: any;
    const fetchImpl = vi.fn(async (_url: any, init: any) => {
      body = JSON.parse(init.body as string);
      return jsonResponse({ trackingNumber: "ZIM-1", status: "created" });
    });
    await zimouAdapter.createParcel(ctxWith(fetchImpl as any, { token: "t" }), {
      ...baseInput,
      deliveryType: "desk",
      hubId: "desk-7",
    });
    expect(body.order.deliveryType).toBe("stopdesk");
    expect(body.order.stopDeskId).toBe("desk-7");
  });

  it("Terminal: providerId is the track id, trackingNumber is the TD- slip number", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        trackingNumber: "822b9dd1-f01b-4ea8-a0df-1935b3ca9a7d",
        courierReference: "TD-1793056067134470",
        status: "created",
      }),
    );
    const created = await terminaldeliveryAdapter.createParcel(
      ctxWith(fetchImpl as any, { token: "tok" }),
      baseInput,
    );
    expect(created.providerId).toBe("822b9dd1-f01b-4ea8-a0df-1935b3ca9a7d");
    expect(created.trackingNumber).toBe("TD-1793056067134470");
  });

  it("generateLabel returns a PDF data URL", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ format: "pdf", data: "JVBERi0xLjQK" }));
    const url = await zimouAdapter.generateLabel(
      ctxWith(fetchImpl as any, { token: "t" }),
      "ZIM-1",
    );
    expect(url).toBe("data:application/pdf;base64,JVBERi0xLjQK");
  });

  it("listTerritories maps wilayas and communes", async () => {
    const fetchImpl = vi.fn(async (url: any) =>
      String(url).includes("/wilayas")
        ? jsonResponse([{ code: 31, nameFr: "Oran" }])
        : jsonResponse([{ wilayaCode: 31, nameFr: "Oran" }]),
    );
    const territories = await zimouAdapter.listTerritories(
      ctxWith(fetchImpl as any, { token: "t" }),
    );
    expect(territories).toContainEqual(
      expect.objectContaining({ id: "31", level: "wilaya", code: 31 }),
    );
    expect(territories).toContainEqual(
      expect.objectContaining({ id: "31:Oran", level: "commune", parentId: "31" }),
    );
  });

  it("listHubs returns [] when the courier has no desk list (422)", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ error: { code: "NOT_SUPPORTED", message: "no desks" } }, 422),
    );
    const hubs = await zimouAdapter.listHubs(ctxWith(fetchImpl as any, { token: "t" }), "31");
    expect(hubs).toEqual([]);
  });

  it("mapStatus passes canonical statuses through", () => {
    expect(zimouAdapter.mapStatus({ stateRaw: "delivered" })).toMatchObject({
      providerStatus: "delivered",
      orderStatus: "delivered",
    });
    expect(zimouAdapter.mapStatus({ stateRaw: "return_in_transit" })).toMatchObject({
      returnPending: true,
    });
    expect(zimouAdapter.mapStatus({})).toMatchObject({ providerStatus: "unknown" });
  });

  it("getParcel snapshots the canonical status", async () => {
    let body: any;
    const fetchImpl = vi.fn(async (_url: any, init: any) => {
      body = JSON.parse(init.body as string);
      return jsonResponse({ trackingNumber: "OSEN-1", status: "delivered" });
    });
    const parcel = await osenexpressAdapter.getParcel(
      ctxWith(fetchImpl as any, { token: "osn_x" }),
      "OSEN-1",
    );
    expect(body.trackingNumber).toBe("OSEN-1");
    expect(parcel.stateRaw).toBe("delivered");
    expect(parcel.isReturn).toBe(false);
  });

  describe("quoteDelivery", () => {
    it("posts /v1/rates with the wilaya code, commune, stop desk type and fromWilaya", async () => {
      let body: any;
      const fetchImpl = vi.fn(async (_url: any, init: any) => {
        body = JSON.parse(init.body as string);
        return jsonResponse({
          deliveryFee: 450,
          total: 450,
          currency: "DZD",
          deliveryType: "stopdesk",
        });
      });
      const quote = await zimouAdapter.quoteDelivery?.(
        {
          credentials: { token: "tok" },
          settings: { fromWilaya: 16 },
          fetchImpl: fetchImpl as any,
        },
        { wilaya: "31 - Oran", commune: "Oran", deliveryType: "desk" },
      );
      expect(quote).toEqual({ price: 450, deliveryType: "desk" });
      expect(body).toMatchObject({
        courier: "zimou",
        credentials: { token: "tok" },
        query: { toWilaya: 31, toCommune: "Oran", deliveryType: "stopdesk", fromWilaya: 16 },
      });
    });

    it("maps home delivery and omits optional query fields", async () => {
      let body: any;
      const fetchImpl = vi.fn(async (_url: any, init: any) => {
        body = JSON.parse(init.body as string);
        return jsonResponse({ deliveryFee: 600 });
      });
      const quote = await ecomdeliveryAdapter.quoteDelivery?.(
        ctxWith(fetchImpl as any, { apiKey: "k", apiToken: "t" }),
        { wilaya: "Alger", deliveryType: "home" },
      );
      expect(quote).toEqual({ price: 600, deliveryType: "home" });
      expect(body.query).toEqual({ toWilaya: 16, deliveryType: "home" });
    });

    it("rejects unknown wilayas and responses without a usable deliveryFee", async () => {
      const fetchImpl = vi.fn(async () => jsonResponse({ deliveryFee: 500 }));
      await expect(
        zimouAdapter.quoteDelivery?.(ctxWith(fetchImpl as any, { token: "t" }), {
          wilaya: "Wilaya inconnue",
          deliveryType: "home",
        }),
      ).rejects.toThrow(CARRIER_MESSAGES.invalidInput);

      const noFee = vi.fn(async () => jsonResponse({ total: 0 }));
      await expect(
        zimouAdapter.quoteDelivery?.(ctxWith(noFee as any, { token: "t" }), {
          wilaya: "Oran",
          deliveryType: "home",
        }),
      ).rejects.toThrow(CARRIER_MESSAGES.rateNotFound);
    });
  });
});
