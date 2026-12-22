/* eslint-disable @typescript-eslint/no-explicit-any */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/hooks/language-provider";
import { formatDA } from "@/lib/coddz";
import type { DashboardKpis } from "@/lib/kpi";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: any) => (
    <a href={typeof to === "string" ? to : "/"} {...rest}>
      {children}
    </a>
  ),
}));

import { DashboardHeroBanner } from "@/components/dashboard-hero-banner";

const currentKpis: DashboardKpis = {
  revenue: 45000,
  totalOrders: 10,
  awaiting: 3,
  inDelivery: 2,
  deliveredCount: 4,
  returnedCount: 1,
  deliveryRate: 40,
  returnRate: 10,
  netProfit: 12000,
};

const previousKpis: DashboardKpis = {
  ...currentKpis,
  revenue: 40000,
  netProfit: 10000,
  deliveryRate: 35,
};

function renderBanner() {
  return render(
    <LanguageProvider>
      <DashboardHeroBanner
        merchantName="يوسف"
        storeLabel="متجر النخيل · 16 - Alger"
        periodLabel="اليوم"
        pendingCount={2}
        currentKpis={currentKpis}
        previousKpis={previousKpis}
        currentConfirmRate={80}
        previousConfirmRate={75}
        collected={38000}
        carrierNames="Yalidine • ZR Express"
        carrierCount={2}
        hasOrders
      />
    </LanguageProvider>,
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe("DashboardHeroBanner", () => {
  it("keeps all four artwork panels, dots and CTA rows from the design", () => {
    const { container } = renderBanner();

    expect(screen.getByRole("region", { name: "بانر الترحيب السريع" })).toBeInTheDocument();

    const images = Array.from(container.querySelectorAll<HTMLImageElement>("[data-hero-slide]"));
    expect(images.map((image) => image.getAttribute("src"))).toEqual([
      "/images/stitch/dashboard-hero-delivery.png",
      "/images/stitch/dashboard-hero-growth.png",
      "/images/stitch/dashboard-hero-integration.png",
      "/images/stitch/dashboard-hero-finance.png",
    ]);
    expect(screen.getAllByRole("tab")).toHaveLength(4);

    expect(screen.getByText("عرض شركات التوصيل").closest("a")).toHaveAttribute("href", "/delivery");
    expect(screen.getByText("تأكيد 2 طلبًا").closest("a")).toHaveAttribute("href", "/confirmation");
    expect(container.querySelector("[data-hero-stat-icon]")).toHaveTextContent("local_shipping");
    expect(container.querySelector("[data-hero-stat-delta]")).toHaveTextContent("+14.3%");
  });

  it("locks the banner and every rotating slot to a fixed size", () => {
    const { container } = renderBanner();
    const sizes = [
      container.querySelector("[data-dashboard-hero]"),
      container.querySelector("[data-hero-title-slot]"),
      container.querySelector("[data-hero-desc-slot]"),
      container.querySelector("[data-hero-cta-row]"),
      container.querySelector("[data-hero-art] > div"),
      container.querySelector("[data-hero-stat-card]"),
    ];
    const initialClasses = sizes.map((node) => node?.className);

    expect(sizes[0]?.className).toContain("h-[500px]");
    expect(sizes[0]?.className).toContain("lg:h-[252px]");
    expect(sizes[1]?.className).toContain("h-[72px]");
    expect(sizes[1]?.className).toContain("lg:h-[76px]");
    expect(sizes[2]?.className).toContain("h-[52px]");
    expect(sizes[3]?.className).toContain("h-10");
    expect(sizes[4]?.className).toContain("h-[150px]");
    expect(sizes[4]?.className).toContain("lg:h-[188px]");
    expect(sizes[5]?.className).toContain("min-h-[92px]");

    for (const dot of Array.from(container.querySelectorAll("[data-hero-dot]"))) {
      fireEvent.click(dot);
      expect(sizes.map((node) => node?.className)).toEqual(initialClasses);
    }
  });

  it("uses the signed-in merchant's real name, store, orders and money", () => {
    const { container } = renderBanner();

    const growthTab = screen.getByRole("tab", { name: "نمو المتجر" });
    fireEvent.click(growthTab);

    expect(container.textContent).toContain("متجر النخيل · 16 - Alger • الأداء المباشر");
    expect(container.textContent).toContain("مرحباً بك مجدداً، يوسف");
    expect(container.textContent).toContain("لديك 10 طلب خلال اليوم، منها 2 بانتظار التأكيد.");
    expect(container.querySelector("[data-hero-stat-value]")).toHaveTextContent(/45\s*000\s*دج/);
    expect(screen.getByText("عرض إحصائيات المتجر").closest("a")).toHaveAttribute(
      "href",
      "/analytics",
    );
  });

  it("shows live COD collection and net profit on the finance slide", () => {
    const { container } = renderBanner();

    fireEvent.click(screen.getByRole("tab", { name: "التحصيل المالي" }));

    expect(container.textContent).toContain(
      `${formatDA(38000, "ar")} محصّلة و${formatDA(12000, "ar")} صافي الربح خلال اليوم.`,
    );
    expect(container.querySelector("[data-hero-stat-value]")).toHaveTextContent(/12\s*000\s*دج/);
    expect(screen.getByText("مراجعة التسويات").closest("a")).toHaveAttribute("href", "/payouts");
  });

  it("moves the active indicator on dot click and autoplay", () => {
    vi.useFakeTimers();
    renderBanner();

    const delivery = screen.getByRole("tab", { name: "عرض التوصيل" });
    const growth = screen.getByRole("tab", { name: "نمو المتجر" });
    expect(delivery).toHaveAttribute("aria-selected", "true");

    fireEvent.click(growth);
    expect(growth).toHaveAttribute("aria-selected", "true");
    expect(delivery).toHaveAttribute("aria-selected", "false");

    act(() => {
      vi.advanceTimersByTime(3500);
    });
    expect(screen.getByRole("tab", { name: "الربط التلقائي" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
