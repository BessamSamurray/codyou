import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";

vi.mock("@tanstack/react-router", async () => {
  const actual = await vi.importActual<any>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useLocation: () => ({
      pathname: "/carriers",
      href: "/carriers",
      search: {},
      hash: "",
      state: {},
    }),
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

const fakeTables: Record<string, any[]> = {};

/** PostgREST-shaped chain that always answers with the fixture rows. */
vi.mock("@/integrations/supabase/client", () => {
  const makeChain = (table: string) => {
    const rows = () => fakeTables[table] ?? [];
    const chain: any = {};
    for (const op of [
      "select",
      "eq",
      "in",
      "gte",
      "lte",
      "or",
      "order",
      "insert",
      "update",
      "delete",
    ]) {
      chain[op] = () => chain;
    }
    chain.range = () => Promise.resolve({ data: rows(), error: null });
    chain.limit = () => Promise.resolve({ data: rows(), error: null });
    chain.maybeSingle = () => Promise.resolve({ data: null, error: null });
    chain.single = () => Promise.resolve({ data: null, error: null });
    chain.then = (resolve: any, reject: any) =>
      Promise.resolve({ data: rows(), error: null }).then(resolve, reject);
    return chain;
  };
  return {
    supabase: {
      from: (table: string) => makeChain(table),
      rpc: () => Promise.resolve({ data: null, error: null }),
      auth: { getUser: () => Promise.resolve({ data: { user: { id: "u1" } } }) },
      functions: { invoke: vi.fn().mockResolvedValue({ data: {}, error: null }) },
    },
  };
});

import { Route as CarriersRoute } from "@/routes/carriers";

const DAY_MS = 86_400_000;
const NOW = Date.now();
const daysAgo = (days: number) => new Date(NOW - days * DAY_MS).toISOString();

function orderRow(overrides: Record<string, unknown>) {
  return {
    id: "o",
    store_id: "s1",
    payload: { number: "1", name: "Ahmed", phone: "0551234567", product: "Watch" },
    created_at: daysAgo(1),
    customer_name: "Ahmed",
    phone: "0551234567",
    number: "1",
    total: 1000,
    amount: 1000,
    status: "new",
    wilaya: "Alger",
    carrier: "Yalidine",
    ...overrides,
  };
}

function eventRow(orderId: string, toStatus: string, created_at: string) {
  return {
    id: `e-${orderId}-${toStatus}`,
    order_id: orderId,
    type: "status_change",
    to_status: toStatus,
    created_at,
    from_status: null,
    note: null,
    user_id: null,
    store_id: "s1",
  };
}

/**
 * Two carriers, one wilaya stored as a code, one parcel outside the 7-day
 * window and one outside the 30-day window — so each period button changes
 * what the tables show.
 */
function loadFixtures() {
  fakeTables["orders"] = [
    orderRow({ id: "o1", status: "delivered", wilaya: "Alger", created_at: daysAgo(2) }),
    orderRow({ id: "o2", status: "returned", wilaya: "16", created_at: daysAgo(3) }),
    orderRow({
      id: "o3",
      carrier: "Noest",
      status: "delivered",
      wilaya: "Oran",
      created_at: daysAgo(4),
    }),
    orderRow({
      id: "o4",
      carrier: "Noest",
      status: "shipped",
      wilaya: "Alger",
      created_at: daysAgo(1),
    }),
    orderRow({ id: "o5", status: "shipped", wilaya: "Alger", created_at: daysAgo(10) }),
    orderRow({
      id: "o6",
      carrier: "Noest",
      status: "new",
      wilaya: "Alger",
      created_at: daysAgo(60),
    }),
  ];
  fakeTables["order_events"] = [
    eventRow("o1", "shipped", daysAgo(4)),
    eventRow("o1", "delivered", daysAgo(2)),
    eventRow("o3", "shipped", daysAgo(5)),
    eventRow("o3", "delivered", daysAgo(4)),
    eventRow("o5", "shipped", daysAgo(10)),
  ];
}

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
  const Page = CarriersRoute.options.component!;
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

async function renderLoaded() {
  const view = renderPage();
  const table = await screen.findByRole("table", { name: "By carrier" });
  return { view, table };
}

function rowNamed(table: HTMLElement, name: string): HTMLElement {
  const row = within(table).getByText(name).closest("tr");
  if (!row) throw new Error(`no table row for ${name}`);
  return row as HTMLElement;
}

function cells(row: HTMLElement): HTMLElement[] {
  return within(row).getAllByRole("cell");
}

describe("Carrier scorecard page", () => {
  beforeEach(() => {
    window.localStorage.setItem("coddz_lang", "en");
    window.localStorage.removeItem("coddz_orders_filters");
    for (const key of Object.keys(fakeTables)) delete fakeTables[key];
    loadFixtures();
  });

  afterEach(() => {
    window.localStorage.removeItem("coddz_lang");
  });

  it("shows per-carrier totals, rates, speed and stuck counts", async () => {
    const { table } = await renderLoaded();

    // Default window is 30 days: o6 (60 days old) is outside it.
    const yalidine = cells(rowNamed(table, "Yalidine"));
    expect(yalidine[1]).toHaveTextContent("3"); // orders
    expect(yalidine[2]).toHaveTextContent("1"); // delivered
    expect(yalidine[3]).toHaveTextContent("50%"); // delivery rate
    expect(yalidine[4]).toHaveTextContent("50%"); // return rate
    expect(yalidine[5]).toHaveTextContent("2.0"); // days in transit
    expect(yalidine[6]).toHaveTextContent("1"); // stuck > 5 days

    const noest = cells(rowNamed(table, "Noest"));
    expect(noest[1]).toHaveTextContent("2");
    expect(noest[2]).toHaveTextContent("1");
    expect(noest[3]).toHaveTextContent("100%");
    expect(noest[4]).toHaveTextContent("0%");
    expect(noest[5]).toHaveTextContent("1.0");
    expect(noest[6]).toHaveTextContent("—");
  });

  it("groups wilaya spellings into one row in the wilaya table", async () => {
    const { table } = await renderLoaded();
    const wilayaTable = screen.getByRole("table", { name: "By wilaya" });

    // "16" and "Alger" are the same wilaya; only "Oran" stands apart.
    const rows = within(wilayaTable).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(cells(rowNamed(wilayaTable, "Alger"))[1]).toHaveTextContent("4");
    expect(cells(rowNamed(wilayaTable, "Oran"))[1]).toHaveTextContent("1");
    expect(table).toBeInTheDocument();
  });

  it("narrows both tables when the period changes", async () => {
    const { table } = await renderLoaded();

    fireEvent.click(screen.getByRole("button", { name: "7 days" }));
    await waitFor(() => {
      expect(cells(rowNamed(table, "Yalidine"))[1]).toHaveTextContent("2");
    });
    expect(cells(rowNamed(table, "Noest"))[1]).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: "7 days" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "90 days" }));
    await waitFor(() => {
      expect(cells(rowNamed(table, "Noest"))[1]).toHaveTextContent("3");
    });
    // The 60-day-old order is only visible in the widest window.
    expect(cells(rowNamed(table, "Yalidine"))[1]).toHaveTextContent("3");

    fireEvent.click(screen.getByRole("button", { name: "All time" }));
    await waitFor(() => {
      expect(cells(rowNamed(table, "Noest"))[1]).toHaveTextContent("3");
    });
    expect(screen.getByRole("button", { name: "30 days" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("re-sorts the tables from the column headers", async () => {
    const { table } = await renderLoaded();

    const ordersHeader = within(table).getByRole("button", { name: "Orders" });
    expect(ordersHeader.closest("th")).toHaveAttribute("aria-sort", "descending");
    expect(rowNamed(table, "Yalidine")).toBe(within(table).getAllByRole("row")[1] as HTMLElement);

    fireEvent.click(ordersHeader);
    expect(ordersHeader.closest("th")).toHaveAttribute("aria-sort", "ascending");
    // Fewest orders first: Noest (2) now leads Yalidine (3).
    expect(rowNamed(table, "Noest")).toBe(within(table).getAllByRole("row")[1] as HTMLElement);

    fireEvent.click(ordersHeader);
    expect(ordersHeader.closest("th")).toHaveAttribute("aria-sort", "descending");
    expect(rowNamed(table, "Yalidine")).toBe(within(table).getAllByRole("row")[1] as HTMLElement);
  });

  it("explains the totals with KPI cards", async () => {
    await renderLoaded();

    const ordersKpi = screen.getByRole("heading", { level: 2, name: "Orders" });
    expect(ordersKpi.parentElement).toHaveTextContent("5");

    const deliveryKpi = screen.getByRole("heading", { level: 2, name: "Delivery rate" });
    expect(deliveryKpi.parentElement).toHaveTextContent("67%");
  });

  it("asks for orders when the store has none", async () => {
    fakeTables["orders"] = [];
    fakeTables["order_events"] = [];
    renderPage();

    expect(await screen.findByText("No orders to score yet")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("says so when the chosen period contains no orders", async () => {
    fakeTables["orders"] = [
      orderRow({ id: "old1", status: "delivered", created_at: daysAgo(20) }),
      orderRow({ id: "old2", status: "delivered", created_at: daysAgo(10) }),
    ];
    fakeTables["order_events"] = [];
    renderPage();

    await screen.findByRole("table", { name: "By carrier" });
    fireEvent.click(screen.getByRole("button", { name: "7 days" }));

    await waitFor(() => {
      expect(screen.getByText("No orders in this period")).toBeInTheDocument();
    });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
