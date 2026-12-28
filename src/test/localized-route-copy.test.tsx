import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";
import { LANGUAGE_STORAGE_KEY, TRANSLATIONS } from "@/lib/i18n";

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useLocation: () => ({ pathname: "/", href: "/", search: {}, hash: "", state: {} }),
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

vi.mock("@/integrations/supabase/client", () => {
  const rows: Record<string, any[]> = {
    orders: [],
    order_events: [],
    products: [
      {
        id: "p1",
        store_id: "s1",
        payload: {},
        created_at: "2026-01-02T10:00:00Z",
        name: "Watch",
        sku: "SKU-1",
        category: "إلكترونيات",
        price: 5000,
        cost: 2500,
        stock: 12,
        low_stock_threshold: 5,
      },
    ],
    shipments: [
      {
        id: "sh1",
        store_id: "s1",
        order_id: "o1",
        carrier: "Yalidine",
        tracking_number: "Y-100",
        cod_amount: 4500,
        status: "pending",
        collected: true,
        created_at: "2026-01-02T10:00:00Z",
      },
    ],
    user_roles: [{ role: "owner" }],
  };

  const supabase: any = {
    from: (table: string) => {
      const tableRows = rows[table] ?? [];
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        gte: () => chain,
        lte: () => chain,
        in: () => chain,
        order: () => chain,
        range: () => Promise.resolve({ data: tableRows, error: null }),
        limit: () => Promise.resolve({ data: tableRows, error: null }),
        maybeSingle: () => Promise.resolve({ data: tableRows[0] ?? null, error: null }),
        single: () => Promise.resolve({ data: tableRows[0] ?? null, error: null }),
        insert: () => chain,
        update: () => chain,
        delete: () => chain,
        then: (resolve: any, reject: any) =>
          Promise.resolve({ data: tableRows, error: null }).then(resolve, reject),
      };
      return chain;
    },
    rpc: (fn: string) => {
      // No invitations in these page tests; a stats-shaped row would render a
      // PendingInvites card with no id and emit a React key warning.
      if (fn === "my_pending_invites") return Promise.resolve({ data: [], error: null });
      return Promise.resolve({
        data: [{ total_orders: 1, revenue: 12345, net_profit: 8000, orders_by_status: { new: 1 } }],
        error: null,
      });
    },
    auth: { getUser: () => Promise.resolve({ data: { user: null } }) },
  };
  return { supabase };
});

import { Route as AnalyticsRoute } from "@/routes/analytics";
import { Route as ProductsRoute } from "@/routes/products";
import { Route as ShipmentsRoute } from "@/routes/shipments";

const ARABIC = /[\u0600-\u06FF]/;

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
  };
}

function renderPage(Page: React.ComponentType) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const utils = render(
    <QueryClientProvider client={qc}>
      <LanguageProvider>
        <AuthContext.Provider value={makeAuth()}>
          <Page />
        </AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
  return { ...utils, qc };
}

describe("localized route copy", () => {
  beforeEach(() => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
  });
  afterEach(() => {
    window.localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  });

  it("ships French and English copy without leftover Arabic for the audited keys", () => {
    for (const lang of ["fr", "en"] as const) {
      const copy = TRANSLATIONS[lang];
      expect(copy.loading.title).not.toMatch(ARABIC);
      for (const value of [
        ...copy.loading.cardTitles,
        ...copy.loading.cardSubtitles,
        ...copy.loading.cardAlts,
        ...copy.loading.statusMessages,
        copy.analytics.profitBreakdown,
        copy.analytics.productCosts,
        copy.analytics.adSpend,
        copy.analytics.topProducts,
        copy.analytics.topProductsSub,
        copy.analytics.deliveredLabel,
        copy.shipments.stuck,
        copy.shipments.codCollected,
        copy.shipments.date,
        copy.shipments.collected,
        copy.dashboard.morning.returnedShipments,
        copy.dashboard.morning.markAllRead,
      ]) {
        expect(value).not.toMatch(ARABIC);
      }
    }
  });

  it("renders the analytics breakdown and top products headings in English", async () => {
    const Page = AnalyticsRoute.options.component!;
    const { container } = renderPage(Page);

    expect(await screen.findByText("Profit breakdown based on store data")).toBeInTheDocument();
    expect(screen.getByText("Product costs")).toBeInTheDocument();
    expect(screen.getByText("Ad spend")).toBeInTheDocument();
    expect(screen.getByText("Top products")).toBeInTheDocument();
    expect(screen.getByText("By revenue and order count")).toBeInTheDocument();
    expect(container.textContent).not.toContain("تفصيل الربح");
    expect(container.textContent).not.toContain("أفضل المنتجات");
    expect(container.textContent).not.toContain("تم التوصيل");
  });

  it("renders the shipments filters and date header in English", async () => {
    const Page = ShipmentsRoute.options.component!;
    const { container } = renderPage(Page);

    expect(await screen.findAllByRole("button", { name: "Stuck" })).toHaveLength(1);
    expect((await screen.findAllByText("COD collected")).length).toBeGreaterThan(0);
    expect((await screen.findAllByText("Yalidine")).length).toBeGreaterThan(0);
    expect(await screen.findByRole("columnheader", { name: "Date" })).toBeInTheDocument();
    expect((await screen.findAllByText("Collected")).length).toBeGreaterThan(0);
    expect(container.textContent).not.toContain("عالقة");
    expect(container.textContent).not.toContain("تم التحصيل");
    expect(container.textContent).not.toContain("التاريخ");
  });

  it("localizes stored product category identifiers without changing their value", async () => {
    const Page = ProductsRoute.options.component!;
    const { container } = renderPage(Page);

    expect((await screen.findAllByText(/Electronics/)).length).toBeGreaterThan(0);
    expect(container.textContent).not.toContain("إلكترونيات");
  });
});
