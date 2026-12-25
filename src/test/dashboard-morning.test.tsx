import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider } from "@/hooks/language-provider";
import type { Order } from "@/lib/domain";
import { AttentionCard } from "@/components/dashboard/attention-card";
import { PendingOrderCard } from "@/components/dashboard/pending-order-card";
import { PeriodSelector } from "@/components/dashboard/period-selector";
import { ChartRangeToggle } from "@/components/sales-chart-card";
import type { AttentionItem, DashboardPeriod } from "@/lib/dashboard-morning";
import { buildTopProducts, buildCollection, buildAttentionItems } from "@/lib/dashboard-morning";
import { getStoredT } from "@/lib/i18n";

function withLanguage(ui: React.ReactNode) {
  return render(<LanguageProvider>{ui}</LanguageProvider>);
}

function makeOrder(now: Date): Order {
  return {
    id: "order-1",
    store_id: "store-1",
    number: "1042",
    name: "سارة",
    phone: "0550000000",
    wilaya: "16",
    commune: "Alger",
    product: "ساعة ذكية",
    amount: 12500,
    status: "new",
    carrier: "zrexpress",
    date: "2026-11-30",
    created_at: new Date(now.getTime() - 45 * 60_000).toISOString(),
    source: "woocommerce",
    flags: { duplicate: true, previous_returns: 2 },
  };
}

describe("Morning dashboard", () => {
  it("greys out an attention card with an all-clear state at zero", () => {
    const item: AttentionItem = {
      key: "stock",
      count: 0,
      icon: "inventory_2",
      tone: "red",
      label: "منتجات قاربت على النفاد",
      actionLabel: "اطلب مخزونًا",
      to: "/inventory",
    };

    const { container } = withLanguage(<AttentionCard item={item} />);
    expect(screen.getAllByText("كل شيء تمام").length).toBeGreaterThan(0);
    expect(container.querySelector("article")).toHaveClass("opacity-70");
    expect(container.querySelector("article")).toHaveClass("bg-surface-container-lowest");
    expect(container.querySelector("[data-tone='red']")).not.toBeNull();
  });

  it("shows phone, source, warning chips, an amber age badge and all three actions", () => {
    const now = new Date("2026-11-30T12:00:00.000Z");
    const order = makeOrder(now);
    const onSend = vi.fn();

    withLanguage(
      <PendingOrderCard
        order={order}
        onSend={onSend}
        now={now}
        storeName="Test Store"
        whatsappTemplates={{}}
      />,
    );

    expect(screen.getByText("0550000000")).toHaveClass("font-mono");
    expect(screen.getByText("WooCommerce")).toBeInTheDocument();
    expect(screen.getByText("مكرر")).toBeInTheDocument();
    expect(screen.getByText("مرتجعات سابقة")).toBeInTheDocument();

    const age = screen.getByText(/منذ 45 دقيقة/);
    expect(age).toHaveClass("bg-warning-container");

    expect(screen.getByText("اتصال").closest("a")).toHaveAttribute("href", "tel:0550000000");
    expect(screen.getByText("واتساب").closest("a")).toHaveAttribute(
      "href",
      expect.stringContaining("https://wa.me/213550000000"),
    );

    fireEvent.click(screen.getByRole("button", { name: /تأكيد وإرسال/ }));
    expect(onSend).toHaveBeenCalledWith(order);
  });

  it("switches the top-bar period selection", () => {
    function Controlled() {
      const [period, setPeriod] = useState<DashboardPeriod>("today");
      return <PeriodSelector value={period} onChange={setPeriod} />;
    }

    withLanguage(<Controlled />);
    const today = screen.getByRole("button", { name: "اليوم" });
    const sevenDays = screen.getByRole("button", { name: "7 أيام" });
    expect(today).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(sevenDays);
    expect(sevenDays).toHaveAttribute("aria-pressed", "true");
    expect(today).toHaveAttribute("aria-pressed", "false");
  });

  it("switches the sales chart between 7 and 30 days", () => {
    function Controlled() {
      const [days, setDays] = useState<7 | 30>(30);
      return <ChartRangeToggle value={days} onChange={setDays} />;
    }

    withLanguage(<Controlled />);
    const sevenDays = screen.getByRole("button", { name: "7 أيام" });
    const thirtyDays = screen.getByRole("button", { name: "30 يومًا" });
    expect(thirtyDays).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(sevenDays);
    expect(sevenDays).toHaveAttribute("aria-pressed", "true");
    expect(thirtyDays).toHaveAttribute("aria-pressed", "false");
  });
});

describe("Dashboard exactness with more than 50 orders", () => {
  function makeOrders(count: number): Order[] {
    const now = new Date("2026-11-30T12:00:00.000Z");
    return Array.from({ length: count }, (_, index) => ({
      id: `order-${index + 1}`,
      store_id: "store-1",
      number: String(1000 + index),
      name: `Customer ${index + 1}`,
      phone: "0550000000",
      wilaya: "16",
      commune: "Alger",
      product: index < 30 ? "ساعة ذكية" : index < 45 ? "هاتف" : "ملحق",
      amount: 1000 + index,
      status: index % 7 === 0 ? "delivered" : index % 5 === 0 ? "shipped" : "new",
      carrier: index % 2 === 0 ? "yalidine" : "zrexpress",
      date: "2026-11-30",
      created_at: new Date(now.getTime() - index * 60_000).toISOString(),
      source: "manual",
    }));
  }

  it("counts top products across all loaded orders", () => {
    const orders = makeOrders(60);
    const rows = buildTopProducts(orders, [], 4);
    const smartWatch = rows.find((row) => row.name === "ساعة ذكية");
    expect(smartWatch?.units).toBe(30);
    expect(rows.reduce((sum, row) => sum + row.units, 0)).toBeGreaterThanOrEqual(60);
  });

  it("aggregates carrier cash across all loaded orders", () => {
    const orders = makeOrders(60);
    const summary = buildCollection(orders, []);
    const total = orders
      .filter(
        (order) =>
          order.status === "new" || order.status === "confirmed" || order.status === "shipped",
      )
      .reduce((sum, order) => sum + Number(order.amount ?? 0), 0);
    expect(summary.pending).toBe(total);
    expect(summary.carriers.length).toBeGreaterThan(0);
  });

  it("uses aggregate pending count instead of loaded order length", () => {
    const orders = makeOrders(60);
    const stats = {
      orders_by_status: {
        new: 70,
        confirmed: 5,
        shipped: 10,
        delivered: 20,
        returned: 2,
        canceled: 3,
      },
    };
    const items = buildAttentionItems({
      stats,
      orders,
      products: [],
      copy: getStoredT().dashboard.morning,
      now: new Date("2026-11-30T12:00:00.000Z"),
    });
    const pending = items.find((item) => item.key === "confirm");
    expect(pending?.count).toBe(70);
  });
});
