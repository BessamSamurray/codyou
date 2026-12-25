import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";

vi.mock("@tanstack/react-router", async () => {
  const actual = await vi.importActual<any>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useLocation: () => ({
      pathname: "/wilaya-heatmap",
      href: "/wilaya-heatmap",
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

import { Route as WilayaHeatmapRoute } from "@/routes/wilaya-heatmap";

function orderRow(overrides: Record<string, unknown>) {
  return {
    id: "o",
    store_id: "s1",
    payload: { number: "1", name: "Ahmed", phone: "0551234567", product: "Watch" },
    created_at: "2026-12-20T10:00:00Z",
    customer_name: "Ahmed",
    phone: "0551234567",
    number: "1",
    total: 1000,
    status: "new",
    wilaya: "Alger",
    carrier: "Yalidine",
    ...overrides,
  };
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
    userRole: "owner",
    onboardingCompleted: true,
    onboardingStep: 5,
    signOut: async () => {},
    refreshStore: async () => {},
  };
}

function renderPage() {
  const Page = WilayaHeatmapRoute.options.component!;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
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

describe("Wilaya heatmap page", () => {
  beforeEach(() => {
    window.localStorage.setItem("coddz_lang", "en");
    for (const key of Object.keys(fakeTables)) delete fakeTables[key];
    fakeTables["orders"] = [
      orderRow({
        id: "o1",
        wilaya: "16",
        status: "delivered",
        phone: "0551111111",
        total: 1000,
      }),
      orderRow({
        id: "o2",
        wilaya: "Alger",
        status: "returned",
        phone: "0552222222",
        total: 2000,
      }),
      orderRow({
        id: "o3",
        wilaya: "31 - Oran",
        status: "delivered",
        phone: "0661111111",
        total: 1500,
      }),
      orderRow({
        id: "o4",
        wilaya: "Oran",
        status: "new",
        phone: "0662222222",
        total: 500,
      }),
      orderRow({
        id: "o5",
        wilaya: "غير محدد",
        status: "new",
        phone: "0771111111",
        total: 300,
      }),
    ];
  });

  afterEach(() => {
    window.localStorage.removeItem("coddz_lang");
  });

  it("maps orders regardless of the stored wilaya spelling and reports unmapped ones", async () => {
    const { container } = renderPage();

    await waitFor(() => {
      expect(container.querySelector('path[data-wilaya="16"]')).not.toBeNull();
    });
    await screen.findByText("16 · 2");
    expect(screen.getByText("31 · 2")).toBeInTheDocument();
    expect(
      screen.getByText("Orders not shown on the map (unrecognized wilaya): 1"),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Orders:/)).toHaveTextContent("5");
    expect(container.querySelector('path[data-wilaya="16"]')?.getAttribute("fill")).not.toBe(
      "#e9eee5",
    );
    expect(container.querySelector('path[data-wilaya="31"]')?.getAttribute("fill")).not.toBe(
      "#e9eee5",
    );
  });
});
