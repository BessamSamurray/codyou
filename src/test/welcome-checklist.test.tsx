import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";
import type { Order, Product } from "@/lib/domain";

const { fromMock, checklistData } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  checklistData: { shipments: [] as unknown[] },
}));

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    Link: ({ children, to, ...rest }: any) => (
      <a href={typeof to === "string" ? to : "/"} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (...args: any[]) => fromMock(...args) },
}));

import { KpiCard } from "@/components/dashboard/kpi-card";
import { WelcomeChecklist } from "@/components/dashboard/welcome-checklist";

const auth: AuthContextValue = {
  user: { id: "u1", email: "merchant@example.com" } as any,
  session: null,
  loading: false,
  storeLoaded: true,
  storeId: "store-1",
  storeName: "Test Store",
  storeWilaya: "16 - Alger",
  userRole: null,
  onboardingCompleted: true,
  onboardingStep: 5,
  signOut: async () => {},
  refreshStore: async () => {},
};

function renderWithProviders(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider>
        <AuthContext.Provider value={auth}>{ui}</AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("WelcomeChecklist", () => {
  beforeEach(() => {
    localStorage.clear();
    fromMock.mockReset();
    checklistData.shipments = [];
    fromMock.mockImplementation((table: string) => {
      const data =
        table === "store_delivery_companies"
          ? [{ company: "zrexpress" }]
          : table === "user_roles"
            ? [{ id: "r1" }, { id: "r2" }]
            : table === "shipments"
              ? checklistData.shipments
              : [];
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        limit: () => chain,
        then: (resolve: any, reject?: any) =>
          Promise.resolve({ data, error: null }).then(resolve, reject),
      };
      return chain;
    });
  });

  it("shows the orders-empty illustration and real-data progress for a new merchant", async () => {
    renderWithProviders(<WelcomeChecklist products={[]} orders={[]} />);

    await waitFor(() => {
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "3");
    });
    expect(screen.getByRole("img", { name: "لا توجد طلبات مطابقة" })).toBeInTheDocument();
    expect(screen.getByText("3/6")).toBeInTheDocument();
    expect(screen.getByText("مرحبًا بك في كود يو")).toBeInTheDocument();
    expect(screen.getAllByText("ابدأ")).toHaveLength(3);
  });

  it("hides the new-merchant state until dashboard data is ready", () => {
    const { container } = renderWithProviders(
      <WelcomeChecklist products={[]} orders={[]} hasOrders={false} ready={false} />,
    );

    expect(container.textContent).toBe("");
    expect(screen.queryByText("مرحبًا بك في كود يو")).not.toBeInTheDocument();
  });

  it("persists dismissal and hides the checklist", async () => {
    renderWithProviders(<WelcomeChecklist products={[]} orders={[]} />);
    await waitFor(() => expect(screen.getByRole("progressbar")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "إغلاق" }));

    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(localStorage.getItem("welcome_checklist_dismissed_store-1")).toBe("1");
  });

  it("hides itself when every task is done", async () => {
    const product = {} as Product;
    const order = {} as Order;
    checklistData.shipments = [{ id: "shipment-1" }];
    const { container } = renderWithProviders(
      <WelcomeChecklist products={[product]} orders={[order]} />,
    );

    await waitFor(() => expect(container.textContent).toBe(""));
  });
});

describe("new-merchant KPI cards", () => {
  it("can render zero values without a trend badge", () => {
    const { container } = render(
      <LanguageProvider>
        <KpiCard
          label="المبيعات"
          value="0 دج"
          trend={0}
          values={[0]}
          color="#2c6e49"
          title="مقارنة بالفترة السابقة"
          showTrend={false}
        />
      </LanguageProvider>,
    );

    expect(screen.getByText("0 دج")).toBeInTheDocument();
    expect(container.querySelector('[title="مقارنة بالفترة السابقة"]')).toBeNull();
  });
});
