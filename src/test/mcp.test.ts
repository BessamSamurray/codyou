import { beforeEach, describe, expect, it, vi } from "vitest";
import { CarrierHttpError } from "../../supabase/functions/_shared/carriers/http";
import { sha256Hex } from "../../supabase/functions/_shared/helpers";
import { authenticateMcpToken, extractApiKey } from "../../supabase/functions/_shared/mcp/auth";
import { pkceS256 } from "../../supabase/functions/_shared/mcp/oauth";
import {
  extractOAuthSubPath,
  handleOAuthRequest,
  resourceMetadataUrl,
} from "../../supabase/functions/_shared/mcp/oauth-server";
import {
  handleMcpRequest,
  LATEST_PROTOCOL_VERSION,
  parseErrorResponse,
  SERVER_NAME,
  SERVER_VERSION,
} from "../../supabase/functions/_shared/mcp/protocol";
import { createMcpHandler } from "../../supabase/functions/_shared/mcp/server";
import { MCP_TOOLS } from "../../supabase/functions/_shared/mcp/tools";

const carrierStub = vi.hoisted(() => {
  const state: {
    territories: any[];
    hubs: any[];
    created: any[];
    failCreate: Error | null;
    labelUrl: string | null;
    parcelState: { stateRaw: string | null; situationRaw: string | null; isReturn: boolean };
    failSync: Error | null;
    canceled: string[];
    failCancel: Error | null;
    quotePrice: number | null;
    quoteDeliveryType: string;
    failQuote: Error | null;
  } = {
    territories: [],
    hubs: [],
    created: [],
    failCreate: null,
    labelUrl: null,
    parcelState: { stateRaw: null, situationRaw: null, isReturn: false },
    failSync: null,
    canceled: [],
    failCancel: null,
    quotePrice: 400,
    quoteDeliveryType: "home",
    failQuote: null,
  };
  const adapter = {
    key: "zrexpress",
    displayName: "ZR Express",
    listTerritories: async () => state.territories,
    listHubs: async () => state.hubs,
    createParcel: async (_ctx: any, input: any) => {
      if (state.failCreate) throw state.failCreate;
      state.created.push(input);
      return {
        providerId: "parcel-1",
        trackingNumber: "ZR-TRACK-1",
        providerStatus: "created",
        labelUrl: null,
      };
    },
    getParcel: async (_ctx: any, providerId: string) => {
      if (state.failSync) throw state.failSync;
      return {
        id: providerId,
        trackingNumber: "ZR-TRACK-1",
        stateRaw: state.parcelState.stateRaw,
        situationRaw: state.parcelState.situationRaw,
        isReturn: state.parcelState.isReturn,
        externalId: null,
      };
    },
    mapStatus: ({ stateRaw }: { stateRaw: string | null }) => {
      const known = stateRaw === "delivered" || stateRaw === "in_transit" ? stateRaw : "unknown";
      return {
        providerStatus: known,
        orderStatus: known === "delivered" ? "delivered" : null,
        returnPending: false,
        raw: stateRaw ?? null,
      };
    },
    cancelParcel: async (_ctx: any, providerId: string) => {
      if (state.failCancel) throw state.failCancel;
      state.canceled.push(providerId);
    },
    quoteDelivery: async (_ctx: any, input: any) => {
      if (state.failQuote) throw state.failQuote;
      state.quoteDeliveryType = input.deliveryType;
      return {
        price: state.quotePrice ?? 0,
        deliveryType: input.deliveryType,
        territoryName: "Alger",
        territoryLevel: "wilaya",
      };
    },
    generateLabel: async () => state.labelUrl,
  };
  return { state, adapter };
});

vi.mock("../../supabase/functions/_shared/carriers/registry", () => ({
  KNOWN_CARRIERS: ["zrexpress"],
  isKnownCarrier: (value: unknown) => value === "zrexpress",
  getCarrier: (key: string) => (key === "zrexpress" ? carrierStub.adapter : null),
}));

// ---------------------------------------------------------------------------
// In-memory Supabase fake
// ---------------------------------------------------------------------------

type Row = Record<string, any>;

interface QueryFilter {
  kind: "eq" | "in" | "ilike" | "gte" | "lte";
  column: string;
  value: any;
}

interface QueryState {
  op: "select" | "insert" | "update" | "delete";
  filters: QueryFilter[];
  orFilters: string[];
  orderBy: Array<{ column: string; ascending: boolean }>;
  limitN: number | null;
  singleMode: "single" | "maybe" | null;
  countHead: boolean;
  insertRows: Row[] | null;
  patch: Row | null;
  selectAfterWrite: boolean;
}

function freshState(): QueryState {
  return {
    op: "select",
    filters: [],
    orFilters: [],
    orderBy: [],
    limitN: null,
    singleMode: null,
    countHead: false,
    insertRows: null,
    patch: null,
    selectAfterWrite: false,
  };
}

function fakeDashboardStats(tables: Record<string, Row[]>, params: Row): Record<string, unknown> {
  const from = params["_from"] as string | undefined;
  const to = params["_to"] as string | undefined;
  const storeId = params["_store_id"];
  const orders = (tables["orders"] ?? []).filter((order) => {
    if (order["store_id"] !== storeId) return false;
    const day = String(order["created_at"] ?? "").slice(0, 10);
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  });
  const counts: Record<string, number> = {
    new: 0,
    confirmed: 0,
    shipped: 0,
    delivered: 0,
    returned: 0,
    canceled: 0,
  };
  for (const order of orders) {
    const status = String(order["status"] ?? "new");
    counts[status] = (counts[status] ?? 0) + 1;
  }
  const delivered = orders.filter((order) => order["status"] === "delivered");
  const deliveredIds = new Set(delivered.map((order) => order["id"]));
  const items = (tables["order_items"] ?? []).filter(
    (item) => item["store_id"] === storeId && deliveredIds.has(item["order_id"]),
  );
  const expenses = (tables["expenses"] ?? []).filter((expense) => {
    if (expense["store_id"] !== storeId) return false;
    const day = String(expense["date"] ?? "");
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  });
  const revenue = delivered.reduce((sum, order) => sum + Number(order["total"] ?? 0), 0);
  const productCosts = items.reduce(
    (sum, item) => sum + Number(item["cost"] ?? 0) * Number(item["quantity"] ?? 0),
    0,
  );
  const deliveryCosts = delivered.reduce(
    (sum, order) => sum + Number(order["delivery_price"] ?? 0),
    0,
  );
  const expenseTotal = expenses.reduce((sum, expense) => sum + Number(expense["amount"] ?? 0), 0);
  return {
    total_orders: orders.length,
    orders_by_status: counts,
    revenue,
    product_costs: productCosts,
    delivery_costs: deliveryCosts,
    ad_spend: 0,
    expenses: expenseTotal,
    net_profit: revenue - productCosts - deliveryCosts - expenseTotal,
  };
}

