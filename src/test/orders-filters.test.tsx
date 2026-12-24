import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";

vi.mock("@tanstack/react-router", async () => {
  const actual = await vi.importActual<any>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useLocation: () => ({ pathname: "/orders", href: "/orders", search: {}, hash: "", state: {} }),
    Link: ({ children, to, activeProps: _activeProps, ...rest }: any) => (
      <a href={typeof to === "string" ? to : "/"} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

type FilterCall = { table: string; op: string; args: any[] };
type UpdateCall = { table: string; patch: any; ops: { op: string; args: any[] }[] };

const filterCalls: FilterCall[] = [];
const updateCalls: UpdateCall[] = [];
const fakeTables: Record<string, any[]> = {};

/**
 * A PostgREST-shaped chain that records every filter it receives, so tests can
 * assert on the exact query the page issued instead of on rendered rows (the
 * mock returns every row regardless of filters).
 */
function makeChain(table: string) {
  const rows = () => fakeTables[table] ?? [];
  const chain: any = {};
  const record =
    (op: string) =>
    (...args: any[]) => {
      filterCalls.push({ table, op, args });
      return chain;
    };

  chain.select = record("select");
  chain.eq = record("eq");
  chain.in = record("in");
  chain.gte = record("gte");
  chain.lte = record("lte");
  chain.or = record("or");
  chain.order = record("order");
  chain.range = () => Promise.resolve({ data: rows(), error: null });
  chain.limit = () => Promise.resolve({ data: rows(), error: null });
  chain.maybeSingle = () => Promise.resolve({ data: null, error: null });
  chain.single = () => Promise.resolve({ data: null, error: null });

  chain.update = (patch: any) => {
    const entry: UpdateCall = { table, patch, ops: [] };
    updateCalls.push(entry);
    const builder: any = {};
    builder.eq = (...args: any[]) => {
      entry.ops.push({ op: "eq", args });
      return builder;
    };
    builder.in = (...args: any[]) => {
      entry.ops.push({ op: "in", args });
      return builder;
    };
    builder.then = (resolve: any, reject: any) =>
      Promise.resolve({ data: null, error: null }).then(resolve, reject);
    return builder;
  };

  chain.insert = (row: any) => {
    const inserted = { id: `${table}-${rows().length + 1}`, ...row };
    fakeTables[table] = [...rows(), inserted];
    const builder: any = {};
    builder.select = () => builder;
    builder.single = () => Promise.resolve({ data: inserted, error: null });
    builder.then = (resolve: any, reject: any) =>
      Promise.resolve({ data: inserted, error: null }).then(resolve, reject);
    return builder;
  };

  chain.delete = () => {
    const builder: any = {};
    builder.eq = () => builder;
    builder.then = (resolve: any, reject: any) =>
      Promise.resolve({ error: null }).then(resolve, reject);
    return builder;
  };

  chain.then = (resolve: any, reject: any) =>
    Promise.resolve({ data: rows(), error: null }).then(resolve, reject);

  return chain;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => makeChain(table),
    rpc: () => Promise.resolve({ data: null, error: null }),
    auth: { getUser: () => Promise.resolve({ data: { user: { id: "u1" } } }) },
    functions: { invoke: vi.fn().mockResolvedValue({ data: {}, error: null }) },
  },
}));

import { Route as OrdersRoute } from "@/routes/orders";

const ORDER_ROW = {
  id: "o1",
  store_id: "s1",
  payload: {
    number: "42",
    name: "Ahmed",
    phone: "0551234567",
    product: "Watch",
    date: "2026-01-02T10:00:00Z",
  },
  created_at: "2026-01-02T10:00:00Z",
  customer_name: "Ahmed",
  phone: "0551234567",
  number: "42",
  total: 12345,
  amount: 12345,
  status: "new",
  wilaya: "Alger",
  carrier: "Yalidine",
};

