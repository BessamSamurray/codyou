/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from "vitest";
import {
  isFreshLabelUrl,
  labelUrlExpiresAt,
  resolveShipmentLabel,
} from "../../supabase/functions/_shared/carriers/label";
import { CARRIER_MESSAGES } from "../../supabase/functions/_shared/carriers/messages";

const STORE = "5c809fd6-dfca-4f72-a88a-10dd333339de";
const SHIPMENT = "11111111-1111-4111-8111-111111111111";
const TENANT = "22222222-2222-4222-8222-222222222222";
const NOW = Date.parse("2026-12-27T17:00:00Z");

function sasUrl(expiresAt: string): string {
  const se = new Date(expiresAt).toISOString().replace(/\.\d{3}Z$/, "Z");
  return `https://files.zrexpress.app/pre-upload/t/bordereau_18-TRACK-ZR_ABC.html?sv=2024&sr=b&sp=r&se=${encodeURIComponent(se)}&sig=sig`;
}

describe("label URL freshness", () => {
  it("treats data URLs and plain URLs without expiry as permanent", () => {
    expect(labelUrlExpiresAt("data:application/pdf;base64,AAAA")).toBeNull();
    expect(isFreshLabelUrl("data:application/pdf;base64,AAAA", NOW)).toBe(true);
    expect(labelUrlExpiresAt("https://cdn.example.test/label.pdf")).toBeNull();
    expect(isFreshLabelUrl("https://cdn.example.test/label.pdf", NOW)).toBe(true);
  });

  it("reads the SAS expiry and expires links near or past their deadline", () => {
    const url = sasUrl("2026-12-27T18:53:00Z");
    expect(labelUrlExpiresAt(url)).toBe(Date.parse("2026-12-27T18:53:00Z"));
    expect(isFreshLabelUrl(url, NOW)).toBe(true);
    expect(isFreshLabelUrl(url, Date.parse("2026-12-27T18:50:00Z"))).toBe(true);
    // Inside the 2 minute safety margin.
    expect(isFreshLabelUrl(url, Date.parse("2026-12-27T18:52:00Z"))).toBe(false);
    expect(isFreshLabelUrl(url, Date.parse("2026-12-27T19:30:00Z"))).toBe(false);
  });

  it("treats missing or malformed values as expired", () => {
    expect(isFreshLabelUrl("", NOW)).toBe(false);
    expect(isFreshLabelUrl(null, NOW)).toBe(false);
    expect(isFreshLabelUrl("not a url", NOW)).toBe(false);
    expect(isFreshLabelUrl("https://files.zrexpress.app/x.html?se=not-a-date&sig=x", NOW)).toBe(
      false,
    );
  });
});