function createFakeSupabase(
  seed: Record<string, Row[]> = {},
  authUsers: Record<string, { id: string; email?: string }> = {},
) {
  const tables: Record<string, Row[]> = {};
  for (const [name, rows] of Object.entries(seed)) {
    tables[name] = rows.map((row) => ({ ...row }));
  }
  let seq = 0;
  const nowIso = () => new Date().toISOString();
  const nextId = (table: string) => `${table}-${++seq}`;

  const matchesFilters = (row: Row, state: QueryState): boolean => {
    for (const filter of state.filters) {
      const actual = row[filter.column];
      if (filter.kind === "eq") {
        if (actual !== filter.value) return false;
      } else if (filter.kind === "in") {
        if (!Array.isArray(filter.value) || !filter.value.includes(actual)) return false;
      } else if (filter.kind === "ilike") {
        const needle = String(filter.value).replace(/^%|%$/g, "").toLowerCase();
        if (
          !String(actual ?? "")
            .toLowerCase()
            .includes(needle)
        )
          return false;
      } else if (filter.kind === "gte") {
        if (String(actual ?? "") < String(filter.value)) return false;
      } else if (filter.kind === "lte") {
        if (String(actual ?? "") > String(filter.value)) return false;
      }
    }
    for (const expr of state.orFilters) {
      const ok = expr.split(",").some((clause) => {
        const match = /^([a-z_]+)\.ilike\.(.*)$/i.exec(clause.trim());
        if (!match) return false;
        const column = match[1]!;
        const needle = match[2]!.replace(/^%|%$/g, "").toLowerCase();
        return String(row[column] ?? "")
          .toLowerCase()
          .includes(needle);
      });
      if (!ok) return false;
    }
    return true;
  };

  class FakeQuery implements PromiseLike<any> {
    table: string;
    state: QueryState;

    constructor(table: string, state: QueryState) {
      this.table = table;
      this.state = state;
    }

    select(_columns?: string, options?: { count?: string; head?: boolean }) {
      if (this.state.op === "select") {
        if (options?.head) this.state.countHead = true;
      } else {
        this.state.selectAfterWrite = true;
      }
      return this;
    }
    insert(rows: Row | Row[]) {
      this.state.op = "insert";
      this.state.insertRows = Array.isArray(rows) ? rows : [rows];
      return this;
    }
    update(patch: Row) {
      this.state.op = "update";
      this.state.patch = patch;
      return this;
    }
    delete() {
      this.state.op = "delete";
      return this;
    }
    eq(column: string, value: any) {
      this.state.filters.push({ kind: "eq", column, value });
      return this;
    }
    in(column: string, values: any[]) {
      this.state.filters.push({ kind: "in", column, value: values });
      return this;
    }
    ilike(column: string, pattern: string) {
      this.state.filters.push({ kind: "ilike", column, value: pattern });
      return this;
    }
    gte(column: string, value: any) {
      this.state.filters.push({ kind: "gte", column, value });
      return this;
    }
    lte(column: string, value: any) {
      this.state.filters.push({ kind: "lte", column, value });
      return this;
    }
    is(column: string, value: any) {
      this.state.filters.push({ kind: "eq", column, value });
      return this;
    }
    or(expr: string) {
      this.state.orFilters.push(expr);
      return this;
    }
    order(column: string, options?: { ascending?: boolean }) {
      this.state.orderBy.push({ column, ascending: options?.ascending !== false });
      return this;
    }
    limit(n: number) {
      this.state.limitN = n;
      return this;
    }
    maybeSingle() {
      this.state.singleMode = "maybe";
      return this;
    }
    single() {
      this.state.singleMode = "single";
      return this;
    }
    then<TResult1 = any, TResult2 = never>(
      onfulfilled?: ((value: any) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
    ): Promise<TResult1 | TResult2> {
      return this.execute().then(onfulfilled ?? undefined, onrejected ?? undefined);
    }

    async execute(): Promise<{ data: any; error: any; count?: number }> {
      const state = this.state;
      const rows = tables[this.table] ?? (tables[this.table] = []);
      const now = nowIso();

      if (state.op === "insert") {
        const inserted: Row[] = (state.insertRows ?? []).map((input) => {
          const row: Row = { ...input };
          row["id"] = row["id"] ?? nextId(this.table);
          if (this.table === "orders") {
            if (!row["number"]) {
              const storeNumbers = rows
                .filter((existing) => existing["store_id"] === row["store_id"])
                .map((existing) => /^DZ-(\d+)$/.exec(String(existing["number"] ?? ""))?.[1])
                .filter((digits): digits is string => Boolean(digits))
                .map(Number);
              const next = storeNumbers.length ? Math.max(...storeNumbers) + 1 : 1001;
              row["number"] = `DZ-${next}`;
            }
            row["created_at"] = row["created_at"] ?? now;
            row["updated_at"] = row["updated_at"] ?? now;
            row["flags"] = row["flags"] ?? {};
            row["payload"] = row["payload"] ?? {};
          } else {
            row["created_at"] = row["created_at"] ?? now;
          }
          rows.push(row);
          return row;
        });
        if (state.singleMode) return { data: inserted[0] ?? null, error: null };
        return { data: state.selectAfterWrite ? inserted : null, error: null };
      }

      if (state.op === "update") {
        const targets = rows.filter((row) => matchesFilters(row, state));
        for (const row of targets) {
          Object.assign(row, state.patch ?? {});
          if ("updated_at" in row || this.table === "orders") row["updated_at"] = now;
        }
        if (state.singleMode) return { data: targets[0] ?? null, error: null };
        return { data: state.selectAfterWrite ? targets : null, error: null };
      }

      if (state.op === "delete") {
        const removed = rows.filter((row) => matchesFilters(row, state));
        tables[this.table] = rows.filter((row) => !matchesFilters(row, state));
        return { data: state.selectAfterWrite ? removed : null, error: null };
      }

      let result = rows.filter((row) => matchesFilters(row, state));
      for (let index = state.orderBy.length - 1; index >= 0; index--) {
        const { column, ascending } = state.orderBy[index]!;
        result = [...result].sort((a, b) => {
          const av = a[column];
          const bv = b[column];
          if (av === bv) return 0;
          const order =
            av === null || av === undefined
              ? -1
              : bv === null || bv === undefined
                ? 1
                : av < bv
                  ? -1
                  : 1;
          return ascending ? order : -order;
        });
      }
      if (state.countHead) return { data: null, error: null, count: result.length };
      if (state.limitN !== null) result = result.slice(0, state.limitN);
      if (state.singleMode === "single") {
        if (result.length === 0) return { data: null, error: { message: "No rows found" } };
        return { data: result[0], error: null };
      }
      if (state.singleMode === "maybe") return { data: result[0] ?? null, error: null };
      return { data: result, error: null };
    }
  }

  const client = {
    from(table: string) {
      return new FakeQuery(table, freshState());
    },
    async rpc(fn: string, params: Row = {}) {
      if (fn === "get_dashboard_stats") {
        return { data: [fakeDashboardStats(tables, params)], error: null };
      }
      return { data: null, error: { message: `Unknown RPC: ${fn}` } };
    },
    auth: {
      async getUser(token: string) {
        const user = authUsers[token];
        if (!user) return { data: { user: null }, error: { message: "Invalid token" } };
        return { data: { user }, error: null };
      },
    },
  };

  return {
    client,
    getRows: (table: string): Row[] => tables[table] ?? [],
  };
}

// ---------------------------------------------------------------------------
// Seed data
// ---------------------------------------------------------------------------

const STORE_ID = "store-1";
const OTHER_STORE = "store-2";
const USER_ID = "user-1";
const O1 = "11111111-1111-4111-8111-111111111111";
const O2 = "22222222-2222-4222-8222-222222222222";
const O3 = "33333333-3333-4333-8333-333333333333";
const O4_OTHER = "44444444-4444-4444-8444-444444444444";

function baseSeed(): Record<string, Row[]> {
  return {
    orders: [
      {
        id: O1,
        store_id: STORE_ID,
        number: "DZ-1042",
        customer_name: "Ahmed Benali",
        phone: "0551234567",
        wilaya: "Alger",
        commune: "Bab Ezzouar",
        address: "Cité 5",
        delivery_type: "home",
        delivery_price: 500,
        total: 4500,
        status: "new",
        confirmation_status: "pending",
        source: "manual",
        carrier: "Yalidine",
        tracking_number: null,
        notes: null,
        flags: {},
        payload: { status: "new" },
        created_at: "2026-12-20T10:00:00.000Z",
        updated_at: "2026-12-20T10:00:00.000Z",
      },
      {
        id: O2,
        store_id: STORE_ID,
        number: "DZ-1043",
        customer_name: "Sara Boualam",
        phone: "0662345678",
        wilaya: "Oran",
        commune: null,
        address: null,
        delivery_type: "desk",
        delivery_price: 600,
        total: 6200,
        status: "delivered",
        confirmation_status: "answered",
        source: "manual",
        carrier: "ZR Express",
        tracking_number: "ZR-998877",
        notes: null,
        flags: {},
        payload: { status: "delivered" },
        created_at: "2026-12-15T09:00:00.000Z",
        updated_at: "2026-12-18T09:00:00.000Z",
      },
      {
        id: O3,
        store_id: STORE_ID,
        number: "DZ-1044",
        customer_name: "Mohamed Kasmi",
        phone: "+213551234567",
        wilaya: "Constantine",
        commune: null,
        address: null,
        delivery_type: "home",
        delivery_price: 500,
        total: 3800,
        status: "shipped",
        confirmation_status: "answered",
        source: "manual",
        carrier: "Noest",
        tracking_number: null,
        notes: null,
        flags: {},
        payload: { status: "shipped" },
        created_at: "2026-12-01T09:00:00.000Z",
        updated_at: "2026-12-02T09:00:00.000Z",
      },
      {
        id: O4_OTHER,
        store_id: OTHER_STORE,
        number: "DZ-2001",
        customer_name: "Other Store Customer",
        phone: "0551234567",
        wilaya: "Alger",
        commune: null,
        address: null,
        delivery_type: "home",
        delivery_price: 0,
        total: 9999,
        status: "new",
        confirmation_status: "pending",
        source: "manual",
        carrier: null,
        tracking_number: null,
        notes: null,
        flags: {},
        payload: {},
        created_at: "2026-12-20T11:00:00.000Z",
        updated_at: "2026-12-20T11:00:00.000Z",
      },
    ],
    order_items: [
      {
        id: "oi-1",
        order_id: O1,
        store_id: STORE_ID,
        product_id: "prod-1",
        name: "Smart Watch Ultra",
        quantity: 1,
        price: 4000,
        cost: 2500,
        created_at: "2026-12-20T10:00:00.000Z",
      },
      {
        id: "oi-2",
        order_id: O2,
        store_id: STORE_ID,
        product_id: "prod-2",
        name: "Running Shoes Classic",
        quantity: 1,
        price: 5600,
        cost: 3000,
        created_at: "2026-12-15T09:00:00.000Z",
      },
      {
        id: "oi-3",
        order_id: O3,
        store_id: STORE_ID,
        product_id: "prod-3",
        name: "Wireless Headphones Pro",
        quantity: 1,
        price: 3300,
        cost: 1800,
        created_at: "2026-12-01T09:00:00.000Z",
      },
      {
        id: "oi-4",
        order_id: O4_OTHER,
        store_id: OTHER_STORE,
        product_id: null,
        name: "Other Item",
        quantity: 1,
        price: 9999,
        cost: 0,
        created_at: "2026-12-20T11:00:00.000Z",
      },
    ],
    order_events: [],
    products: [
      {
        id: "prod-1",
        store_id: STORE_ID,
        name: "Smart Watch Ultra",
        sku: "SW-ULTRA",
        category: "Watches",
        price: 4500,
        cost: 2500,
        stock: 10,
        low_stock_threshold: 3,
        active: true,
        payload: { stock: 10 },
        updated_at: "2026-12-20T10:00:00.000Z",
      },
      {
        id: "prod-2",
        store_id: STORE_ID,
        name: "Running Shoes Classic",
        sku: "SHOE-CLASSIC",
        category: "Shoes",
        price: 6200,
        cost: 3000,
        stock: 2,
        low_stock_threshold: 3,
        active: true,
        payload: { stock: 2 },
        updated_at: "2026-12-20T10:00:00.000Z",
      },
      {
        id: "prod-3",
        store_id: STORE_ID,
        name: "Wireless Headphones Pro",
        sku: "HP-PRO",
        category: "Audio",
        price: 3800,
        cost: 1800,
        stock: 0,
        low_stock_threshold: 2,
        active: false,
        payload: { stock: 0 },
        updated_at: "2026-12-20T10:00:00.000Z",
      },
      {
        id: "prod-4",
        store_id: STORE_ID,
        name: "Smart Watch Ultra Lite",
        sku: "SW-LITE",
        category: "Watches",
        price: 3000,
        cost: 1500,
        stock: 5,
        low_stock_threshold: 1,
        active: true,
        payload: {},
        updated_at: "2026-12-20T10:00:00.000Z",
      },
      {
        id: "prod-other",
        store_id: OTHER_STORE,
        name: "Smart Watch Ultra",
        sku: "SW-ULTRA",
        category: "Watches",
        price: 1,
        cost: 1,
        stock: 99,
        low_stock_threshold: 1,
        active: true,
        payload: {},
        updated_at: "2026-12-20T10:00:00.000Z",
      },
    ],
    shipments: [
      {
        id: "ship-1",
        store_id: STORE_ID,
        order_id: O1,
        carrier: "Yalidine",
        carrier_key: "yalidine",
        status: "in_transit",
        provider_status: "En transit",
        tracking_number: "YAL-123456",
        cod_amount: 4500,
        collected: false,
        collected_at: null,
        label_url: null,
        last_error: null,
        last_synced_at: null,
        created_at: "2026-12-21T08:00:00.000Z",
        updated_at: "2026-12-22T08:00:00.000Z",
      },
      {
        id: "ship-2",
        store_id: STORE_ID,
        order_id: O2,
        carrier: "ZR Express",
        carrier_key: "zrexpress",
        status: "delivered",
        provider_status: "Livré",
        tracking_number: "ZR-998877",
        cod_amount: 6200,
        collected: true,
        collected_at: "2026-12-18T08:00:00.000Z",
        label_url: null,
        last_error: null,
        last_synced_at: null,
        created_at: "2026-12-16T08:00:00.000Z",
        updated_at: "2026-12-18T08:00:00.000Z",
      },
      {
        id: "ship-other",
        store_id: OTHER_STORE,
        order_id: O4_OTHER,
        carrier: "Yalidine",
        carrier_key: "yalidine",
        status: "created",
        provider_status: null,
        tracking_number: "YAL-OTHER",
        cod_amount: 9999,
        collected: false,
        collected_at: null,
        label_url: null,
        last_error: null,
        last_synced_at: null,
        created_at: "2026-12-20T12:00:00.000Z",
        updated_at: "2026-12-25T08:00:00.000Z",
      },
    ],
    expenses: [
      {
        id: "exp-1",
        store_id: STORE_ID,
        date: "2026-12-20",
        category: "ads",
        amount: 1500,
        note: "Meta ads",
        created_at: "2026-12-20T10:00:00.000Z",
      },
      {
        id: "exp-2",
        store_id: STORE_ID,
        date: "2026-12-18",
        category: "delivery",
        amount: 800,
        note: null,
        created_at: "2026-12-18T10:00:00.000Z",
      },
      {
        id: "exp-3",
        store_id: STORE_ID,
        date: "2026-12-01",
        category: "ads",
        amount: 700,
        note: null,
        created_at: "2026-12-01T10:00:00.000Z",
      },
      {
        id: "exp-other",
        store_id: OTHER_STORE,
        date: "2026-12-20",
        category: "ads",
        amount: 5000,
        note: null,
        created_at: "2026-12-20T10:00:00.000Z",
      },
    ],
    carrier_connections: [
      {
        id: "cc-1",
        store_id: STORE_ID,
        carrier: "yalidine",
        status: "connected",
        last_error: null,
        last_checked_at: "2026-12-20T08:00:00.000Z",
        settings: { api_id: "123", secret_key: "super-secret", token: "tok-abc", public: "ok" },
        created_at: "2026-12-01T08:00:00.000Z",
        updated_at: "2026-12-20T08:00:00.000Z",
      },
      {
        id: "cc-2",
        store_id: STORE_ID,
        carrier: "zrexpress",
        status: "error",
        last_error: "Invalid token",
        last_checked_at: null,
        settings: {},
        created_at: "2026-12-01T08:00:00.000Z",
        updated_at: "2026-12-01T08:00:00.000Z",
      },
    ],
    blacklist: [
      {
        id: "bl-1",
        store_id: STORE_ID,
        phone: "0551234567",
        reason: "Fake orders",
        created_at: "2026-12-10T08:00:00.000Z",
      },
    ],
    customer_notes: [
      {
        id: "cn-1",
        store_id: STORE_ID,
        customer_phone: "0551234567",
        body: "VIP customer",
        author_id: USER_ID,
        created_at: "2026-12-10T08:00:00.000Z",
        updated_at: "2026-12-10T08:00:00.000Z",
      },
    ],
    integrations: [],
    stores: [{ id: STORE_ID, name: "Test Store" }],
    intake_logs: [],
  };
}

function setup(overrides: Record<string, Row[]> = {}) {
  const fake = createFakeSupabase({ ...baseSeed(), ...overrides });
  const handler = createMcpHandler({
    client: fake.client,
    ctx: { storeId: STORE_ID, userId: USER_ID },
  });
  return { fake, handler };
}

async function call(
  handler: ReturnType<typeof createMcpHandler>,
  name: string,
  args: Record<string, unknown> = {},
): Promise<any> {
  const result = await handler.callTool(name, args);
  expect(result.isError, `unexpected tool error: ${result.content[0]?.text}`).not.toBe(true);
  return result.structuredContent ?? {};
}

async function callError(
  handler: ReturnType<typeof createMcpHandler>,
  name: string,
  args: Record<string, unknown> = {},
): Promise<string> {
  const result = await handler.callTool(name, args);
  expect(result.isError).toBe(true);
  return result.content[0]?.text ?? "";
}

// ---------------------------------------------------------------------------
// Protocol
// ---------------------------------------------------------------------------

describe("MCP protocol", () => {
  it("initializes and negotiates the protocol version", async () => {
    const { handler } = setup();
    const res = await handleMcpRequest(handler, {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "qoder", version: "1" },
      },
    });
    expect(res.status).toBe(200);
    const body = res.body as any;
    expect(body.id).toBe(1);
    expect(body.result.protocolVersion).toBe("2025-03-26");
    expect(body.result.capabilities).toEqual({ tools: { listChanged: false } });
    expect(body.result.serverInfo).toEqual({ name: SERVER_NAME, version: SERVER_VERSION });
    expect(body.result.instructions).toContain("DZ-1042");

    const unknown = await handleMcpRequest(handler, {
      jsonrpc: "2.0",
      id: "abc",
      method: "initialize",
      params: { protocolVersion: "2099-01-01" },
    });
    expect((unknown.body as any).result.protocolVersion).toBe(LATEST_PROTOCOL_VERSION);
    expect((unknown.body as any).id).toBe("abc");
  });

  it("accepts notifications with 202 and no body", async () => {
    const { handler } = setup();
    const res = await handleMcpRequest(handler, {
      jsonrpc: "2.0",
      method: "notifications/initialized",
    });
    expect(res).toEqual({ status: 202, body: null });
  });

  it("lists all tools with schemas and annotations", async () => {
    const { handler } = setup();
    const res = await handleMcpRequest(handler, { jsonrpc: "2.0", id: 2, method: "tools/list" });
    const tools = (res.body as any).result.tools as any[];
    expect(tools).toHaveLength(26);
    expect(tools.map((tool) => tool.name)).toEqual([
      "list_orders",
      "get_order",
      "profit_summary",
      "list_products",
      "get_customer",
      "track_shipment",
      "list_expenses",
      "list_carriers",
      "create_order",
      "update_order_status",
      "record_confirmation",
      "update_order",
      "adjust_stock",
      "add_expense",
      "send_order_to_carrier",
      "cancel_shipment",
      "get_delivery_rate",
      "sync_shipment",
      "get_bordereau",
      "create_product",
      "update_product",
      "add_to_blacklist",
      "remove_from_blacklist",
      "list_payouts",
      "add_ad_spend",
      "update_order_items",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema["type"]).toBe("object");
      expect(typeof tool.annotations.readOnlyHint).toBe("boolean");
      expect(tool.description.length).toBeGreaterThan(20);
    }
    const readTools = MCP_TOOLS.filter((tool) => tool.annotations.readOnlyHint).map(
      (tool) => tool.name,
    );
    expect(readTools).toEqual([
      "list_orders",
      "get_order",
      "profit_summary",
      "list_products",
      "get_customer",
      "track_shipment",
      "list_expenses",
      "list_carriers",
      "get_delivery_rate",
      "list_payouts",
    ]);
  });

  it("answers ping and empty resources/prompts lists", async () => {
    const { handler } = setup();
    const ping = await handleMcpRequest(handler, { jsonrpc: "2.0", id: 1, method: "ping" });
    expect((ping.body as any).result).toEqual({});
    const resources = await handleMcpRequest(handler, {
      jsonrpc: "2.0",
      id: 2,
      method: "resources/list",
    });
    expect((resources.body as any).result).toEqual({ resources: [] });
    const prompts = await handleMcpRequest(handler, {
      jsonrpc: "2.0",
      id: 3,
      method: "prompts/list",
    });
    expect((prompts.body as any).result).toEqual({ prompts: [] });
  });

  it("returns JSON-RPC errors for unknown methods, bad params and unknown tools", async () => {
    const { handler } = setup();
    const method = await handleMcpRequest(handler, {
      jsonrpc: "2.0",
      id: 4,
      method: "does/not/exist",
    });
    expect((method.body as any).error.code).toBe(-32601);
    expect((method.body as any).id).toBe(4);

    const unknownTool = await handleMcpRequest(handler, {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "drop_database", arguments: {} },
    });
    expect((unknownTool.body as any).error.code).toBe(-32602);

    const badArgs = await handleMcpRequest(handler, {
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: { name: "list_orders", arguments: "nope" },
    });
    expect((badArgs.body as any).error.code).toBe(-32602);

    const invalid = await handleMcpRequest(handler, { id: 7, method: "ping" });
    expect((invalid.body as any).error.code).toBe(-32600);

    expect(parseErrorResponse()).toEqual({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32700, message: "Parse error: request body is not valid JSON" },
    });
  });

  it("handles batches and tool runtime errors", async () => {
    const { handler } = setup();
    const batch = await handleMcpRequest(handler, [
      { jsonrpc: "2.0", id: 1, method: "ping" },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "list_orders", arguments: { status: "delivered" } },
      },
    ]);
    expect(batch.status).toBe(200);
    const bodies = batch.body as any[];
    expect(bodies.map((entry) => entry.id)).toEqual([1, 2]);
    expect(bodies[1].result.structuredContent.count).toBe(1);

    const onlyNotification = await handleMcpRequest(handler, [
      { jsonrpc: "2.0", method: "notifications/initialized" },
    ]);
    expect(onlyNotification).toEqual({ status: 202, body: null });

    const empty = await handleMcpRequest(handler, []);
    expect(empty.status).toBe(400);

    const toolFailure = await handleMcpRequest(handler, {
      jsonrpc: "2.0",
      id: 9,
      method: "tools/call",
      params: { name: "get_order", arguments: { order: "DZ-9999" } },
    });
    const failureBody = toolFailure.body as any;
    expect(failureBody.error).toBeUndefined();
    expect(failureBody.result.isError).toBe(true);
    expect(failureBody.result.content[0].text).toContain("Order not found");
  });
});