function makeAuth(): AuthContextValue {
  return {
    user: { id: "u1", email: "merchant@example.com" } as any,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: "s1",
    storeName: "Test Store",
    storeWilaya: "16 - Alger",
    userRole: null,
    onboardingCompleted: true,
    onboardingStep: 5,
    signOut: async () => {},
    refreshStore: async () => {},
  } as AuthContextValue;
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Page = OrdersRoute.options.component!;
  return render(
    <QueryClientProvider client={qc}>
      <LanguageProvider>
        <AuthContext.Provider value={makeAuth()}>
          <Page />
        </AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

/** Wait for the orders query to settle so later assertions see only new calls. */
async function renderLoadedPage() {
  const view = renderPage();
  await screen.findByText("#42");
  return view;
}

describe("Orders filters and bulk actions", () => {
  beforeEach(() => {
    window.localStorage.setItem("coddz_lang", "en");
    window.localStorage.removeItem("coddz_orders_filters");
    window.localStorage.removeItem("coddz_orders_views");
    for (const key of Object.keys(fakeTables)) delete fakeTables[key];
    fakeTables["orders"] = [{ ...ORDER_ROW }];
    filterCalls.length = 0;
    updateCalls.length = 0;
  });

  afterEach(() => {
    window.localStorage.removeItem("coddz_lang");
    window.localStorage.removeItem("coddz_orders_filters");
    window.localStorage.removeItem("coddz_orders_views");
  });

  it("sends carrier, wilaya and date filters to the orders query", async () => {
    await renderLoadedPage();
    filterCalls.length = 0;

    fireEvent.change(screen.getByLabelText("Carrier"), { target: { value: "Yalidine" } });
    fireEvent.change(screen.getByLabelText("Wilaya"), { target: { value: "16" } });
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-01-01" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-01-31" } });

    await waitFor(() => {
      const orders = filterCalls.filter((call) => call.table === "orders");
      expect(
        orders.some(
          (call) => call.op === "eq" && call.args[0] === "carrier" && call.args[1] === "Yalidine",
        ),
      ).toBe(true);
      expect(orders.some((call) => call.op === "in" && call.args[0] === "wilaya")).toBe(true);
      expect(
        orders.some(
          (call) =>
            call.op === "gte" &&
            call.args[0] === "created_at" &&
            call.args[1] === "2026-01-01T00:00:00+01:00",
        ),
      ).toBe(true);
      expect(
        orders.some(
          (call) =>
            call.op === "lte" &&
            call.args[0] === "created_at" &&
            call.args[1] === "2026-01-31T23:59:59.999999+01:00",
        ),
      ).toBe(true);
    });
  });

  it("restores persisted filters after a remount", async () => {
    const first = await renderLoadedPage();
    fireEvent.change(screen.getByLabelText("Carrier"), { target: { value: "Noest" } });
    await waitFor(() => expect(screen.getByLabelText("Carrier")).toHaveValue("Noest"));
    first.unmount();

    await renderLoadedPage();
    expect(screen.getByLabelText("Carrier")).toHaveValue("Noest");
  });

  it("saves, applies and deletes a named view", async () => {
    await renderLoadedPage();

    fireEvent.change(screen.getByLabelText("Carrier"), { target: { value: "Yalidine" } });
    fireEvent.change(screen.getByLabelText("Wilaya"), { target: { value: "16" } });
    fireEvent.change(screen.getByLabelText("View name"), { target: { value: "Alger only" } });
    fireEvent.click(screen.getByRole("button", { name: /Save view/ }));

    expect(screen.getByLabelText("Saved views")).toHaveValue("Alger only");

    fireEvent.click(screen.getByRole("button", { name: /Clear filters/ }));
    expect(screen.getByLabelText("Carrier")).toHaveValue("");
    expect(screen.getByLabelText("Wilaya")).toHaveValue("");

    fireEvent.change(screen.getByLabelText("Saved views"), {
      target: { value: "Alger only" },
    });
    expect(screen.getByLabelText("Carrier")).toHaveValue("Yalidine");
    expect(screen.getByLabelText("Wilaya")).toHaveValue("16");

    fireEvent.click(screen.getByRole("button", { name: /Delete view/ }));
    expect(screen.getByLabelText("Saved views")).toHaveValue("");
    expect(screen.getByRole("button", { name: /Delete view/ })).toBeDisabled();
  });

  it("clears every filter in one click", async () => {
    await renderLoadedPage();

    fireEvent.change(screen.getByLabelText("Carrier"), { target: { value: "Yalidine" } });
    fireEvent.change(screen.getByLabelText("Wilaya"), { target: { value: "16" } });
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-01-01" } });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Clear filters/ })).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole("button", { name: /Clear filters/ }));
    expect(screen.getByLabelText("Carrier")).toHaveValue("");
    expect(screen.getByLabelText("Wilaya")).toHaveValue("");
    expect(screen.getByLabelText("From")).toHaveValue("");
    expect(screen.queryByRole("button", { name: /Clear filters/ })).not.toBeInTheDocument();
  });

  it("assigns a carrier to every selected order in one update", async () => {
    await renderLoadedPage();

    fireEvent.click(screen.getByRole("checkbox", { name: "Select all" }));
    fireEvent.change(screen.getByRole("combobox", { name: /Set carrier/ }), {
      target: { value: "Noest" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Set carrier/ }));

    await waitFor(() => {
      const call = updateCalls.find(
        (entry) => entry.table === "orders" && entry.patch?.carrier === "Noest",
      );
      expect(call).toBeTruthy();
      expect(call!.ops.some((op) => op.op === "in" && op.args[0] === "id")).toBe(true);
      expect(call!.ops.some((op) => op.op === "eq" && op.args[0] === "store_id")).toBe(true);
    });

    // Selection clears so the bar does not stay stuck on a finished action.
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /Set carrier/ })).not.toBeInTheDocument(),
    );
  });
});
