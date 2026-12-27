import { createFileRoute } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { useAllOrders, useExpenses, useAdSpend } from "@/hooks/use-data";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const MonthlySalesChart = lazy(() =>
  import("@/components/analytics-charts").then((m) => ({ default: m.MonthlySalesChart })),
);
const TopWilayasChart = lazy(() =>
  import("@/components/analytics-charts").then((m) => ({ default: m.TopWilayasChart })),
);
import { computeDashboardKpis } from "@/lib/kpi";
import { Money } from "@/components/money";
import { LocalDate } from "@/components/local-date";
import { downloadCsv } from "@/lib/csv";

export const Route = createFileRoute("/analytics")({
  component: () => (
    <RequireAuth>
      <AnalyticsPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Analytics — COD YOU" }] }),
});

function AnalyticsPage() {
  const { t, lang } = useLanguage();
  const { storeId } = useAuth();
  const { data: ordersData, isLoading } = useAllOrders();
  const orders = ordersData ?? [];
  const { data: returnEvents = [] } = useQuery({
    queryKey: ["return_events", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const all: Database["public"]["Tables"]["order_events"]["Row"][] = [];
      let offset = 0;
      const pageSize = 500;
      for (;;) {
        const { data, error } = await supabase
          .from("order_events")
          .select("*")
          .eq("store_id", storeId!)
          .eq("type", "return")
          .order("created_at", { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        const rows = data ?? [];
        all.push(...rows);
        if (rows.length < pageSize) break;
        offset += rows.length;
      }
      return all;
    },
  });
  const { data: stats } = useQuery({
    queryKey: ["dashboard_stats", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_dashboard_stats", {
        _store_id: storeId!,
      });
      if (error) throw error;
      return Array.isArray(data) ? data[0] : data;
    },
  });
  const { data: expenses = [] } = useExpenses();
  const { data: adSpend = [] } = useAdSpend();

  const kpis = computeDashboardKpis(stats);
  const revenue = kpis.revenue || orders.reduce((s, o) => s + o.amount, 0);
  const totalOrders = kpis.totalOrders || orders.length;
  const deliveredCount = kpis.deliveredCount;
  const returnedCount = kpis.returnedCount;
  const deliveryRate = kpis.deliveryRate;
  const returnRate = kpis.returnRate;
  const avgOrder = totalOrders ? revenue / totalOrders : 0;

  // Real month-over-month changes
  const now = new Date();
  const thisMonthKey = `${now.getFullYear()}-${now.getMonth()}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthKey = `${prevMonthDate.getFullYear()}-${prevMonthDate.getMonth()}`;
  const inMonth = (o: { created_at?: string; date: string }, key: string) => {
    const c = o.created_at ? new Date(o.created_at) : new Date(o.date);
    return `${c.getFullYear()}-${c.getMonth()}` === key;
  };
  const thisMonthOrders = orders.filter((o) => inMonth(o, thisMonthKey));
  const prevMonthOrders = orders.filter((o) => inMonth(o, prevMonthKey));
  const thisMonthRevenue = thisMonthOrders.reduce((s, o) => s + o.amount, 0);
  const prevMonthRevenue = prevMonthOrders.reduce((s, o) => s + o.amount, 0);
  const revenueChange =
    prevMonthRevenue > 0 ? ((thisMonthRevenue - prevMonthRevenue) / prevMonthRevenue) * 100 : 0;
  const thisMonthDelivery = thisMonthOrders.length
    ? (thisMonthOrders.filter((o) => o.status === "delivered").length / thisMonthOrders.length) *
      100
    : 0;
  const prevMonthDelivery = prevMonthOrders.length
    ? (prevMonthOrders.filter((o) => o.status === "delivered").length / prevMonthOrders.length) *
      100
    : 0;
  const deliveryChange = thisMonthDelivery - prevMonthDelivery;
  const wilayaCount = new Set(orders.map((o) => o.wilaya).filter(Boolean)).size;

  // Return-reason breakdown: notes are "<reason> <restock suffix>" in the
  // recording user's language, so strip the known suffixes from all locales.
  const RESTOCK_SUFFIXES = [
    "(إعادة للمخزون)",
    "(بدون إعادة)",
    "(réapprovisionnement)",
    "(sans réapprovisionnement)",
    "(restocked)",
    "(no restock)",
  ];
  const returnReasonGroups = (() => {
    const groups = new Map<string, { label: string; count: number }>();
    for (const ev of returnEvents) {
      let reason = String(ev.note ?? "").trim();
      for (const suffix of RESTOCK_SUFFIXES) {
        if (reason.endsWith(suffix)) reason = reason.slice(0, -suffix.length).trim();
      }
      const label = reason || t.orders.returned;
      const key = label.toLowerCase();
      const cur = groups.get(key) ?? { label, count: 0 };
      cur.count += 1;
      groups.set(key, cur);
    }
    const total = returnEvents.length;
    return [...groups.values()]
      .sort((a, b) => b.count - a.count)
      .map((g) => ({ ...g, percent: total ? Math.round((g.count / total) * 100) : 0 }));
  })();
  const totalExpenses = expenses.reduce(
    (s: number, e: { amount?: number | string | null }) => s + Number(e.amount ?? 0),
    0,
  );
  const totalAdSpend = adSpend.reduce(
    (s: number, a: { amount?: number | string | null }) => s + Number(a.amount ?? 0),
    0,
  );
  const statsRevenue = Number(stats?.revenue ?? 0);
  const statsNetProfit = Number(stats?.net_profit ?? 0);
  const statsExpenses = Number(stats?.expenses ?? totalExpenses);
  const statsAdSpend = Number(stats?.ad_spend ?? totalAdSpend);
  const statsProductCosts = Math.max(
    0,
    statsRevenue - statsExpenses - statsAdSpend - statsNetProfit,
  );
  const topProducts = [
    ...orders
      .reduce((map, order) => {
        const name =
          String(order.product ?? "")
            .split("+")[0]
            ?.trim() || "—";
        const cur = map.get(name) ?? { name, revenue: 0, count: 0, delivered: 0 };
        cur.count += 1;
        cur.revenue += Number(order.amount ?? 0);
        if (order.status === "delivered") cur.delivered += 1;
        map.set(name, cur);
        return map;
      }, new Map<string, { name: string; revenue: number; count: number; delivered: number }>())
      .values(),
  ]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Monthly revenue (last 6 months) — bucket by created_at month
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const total = orders
      .filter((o) => {
        const c = o.created_at ? new Date(o.created_at) : new Date(o.date);
        return `${c.getFullYear()}-${c.getMonth()}` === key;
      })
      .reduce((s, o) => s + o.amount, 0);
    return { label: t.analytics.months[i] ?? "", value: total, month: d.getMonth() };
  });
  const maxMonthly = Math.max(...monthly.map((m) => m.value), 1);

  // Top wilayas
  const wilayaMap = new Map<string, { count: number; delivered: number }>();
  for (const o of orders) {
    const w = o.wilaya || "—";
    const cur = wilayaMap.get(w) ?? { count: 0, delivered: 0 };
    cur.count += 1;
    if (o.status === "delivered") cur.delivered += 1;
    wilayaMap.set(w, cur);
  }
  const topWilayas = [...wilayaMap.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 5)
    .map(([name, v]) => ({
      name,
      percent: orders.length ? Math.round((v.count / orders.length) * 100) : 0,
      delivery: v.count ? Math.round((v.delivered / v.count) * 100) : 0,
      bar: orders.length ? Math.round((v.count / orders.length) * 100) : 0,
    }));

  const wilayaColors = [
    "bg-primary",
    "bg-accent",
    "bg-accent",
    "bg-primary-container",
    "bg-primary-container",
  ];

  const exportAnalytics = () => {
    const rows: (string | number)[][] = [
      [t.analytics.netRevenue, thisMonthRevenue || revenue],
      [t.analytics.deliveryRate, `${deliveryRate.toFixed(1)}%`],
      [t.analytics.avgOrder, Math.round(avgOrder)],
      [t.analytics.netProfit, Math.round(kpis.netProfit)],
      [t.dashboard.todayOrders, totalOrders],
      [],
      [
        t.analytics.topProducts,
        t.analytics.netRevenue,
        t.dashboard.todayOrders,
        t.analytics.deliveryRate,
      ],
      ...topProducts.map((p) => [
        p.name,
        p.revenue,
        p.count,
        `${p.count ? Math.round((p.delivered / p.count) * 100) : 0}%`,
      ]),
      [],
      [t.analytics.topWilayas, t.analytics.topWilayas, t.analytics.deliveryRate],
      ...topWilayas.map((w) => [w.name, `${w.percent}%`, `${w.delivery}%`]),
    ];
    downloadCsv("analytics.csv", rows);
  };

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {t.nav.analytics}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {t.analytics.comparedLastMonth}
            </p>
          </div>
          <button
            type="button"
            onClick={exportAnalytics}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low sm:w-auto"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            {t.products.exportCSV}
          </button>
        </div>
        <section className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2 lg:grid-cols-5 items-stretch">
          <article className="flex h-full flex-col gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <span className="font-body text-label-md text-on-surface-variant">
              {t.analytics.netRevenue}
            </span>
            <span className="font-headline text-headline-md tabular-nums text-primary">
              <Money value={thisMonthRevenue || revenue} />
            </span>
            <span
              className={`font-body text-label-sm tabular-nums ${revenueChange >= 0 ? "text-success" : "text-error"}`}
            >
              <bdi dir="ltr">
                {revenueChange >= 0 ? "+" : ""}
                {revenueChange.toFixed(1)}%
              </bdi>{" "}
              {t.analytics.comparedLastMonth}
            </span>
          </article>
          <article className="flex h-full flex-col gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <span className="font-body text-label-md text-on-surface-variant">
              {t.analytics.deliveryRate}
            </span>
            <span className="font-headline text-headline-md tabular-nums text-on-surface">
              <bdi dir="ltr">{deliveryRate.toFixed(1)}%</bdi>
            </span>
            <span
              className={`font-body text-label-sm tabular-nums ${deliveryChange >= 0 ? "text-success" : "text-error"}`}
            >
              <bdi dir="ltr">
                {deliveryChange >= 0 ? "+" : ""}
                {deliveryChange.toFixed(1)}%
              </bdi>{" "}
              {t.analytics.improvement}
            </span>
          </article>
          <article className="flex h-full flex-col gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <span className="font-body text-label-md text-on-surface-variant">
              {t.analytics.returnRate}
            </span>
            <span className="font-headline text-headline-md tabular-nums text-warning">
              <bdi dir="ltr">{returnRate.toFixed(1)}%</bdi>
            </span>
            <span className="font-body text-label-sm tabular-nums text-on-surface-variant">
              {t.analytics.belowAverage}
            </span>
          </article>
          <article className="flex h-full flex-col gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <span className="font-body text-label-md text-on-surface-variant">
              {t.analytics.avgOrder}
            </span>
            <span className="font-headline text-headline-md tabular-nums text-on-surface">
              <Money value={avgOrder} />
            </span>
            <span className="font-body text-label-sm tabular-nums text-on-surface-variant">
              {t.analytics.acrossWilayas.replace("{count}", String(wilayaCount || 0))}
            </span>
          </article>
          <article className="flex h-full flex-col gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <span className="font-body text-label-md text-on-surface-variant">
              {t.analytics.netProfit}
            </span>
            <span className="font-headline text-headline-md tabular-nums text-primary">
              <Money value={kpis.netProfit} />
            </span>
            <span className="font-body text-label-sm tabular-nums text-on-surface-variant">
              {t.analytics.revenueLabel} <Money value={Number(stats?.revenue ?? revenue)} /> •{" "}
              {t.analytics.expensesLabel}{" "}
              <Money value={Number(stats?.expenses ?? 0) + Number(stats?.ad_spend ?? 0)} />
            </span>
          </article>
        </section>

        {isLoading ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {t.analytics.noData}
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2 items-stretch">
            <Suspense fallback={<Skeleton className="h-full min-h-[16rem] w-full" />}>
              <MonthlySalesChart monthly={monthly} />
            </Suspense>
            <Suspense fallback={<Skeleton className="h-full min-h-[16rem] w-full" />}>
              <TopWilayasChart topWilayas={topWilayas} />
            </Suspense>
          </section>
        )}

        <section className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2 items-stretch">
          <article className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <h2 className="font-headline text-title-lg text-on-surface">{t.analytics.netProfit}</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {t.analytics.profitBreakdown}
            </p>
            <div className="mt-4 flex flex-col gap-3">
              {[
                { label: t.analytics.revenueLabel, value: statsRevenue, tone: "text-on-surface" },
                {
                  label: t.analytics.productCosts,
                  value: statsProductCosts,
                  tone: "text-on-surface-variant",
                },
                {
                  label: t.analytics.expensesLabel,
                  value: statsExpenses,
                  tone: "text-on-surface-variant",
                },
                {
                  label: t.analytics.adSpend,
                  value: statsAdSpend,
                  tone: "text-on-surface-variant",
                },
                {
                  label: t.analytics.netProfit,
                  value: statsNetProfit,
                  tone: statsNetProfit >= 0 ? "text-primary" : "text-error",
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-3 border-b border-outline-variant/60 pb-2 last:border-0 last:pb-0"
                >
                  <span className="font-body text-body-md text-on-surface-variant">
                    {row.label}
                  </span>
                  <span className={`font-headline text-label-lg tabular-nums ${row.tone}`}>
                    <Money value={row.value} />
                  </span>
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <h2 className="font-headline text-title-lg text-on-surface">
              {t.analytics.topProducts}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {t.analytics.topProductsSub}
            </p>
            {topProducts.length === 0 ? (
              <p className="mt-4 font-body text-body-md text-on-surface-variant">
                {t.analytics.noData}
              </p>
            ) : (
              <ul className="mt-4 flex flex-col gap-3">
                {topProducts.map((product) => (
                  <li
                    key={product.name}
                    className="flex items-center justify-between gap-3 border-b border-outline-variant/60 pb-2 last:border-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-body text-body-md text-on-surface">
                        {product.name}
                      </p>
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {product.count} {t.analytics.ordersLabel.toLowerCase()} •{" "}
                        {product.delivered} {t.analytics.deliveredLabel}
                      </p>
                    </div>
                    <span className="shrink-0 font-headline text-label-lg tabular-nums text-primary">
                      <Money value={product.revenue} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </section>

        <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
          <h2 className="font-headline text-title-lg text-on-surface">{t.analytics.returns}</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            {t.analytics.returnsCount.replace(
              "{count}",
              String(orders.filter((o) => o.status === "returned").length),
            )}
          </p>
          {returnEvents.length === 0 ? (
            <p className="mt-3 font-body text-body-md text-on-surface-variant">
              {t.analytics.noReturns}
            </p>
          ) : (
            <>
              <ul className="mt-4 flex flex-col gap-gutter-md">
                {returnReasonGroups.map((g) => (
                  <li key={g.label}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="min-w-0 truncate font-body text-body-md text-on-surface">
                        {g.label}
                      </span>
                      <span className="shrink-0 font-headline text-label-md tabular-nums text-on-surface">
                        {g.count} · {g.percent}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-container-low">
                      <div
                        className="h-full rounded-full bg-error"
                        style={{ width: `${Math.max(g.percent, 2)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <ul className="mt-4 flex flex-col gap-gutter-sm">
                {returnEvents
                  .slice(0, 5)
                  .map((ev: Database["public"]["Tables"]["order_events"]["Row"]) => (
                    <li
                      key={ev.id}
                      className="rounded-md border border-outline-variant bg-surface p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-body text-body-md text-on-surface">{ev.note}</span>
                        <span className="font-body text-label-sm text-on-surface-variant">
                          <LocalDate value={ev.created_at} />
                        </span>
                      </div>
                    </li>
                  ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