// ---------------------------------------------------------------------------
// Read tools
// ---------------------------------------------------------------------------

describe("MCP read tools", () => {
  it("list_orders returns store orders newest first with items", async () => {
    const { handler } = setup();
    const data = await call(handler, "list_orders");
    expect(data.count).toBe(3);
    expect(data.orders.map((order: any) => order.number)).toEqual([
      "DZ-1042",
      "DZ-1043",
      "DZ-1044",
    ]);
    expect(data.orders[0].items).toEqual([{ name: "Smart Watch Ultra", quantity: 1, price: 4000 }]);
    expect(data.orders[0].product).toBe("Smart Watch Ultra x1");
    expect(data.orders[0].flags).toEqual({});
  });

  it("list_orders applies filters, search and limit within the store", async () => {
    const { handler } = setup();
    expect(
      (await call(handler, "list_orders", { status: "delivered" })).orders.map(
        (o: any) => o.number,
      ),
    ).toEqual(["DZ-1043"]);
    expect(
      (await call(handler, "list_orders", { search: "sara" })).orders.map((o: any) => o.number),
    ).toEqual(["DZ-1043"]);
    // Same phone exists in another store; only this store's order is returned.
    expect(
      (await call(handler, "list_orders", { search: "0551234567" })).orders.map(
        (o: any) => o.number,
      ),
    ).toEqual(["DZ-1042"]);
    // Commas in search must not break the PostgREST or-expression.
    expect((await call(handler, "list_orders", { search: "ahmed, dz" })).count).toBe(0);
    expect(
      (await call(handler, "list_orders", { wilaya: "31" })).orders.map((o: any) => o.number),
    ).toEqual(["DZ-1043"]);
    expect(
      (await call(handler, "list_orders", { carrier: "noest" })).orders.map((o: any) => o.number),
    ).toEqual(["DZ-1044"]);
    expect(
      (await call(handler, "list_orders", { from: "2026-12-15" })).orders.map((o: any) => o.number),
    ).toEqual(["DZ-1042", "DZ-1043"]);
    expect(
      (await call(handler, "list_orders", { to: "2026-12-15" })).orders.map((o: any) => o.number),
    ).toEqual(["DZ-1043", "DZ-1044"]);
    expect(
      (await call(handler, "list_orders", { confirmation_status: "pending" })).orders.map(
        (o: any) => o.number,
      ),
    ).toEqual(["DZ-1042"]);
    expect((await call(handler, "list_orders", { limit: 1 })).count).toBe(1);
    expect(await callError(handler, "list_orders", { status: "lost" })).toContain("Invalid status");
    expect(await callError(handler, "list_orders", { wilaya: "Atlantis" })).toContain(
      "Invalid wilaya",
    );
    expect(await callError(handler, "list_orders", { from: "20-12-2026" })).toContain("YYYY-MM-DD");
    expect(await callError(handler, "list_orders", { from: "2026-02-31" })).toContain(
      "not a valid calendar date",
    );
  });

  it("get_order resolves by number or UUID and returns items, events and shipments", async () => {
    const { handler } = setup();
    const byNumber = await call(handler, "get_order", { order: "#DZ-1042" });
    expect(byNumber.order.id).toBe(O1);
    expect(byNumber.order.items).toHaveLength(1);
    expect(byNumber.order.items[0]).toMatchObject({
      name: "Smart Watch Ultra",
      cost: 2500,
      product_id: "prod-1",
    });
    expect(byNumber.events).toEqual([]);
    expect(byNumber.shipments).toHaveLength(1);
    expect(byNumber.shipments[0].tracking_number).toBe("YAL-123456");

    const byUuid = await call(handler, "get_order", { order: O2 });
    expect(byUuid.order.number).toBe("DZ-1043");
    expect(byUuid.order.items[0].name).toBe("Running Shoes Classic");

    expect(await callError(handler, "get_order", { order: "DZ-9999" })).toContain(
      "Order not found",
    );
    // Other store's order is invisible.
    expect(await callError(handler, "get_order", { order: "DZ-2001" })).toContain(
      "Order not found",
    );
    expect(await callError(handler, "get_order", {})).toContain("order is required");
  });

  it("profit_summary computes totals, rates and respects the date range", async () => {
    const { handler } = setup();
    const all = await call(handler, "profit_summary");
    expect(all.total_orders).toBe(3);
    expect(all.revenue).toBe(6200);
    expect(all.product_costs).toBe(3000);
    expect(all.delivery_costs).toBe(600);
    expect(all.expenses).toBe(3000);
    expect(all.net_profit).toBe(-400);
    expect(all.orders_by_status).toMatchObject({ new: 1, shipped: 1, delivered: 1 });
    expect(all.delivered_count).toBe(1);
    expect(all.returned_count).toBe(0);
    expect(all.delivery_rate).toBe(33);
    expect(all.return_rate).toBe(0);
    expect(all.currency).toBe("DZD");
    expect(all.range).toEqual({ from: null, to: null });

    const ranged = await call(handler, "profit_summary", { from: "2026-12-15", to: "2026-12-31" });
    expect(ranged.total_orders).toBe(2);
    expect(ranged.expenses).toBe(2300);
    expect(ranged.net_profit).toBe(300);
    expect(ranged.delivery_rate).toBe(50);

    expect(
      await callError(handler, "profit_summary", { from: "2026-12-31", to: "2026-12-01" }),
    ).toContain("from must be before");
  });

  it("list_products filters active, low stock and search", async () => {
    const { handler } = setup();
    const active = await call(handler, "list_products");
    expect(active.products.map((p: any) => p.name)).toEqual([
      "Running Shoes Classic",
      "Smart Watch Ultra",
      "Smart Watch Ultra Lite",
    ]);
    expect(active.products.map((p: any) => p.low_stock)).toEqual([true, false, false]);

    const low = await call(handler, "list_products", { low_stock_only: true });
    expect(low.products.map((p: any) => p.name)).toEqual(["Running Shoes Classic"]);

    const withInactive = await call(handler, "list_products", {
      active_only: false,
      search: "audio",
    });
    expect(withInactive.products.map((p: any) => p.name)).toEqual(["Wireless Headphones Pro"]);

    const searched = await call(handler, "list_products", { search: "watch", limit: 1 });
    expect(searched.count).toBe(1);
    expect(searched.products[0].name).toBe("Smart Watch Ultra");
  });

  it("get_customer matches phone formats, blacklist and notes", async () => {
    const { handler } = setup();
    const data = await call(handler, "get_customer", { phone: "0551 23 45 67" });
    expect(data.phone).toBe("0551234567");
    expect(data.stats.total_orders).toBe(2);
    expect(data.stats.delivered).toBe(0);
    expect(data.stats.open).toBe(2);
    expect(data.stats.first_order_at).toBe("2026-12-01T09:00:00.000Z");
    expect(data.stats.last_order_at).toBe("2026-12-20T10:00:00.000Z");
    expect(data.blacklisted).toBe(true);
    expect(data.blacklist).toHaveLength(1);
    expect(data.notes).toHaveLength(1);
    expect(data.recent_orders.map((o: any) => o.number)).toEqual(["DZ-1042", "DZ-1044"]);
    expect(data.recent_orders[0].items).toHaveLength(1);

    expect(await callError(handler, "get_customer", { phone: "12345" })).toContain(
      "Invalid Algerian phone number",
    );
  });

  it("track_shipment filters by order, tracking number or returns latest", async () => {
    const { handler } = setup();
    const byOrder = await call(handler, "track_shipment", { order: "DZ-1042" });
    expect(byOrder.shipments).toHaveLength(1);
    expect(byOrder.shipments[0]).toMatchObject({
      tracking_number: "YAL-123456",
      order_number: "DZ-1042",
      customer_name: "Ahmed Benali",
    });

    const byTracking = await call(handler, "track_shipment", { tracking_number: "ZR-998877" });
    expect(byTracking.shipments[0].order_number).toBe("DZ-1043");

    const latest = await call(handler, "track_shipment", { limit: 1 });
    expect(latest.shipments.map((s: any) => s.id)).toEqual(["ship-1"]);
  });

  it("list_expenses sums all matching rows and filters by date/category", async () => {
    const { handler } = setup();
    const all = await call(handler, "list_expenses");
    expect(all.count).toBe(3);
    expect(all.total_amount).toBe(3000);
    expect(all.expenses).toHaveLength(3);

    const ads = await call(handler, "list_expenses", { category: "ads" });
    expect(ads.count).toBe(2);
    expect(ads.total_amount).toBe(2200);

    const ranged = await call(handler, "list_expenses", {
      category: "ads",
      from: "2026-12-15",
      to: "2026-12-31",
    });
    expect(ranged.count).toBe(1);
    expect(ranged.total_amount).toBe(1500);

    const limited = await call(handler, "list_expenses", { limit: 1 });
    expect(limited.count).toBe(3);
    expect(limited.expenses).toHaveLength(1);
  });

  it("list_carriers returns connections with secrets redacted", async () => {
    const { handler } = setup();
    const data = await call(handler, "list_carriers");
    expect(data.count).toBe(2);
    expect(data.carriers.map((c: any) => c.carrier)).toEqual(["yalidine", "zrexpress"]);
    expect(data.carriers[0].settings).toEqual({
      api_id: "123",
      secret_key: "[redacted]",
      token: "[redacted]",
      public: "ok",
    });
    expect(data.carriers[1]).toMatchObject({ status: "error", last_error: "Invalid token" });
  });
});

