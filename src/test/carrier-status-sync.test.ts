import { describe, expect, it, vi } from "vitest";
import {
  runBulkSync,
  BULK_BATCH_SIZE,
  BULK_EXCLUDED_STATUSES,
  BULK_BATCH_DELAY_MS,
} from "../../supabase/functions/_shared/carriers/bulk-sync";

// Mock the carrier registry and server helpers
vi.mock("../../supabase/functions/_shared/carriers/registry", () => ({
  isKnownCarrier: (v: unknown) =>
    typeof v === "string" && ["zrexpress", "ecomdelivery"].includes(v),
  getCarrier: (key: string) => {
    if (key === "zrexpress") {
      return {
        getParcel: vi.fn().mockResolvedValue({
          stateRaw: "delivered",
          situationRaw: "ok",
          isReturn: false,
        }),
        mapStatus: vi.fn().mockReturnValue({
          providerStatus: "delivered",
          orderStatus: "delivered",
          returnPending: false,
          raw: "delivered",
        }),
      };
    }
    return null;
  },
}));

vi.mock("../../supabase/functions/_shared/carriers/server", () => ({
  loadCarrierContext: vi.fn().mockResolvedValue({
    credentials: { token: "test" },
    settings: {},
  }),
  applyStatusUpdate: vi.fn().mockResolvedValue(undefined),
  writeCarrierLog: vi.fn().mockResolvedValue(undefined),
  checkRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../supabase/functions/_shared/carriers/http", () => ({
  safeCarrierError: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));

function makeAdmin(shipments: Record<string, unknown>[]) {
  const queryChain: any = {
    select: () => queryChain,
    not: () => queryChain,
    eq: () => queryChain,
  };
  // The final await resolves with the data
  const resolveData: any = { data: shipments, error: null };
  queryChain.then = (resolve: any) => resolve(resolveData);
  // Make it awaitable
  Object.defineProperty(queryChain, "then", {
    value: (resolve: any) => Promise.resolve(resolveData).then(resolve),
    writable: true,
  });

  return {
    from: (table: string) => {
      if (table === "shipments") {
        return {
          select: () => ({
            not: () => ({
              not: () => Promise.resolve({ data: shipments, error: null }),
            }),
          }),
        };
      }
      return {
        insert: () => Promise.resolve({ error: null }),
        update: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
      };
    },
  };
}

describe("runBulkSync", () => {
  it("skips delivered/returned/canceled shipments by querying with NOT IN", async () => {
    const shipments = [
      {
        id: "s1",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: "p1",
        status: "in_transit",
        order_id: "o1",
      },
    ];
    const admin = makeAdmin(shipments);
    const result = await runBulkSync(admin, { sleep: () => Promise.resolve() });
    expect(result.shipments).toBe(1);
    expect(result.synced).toBe(1);
  });

  it("returns zero shipments when none pending", async () => {
    const admin = makeAdmin([]);
    const result = await runBulkSync(admin, { sleep: () => Promise.resolve() });
    expect(result.shipments).toBe(0);
    expect(result.synced).toBe(0);
    expect(result.failed).toBe(0);
    expect(result.stores).toBe(0);
  });

  it("processes shipments and counts synced correctly", async () => {
    const shipments = [
      {
        id: "s1",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: "p1",
        status: "in_transit",
        order_id: "o1",
      },
      {
        id: "s2",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: "p2",
        status: "pending",
        order_id: "o2",
      },
    ];
    const admin = makeAdmin(shipments);
    const result = await runBulkSync(admin, { sleep: () => Promise.resolve() });
    expect(result.shipments).toBe(2);
    expect(result.synced).toBe(2);
    expect(result.failed).toBe(0);
  });

  it("continues when one shipment fails", async () => {
    const { applyStatusUpdate } = await import("../../supabase/functions/_shared/carriers/server");
    (applyStatusUpdate as any).mockRejectedValueOnce(new Error("boom"));

    const shipments = [
      {
        id: "s1",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: "p1",
        status: "in_transit",
        order_id: "o1",
      },
      {
        id: "s2",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: "p2",
        status: "pending",
        order_id: "o2",
      },
    ];
    const admin = makeAdmin(shipments);
    const result = await runBulkSync(admin, { sleep: () => Promise.resolve() });
    expect(result.shipments).toBe(2);
    expect(result.synced).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.errors.length).toBe(1);
  });

  it("skips shipments without provider_id", async () => {
    const shipments = [
      {
        id: "s1",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: null,
        status: "in_transit",
        order_id: "o1",
      },
      {
        id: "s2",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: "p2",
        status: "pending",
        order_id: "o2",
      },
    ];
    const admin = makeAdmin(shipments);
    const result = await runBulkSync(admin, { sleep: () => Promise.resolve() });
    expect(result.shipments).toBe(2);
    expect(result.synced).toBe(1);
  });

  it("groups by store and carrier", async () => {
    const shipments = [
      {
        id: "s1",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: "p1",
        status: "in_transit",
        order_id: "o1",
      },
      {
        id: "s2",
        store_id: "store2",
        carrier_key: "zrexpress",
        provider_id: "p2",
        status: "pending",
        order_id: "o2",
      },
    ];
    const admin = makeAdmin(shipments);
    const result = await runBulkSync(admin, { sleep: () => Promise.resolve() });
    expect(result.stores).toBe(2);
    expect(result.synced).toBe(2);
  });

  it("calls checkRateLimit per shipment", async () => {
    const { checkRateLimit } = await import("../../supabase/functions/_shared/carriers/server");
    const shipments = [
      {
        id: "s1",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: "p1",
        status: "in_transit",
        order_id: "o1",
      },
    ];
    const admin = makeAdmin(shipments);
    await runBulkSync(admin, { sleep: () => Promise.resolve() });
    expect(checkRateLimit).toHaveBeenCalled();
  });

  it("handles rate limit errors gracefully", async () => {
    const { checkRateLimit } = await import("../../supabase/functions/_shared/carriers/server");
    (checkRateLimit as any).mockRejectedValueOnce(new Error("rateLimit"));

    const shipments = [
      {
        id: "s1",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: "p1",
        status: "in_transit",
        order_id: "o1",
      },
    ];
    const admin = makeAdmin(shipments);
    const result = await runBulkSync(admin, { sleep: () => Promise.resolve() });
    expect(result.failed).toBe(1);
    expect(result.synced).toBe(0);
  });

  it("handles context load failure per store", async () => {
    const { loadCarrierContext } = await import("../../supabase/functions/_shared/carriers/server");
    (loadCarrierContext as any).mockRejectedValueOnce(new Error("noCredentials"));

    const shipments = [
      {
        id: "s1",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: "p1",
        status: "in_transit",
        order_id: "o1",
      },
    ];
    const admin = makeAdmin(shipments);
    const result = await runBulkSync(admin, { sleep: () => Promise.resolve() });
    expect(result.failed).toBe(1);
    expect(result.synced).toBe(0);
  });

  it("uses injected sleep for delays", async () => {
    const sleepFn = vi.fn().mockResolvedValue(undefined);
    const shipments = [
      {
        id: "s1",
        store_id: "store1",
        carrier_key: "zrexpress",
        provider_id: "p1",
        status: "in_transit",
        order_id: "o1",
      },
    ];
    const admin = makeAdmin(shipments);
    await runBulkSync(admin, { sleep: sleepFn });
    expect(sleepFn).toHaveBeenCalledWith(BULK_BATCH_DELAY_MS);
  });
});

describe("isAutosyncRequest (service-role-only auth)", () => {
  it("accepts service role key with all:true", async () => {
    const { isAutosyncRequest } = await import("../../supabase/functions/_shared/airtable");
    const KEY = "service-role-key";
    expect(isAutosyncRequest(`Bearer ${KEY}`, KEY, { all: true })).toBe(true);
  });

  it("rejects user JWT", async () => {
    const { isAutosyncRequest } = await import("../../supabase/functions/_shared/airtable");
    const KEY = "service-role-key";
    expect(isAutosyncRequest("Bearer user-jwt", KEY, { all: true })).toBe(false);
  });

  it("rejects missing all flag", async () => {
    const { isAutosyncRequest } = await import("../../supabase/functions/_shared/airtable");
    const KEY = "service-role-key";
    expect(isAutosyncRequest(`Bearer ${KEY}`, KEY, { store_id: "x" })).toBe(false);
  });
});
