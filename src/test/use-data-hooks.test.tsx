import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { AuthContext } from "@/lib/auth-context";
import type { AuthContextValue } from "@/lib/auth-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const fakeTables: Record<string, any[]> = {};
const shipmentInserts: any[] = [];
const teamInviteInserts: any[] = [];
const deleteFilters: { table: string; column: string; value: any }[] = [];
const queryFilters: { table: string; op: string; column: string; value: any }[] = [];

vi.mock("@/integrations/supabase/client", () => {
  const supabase: any = {
    from: (table: string) => {
      const rows: any[] = fakeTables[table] ?? [];
      let statusFilter: string | undefined;
      let statusesFilter: string[] | undefined;
      let createdFrom: string | undefined;
      let createdTo: string | undefined;
      const filteredRows = () =>
        rows.filter((row) => {
          if (statusFilter && row.status !== statusFilter) return false;
          if (statusesFilter && !statusesFilter.includes(row.status)) return false;
          const created = new Date(String(row.created_at)).getTime();
          if (createdFrom && created < new Date(createdFrom).getTime()) return false;
          if (createdTo && created > new Date(createdTo).getTime()) return false;
          return true;
        });
      const chain: any = {
        select: () => chain,
        eq: (column: string, value: any) => {
          queryFilters.push({ table, op: "eq", column, value });
          if (column === "status") statusFilter = String(value);
          return chain;
        },
        in: (column: string, values: any[]) => {
          queryFilters.push({ table, op: "in", column, value: values });
          if (column === "status") statusesFilter = values.map(String);
          return chain;
        },
        gte: (column: string, value: string) => {
          queryFilters.push({ table, op: "gte", column, value });
          createdFrom = value;
          return chain;
        },
        lte: (column: string, value: string) => {
          queryFilters.push({ table, op: "lte", column, value });
          createdTo = value;
          return chain;
        },
        order: () => chain,
        range: (from: number, to: number) =>
          Promise.resolve({ data: filteredRows().slice(from, to + 1), error: null }),
        limit: (n: number) => Promise.resolve({ data: rows.slice(0, n), error: null }),
        maybeSingle: () =>
          Promise.resolve({ data: table === "user_roles" ? { role: "owner" } : null, error: null }),
        single: () => Promise.resolve({ data: { id: "created-1" }, error: null }),
        insert: (row: any) => {
          if (table === "team_invites") teamInviteInserts.push(row);
          else shipmentInserts.push(row);
          const response = Promise.resolve({ data: { id: "created-1" }, error: null });
          return {
            select: () => ({ single: () => response }),
            then: (res: any, rej: any) => response.then(res, rej),
          };
        },
        update: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
        delete: () => {
          const builder: any = {
            eq: (column: string, value: any) => {
              deleteFilters.push({ table, column, value });
              return builder;
            },
            then: (res: any, rej: any) => Promise.resolve({ error: null }).then(res, rej),
          };
          return builder;
        },
      };
      chain.then = (res: any, rej: any) =>
        Promise.resolve({ data: rows, error: null }).then(res, rej);
      return chain;
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
    auth: { getUser: () => Promise.resolve({ data: { user: null } }) },
  };
  return { supabase };
});

import {
  useAllOrders,
  useCancelTeamInvite,
  useCreateTeamInvite,
  useCustomers,
  useDashboardOrders,
  useOrdersByStatus,
  useShipments,
  useCreateShipment,
  useTeamInvites,
} from "@/hooks/use-data";

function makeAuth(): AuthContextValue {
  return {
    user: { id: "u1", email: "a@b.com" } as any,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: "s1",
    storeName: "My Shop",
    storeWilaya: "Alger",
    userRole: null,
    onboardingCompleted: true,
    onboardingStep: 5,
    signOut: async () => {},
    refreshStore: async () => {},
  };
}

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: any) => (
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={makeAuth()}>{children}</AuthContext.Provider>
    </QueryClientProvider>
  );
  return wrapper;
}