// ---------------------------------------------------------------------------
// Write tools
// ---------------------------------------------------------------------------

describe("MCP write tools", () => {
  it("create_order validates, normalizes, prices items and is idempotent with external_id", async () => {
    const { handler, fake } = setup();
    const payload = {
      customer_name: "Nadia Haddad",
      phone: "0770 12 34 56",
      wilaya: "16",
      commune: "Hydra",
      delivery_type: "desk",
      delivery_price: 400,
      notes: "Call after 5pm",
      external_id: "ext-1",
      items: [{ name: "Smart Watch Ultra", sku: "SW-ULTRA", quantity: 2, price: 4500 }],
    };
    const created = await call(handler, "create_order", payload);
    expect(created.order_number).toBe("DZ-1045");
    expect(created.status).toBe("new");
    expect(created.total).toBe(9400);
    expect(created.duplicate).toBe(false);
    expect(created.flags).toEqual({
      blacklisted: false,
      duplicate: false,
      previous_returns: 0,
      wilaya_unverified: false,
    });

    const orders = fake.getRows("orders").filter((order) => order["id"] === created.order_id);
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({
      store_id: STORE_ID,
      phone: "0770123456",
      wilaya: "Alger",
      delivery_type: "desk",
      delivery_price: 400,
      total: 9400,
      status: "new",
      confirmation_status: "pending",
      source: "mcp",
      external_order_id: "ext-1",
      customer_name: "Nadia Haddad",
    });
    expect(orders[0]!["payload"]).toMatchObject({ source: "mcp", external_id: "ext-1" });

    const items = fake
      .getRows("order_items")
      .filter((item) => item["order_id"] === created.order_id);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      product_id: "prod-1",
      name: "Smart Watch Ultra",
      quantity: 2,
      price: 4500,
      cost: 2500,
    });

    const events = fake
      .getRows("order_events")
      .filter((event) => event["order_id"] === created.order_id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: "created",
      to_status: "new",
      note: "source: mcp ext-1",
    });

    const intake = fake
      .getRows("intake_logs")
      .filter((log) => log["order_id"] === created.order_id);
    expect(intake).toHaveLength(1);
    expect(intake[0]).toMatchObject({ source: "mcp", status: "accepted" });

    const orderCount = fake.getRows("orders").length;
    const retry = await call(handler, "create_order", payload);
    expect(retry.duplicate).toBe(true);
    expect(retry.order_id).toBe(created.order_id);
    expect(retry.order_number).toBe("DZ-1045");
    expect(fake.getRows("orders").length).toBe(orderCount);
  });

  it("create_order flags blacklisted customers and rejects invalid input", async () => {
    const { handler } = setup();
    const flagged = await call(handler, "create_order", {
      customer_name: "Repeat Buyer",
      phone: "0551234567",
      wilaya: "Alger",
      delivery_price: 500,
      items: [{ name: "Custom Item", quantity: 1, price: 2000 }],
    });
    expect(flagged.flags.blacklisted).toBe(true);
    expect(flagged.total).toBe(2500);
    expect(flagged.order_number).toBe("DZ-1045");

    expect(
      await callError(handler, "create_order", {
        customer_name: "X",
        phone: "12345",
        wilaya: "Alger",
        items: [{ name: "A", quantity: 1, price: 1 }],
      }),
    ).toContain("Invalid phone number");
    expect(
      await callError(handler, "create_order", {
        customer_name: "X",
        phone: "0551234567",
        wilaya: "Atlantis",
        items: [{ name: "A", quantity: 1, price: 1 }],
      }),
    ).toContain("Invalid wilaya");
    expect(
      await callError(handler, "create_order", {
        customer_name: "X",
        phone: "0551234567",
        wilaya: "Alger",
        items: [],
      }),
    ).toContain("items is required");
    expect(
      await callError(handler, "create_order", {
        customer_name: "",
        phone: "0551234567",
        wilaya: "Alger",
        items: [{ name: "A", quantity: 1, price: 1 }],
      }),
    ).toContain("customer_name is required");
    expect(
      await callError(handler, "create_order", {
        customer_name: "X",
        phone: "0551234567",
        wilaya: "Alger",
        items: [{ name: "A", quantity: 1.5, price: 10 }],
      }),
    ).toContain("positive integer");
    expect(
      await callError(handler, "create_order", {
        customer_name: "X",
        phone: "0551234567",
        wilaya: "Alger",
        items: [{ name: "A", quantity: 1, price: 10 }],
        delivery_price: -1,
      }),
    ).toContain("Invalid delivery_price");
  });

  it("update_order_status logs events, skips no-ops and supports return restock", async () => {
    const { handler, fake } = setup();
    const confirmed = await call(handler, "update_order_status", {
      order: "DZ-1042",
      status: "confirmed",
    });
    expect(confirmed).toMatchObject({
      order_id: O1,
      order_number: "DZ-1042",
      from_status: "new",
      to_status: "confirmed",
      changed: true,
    });
    const order = fake.getRows("orders").find((row) => row["id"] === O1)!;
    expect(order["status"]).toBe("confirmed");
    expect(order["payload"]).toEqual({ status: "confirmed" });
    let events = fake.getRows("order_events").filter((event) => event["order_id"] === O1);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: "status_change",
      from_status: "new",
      to_status: "confirmed",
      user_id: USER_ID,
    });

    const noop = await call(handler, "update_order_status", { order: O1, status: "confirmed" });
    expect(noop.changed).toBe(false);
    events = fake.getRows("order_events").filter((event) => event["order_id"] === O1);
    expect(events).toHaveLength(1);

    const returned = await call(handler, "update_order_status", {
      order: "DZ-1043",
      status: "returned",
      restock: true,
      note: "Customer refused",
    });
    expect(returned).toMatchObject({
      from_status: "delivered",
      to_status: "returned",
      changed: true,
    });
    const returnedOrder = fake.getRows("orders").find((row) => row["id"] === O2)!;
    expect(returnedOrder["return_restock"]).toBe(true);
    const returnEvent = fake.getRows("order_events").find((event) => event["order_id"] === O2)!;
    expect(returnEvent).toMatchObject({
      type: "status_change",
      from_status: "delivered",
      to_status: "returned",
      note: "Customer refused",
    });

    expect(
      await callError(handler, "update_order_status", { order: "DZ-1042", status: "lost" }),
    ).toContain("Invalid status");
    expect(
      await callError(handler, "update_order_status", { order: "DZ-9999", status: "shipped" }),
    ).toContain("Order not found");
  });

  it("record_confirmation updates confirmation_status without changing order status", async () => {
    const { handler, fake } = setup();
    const res = await call(handler, "record_confirmation", {
      order: "DZ-1042",
      result: "answered",
    });
    expect(res).toMatchObject({ order_id: O1, confirmation_status: "answered", status: "new" });
    const order = fake.getRows("orders").find((row) => row["id"] === O1)!;
    expect(order["confirmation_status"]).toBe("answered");
    expect(order["status"]).toBe("new");
    const event = fake.getRows("order_events").find((row) => row["order_id"] === O1)!;
    expect(event).toMatchObject({ type: "confirmation", note: "answered", user_id: USER_ID });

    await call(handler, "record_confirmation", { order: O1, result: "postponed" });
    expect(fake.getRows("orders").find((row) => row["id"] === O1)!["confirmation_status"]).toBe(
      "postponed",
    );

    expect(
      await callError(handler, "record_confirmation", { order: O1, result: "pending" }),
    ).toContain("Invalid result");
    expect(await callError(handler, "record_confirmation", { order: O1 })).toContain(
      "result is required",
    );
  });

  it("update_order patches fields, normalizes and recomputes total", async () => {
    const { handler, fake } = setup();
    const res = await call(handler, "update_order", {
      order: "DZ-1042",
      phone: "+213 660 00 00 00",
      wilaya: "وهران",
      commune: "",
      delivery_price: 900,
      notes: "New note",
      carrier: "ZR Express",
    });
    expect(res.order_id).toBe(O1);
    expect(res.updated_fields).toEqual([
      "phone",
      "wilaya",
      "commune",
      "notes",
      "carrier",
      "delivery_price",
    ]);
    expect(res.total).toBe(4900);
    expect(res.delivery_price).toBe(900);
    const order = fake.getRows("orders").find((row) => row["id"] === O1)!;
    expect(order).toMatchObject({
      phone: "0660000000",
      wilaya: "Oran",
      commune: null,
      delivery_price: 900,
      total: 4900,
      notes: "New note",
      carrier: "ZR Express",
    });
    const event = fake.getRows("order_events").find((row) => row["order_id"] === O1)!;
    expect(event["type"]).toBe("note");
    expect(event["note"]).toContain("phone");
    expect(event["note"]).toContain("wilaya");

    // delivery_type-only change keeps existing delivery price.
    const typeOnly = await call(handler, "update_order", { order: O1, delivery_type: "desk" });
    expect(typeOnly.updated_fields).toEqual(["delivery_type"]);
    expect(typeOnly.total).toBe(4900);
    expect(fake.getRows("orders").find((row) => row["id"] === O1)!["delivery_type"]).toBe("desk");

    expect(await callError(handler, "update_order", { order: O1 })).toContain(
      "No fields to update",
    );
    expect(await callError(handler, "update_order", { order: O1, phone: "123" })).toContain(
      "Invalid Algerian phone number",
    );
    expect(await callError(handler, "update_order", { order: O1, wilaya: "Atlantis" })).toContain(
      "Invalid wilaya",
    );
    expect(
      await callError(handler, "update_order", { order: O1, delivery_type: "drone" }),
    ).toContain("Invalid delivery_type");
    expect(await callError(handler, "update_order", { order: O1, delivery_price: -5 })).toContain(
      "delivery_price",
    );
    expect(await callError(handler, "update_order", { order: O1, customer_name: "  " })).toContain(
      "customer_name cannot be empty",
    );
  });

  it("adjust_stock updates stock and logs a movement, guarding negative and ambiguous matches", async () => {
    const { handler, fake } = setup();
    const res = await call(handler, "adjust_stock", { product: "sw-ultra", change: -3 });
    expect(res).toMatchObject({
      product_id: "prod-1",
      name: "Smart Watch Ultra",
      previous_stock: 10,
      new_stock: 7,
      change: -3,
      reason: "MCP adjustment",
    });
    const product = fake.getRows("products").find((row) => row["id"] === "prod-1")!;
    expect(product["stock"]).toBe(7);
    expect(product["payload"]).toEqual({ stock: 7 });
    const movement = fake.getRows("stock_movements").find((row) => row["product_id"] === "prod-1")!;
    expect(movement).toMatchObject({
      store_id: STORE_ID,
      change: -3,
      reason: "MCP adjustment",
      created_by: USER_ID,
      order_id: null,
    });

    const restock = await call(handler, "adjust_stock", {
      product: "SHOE-CLASSIC",
      change: 4,
      reason: "Restock",
    });
    expect(restock).toMatchObject({ previous_stock: 2, new_stock: 6, reason: "Restock" });

    // Same SKU exists in another store; only this store's product is touched.
    expect(fake.getRows("products").find((row) => row["id"] === "prod-other")!["stock"]).toBe(99);

    expect(
      await callError(handler, "adjust_stock", { product: "Running Shoes Classic", change: -10 }),
    ).toContain("Stock cannot go negative");
    expect(
      await callError(handler, "adjust_stock", { product: "smart watch", change: 1 }),
    ).toContain("ambiguous");
    expect(await callError(handler, "adjust_stock", { product: "SW-ULTRA", change: 0 })).toContain(
      "cannot be zero",
    );
    expect(
      await callError(handler, "adjust_stock", { product: "SW-ULTRA", change: 1.5 }),
    ).toContain("must be an integer");
    expect(await callError(handler, "adjust_stock", { product: "NOPE", change: 1 })).toContain(
      "Product not found",
    );
  });

  it("add_expense inserts an expense and validates input", async () => {
    const { handler, fake } = setup();
    const res = await call(handler, "add_expense", {
      amount: 2500,
      category: "packaging",
      note: "Boxes",
      date: "2026-12-22",
    });
    expect(res.expense).toMatchObject({
      store_id: STORE_ID,
      amount: 2500,
      category: "packaging",
      note: "Boxes",
      date: "2026-12-22",
    });
    expect(typeof res.expense.id).toBe("string");
    expect(res.currency).toBe("DZD");

    const today = await call(handler, "add_expense", { amount: 300, category: "other" });
    expect(today.expense.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(today.expense.note).toBeNull();
    expect(fake.getRows("expenses")).toHaveLength(6);

    expect(await callError(handler, "add_expense", { amount: 0, category: "ads" })).toContain(
      "must be > 0",
    );
    expect(await callError(handler, "add_expense", { amount: 100 })).toContain(
      "category is required",
    );
    expect(
      await callError(handler, "add_expense", { amount: 100, category: "ads", date: "2026/12/22" }),
    ).toContain("YYYY-MM-DD");
  });

  it("create_product adds a catalogue product and validates input", async () => {
    const { handler, fake } = setup();
    const res = await call(handler, "create_product", {
      name: "Bluetooth Speaker",
      price: 4200,
      cost: 2100,
      stock: 8,
      category: "Audio",
      sku: "SPK-1",
      low_stock_threshold: 2,
    });
    expect(res).toMatchObject({
      name: "Bluetooth Speaker",
      sku: "SPK-1",
      category: "Audio",
      price: 4200,
      cost: 2100,
      stock: 8,
      low_stock_threshold: 2,
      active: true,
      low_stock: false,
    });
    expect(typeof res.product_id).toBe("string");
    const row = fake.getRows("products").find((product) => product["id"] === res.product_id)!;
    expect(row).toMatchObject({
      store_id: STORE_ID,
      price: 4200,
      cost: 2100,
      stock: 8,
    });
    expect(row["payload"]).toMatchObject({
      name: "Bluetooth Speaker",
      price: 4200,
      cost: 2100,
      stock: 8,
    });

    const defaults = await call(handler, "create_product", { name: "Thing", price: 100, stock: 0 });
    expect(defaults).toMatchObject({
      cost: 0,
      low_stock_threshold: 5,
      active: true,
      low_stock: true,
    });

    expect(await callError(handler, "create_product", { price: 100 })).toContain(
      "name is required",
    );
    expect(await callError(handler, "create_product", { name: "X" })).toContain(
      "price is required",
    );
    expect(await callError(handler, "create_product", { name: "X", price: -1 })).toContain(
      "price is required",
    );
  });

  it("update_product changes price, cost and threshold and rejects empty patches", async () => {
    const { handler, fake } = setup();
    const res = await call(handler, "update_product", {
      product: "SW-ULTRA",
      price: 4700,
      cost: 2600,
      low_stock_threshold: 4,
    });
    expect(res).toMatchObject({
      product_id: "prod-1",
      updated_fields: ["price", "cost", "low_stock_threshold"],
    });
    const row = fake.getRows("products").find((product) => product["id"] === "prod-1")!;
    expect(row).toMatchObject({ price: 4700, cost: 2600, low_stock_threshold: 4 });
    expect(row["payload"]).toMatchObject({
      stock: 10,
      price: 4700,
      cost: 2600,
      lowStockThreshold: 4,
    });

    expect(await callError(handler, "update_product", { product: "SW-ULTRA" })).toContain(
      "No fields to update",
    );
    expect(
      await callError(handler, "update_product", { product: "SW-ULTRA", price: -5 }),
    ).toContain("price must be a number >= 0");
  });

  it("add_to_blacklist and remove_from_blacklist manage the store blacklist", async () => {
    const { handler, fake } = setup();
    const existing = await call(handler, "add_to_blacklist", { phone: "0551234567" });
    expect(existing).toMatchObject({
      already_blacklisted: true,
      blacklisted: true,
      phone: "0551234567",
    });
    expect(existing.entries[0]).toMatchObject({ id: "bl-1" });

    const added = await call(handler, "add_to_blacklist", {
      phone: "+213662345678",
      reason: "Repeat returns",
    });
    expect(added).toMatchObject({
      already_blacklisted: false,
      blacklisted: true,
      phone: "0662345678",
      reason: "Repeat returns",
    });
    expect(fake.getRows("blacklist").find((row) => row["phone"] === "0662345678")).toMatchObject({
      store_id: STORE_ID,
      reason: "Repeat returns",
    });

    const removed = await call(handler, "remove_from_blacklist", { phone: "0551234567" });
    expect(removed).toMatchObject({ removed: 1, phone: "0551234567" });
    expect(removed.removed_entries[0]).toMatchObject({ id: "bl-1" });
    expect(fake.getRows("blacklist").some((row) => row["phone"] === "0551234567")).toBe(false);

    expect(await call(handler, "remove_from_blacklist", { phone: "0559999999" })).toMatchObject({
      removed: 0,
    });
    expect(await callError(handler, "add_to_blacklist", {})).toContain("phone is required");
    expect(await callError(handler, "add_to_blacklist", { phone: "123" })).toContain(
      "Invalid Algerian phone",
    );
  });

  it("list_payouts reconciles paid amounts with delivered COD still owed", async () => {
    const payouts = [
      {
        id: "po-1",
        store_id: STORE_ID,
        carrier: "ZR Express",
        amount: 3000,
        note: "Week 51",
        paid_at: "2026-12-20T10:00:00.000Z",
        created_by: USER_ID,
        created_at: "2026-12-20T10:00:00.000Z",
      },
      {
        id: "po-other",
        store_id: OTHER_STORE,
        carrier: "ZR Express",
        amount: 9999,
        note: null,
        paid_at: "2026-12-20T10:00:00.000Z",
        created_by: "someone",
        created_at: "2026-12-20T10:00:00.000Z",
      },
    ];
    const { handler } = setup({ payouts });
    const res = await call(handler, "list_payouts", {});
    expect(res.currency).toBe("DZD");
    expect(res.payout_count).toBe(1);
    expect(res.totals).toMatchObject({ paid: 3000, delivered_cod: 6200, outstanding: 6200 });
    expect(res.carriers[0]).toMatchObject({
      carrier: "ZR Express",
      paid: 3000,
      payout_count: 1,
      delivered_cod: 6200,
      delivered_count: 1,
      outstanding: 6200,
      last_paid_at: "2026-12-20T10:00:00.000Z",
    });

    const filtered = await call(handler, "list_payouts", { carrier: "Yalidine" });
    expect(filtered).toMatchObject({ payout_count: 0 });
    expect(filtered.totals.paid).toBe(0);

    const settled = setup({
      payouts,
      shipments: [
        {
          id: "ship-paid",
          store_id: STORE_ID,
          order_id: O2,
          carrier: "ZR Express",
          carrier_key: "zrexpress",
          status: "delivered",
          provider_status: "Livré",
          tracking_number: "ZR-998877",
          cod_amount: 6200,
          collected: true,
          collected_at: "2026-12-18T08:00:00.000Z",
          label_url: null,
          last_error: null,
          last_synced_at: null,
          payout_id: "po-1",
          created_at: "2026-12-16T08:00:00.000Z",
          updated_at: "2026-12-18T08:00:00.000Z",
        },
      ],
    });
    expect((await call(settled.handler, "list_payouts", {})).totals).toMatchObject({
      paid: 3000,
      delivered_cod: 6200,
      outstanding: 0,
    });

    expect(
      await callError(handler, "list_payouts", { from: "2026-12-25", to: "2026-12-01" }),
    ).toContain("from must be before");
  });

  it("add_ad_spend records ad spend and validates input", async () => {
    const { handler, fake } = setup();
    const res = await call(handler, "add_ad_spend", {
      amount: 1200,
      platform: "facebook",
      note: "Campaign",
      date: "2026-12-22",
    });
    expect(res.currency).toBe("DZD");
    expect(res.ad_spend).toMatchObject({
      store_id: STORE_ID,
      amount: 1200,
      platform: "facebook",
      note: "Campaign",
      date: "2026-12-22",
    });
    expect(fake.getRows("ad_spend").find((row) => row["platform"] === "facebook")).toMatchObject({
      amount: 1200,
      date: "2026-12-22",
    });

    const today = await call(handler, "add_ad_spend", { amount: 500, platform: "tiktok" });
    expect(today.ad_spend.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(today.ad_spend.note).toBeNull();

    expect(await callError(handler, "add_ad_spend", { amount: 0, platform: "ads" })).toContain(
      "must be > 0",
    );
    expect(await callError(handler, "add_ad_spend", { amount: 100 })).toContain(
      "platform is required",
    );
  });

  it("update_order_items replaces items and recomputes the order total", async () => {
    const { handler, fake } = setup();
    const res = await call(handler, "update_order_items", {
      order: "DZ-1042",
      items: [
        { name: "Smart Watch Ultra", quantity: 2, price: 4000 },
        { product_id: "prod-2", name: "Running Shoes Classic", quantity: 1, price: 6200 },
      ],
    });
    expect(res).toMatchObject({
      order_id: O1,
      order_number: "DZ-1042",
      items_total: 14200,
      delivery_price: 500,
      total: 14700,
    });
    expect(res.items[0]).toMatchObject({
      product_id: "prod-1",
      name: "Smart Watch Ultra",
      quantity: 2,
      price: 4000,
      cost: 2500,
    });
    expect(res.items[1]).toMatchObject({
      product_id: "prod-2",
      quantity: 1,
      price: 6200,
      cost: 3000,
    });

    const items = fake.getRows("order_items").filter((row) => row["order_id"] === O1);
    expect(items).toHaveLength(2);
    expect(items.every((row) => row["store_id"] === STORE_ID)).toBe(true);
    expect(fake.getRows("orders").find((row) => row["id"] === O1)!["total"]).toBe(14700);
    expect(
      fake.getRows("order_events").find((row) => row["order_id"] === O1 && row["type"] === "note"),
    ).toMatchObject({ note: "Items updated via MCP (2 item(s))", user_id: USER_ID });

    expect(
      await callError(handler, "update_order_items", { order: "DZ-1042", items: [] }),
    ).toContain("items is required");
    expect(
      await callError(handler, "update_order_items", {
        order: "DZ-1042",
        items: [{ name: "X", quantity: 0, price: 10 }],
      }),
    ).toContain("quantity must be a positive integer");
  });
});