describe("resolveShipmentLabel", () => {
  function makeAdmin(opts: { storedUpdates?: Array<Record<string, unknown>> } = {}) {
    const logs: Array<Record<string, unknown>> = [];
    const updates = opts.storedUpdates ?? [];
    const admin = {
      from: (table: string) => {
        if (table === "carrier_logs") {
          const query: any = {
            insert: (row: Record<string, unknown>) => {
              logs.push(row);
              return Promise.resolve({ error: null });
            },
            select: () => query,
            eq: () => query,
            gte: () => Promise.resolve({ count: 0, error: null }),
          };
          return query;
        }
        if (table === "carrier_connections") {
          const query: any = {
            select: () => query,
            eq: () => query,
            maybeSingle: () =>
              Promise.resolve({ data: { id: "conn-1", settings: {} }, error: null }),
          };
          return query;
        }
        if (table === "carrier_credentials") {
          const query: any = {
            select: () => query,
            eq: () => query,
            maybeSingle: () =>
              Promise.resolve({
                data: { credentials: { apiKey: "test-key", tenantId: TENANT } },
                error: null,
              }),
          };
          return query;
        }
        if (table === "shipments") {
          const query: any = {
            update: (patch: Record<string, unknown>) => {
              const chain: any = {
                eq: () => chain,
                then: (resolve: (value: unknown) => void) => {
                  updates.push(patch);
                  resolve({ error: null });
                },
              };
              return chain;
            },
          };
          return query;
        }
        throw new Error(`unexpected table ${table}`);
      },
    };
    return { admin, logs, updates };
  }

  it("returns a still-valid stored label without calling the carrier", async () => {
    const freshUrl = sasUrl("2026-12-27T18:30:00Z");
    const { admin, logs } = makeAdmin();
    const result = await resolveShipmentLabel({
      admin,
      storeId: STORE,
      shipment: {
        id: SHIPMENT,
        carrier_key: "zrexpress",
        tracking_number: "18-TRACK-ZR",
        label_url: freshUrl,
      },
      now: () => NOW,
    });
    expect(result).toEqual({ labelUrl: freshUrl, refreshed: false });
    expect(logs).toEqual([]);
  });

  it("regenerates an expired ZR Express label and stores the new URL", async () => {
    const expiredUrl = sasUrl("2026-12-27T16:46:32Z");
    const refreshedUrl = sasUrl("2026-12-27T18:53:00Z");
    const { admin, logs, updates } = makeAdmin();
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            parcelLabelFiles: [{ trackingNumber: "18-TRACK-ZR", fileUrl: refreshedUrl }],
            failedTrackingNumbers: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );
    const result = await resolveShipmentLabel({
      admin,
      storeId: STORE,
      shipment: {
        id: SHIPMENT,
        order_id: "order-1",
        carrier_key: "zrexpress",
        tracking_number: "18-TRACK-ZR",
        label_url: expiredUrl,
      },
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => NOW,
    });

    expect(result).toEqual({ labelUrl: refreshedUrl, refreshed: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(calledUrl).toBe("https://api.zrexpress.app/api/v1/parcels/labels/individual");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ trackingNumbers: ["18-TRACK-ZR"] });
    expect(updates).toEqual([{ label_url: refreshedUrl }]);
    expect(logs).toEqual([
      expect.objectContaining({ action: "label", status: "ok", order_id: "order-1" }),
    ]);
  });

  it("generates a label for an integrated shipment that never had one", async () => {
    const refreshedUrl = sasUrl("2026-12-27T18:53:00Z");
    const { admin } = makeAdmin();
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            parcelLabelFiles: [{ trackingNumber: "18-TRACK-ZR", fileUrl: refreshedUrl }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );
    const result = await resolveShipmentLabel({
      admin,
      storeId: STORE,
      shipment: {
        id: SHIPMENT,
        carrier_key: "zrexpress",
        tracking_number: "18-TRACK-ZR",
        label_url: null,
      },
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => NOW,
    });
    expect(result).toEqual({ labelUrl: refreshedUrl, refreshed: true });
  });

  it("logs and throws when the carrier cannot generate the label", async () => {
    const { admin, logs, updates } = makeAdmin();
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            parcelLabelFiles: [],
            failedTrackingNumbers: ["18-TRACK-ZR"],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );
    await expect(
      resolveShipmentLabel({
        admin,
        storeId: STORE,
        shipment: {
          id: SHIPMENT,
          carrier_key: "zrexpress",
          tracking_number: "18-TRACK-ZR",
          label_url: sasUrl("2026-12-27T16:46:32Z"),
        },
        fetchImpl: fetchImpl as unknown as typeof fetch,
        now: () => NOW,
      }),
    ).rejects.toThrow(CARRIER_MESSAGES.labelFailed);
    expect(updates).toEqual([]);
    expect(logs).toEqual([expect.objectContaining({ action: "label", status: "error" })]);
  });

  it("rejects integrated shipments without a tracking number", async () => {
    const { admin } = makeAdmin();
    await expect(
      resolveShipmentLabel({
        admin,
        storeId: STORE,
        shipment: {
          id: SHIPMENT,
          carrier_key: "zrexpress",
          tracking_number: null,
          label_url: sasUrl("2026-12-27T16:46:32Z"),
        },
        now: () => NOW,
      }),
    ).rejects.toThrow(CARRIER_MESSAGES.trackingMissing);
  });

  it("keeps the stored label of manual, non-integrated shipments", async () => {
    const { admin } = makeAdmin();
    const stored = "https://example.test/manual-label.pdf";
    const kept = await resolveShipmentLabel({
      admin,
      storeId: STORE,
      shipment: { id: SHIPMENT, carrier_key: null, label_url: stored },
      now: () => NOW,
    });
    expect(kept).toEqual({ labelUrl: stored, refreshed: false });
    await expect(
      resolveShipmentLabel({
        admin,
        storeId: STORE,
        shipment: { id: SHIPMENT, carrier_key: null, label_url: null },
        now: () => NOW,
      }),
    ).rejects.toThrow(CARRIER_MESSAGES.labelFailed);
  });
});