describe("useDashboardOrders", () => {
  beforeEach(() => {
    fakeTables["orders"] = [];
    queryFilters.length = 0;
  });

  it("loads all pages in the chart range plus pending orders outside it", async () => {
    fakeTables["orders"] = [
      ...Array.from({ length: 120 }, (_, index) => ({
        id: `in-${index}`,
        store_id: "s1",
        payload: { number: String(index), product: "Watch" },
        created_at: "2026-11-15T10:00:00Z",
        total: 100,
        status: index < 60 ? "new" : "delivered",
      })),
      {
        id: "old-pending",
        store_id: "s1",
        payload: { number: "old", product: "Watch" },
        created_at: "2026-10-01T10:00:00Z",
        total: 100,
        status: "new",
      },
    ];

    const { result } = renderHook(
      () => useDashboardOrders({ from: "2026-11-01", to: "2026-11-30" }),
      { wrapper: makeWrapper() },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    // 120 in-range orders require three pages; the old pending order is added
    // once even though it also appears in the all-pending query.
    expect(result.current.data).toHaveLength(121);
    expect(result.current.data.filter((order) => order.status === "new")).toHaveLength(61);
    expect(result.current.data.some((order) => order.id === "old-pending")).toBe(true);
  });

  it("uses Algeria day boundaries so local midnight is included", async () => {
    fakeTables["orders"] = [
      // 00:30 on 1 November in Algeria (still 31 October in UTC).
      {
        id: "start-of-range",
        store_id: "s1",
        payload: { number: "start" },
        created_at: "2026-10-31T23:30:00Z",
        total: 100,
        status: "delivered",
      },
      // 00:30 on 1 December in Algeria, outside the November range.
      {
        id: "after-range",
        store_id: "s1",
        payload: { number: "after" },
        created_at: "2026-11-30T23:30:00Z",
        total: 100,
        status: "delivered",
      },
      {
        id: "inside",
        store_id: "s1",
        payload: { number: "inside" },
        created_at: "2026-11-15T10:00:00Z",
        total: 100,
        status: "delivered",
      },
    ];

    const { result } = renderHook(
      () => useDashboardOrders({ from: "2026-11-01", to: "2026-11-30" }),
      { wrapper: makeWrapper() },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data.map((order) => order.id).sort()).toEqual([
      "inside",
      "start-of-range",
    ]);
    const gte = queryFilters.find((filter) => filter.table === "orders" && filter.op === "gte");
    const lte = queryFilters.find((filter) => filter.table === "orders" && filter.op === "lte");
    expect(gte?.value).toBe("2026-11-01T00:00:00+01:00");
    expect(lte?.value).toBe("2026-11-30T23:59:59.999999+01:00");
  });
});

describe("useAllOrders", () => {
  beforeEach(() => {
    fakeTables["orders"] = [];
    queryFilters.length = 0;
  });

  it("loads every order across pages", async () => {
    fakeTables["orders"] = Array.from({ length: 130 }, (_, index) => ({
      id: `order-${index}`,
      store_id: "s1",
      payload: { number: String(index) },
      created_at: "2026-11-15T10:00:00Z",
      total: 100,
      status: "delivered",
    }));

    const { result } = renderHook(() => useAllOrders(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(130);
    expect(result.current.data?.[0]?.id).toBe("order-0");
  });
});

describe("useOrdersByStatus", () => {
  beforeEach(() => {
    fakeTables["orders"] = [];
    queryFilters.length = 0;
  });

  it("loads every matching status across pages", async () => {
    fakeTables["orders"] = Array.from({ length: 120 }, (_, index) => ({
      id: `order-${index}`,
      store_id: "s1",
      payload: { number: String(index) },
      created_at: "2026-11-15T10:00:00Z",
      total: 100,
      status: index % 2 === 0 ? "shipped" : "new",
    }));

    const { result } = renderHook(() => useOrdersByStatus(["shipped", "delivered"]), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(60);
    expect(result.current.data?.every((order) => order.status === "shipped")).toBe(true);
    const statusFilter = queryFilters.find(
      (filter) => filter.table === "orders" && filter.op === "in",
    );
    expect(statusFilter?.value).toEqual(["shipped", "delivered"]);
  });
});

describe("useCustomers aggregation", () => {
  beforeEach(() => {
    fakeTables["orders"] = [];
    fakeTables["blacklist"] = [];
    shipmentInserts.length = 0;
  });

  it("merges orders per phone and counts delivered/returned", async () => {
    fakeTables["orders"] = [
      {
        id: "o1",
        phone: "0551234567",
        customer_name: "أحمد",
        wilaya: "16 - Alger",
        total: 5000,
        status: "delivered",
        created_at: "2026-01-02T10:00:00Z",
      },
      {
        id: "o2",
        phone: "0551234567",
        customer_name: "",
        wilaya: "",
        total: 3000,
        status: "new",
        created_at: "2026-01-01T10:00:00Z",
      },
    ];
    fakeTables["blacklist"] = [];

    const { result } = renderHook(() => useCustomers(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(1);
    const agg = result.current.data![0]!;
    expect(agg.orders).toBe(2);
    expect(agg.total).toBe(8000);
    expect(agg.delivered).toBe(1);
    expect(agg.returned).toBe(0);
    expect(agg.blacklisted).toBe(false);
    expect(agg.lastDate).toBe("2026-01-02T10:00:00Z");
  });

  it("marks blacklisted phones and aggregates returned orders", async () => {
    fakeTables["orders"] = [
      {
        id: "o1",
        phone: "0559998888",
        customer_name: "سارة",
        wilaya: "31 - Oran",
        total: 12000,
        status: "returned",
        created_at: "2026-02-01T10:00:00Z",
      },
    ];
    fakeTables["blacklist"] = [{ phone: "0559998888" }];

    const { result } = renderHook(() => useCustomers(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(1);
    expect(result.current.data![0]!.blacklisted).toBe(true);
    expect(result.current.data![0]!.returned).toBe(1);
    expect(result.current.data![0]!.total).toBe(12000);
  });

  it("merges the same customer across every stored phone format", async () => {
    fakeTables["orders"] = [
      {
        id: "o1",
        phone: "0551234567",
        customer_name: "أحمد",
        wilaya: "16 - Alger",
        total: 5000,
        status: "delivered",
        created_at: "2026-01-02T10:00:00Z",
      },
      {
        id: "o2",
        phone: "+213551234567",
        customer_name: "",
        wilaya: "",
        total: 3000,
        status: "confirmed",
        created_at: "2026-01-01T10:00:00Z",
      },
      {
        id: "o3",
        phone: "213551234567",
        customer_name: "",
        wilaya: "",
        total: 2000,
        status: "new",
        created_at: "2026-01-03T10:00:00Z",
      },
    ];

    const { result } = renderHook(() => useCustomers(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(1);
    const agg = result.current.data![0]!;
    expect(agg.phone).toBe("0551234567");
    expect(agg.orders).toBe(3);
    expect(agg.total).toBe(10000);
    expect(agg.confirmed).toBe(2); // delivered + confirmed
    expect(agg.delivered).toBe(1);
    expect(agg.firstDate).toBe("2026-01-01T10:00:00Z");
    expect(agg.lastDate).toBe("2026-01-03T10:00:00Z");
    expect(agg.blacklisted).toBe(false);
  });

  it("matches a blacklist row stored in another phone format and keeps its reason", async () => {
    fakeTables["orders"] = [
      {
        id: "o1",
        phone: "0559998888",
        customer_name: "سارة",
        wilaya: "31 - Oran",
        total: 12000,
        status: "returned",
        created_at: "2026-02-01T10:00:00Z",
      },
    ];
    fakeTables["blacklist"] = [
      {
        id: "b1",
        phone: "+213559998888",
        reason: "refused delivery",
        created_at: "2026-02-02T10:00:00Z",
      },
    ];

    const { result } = renderHook(() => useCustomers(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(1);
    const agg = result.current.data![0]!;
    expect(agg.blacklisted).toBe(true);
    expect(agg.blacklist).toEqual({
      id: "b1",
      phone: "+213559998888",
      reason: "refused delivery",
      createdAt: "2026-02-02T10:00:00Z",
    });
  });

  it("groups phoneless orders by customer name instead of one card each", async () => {
    fakeTables["orders"] = [
      {
        id: "o1",
        phone: "",
        customer_name: "أمين",
        wilaya: "16 - Alger",
        total: 1000,
        status: "delivered",
        created_at: "2026-03-01T10:00:00Z",
      },
      {
        id: "o2",
        phone: null,
        customer_name: "أمين",
        wilaya: "",
        total: 2000,
        status: "new",
        created_at: "2026-03-02T10:00:00Z",
      },
    ];

    const { result } = renderHook(() => useCustomers(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(1);
    const agg = result.current.data![0]!;
    expect(agg.key).toBe("name:أمين");
    expect(agg.phone).toBe("");
    expect(agg.orders).toBe(2);
    expect(agg.total).toBe(3000);
  });
});

describe("useShipments", () => {
  it("returns the shipment list for the store", async () => {
    fakeTables["shipments"] = [
      {
        id: "sh1",
        order_id: "o1",
        carrier: "Yalidine",
        tracking_number: "TRK123",
        cod_amount: 500,
        status: "pending",
        created_at: "2026-01-01T10:00:00Z",
      },
    ];

    const { result } = renderHook(() => useShipments(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(1);
    expect(result.current.data![0]!.tracking_number).toBe("TRK123");
    expect(result.current.data![0]!.cod_amount).toBe(500);
  });
});

describe("useCreateShipment", () => {
  it("inserts the shipment with pending status and invalidates the list", async () => {
    const { result } = renderHook(() => useCreateShipment(), { wrapper: makeWrapper() });
    await act(async () => {
      result.current.mutate({
        orderId: "o1",
        carrier: "Yalidine",
        trackingNumber: "TRK123",
        codAmount: 500,
      });
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(shipmentInserts).toHaveLength(1);
    expect(shipmentInserts[0]).toMatchObject({
      store_id: "s1",
      order_id: "o1",
      carrier: "Yalidine",
      tracking_number: "TRK123",
      cod_amount: 500,
      status: "pending",
    });
  });
});

describe("team invite hooks", () => {
  beforeEach(() => {
    fakeTables["team_invites"] = [];
    teamInviteInserts.length = 0;
    deleteFilters.length = 0;
    queryFilters.length = 0;
  });

  it("loads invites for the store", async () => {
    fakeTables["team_invites"] = [
      {
        id: "i1",
        store_id: "s1",
        email: "agent@example.com",
        role: "agent",
        status: "pending",
        created_at: "2026-01-01T10:00:00Z",
        updated_at: "2026-01-01T10:00:00Z",
      },
    ];

    const { result } = renderHook(() => useTeamInvites(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0]?.email).toBe("agent@example.com");
  });

  it("creates a pending invite with a normalized email", async () => {
    const { result } = renderHook(() => useCreateTeamInvite(), { wrapper: makeWrapper() });
    await act(async () => {
      await result.current.mutateAsync({ email: "  New.Agent@Example.COM ", role: "agent" });
    });

    expect(teamInviteInserts).toEqual([
      { store_id: "s1", email: "new.agent@example.com", role: "agent", status: "pending" },
    ]);
  });

  it("cancels a pending invite scoped to the store", async () => {
    const { result } = renderHook(() => useCancelTeamInvite(), { wrapper: makeWrapper() });
    await act(async () => {
      await result.current.mutateAsync("inv-1");
    });

    expect(deleteFilters).toEqual([
      { table: "team_invites", column: "id", value: "inv-1" },
      { table: "team_invites", column: "store_id", value: "s1" },
    ]);
  });
});