// ---------------------------------------------------------------------------
// Carrier dispatch
// ---------------------------------------------------------------------------

const CARRIER_CITY_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CARRIER_DISTRICT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CARRIER_OTHER_COMMUNE_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const CARRIER_HUB_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const DEFAULT_TERRITORIES = [
  {
    id: CARRIER_CITY_ID,
    code: 16,
    name: "Alger",
    level: "wilaya",
    parentId: null,
    hasHomeDelivery: true,
    hasPickupPoint: true,
  },
  {
    id: CARRIER_DISTRICT_ID,
    code: 1616,
    name: "Bab Ezzouar",
    level: "commune",
    parentId: CARRIER_CITY_ID,
    hasHomeDelivery: true,
    hasPickupPoint: true,
  },
  {
    id: CARRIER_OTHER_COMMUNE_ID,
    code: 1601,
    name: "Alger Centre",
    level: "commune",
    parentId: CARRIER_CITY_ID,
    hasHomeDelivery: true,
    hasPickupPoint: true,
  },
];

const DEFAULT_HUBS = [
  {
    id: CARRIER_HUB_ID,
    name: "Alger Centre Hub",
    isPickupPoint: true,
    address: "Rue Didouche",
    cityTerritoryId: CARRIER_CITY_ID,
  },
];

const ZR_CONNECTED = [
  {
    id: "cc-zr",
    store_id: STORE_ID,
    carrier: "zrexpress",
    status: "active",
    last_error: null,
    last_checked_at: "2026-12-20T08:00:00.000Z",
    settings: {},
    created_at: "2026-12-01T08:00:00.000Z",
    updated_at: "2026-12-20T08:00:00.000Z",
  },
];

const ZR_CREDENTIALS = [
  {
    id: "cred-zr",
    connection_id: "cc-zr",
    credentials: { apiToken: "zr-secret", tenantId: "tenant-1" },
  },
];

function setupWithZr(overrides: Record<string, Row[]> = {}) {
  return setup({
    carrier_connections: ZR_CONNECTED,
    carrier_credentials: ZR_CREDENTIALS,
    ...overrides,
  });
}

const SHIP_ZR_ID = "55555555-5555-4555-8555-555555555555";

