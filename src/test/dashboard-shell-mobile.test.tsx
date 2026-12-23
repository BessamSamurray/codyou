/* eslint-disable @typescript-eslint/no-explicit-any */
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const navigateMock = vi.fn();
let currentPath = "/dashboard";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: any) => (
    <a href={typeof to === "string" ? to : "/"} {...rest}>
      {children}
    </a>
  ),
  useLocation: () => ({ pathname: currentPath }),
  useNavigate: () => navigateMock,
}));

vi.mock("@/hooks/use-language", () => ({
  useLanguage: () => ({
    lang: "ar",
    setLang: vi.fn(),
    t: {
      common: { unknownInitial: "م", close: "إغلاق" },
      search: { placeholder: "ابحث في الطلبات...", compactPlaceholder: "بحث سريع..." },
      dashboard: { morning: { notifications: "الإشعارات" } },
      orders: { newOrder: "طلب جديد" },
      nav: {
        home: "الرئيسية",
        reports: "التقارير",
        orders: "الطلبات",
        products: "المنتجات",
        confirmation: "التأكيد",
        customers: "العملاء",
        delivery: "التوصيل",
        shipments: "الشحنات",
        payouts: "التحصيلات",
        inventory: "المخزون",
        analytics: "التحليلات",
        carriers: "الشركات",
        expenses: "المصاريف",
        team: "الفريق",
        integrations: "الربط",
        settings: "الإعدادات",
        sectionOperations: "العمليات",
        sectionShipping: "الشحن",
        sectionProducts: "المنتجات",
        sectionAnalysis: "التحليل",
        sectionManagement: "الإدارة",
        more: "المزيد",
        live: "مباشر",
        reconnecting: "إعادة الاتصال",
        offline: "غير متصل",
        bottomNav: "التنقل السفلي",
        signOut: "تسجيل الخروج",
        yourStore: "متجرك",
      },
    },
  }),
}));

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: null,
    signOut: vi.fn(),
    storeName: "متجر النخيل",
    storeWilaya: "الجزائر",
  }),
}));

vi.mock("@/components/realtime-provider", () => ({
  useRealtime: () => ({ status: "live" }),
}));

vi.mock("@/hooks/use-modal-a11y", () => ({
  useModalA11y: () => ({ current: null }),
}));

vi.mock("@/components/global-search", () => ({
  GlobalSearch: ({ compact }: { compact?: boolean }) => (
    <input
      data-mobile-search={compact ? "" : undefined}
      placeholder={compact ? "بحث سريع..." : "ابحث في الطلبات..."}
      readOnly
    />
  ),
}));

vi.mock("@/components/brand-logo", () => ({
  BrandMark: () => <span>COD YOU</span>,
}));

vi.mock("@/hooks/use-notifications", () => ({
  useNotifications: () => ({ unreadCount: 0 }),
}));

import { DashboardShell } from "@/components/dashboard-shell";

function renderShell(children: ReactNode = null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <DashboardShell>{children}</DashboardShell>
    </QueryClientProvider>,
  );
}

function mobileTabs() {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-mobile-tab]"));
}

beforeEach(() => {
  currentPath = "/dashboard";
  navigateMock.mockReset();
});

describe("DashboardShell mobile navigation", () => {
  it("renders the primary tabs and a more button with an active indicator", () => {
    renderShell();

    const nav = document.querySelector("[data-mobile-bottom-nav]");
    expect(nav).not.toBeNull();
    expect(nav?.className).toContain("grid-cols-5");

    const tabs = mobileTabs();
    expect(tabs).toHaveLength(5);
    const linkTabs = tabs.filter((tab) => tab.tagName.toLowerCase() === "a");
    expect(
      linkTabs.map((tab) => {
        const spans = Array.from(tab.querySelectorAll("span"));
        return {
          href: tab.getAttribute("href"),
          label: spans[spans.length - 1]?.textContent,
        };
      }),
    ).toEqual([
      { href: "/dashboard", label: "الرئيسية" },
      { href: "/orders", label: "الطلبات" },
      { href: "/products", label: "المنتجات" },
      { href: "/analytics", label: "التقارير" },
    ]);

    expect(linkTabs[0]).toHaveAttribute("aria-current", "page");
    expect(linkTabs[0]).toHaveAttribute("data-active", "true");
    expect(document.querySelector("[data-mobile-tab-indicator]")).not.toBeNull();
    expect(nav?.querySelector('[data-mobile-tab="more"]')).not.toBeNull();
  });

  it("shows a sticky compact search in the mobile header", () => {
    renderShell();

    const header = document.querySelector("[data-mobile-header]");
    expect(header?.className).toContain("sticky");
    expect(header?.querySelector("[data-mobile-search]")).not.toBeNull();
    expect(screen.getByPlaceholderText("بحث سريع...")).toBeInTheDocument();
  });

  it("moves the active indicator to the current route", () => {
    currentPath = "/products";
    renderShell();

    const tabs = mobileTabs().filter((tab) => tab.tagName.toLowerCase() === "a");
    expect(tabs[0]).not.toHaveAttribute("aria-current");
    expect(tabs[2]).toHaveAttribute("aria-current", "page");
    expect(tabs[2]).toHaveAttribute("data-active", "true");
  });

  it("navigates to orders from the floating new-order button", () => {
    renderShell();

    fireEvent.click(document.querySelector("[data-mobile-new-order]") as HTMLButtonElement);

    expect(navigateMock).toHaveBeenCalledWith({ to: "/orders" });
  });

  it("opens the existing create-order dialog when already on orders", async () => {
    currentPath = "/orders";
    const openCreate = vi.fn();
    renderShell(
      <button type="button" onClick={openCreate}>
        طلب جديد
      </button>,
    );

    await waitFor(() =>
      expect(document.querySelector('[data-create-order-trigger="1"]')).not.toBeNull(),
    );

    fireEvent.click(document.querySelector("[data-mobile-new-order]") as HTMLButtonElement);

    expect(openCreate).toHaveBeenCalledTimes(1);
    expect(navigateMock).not.toHaveBeenCalled();
  });
});
