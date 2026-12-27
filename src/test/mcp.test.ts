import { describe, expect, it } from "vitest";
import { sha256Hex } from "../../supabase/functions/_shared/helpers";
import { authenticateApiKey, extractApiKey } from "../../supabase/functions/_shared/mcp/auth";
import {
  handleMcpRequest,
  LATEST_PROTOCOL_VERSION,
  parseErrorResponse,
  SERVER_NAME,
  SERVER_VERSION,
} from "../../supabase/functions/_shared/mcp/protocol";
import { createMcpHandler } from "../../supabase/functions/_shared/mcp/server";
import { MCP_TOOLS } from "../../supabase/functions/_shared/mcp/tools";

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

function createFakeSupabase(seed: Record<string, Row[]> = {}) {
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
    expect(tools).toHaveLength(14);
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

    const ok = await authenticateApiKey(fake.client, "cy_live_key");
    expect(ok).toEqual({ ok: true, keyId: "key-1", storeId: STORE_ID, userId: USER_ID });
    expect(
      fake.getRows("api_keys").find((row) => row["id"] === "key-1")!["last_used_at"],
    ).toBeTruthy();

    expect(await authenticateApiKey(fake.client, "cy_revoked_key")).toMatchObject({
      ok: false,
      status: 401,
    });
    expect(await authenticateApiKey(fake.client, "cy_unknown")).toMatchObject({
      ok: false,
      status: 401,
    });
    expect(await authenticateApiKey(fake.client, null)).toMatchObject({ ok: false, status: 401 });
  });
});