const ZR_ORDER_SHIPMENT = {
  id: SHIP_ZR_ID,
  store_id: STORE_ID,
  order_id: O1,
  carrier: "ZR Express",
  carrier_key: "zrexpress",
  status: "in_transit",
  provider_status: "En transit",
  provider_id: "parcel-1",
  tracking_number: "ZR-TRACK-1",
  cod_amount: 4500,
  collected: false,
  collected_at: null,
  label_url: null,
  last_error: null,
  last_synced_at: null,
  created_at: "2026-12-21T08:00:00.000Z",
  updated_at: "2026-12-22T08:00:00.000Z",
};

describe("MCP carrier dispatch", () => {
  beforeEach(() => {
    carrierStub.state.territories = DEFAULT_TERRITORIES.map((t) => ({ ...t }));
    carrierStub.state.hubs = DEFAULT_HUBS.map((h) => ({ ...h }));
    carrierStub.state.created = [];
    carrierStub.state.failCreate = null;
    carrierStub.state.labelUrl = "https://labels.test/ZR-TRACK-1.pdf";
    carrierStub.state.parcelState = { stateRaw: null, situationRaw: null, isReturn: false };
    carrierStub.state.failSync = null;
    carrierStub.state.canceled = [];
    carrierStub.state.failCancel = null;
    carrierStub.state.quotePrice = 400;
    carrierStub.state.quoteDeliveryType = "home";
    carrierStub.state.failQuote = null;
  });

  it("auto-resolves the territory, creates the parcel, updates the order and is idempotent", async () => {
    const { handler, fake } = setupWithZr();
    const res = await call(handler, "send_order_to_carrier", { order: "DZ-1042" });
    expect(res).toMatchObject({
      already_sent: false,
      order_id: O1,
      order_number: "DZ-1042",
      carrier: "ZR Express",
      carrier_key: "zrexpress",
      status: "shipped",
      from_status: "new",
      delivery_type: "home",
      tracking_number: "ZR-TRACK-1",
      provider_status: "created",
      label_url: "https://labels.test/ZR-TRACK-1.pdf",
      cod_amount: 4500,
    });
    expect(typeof res.shipment_id).toBe("string");

    expect(carrierStub.state.created).toHaveLength(1);
    expect(carrierStub.state.created[0]).toMatchObject({
      orderId: O1,
      orderNumber: "DZ-1042",
      customerName: "Ahmed Benali",
      phone: "0551234567",
      wilaya: "Alger",
      commune: "Bab Ezzouar",
      deliveryType: "home",
      amount: 4500,
      cityTerritoryId: CARRIER_CITY_ID,
      districtTerritoryId: CARRIER_DISTRICT_ID,
      hubId: null,
    });
    expect(carrierStub.state.created[0].items).toEqual([
      { name: "Smart Watch Ultra", sku: null, quantity: 1, price: 4000 },
    ]);

    const order = fake.getRows("orders").find((row) => row["id"] === O1)!;
    expect(order).toMatchObject({
      status: "shipped",
      carrier: "ZR Express",
      tracking_number: "ZR-TRACK-1",
    });
    const shipment = fake
      .getRows("shipments")
      .find((row) => row["order_id"] === O1 && row["carrier_key"] === "zrexpress")!;
    expect(shipment).toMatchObject({
      store_id: STORE_ID,
      carrier: "ZR Express",
      carrier_key: "zrexpress",
      status: "created",
      provider_id: "parcel-1",
      tracking_number: "ZR-TRACK-1",
      provider_status: "created",
      label_url: "https://labels.test/ZR-TRACK-1.pdf",
      cod_amount: 4500,
      collected: false,
    });
    const event = fake.getRows("order_events").find((row) => row["order_id"] === O1)!;
    expect(event).toMatchObject({
      type: "status",
      from_status: "new",
      to_status: "shipped",
      note: "ZR Express",
    });
    const log = fake.getRows("carrier_logs").find((row) => row["order_id"] === O1)!;
    expect(log).toMatchObject({
      store_id: STORE_ID,
      carrier: "zrexpress",
      action: "send",
      status: "ok",
    });

    const again = await call(handler, "send_order_to_carrier", { order: "DZ-1042" });
    expect(again).toMatchObject({
      already_sent: true,
      tracking_number: "ZR-TRACK-1",
      shipment_id: shipment["id"],
      order_status: "shipped",
    });
    expect(carrierStub.state.created).toHaveLength(1);
  });

  it("lists candidate communes when unresolved and accepts explicit territory ids", async () => {
    const { handler } = setupWithZr();
    carrierStub.state.territories = DEFAULT_TERRITORIES.filter((t) => t.name !== "Bab Ezzouar");

    const msg = await callError(handler, "send_order_to_carrier", { order: "DZ-1042" });
    expect(msg).toContain('Could not match commune "Bab Ezzouar"');
    expect(msg).toContain("Alger Centre");
    expect(msg).toContain(CARRIER_OTHER_COMMUNE_ID);
    expect(msg).toContain("district_territory_id");
    expect(carrierStub.state.created).toHaveLength(0);

    const res = await call(handler, "send_order_to_carrier", {
      order: "DZ-1042",
      district_territory_id: CARRIER_DISTRICT_ID,
    });
    expect(res).toMatchObject({ already_sent: false, tracking_number: "ZR-TRACK-1" });
    expect(carrierStub.state.created[0]).toMatchObject({
      cityTerritoryId: CARRIER_CITY_ID,
      districtTerritoryId: CARRIER_DISTRICT_ID,
    });
  });

  it("reports unknown wilayas and other stores' orders", async () => {
    const { handler } = setupWithZr();
    carrierStub.state.territories = [
      {
        id: CARRIER_CITY_ID,
        code: 31,
        name: "Oran",
        level: "wilaya",
        parentId: null,
        hasHomeDelivery: true,
        hasPickupPoint: true,
      },
    ];
    const wilayaMsg = await callError(handler, "send_order_to_carrier", { order: "DZ-1042" });
    expect(wilayaMsg).toContain('Could not match wilaya "Alger"');
    expect(wilayaMsg).toContain("city_territory_id");
    expect(await callError(handler, "send_order_to_carrier", { order: "DZ-2001" })).toContain(
      "Order not found",
    );
  });

  it("asks for a pickup hub for desk delivery and sends with hub_id", async () => {
    const { handler, fake } = setupWithZr();
    const msg = await callError(handler, "send_order_to_carrier", {
      order: "DZ-1042",
      delivery_type: "desk",
    });
    expect(msg).toContain("Desk delivery requires hub_id");
    expect(msg).toContain("Alger Centre Hub");
    expect(msg).toContain(CARRIER_HUB_ID);
    expect(fake.getRows("orders").find((row) => row["id"] === O1)!["delivery_type"]).toBe("home");
    expect(carrierStub.state.created).toHaveLength(0);

    const res = await call(handler, "send_order_to_carrier", {
      order: "DZ-1042",
      delivery_type: "desk",
      hub_id: CARRIER_HUB_ID,
    });
    expect(res.delivery_type).toBe("desk");
    expect(carrierStub.state.created[0]).toMatchObject({
      deliveryType: "desk",
      hubId: CARRIER_HUB_ID,
    });
    expect(fake.getRows("orders").find((row) => row["id"] === O1)!["delivery_type"]).toBe("desk");
  });

  it("rejects invalid or unconnected carriers and leaves the order untouched when the carrier fails", async () => {
    const { handler: unconnected } = setup();
    expect(await callError(unconnected, "send_order_to_carrier", { order: "DZ-1042" })).toContain(
      "not connected",
    );

    const { handler, fake } = setupWithZr();
    expect(
      await callError(handler, "send_order_to_carrier", { order: "DZ-1042", carrier: "dhl" }),
    ).toContain("Invalid carrier");

    carrierStub.state.failCreate = new CarrierHttpError(0, "authFailed");
    const failMsg = await callError(handler, "send_order_to_carrier", { order: "DZ-1042" });
    expect(failMsg).toContain("authFailed");
    const order = fake.getRows("orders").find((row) => row["id"] === O1)!;
    expect(order["status"]).toBe("new");
    expect(order["carrier"]).toBe("Yalidine");
    expect(
      fake
        .getRows("shipments")
        .filter((row) => row["order_id"] === O1 && row["carrier_key"] === "zrexpress"),
    ).toHaveLength(0);
    const errLog = fake
      .getRows("carrier_logs")
      .find((row) => row["order_id"] === O1 && row["status"] === "error")!;
    expect(errLog).toMatchObject({ action: "send", carrier: "zrexpress" });
  });

  it("cancel_shipment cancels the carrier parcel and is idempotent", async () => {
    const { handler, fake } = setupWithZr({ shipments: [{ ...ZR_ORDER_SHIPMENT }] });
    const res = await call(handler, "cancel_shipment", { order: "DZ-1042" });
    expect(res).toMatchObject({
      order_id: O1,
      carrier: "ZR Express",
      carrier_key: "zrexpress",
      tracking_number: "ZR-TRACK-1",
      already_cancelled: false,
      status: "cancelled",
      provider_status: "cancelled",
    });
    expect(carrierStub.state.canceled).toEqual(["parcel-1"]);
    expect(fake.getRows("shipments").find((row) => row["id"] === SHIP_ZR_ID)).toMatchObject({
      status: "cancelled",
      provider_status: "cancelled",
    });
    const log = fake
      .getRows("carrier_logs")
      .find((row) => row["action"] === "cancel" && row["status"] === "ok")!;
    expect(log).toMatchObject({ carrier: "zrexpress", store_id: STORE_ID, order_id: O1 });

    const again = await call(handler, "cancel_shipment", { shipment_id: SHIP_ZR_ID });
    expect(again).toMatchObject({ already_cancelled: true, status: "cancelled" });
    expect(carrierStub.state.canceled).toHaveLength(1);

    carrierStub.state.failCancel = new CarrierHttpError(0, "cancelFailed");
    const failing = setupWithZr({ shipments: [{ ...ZR_ORDER_SHIPMENT }] });
    expect(await callError(failing.handler, "cancel_shipment", { order: "DZ-1042" })).toContain(
      "cancelFailed",
    );
    expect(
      failing.fake.getRows("shipments").find((row) => row["id"] === SHIP_ZR_ID)!["status"],
    ).toBe("in_transit");
    expect(
      failing.fake
        .getRows("carrier_logs")
        .find((row) => row["action"] === "cancel" && row["status"] === "error"),
    ).toBeTruthy();
  });

  it("sync_shipment pulls the latest status and marks the order delivered", async () => {
    const { handler, fake } = setupWithZr({ shipments: [{ ...ZR_ORDER_SHIPMENT }] });
    carrierStub.state.parcelState = { stateRaw: "delivered", situationRaw: null, isReturn: false };
    const res = await call(handler, "sync_shipment", { order: "DZ-1042" });
    expect(res).toMatchObject({
      order_id: O1,
      carrier: "zrexpress",
      provider_status: "delivered",
      order_status: "delivered",
      return_pending: false,
      raw_status: "delivered",
      status: "delivered",
    });
    expect(res.shipment).toMatchObject({ status: "delivered", provider_status: "delivered" });
    expect(fake.getRows("orders").find((row) => row["id"] === O1)!["status"]).toBe("delivered");
    expect(
      fake
        .getRows("order_events")
        .find((row) => row["order_id"] === O1 && row["to_status"] === "delivered"),
    ).toBeTruthy();
    expect(
      fake
        .getRows("carrier_logs")
        .find((row) => row["action"] === "sync" && row["status"] === "ok"),
    ).toMatchObject({ carrier: "zrexpress", order_id: O1 });

    carrierStub.state.parcelState = { stateRaw: "weird", situationRaw: null, isReturn: false };
    const unknown = setupWithZr({ shipments: [{ ...ZR_ORDER_SHIPMENT }] });
    const res2 = await call(unknown.handler, "sync_shipment", { shipment_id: SHIP_ZR_ID });
    expect(res2).toMatchObject({ provider_status: "unknown", raw_status: "weird" });
    expect(
      unknown.fake.getRows("shipments").find((row) => row["id"] === SHIP_ZR_ID)!["last_error"],
    ).toBe("weird");

    carrierStub.state.failSync = new CarrierHttpError(0, "notFound");
    const failing = setupWithZr({ shipments: [{ ...ZR_ORDER_SHIPMENT }] });
    expect(await callError(failing.handler, "sync_shipment", { order: "DZ-1042" })).toContain(
      "notFound",
    );
    expect(
      failing.fake
        .getRows("carrier_logs")
        .find((row) => row["action"] === "sync" && row["status"] === "error"),
    ).toBeTruthy();
  });

  it("get_delivery_rate returns the fee, pickup hubs and territory before shipping", async () => {
    const { handler } = setupWithZr();
    const res = await call(handler, "get_delivery_rate", {
      wilaya: "Alger",
      commune: "Bab Ezzouar",
    });
    expect(res).toMatchObject({
      carrier: "ZR Express",
      carrier_key: "zrexpress",
      wilaya: "Alger",
      commune: "Bab Ezzouar",
      delivery_type: "home",
      currency: "DZD",
      delivery_fee: 400,
      fee_available: true,
      hub_count: 1,
    });
    expect(res.territory).toMatchObject({
      matched: true,
      city_territory_id: CARRIER_CITY_ID,
      district_territory_id: CARRIER_DISTRICT_ID,
    });
    expect(res.hubs[0]).toMatchObject({
      id: CARRIER_HUB_ID,
      name: "Alger Centre Hub",
      is_pickup_point: true,
    });
    expect(carrierStub.state.quoteDeliveryType).toBe("home");

    const desk = await call(handler, "get_delivery_rate", {
      wilaya: "Alger",
      delivery_type: "desk",
    });
    expect(desk.delivery_type).toBe("desk");
    expect(carrierStub.state.quoteDeliveryType).toBe("desk");

    carrierStub.state.failQuote = new CarrierHttpError(0, "rateNotFound");
    const noFee = await call(handler, "get_delivery_rate", { wilaya: "Alger" });
    expect(noFee).toMatchObject({ delivery_fee: null, fee_available: false });
    expect(typeof noFee.note).toBe("string");
    expect(noFee.note.length).toBeGreaterThan(0);

    carrierStub.state.failQuote = null;
    const unclear = await call(handler, "get_delivery_rate", {
      wilaya: "Alger",
      commune: "Nowhere",
    });
    expect(unclear.territory.matched).toBe(false);
    expect(unclear.territory.candidates.length).toBeGreaterThan(0);

    expect(await callError(handler, "get_delivery_rate", {})).toContain("wilaya is required");
    expect(
      await callError(handler, "get_delivery_rate", { wilaya: "Alger", carrier: "dhl" }),
    ).toContain("Invalid carrier");
  });

  it("get_delivery_rate reports an unconnected carrier", async () => {
    const { handler } = setup();
    expect(await callError(handler, "get_delivery_rate", { wilaya: "Alger" })).toContain(
      "not connected",
    );
  });

  it("get_bordereau regenerates expired label links for one or more orders", async () => {
    const { handler, fake } = setupWithZr();
    const res = await call(handler, "get_bordereau", { orders: ["DZ-1043", "DZ-9999"] });
    expect(res.count).toBe(1);
    expect(res.failed_count).toBe(1);
    expect(res.labels[0]).toMatchObject({
      order_id: O2,
      order_number: "DZ-1043",
      carrier: "ZR Express",
      carrier_key: "zrexpress",
      tracking_number: "ZR-998877",
      label_url: "https://labels.test/ZR-TRACK-1.pdf",
    });
    expect(fake.getRows("shipments").find((row) => row["id"] === "ship-2")!["label_url"]).toBe(
      "https://labels.test/ZR-TRACK-1.pdf",
    );
    expect(res.failed[0]).toMatchObject({ order: "DZ-9999" });
    expect(
      fake
        .getRows("carrier_logs")
        .find((row) => row["action"] === "label" && row["status"] === "ok"),
    ).toMatchObject({ carrier: "zrexpress", order_id: O2 });

    const single = await call(handler, "get_bordereau", { order: "DZ-1043" });
    expect(single.count).toBe(1);
    expect(single.labels[0].tracking_number).toBe("ZR-998877");

    const missing = await call(handler, "get_bordereau", { order: "DZ-9999" });
    expect(missing).toMatchObject({ count: 0, failed_count: 1 });
    expect(await callError(handler, "get_bordereau", {})).toContain("Provide order or orders");
  });
});

// ---------------------------------------------------------------------------
// API key auth (edge function)
// ---------------------------------------------------------------------------

describe("MCP API key authentication", () => {
  it("extracts keys from Authorization: Bearer or x-api-key", () => {
    const makeHeaders = (entries: Record<string, string>) => ({
      get: (name: string) => entries[name.toLowerCase()] ?? null,
    });
    expect(extractApiKey(makeHeaders({ authorization: "Bearer cy_abc" }))).toBe("cy_abc");
    expect(extractApiKey(makeHeaders({ "x-api-key": "cy_xyz" }))).toBe("cy_xyz");
    expect(extractApiKey(makeHeaders({ authorization: "Basic nope" }))).toBeNull();
    expect(extractApiKey(makeHeaders({}))).toBeNull();
  });

  it("accepts active keys, rejects revoked/unknown/missing keys and touches last_used_at", async () => {
    const hash = await sha256Hex("cy_live_key");
    const fake = createFakeSupabase({
      api_keys: [
        {
          id: "key-1",
          store_id: STORE_ID,
          key_hash: hash,
          revoked_at: null,
          created_by: USER_ID,
          name: "Qoder",
          key_prefix: "cy_live",
          last_used_at: null,
        },
        {
          id: "key-2",
          store_id: STORE_ID,
          key_hash: await sha256Hex("cy_revoked_key"),
          revoked_at: "2026-12-01T00:00:00.000Z",
          created_by: USER_ID,
          name: "Old",
          key_prefix: "cy_revo",
          last_used_at: null,
        },
      ],
    });

    const ok = await authenticateMcpToken(fake.client, "cy_live_key");
    expect(ok).toEqual({ ok: true, keyId: "key-1", storeId: STORE_ID, userId: USER_ID });
    expect(
      fake.getRows("api_keys").find((row) => row["id"] === "key-1")!["last_used_at"],
    ).toBeTruthy();

    expect(await authenticateMcpToken(fake.client, "cy_revoked_key")).toMatchObject({
      ok: false,
      status: 401,
    });
    expect(await authenticateMcpToken(fake.client, "cy_unknown")).toMatchObject({
      ok: false,
      status: 401,
    });
    expect(await authenticateMcpToken(fake.client, null)).toMatchObject({ ok: false, status: 401 });
  });
});

// ---------------------------------------------------------------------------
// OAuth 2.1 authorization server (edge function)
// ---------------------------------------------------------------------------

const OAUTH_BASE = "https://demo.supabase.co/functions/v1/mcp";
const OAUTH_REDIRECT = "https://chatgpt.com/connector_platform_oauth_redirect";
const OAUTH_USER = "user-oauth-1";
const OAUTH_TOKEN = "supabase-user-jwt";

async function createOAuthHarness() {
  // Start in the future so token expiry (handler clock) is always after real now.
  let clock = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const fake = createFakeSupabase(
    {
      stores: [
        { id: STORE_ID, owner_id: OAUTH_USER, name: "Store One" },
        { id: OTHER_STORE, owner_id: "someone-else", name: "Other Store" },
      ],
      user_roles: [{ id: "role-1", store_id: STORE_ID, user_id: OAUTH_USER, role: "owner" }],
    },
    { [OAUTH_TOKEN]: { id: OAUTH_USER, email: "merchant@example.com" } },
  );
  const deps = {
    admin: fake.client,
    publicBaseUrl: OAUTH_BASE,
    appUrl: "https://app.codyou.test",
    now: () => clock,
  };
  const verifier = "v".repeat(20) + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0";
  const challenge = await pkceS256(verifier);

  const call = (pathWithQuery: string, init: RequestInit = {}) => {
    const subPath = pathWithQuery.split("?")[0]!;
    return handleOAuthRequest(new Request(`${OAUTH_BASE}${pathWithQuery}`, init), subPath, deps);
  };
  const register = async (overrides: Row = {}) => {
    const res = await call("/oauth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_name: "ChatGPT",
        redirect_uris: [OAUTH_REDIRECT],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
        ...overrides,
      }),
    });
    return { res, body: (await res.json()) as any };
  };
  const authParams = (clientId: string, overrides: Record<string, string | null> = {}) => {
    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: OAUTH_REDIRECT,
      code_challenge: challenge,
      code_challenge_method: "S256",
      state: "st-123",
      scope: "mcp",
      resource: OAUTH_BASE,
    });
    for (const [key, value] of Object.entries(overrides)) {
      if (value === null) params.delete(key);
      else params.set(key, value);
    }
    return params;
  };
  const decide = (params: URLSearchParams, body: Row = {}) =>
    call("/oauth/authorize", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${OAUTH_TOKEN}` },
      body: JSON.stringify({
        client_id: params.get("client_id"),
        redirect_uri: params.get("redirect_uri"),
        state: params.get("state"),
        code_challenge: params.get("code_challenge"),
        code_challenge_method: params.get("code_challenge_method"),
        scope: params.get("scope"),
        resource: params.get("resource"),
        store_id: STORE_ID,
        decision: "approve",
        ...body,
      }),
    });
  const tokenRequest = (fields: Record<string, string>) =>
    call("/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    });
  const authorizeCode = async () => {
    const { body: client } = await register();
    const params = authParams(client.client_id);
    const decisionRes = await decide(params);
    const decisionBody = (await decisionRes.json()) as any;
    const code = new URL(String(decisionBody["redirect_url"])).searchParams.get("code")!;
    return { client, params, code };
  };
  const exchange = async (clientId: string, code: string, extra: Record<string, string> = {}) => {
    const res = await tokenRequest({
      grant_type: "authorization_code",
      code,
      redirect_uri: OAUTH_REDIRECT,
      client_id: clientId,
      code_verifier: verifier,
      resource: OAUTH_BASE,
      ...extra,
    });
    return { res, body: (await res.json()) as any };
  };

  return {
    fake,
    deps,
    verifier,
    challenge,
    call,
    register,
    authParams,
    decide,
    tokenRequest,
    authorizeCode,
    exchange,
    advance: (ms: number) => {
      clock = new Date(clock.getTime() + ms);
    },
  };
}

describe("MCP OAuth 2.1", () => {
  it("extracts the OAuth sub-path from every gateway shape", () => {
    expect(extractOAuthSubPath("/functions/v1/mcp")).toBeNull();
    expect(extractOAuthSubPath("/functions/v1/mcp/")).toBeNull();
    expect(extractOAuthSubPath("/functions/v1/mcp/oauth/token")).toBe("/oauth/token");
    expect(extractOAuthSubPath("/functions/v1/mcp/.well-known/oauth-protected-resource")).toBe(
      "/.well-known/oauth-protected-resource",
    );
    expect(extractOAuthSubPath("/mcp/oauth/register/")).toBe("/oauth/register");
    expect(extractOAuthSubPath("/oauth/authorize")).toBe("/oauth/authorize");
    expect(resourceMetadataUrl(OAUTH_BASE)).toBe(
      `${OAUTH_BASE}/.well-known/oauth-protected-resource`,
    );
  });

  it("serves protected resource and authorization server metadata", async () => {
    const h = await createOAuthHarness();
    const prmRes = await h.call("/.well-known/oauth-protected-resource");
    expect(prmRes.status).toBe(200);
    expect(await prmRes.json()).toMatchObject({
      resource: OAUTH_BASE,
      authorization_servers: [`${OAUTH_BASE}/oauth`],
      bearer_methods_supported: ["header"],
      scopes_supported: ["mcp"],
    });

    for (const path of [
      "/.well-known/oauth-authorization-server",
      "/.well-known/openid-configuration",
      "/oauth/.well-known/oauth-authorization-server",
      "/oauth/.well-known/openid-configuration",
    ]) {
      const res = await h.call(path);
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({
        issuer: `${OAUTH_BASE}/oauth`,
        authorization_endpoint: `${OAUTH_BASE}/oauth/authorize`,
        token_endpoint: `${OAUTH_BASE}/oauth/token`,
        registration_endpoint: `${OAUTH_BASE}/oauth/register`,
        revocation_endpoint: `${OAUTH_BASE}/oauth/revoke`,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        token_endpoint_auth_methods_supported: ["none"],
        code_challenge_methods_supported: ["S256"],
      });
    }
    expect((await h.call("/oauth/token")).status).toBe(405);
    expect((await h.call("/oauth/unknown")).status).toBe(404);
  });

  it("registers clients dynamically and validates redirect URIs", async () => {
    const h = await createOAuthHarness();
    const { res, body } = await h.register();
    expect(res.status).toBe(201);
    expect(String(body["client_id"])).toMatch(/^cody_client_[0-9a-f]{32}$/);
    expect(body).toMatchObject({
      client_name: "ChatGPT",
      redirect_uris: [OAUTH_REDIRECT],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: "mcp",
    });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(h.fake.getRows("mcp_oauth_clients")).toHaveLength(1);

    for (const bad of [
      { redirect_uris: [] },
      { redirect_uris: ["http://chatgpt.com/callback"] },
      { redirect_uris: ["https://chatgpt.com/cb#frag"] },
      { redirect_uris: ["javascript:alert(1)"] },
    ]) {
      const badResult = await h.register(bad);
      expect(badResult.res.status).toBe(400);
      expect(badResult.body["error"]).toBe("invalid_redirect_uri");
    }
    const localhost = await h.register({ redirect_uris: ["http://localhost:8080/callback"] });
    expect(localhost.res.status).toBe(201);
    const badGrant = await h.register({ grant_types: ["client_credentials"] });
    expect(badGrant.res.status).toBe(400);
    expect(badGrant.body["error"]).toBe("invalid_client_metadata");
    const badJson = await h.call("/oauth/register", { method: "POST", body: "not json" });
    expect(badJson.status).toBe(400);
  });

  it("redirects authorize requests to the app consent page and validates parameters", async () => {
    const h = await createOAuthHarness();
    const { body: client } = await h.register();
    const APP_PAGE = "https://app.codyou.test/oauth/authorize";

    const res = await h.call(`/oauth/authorize?${h.authParams(client.client_id).toString()}`);
    expect(res.status).toBe(302);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const appPage = new URL(res.headers.get("location")!);
    expect(`${appPage.origin}${appPage.pathname}`).toBe(APP_PAGE);
    expect(appPage.searchParams.get("client_id")).toBe(client.client_id);
    expect(appPage.searchParams.get("redirect_uri")).toBe(OAUTH_REDIRECT);
    expect(appPage.searchParams.get("state")).toBe("st-123");
    expect(appPage.searchParams.get("code_challenge")).toBe(h.challenge);
    expect(appPage.searchParams.get("code_challenge_method")).toBe("S256");
    expect(appPage.searchParams.get("response_type")).toBe("code");
    expect(appPage.searchParams.get("resource")).toBe(OAUTH_BASE);
    expect(appPage.searchParams.get("oauth_error")).toBeNull();

    // A single registered redirect_uri is filled in when the client omits it.
    const noRedirect = h.authParams(client.client_id, { redirect_uri: null });
    const filled = await h.call(`/oauth/authorize?${noRedirect.toString()}`);
    expect(filled.status).toBe(302);
    const filledUrl = new URL(filled.headers.get("location")!);
    expect(`${filledUrl.origin}${filledUrl.pathname}`).toBe(APP_PAGE);
    expect(filledUrl.searchParams.get("redirect_uri")).toBe(OAUTH_REDIRECT);

    // Unknown clients and unregistered redirect URIs never redirect to the client.
    const unknown = await h.call(
      `/oauth/authorize?${h.authParams("cody_client_missing").toString()}`,
    );
    expect(unknown.status).toBe(302);
    const unknownUrl = new URL(unknown.headers.get("location")!);
    expect(`${unknownUrl.origin}${unknownUrl.pathname}`).toBe(APP_PAGE);
    expect(unknownUrl.searchParams.get("oauth_error")).toBe("invalid_client");

    const badRedirect = await h.call(
      `/oauth/authorize?${h
        .authParams(client.client_id, { redirect_uri: "https://evil.example/cb" })
        .toString()}`,
    );
    expect(badRedirect.status).toBe(302);
    const badLocation = badRedirect.headers.get("location")!;
    expect(badLocation).not.toContain("evil.example");
    const badUrl = new URL(badLocation);
    expect(`${badUrl.origin}${badUrl.pathname}`).toBe(APP_PAGE);
    expect(badUrl.searchParams.get("oauth_error")).toBe("invalid_redirect_uri");

    // Parameter errors are reported back to the client's registered redirect URI.
    const cases: Array<[Record<string, string | null>, string]> = [
      [{ code_challenge: null }, "invalid_request"],
      [{ code_challenge: "short" }, "invalid_request"],
      [{ code_challenge_method: "plain" }, "invalid_request"],
      [{ response_type: "token" }, "unsupported_response_type"],
      [{ scope: "admin" }, "invalid_scope"],
      [{ resource: "https://other.example/mcp" }, "invalid_target"],
    ];
    for (const [overrides, error] of cases) {
      const res = await h.call(
        `/oauth/authorize?${h.authParams(client.client_id, overrides).toString()}`,
      );
      expect(res.status).toBe(302);
      const location = new URL(res.headers.get("location")!);
      expect(`${location.origin}${location.pathname}`).toBe(OAUTH_REDIRECT);
      expect(location.searchParams.get("error")).toBe(error);
      expect(location.searchParams.get("state")).toBe("st-123");
    }
  });

  it("requires a signed-in COD YOU user with store access before issuing a code", async () => {
    const h = await createOAuthHarness();
    const { body: client } = await h.register();
    const params = h.authParams(client.client_id);

    const info = await h.call(`/oauth/client-info?client_id=${client.client_id}`);
    expect(await info.json()).toEqual({ client_id: client.client_id, client_name: "ChatGPT" });

    expect((await h.call("/oauth/stores")).status).toBe(401);
    const stores = await h.call("/oauth/stores", {
      headers: { Authorization: `Bearer ${OAUTH_TOKEN}` },
    });
    expect(await stores.json()).toEqual({
      stores: [{ id: STORE_ID, name: "Store One" }],
      user: { email: "merchant@example.com" },
    });

    const anon = await h.call("/oauth/authorize", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer nope" },
      body: JSON.stringify({
        client_id: client.client_id,
        redirect_uri: OAUTH_REDIRECT,
        decision: "approve",
      }),
    });
    expect(anon.status).toBe(401);

    const foreign = await h.decide(params, { store_id: OTHER_STORE });
    expect(foreign.status).toBe(403);
    expect(((await foreign.json()) as Row)["error"]).toBe("access_denied");

    const denied = await h.decide(params, { decision: "deny" });
    expect(denied.status).toBe(200);
    const deniedUrl = new URL(String(((await denied.json()) as Row)["redirect_url"]));
    expect(deniedUrl.searchParams.get("error")).toBe("access_denied");
    expect(deniedUrl.searchParams.get("state")).toBe("st-123");
    expect(h.fake.getRows("mcp_oauth_codes")).toHaveLength(0);

    const approved = await h.decide(params);
    expect(approved.status).toBe(200);
    const redirectUrl = new URL(String(((await approved.json()) as Row)["redirect_url"]));
    expect(`${redirectUrl.origin}${redirectUrl.pathname}`).toBe(OAUTH_REDIRECT);
    expect(redirectUrl.searchParams.get("state")).toBe("st-123");
    const code = redirectUrl.searchParams.get("code")!;
    expect(code.startsWith("cody_oc_")).toBe(true);

    const rows = h.fake.getRows("mcp_oauth_codes");
    expect(rows).toHaveLength(1);
    expect(rows[0]!["code_hash"]).toBe(await sha256Hex(code));
    expect(rows[0]!["code_hash"]).not.toBe(code);
    expect(rows[0]).toMatchObject({
      store_id: STORE_ID,
      user_id: OAUTH_USER,
      client_id: client.client_id,
      code_challenge: h.challenge,
      code_challenge_method: "S256",
      scope: "mcp",
    });
  });

  it("exchanges codes with PKCE, rejects bad verifiers and burns replayed or expired codes", async () => {
    const h = await createOAuthHarness();
    const { client, code } = await h.authorizeCode();

    const wrongVerifier = await h.exchange(client.client_id, code, {
      code_verifier: "x".repeat(50),
    });
    expect(wrongVerifier.res.status).toBe(400);
    expect(wrongVerifier.body["error"]).toBe("invalid_grant");

    const other = await h.register();
    const wrongClient = await h.exchange(String(other.body["client_id"]), code);
    expect(wrongClient.res.status).toBe(400);
    expect(wrongClient.body["error"]).toBe("invalid_grant");

    const wrongRedirect = await h.exchange(client.client_id, code, {
      redirect_uri: "https://chatgpt.com/other",
    });
    expect(wrongRedirect.res.status).toBe(400);

    const failed = await h.tokenRequest({
      grant_type: "authorization_code",
      code,
      redirect_uri: OAUTH_REDIRECT,
    });
    expect(failed.status).toBe(400);
    expect(((await failed.json()) as Row)["error"]).toBe("invalid_request");

    // The failed attempts do not consume the code.
    const ok = await h.exchange(client.client_id, code);
    expect(ok.res.status).toBe(200);
    expect(ok.res.headers.get("cache-control")).toBe("no-store");
    expect(String(ok.body["access_token"])).toMatch(/^cody_oa_/);
    expect(String(ok.body["refresh_token"])).toMatch(/^cody_or_/);
    expect(ok.body).toMatchObject({ token_type: "Bearer", expires_in: 3600, scope: "mcp" });

    const rows = h.fake.getRows("mcp_oauth_tokens");
    expect(rows).toHaveLength(2);
    expect(rows.some((row) => row["token_hash"] === ok.body["access_token"])).toBe(false);
    expect(rows.every((row) => String(row["family_id"]).length > 0)).toBe(true);

    // Replaying the consumed code fails and revokes every token minted from it.
    const replay = await h.exchange(client.client_id, code);
    expect(replay.res.status).toBe(400);
    expect(replay.body["error"]).toBe("invalid_grant");
    expect(h.fake.getRows("mcp_oauth_tokens").every((row) => Boolean(row["revoked_at"]))).toBe(
      true,
    );
    expect(
      await authenticateMcpToken(h.fake.client, String(ok.body["access_token"])),
    ).toMatchObject({ ok: false, status: 401 });

    // Expired codes are rejected.
    const second = await h.authorizeCode();
    h.advance(11 * 60 * 1000);
    const expired = await h.exchange(second.client.client_id, second.code);
    expect(expired.res.status).toBe(400);
    expect(expired.body["error"]).toBe("invalid_grant");
  });

  it("rotates refresh tokens and revokes the family when an old refresh token is replayed", async () => {
    const h = await createOAuthHarness();
    const { client, code } = await h.authorizeCode();
    const first = await h.exchange(client.client_id, code);
    expect(first.res.status).toBe(200);

    const refreshed = await h.tokenRequest({
      grant_type: "refresh_token",
      refresh_token: String(first.body["refresh_token"]),
      client_id: client.client_id,
    });
    expect(refreshed.status).toBe(200);
    const second = (await refreshed.json()) as any;
    expect(second["access_token"]).not.toBe(first.body["access_token"]);
    expect(second["refresh_token"]).not.toBe(first.body["refresh_token"]);
    expect((await authenticateMcpToken(h.fake.client, String(second["access_token"]))).ok).toBe(
      true,
    );
    expect(
      (await authenticateMcpToken(h.fake.client, String(first.body["refresh_token"]))).ok,
    ).toBe(false);

    const wrongClient = await h.tokenRequest({
      grant_type: "refresh_token",
      refresh_token: String(first.body["refresh_token"]),
      client_id: String((await h.register()).body["client_id"]),
    });
    expect(wrongClient.status).toBe(400);

    // Replaying the rotated refresh token revokes every token in the family.
    const replay = await h.tokenRequest({
      grant_type: "refresh_token",
      refresh_token: String(first.body["refresh_token"]),
      client_id: client.client_id,
    });
    expect(replay.status).toBe(400);
    expect(((await replay.json()) as Row)["error"]).toBe("invalid_grant");
    expect((await authenticateMcpToken(h.fake.client, String(second["access_token"]))).ok).toBe(
      false,
    );
    const afterBurn = await h.tokenRequest({
      grant_type: "refresh_token",
      refresh_token: String(second["refresh_token"]),
      client_id: client.client_id,
    });
    expect(afterBurn.status).toBe(400);
  });

  it("accepts OAuth access tokens for MCP requests and rejects expired or revoked ones", async () => {
    const h = await createOAuthHarness();
    const { client, code } = await h.authorizeCode();
    const tokens = await h.exchange(client.client_id, code);
    const accessToken = String(tokens.body["access_token"]);
    const refreshToken = String(tokens.body["refresh_token"]);

    const auth = await authenticateMcpToken(h.fake.client, accessToken);
    expect(auth).toMatchObject({ ok: true, storeId: STORE_ID, userId: OAUTH_USER });
    expect(auth.ok && auth.keyId.startsWith("oauth:")).toBe(true);

    const handler = createMcpHandler({
      client: h.fake.client,
      ctx: { storeId: STORE_ID, userId: OAUTH_USER },
    });
    const list = await handleMcpRequest(handler, { jsonrpc: "2.0", id: 1, method: "tools/list" });
    expect(list.status).toBe(200);
    expect((list.body as Row)["result"]).toMatchObject({ tools: expect.any(Array) });

    // Expire the access token: it is rejected, but the refresh token still rotates.
    const accessRow = h.fake
      .getRows("mcp_oauth_tokens")
      .find((row) => row["token_type"] === "access")!;
    accessRow["expires_at"] = new Date(Date.now() - 1000).toISOString();
    expect(await authenticateMcpToken(h.fake.client, accessToken)).toMatchObject({
      ok: false,
      status: 401,
    });

    h.advance(2 * 60 * 60 * 1000);
    const refreshed = await h.tokenRequest({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: client.client_id,
    });
    expect(refreshed.status).toBe(200);
    const fresh = (await refreshed.json()) as any;
    expect((await authenticateMcpToken(h.fake.client, String(fresh["access_token"]))).ok).toBe(
      true,
    );

    // Revoking the refresh token kills the family; unknown tokens still return 200.
    const revoke = await h.call("/oauth/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        token: String(fresh["refresh_token"]),
        client_id: client.client_id,
      }).toString(),
    });
    expect(revoke.status).toBe(200);
    expect((await authenticateMcpToken(h.fake.client, String(fresh["access_token"]))).ok).toBe(
      false,
    );
    const unknownRevoke = await h.call("/oauth/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: "cody_or_unknown" }).toString(),
    });
    expect(unknownRevoke.status).toBe(200);
  });
});
