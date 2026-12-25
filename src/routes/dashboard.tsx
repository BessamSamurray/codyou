import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { useNotifications } from "@/hooks/use-notifications";
import { useAuth } from "@/lib/auth-context";
import { useDashboardOrders, useProducts } from "@/hooks/use-data";
import { useWhatsAppTemplates } from "@/hooks/use-whatsapp-templates";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { DashboardHeroBanner } from "@/components/dashboard-hero-banner";
import { ProductTour } from "@/components/product-tour";
import { MeshBackground } from "@/components/mesh-background";
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedNumber } from "@/components/animated-number";
import { ActivityTimeline } from "@/components/dashboard/activity-timeline";
import { CollectionCard } from "@/components/dashboard/collection-card";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { PendingOrderCard } from "@/components/dashboard/pending-order-card";
import { PeriodSelector } from "@/components/dashboard/period-selector";
import { StatusFlowCard } from "@/components/dashboard/status-flow-card";
import { TodaysTasksCard, type TaskItem } from "@/components/dashboard/todays-tasks-card";
import { TopProductsCard } from "@/components/dashboard/top-products-card";
import { WelcomeChecklist } from "@/components/dashboard/welcome-checklist";
import { STATS_REFETCH_MS } from "@/components/dashboard/constants";
import { formatDate } from "@/lib/coddz";
import type { Order, ShipmentSummary } from "@/lib/domain";
import { computeDashboardKpis } from "@/lib/kpi";
import {
  buildActivities,
  buildAttentionItems,
  buildCollection,
  buildDailySeries,
  dateKey,
  buildTopProducts,
  confirmRateFromCounts,
  getPreviousStatsRange,
  getStatsRange,
  getStatusCounts,
  parseOrderDate,
  percentChange,
  type DashboardPeriod,
  type DailyPoint,
} from "@/lib/dashboard-morning";

const SendOrderDialog = lazy(() =>
  import("@/components/send-order-dialog").then((module) => ({
    default: module.SendOrderDialog,
  })),
);
const DailySummaryDialog = lazy(() =>
  import("@/components/daily-summary").then((module) => ({
    default: module.DailySummaryDialog,
  })),
);

const SalesChartCard = lazy(() =>
  import("@/components/sales-chart-card").then((m) => ({ default: m.SalesChartCard })),
);

export const Route = createFileRoute("/dashboard")({
  component: () => (
    <RequireAuth>
      <DashboardPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Dashboard — COD YOU" }] }),
});

function DashboardPage() {
  const { t, lang } = useLanguage();
  const { storeId, storeName, storeWilaya, user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const copy = t.dashboard.morning;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);

  const attentionRef = useRef<HTMLElement>(null);
  const [period, setPeriod] = useState<DashboardPeriod>("today");
  const notifications = useNotifications();
  const [sendOrder, setSendOrder] = useState<Order | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const { templates: whatsappTemplates } = useWhatsAppTemplates(storeId);

  const { data: productsData, isLoading: productsLoading, isError: productsError } = useProducts();
  const products = useMemo(() => productsData?.pages.flat() ?? [], [productsData]);

  const currentRange = useMemo(() => getStatsRange(period, now), [period, now]);
  const todayRange = useMemo(() => getStatsRange("today", now), [now]);
  const previousRange = useMemo(() => getPreviousStatsRange(period, now), [period, now]);
  const chartRange = useMemo(() => getStatsRange("30d", now), [now]);
  const {
    data: orders,
    isLoading: ordersLoading,
    isError: dashboardOrdersError,
  } = useDashboardOrders(chartRange);

  const {
    data: flowStats,
    isLoading: statsLoading,
    isError: statsError,
  } = useQuery({
    queryKey: ["dashboard_stats", storeId, "all"],
    enabled: !!storeId,
    refetchInterval: STATS_REFETCH_MS,
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase.rpc("get_dashboard_stats", {
        _store_id: storeId,
      });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  const hasOrders = orders.length > 0 || Number(flowStats?.total_orders ?? 0) > 0;
  // Avoid showing the new-merchant zero state while stats or orders are still loading.
  const dashboardReady = !statsLoading && !productsLoading && !ordersLoading;

  const { data: currentStats, isError: currentStatsError } = useQuery({
    queryKey: ["dashboard_stats", storeId, "current", currentRange.from, currentRange.to],
    enabled: !!storeId,
    refetchInterval: STATS_REFETCH_MS,
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase.rpc("get_dashboard_stats", {
        _store_id: storeId,
        _from: currentRange.from,
        _to: currentRange.to,
      });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  // The daily summary always shows today, even when the dashboard period is 7d/30d.
  // Reusing the current-period query key lets React Query dedupe when period === "today".
  const { data: todayStats, isLoading: todayStatsLoading } = useQuery({
    queryKey: ["dashboard_stats", storeId, "current", todayRange.from, todayRange.to],
    enabled: !!storeId && summaryOpen && period !== "today",
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase.rpc("get_dashboard_stats", {
        _store_id: storeId,
        _from: todayRange.from,
        _to: todayRange.to,
      });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  const { data: previousStats, isError: previousStatsError } = useQuery({
    queryKey: ["dashboard_stats", storeId, "previous", previousRange.from, previousRange.to],
    enabled: !!storeId,
    refetchInterval: STATS_REFETCH_MS,
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase.rpc("get_dashboard_stats", {
        _store_id: storeId,
        _from: previousRange.from,
        _to: previousRange.to,
      });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  const { data: dailyRows = [], isError: dailySeriesError } = useQuery({
    queryKey: ["dashboard_daily_series", storeId, chartRange.from, chartRange.to],
    enabled: !!storeId,
    refetchInterval: STATS_REFETCH_MS,
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase.rpc("get_dashboard_daily_series", {
        _store_id: storeId,
        _from: chartRange.from,
        _to: chartRange.to,
      });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: events = [], isError: eventsError } = useQuery({
    queryKey: ["dashboard_order_events", storeId],
    enabled: !!storeId,
    refetchInterval: STATS_REFETCH_MS,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("order_events")
        .select("id, order_id, type, to_status, user_id, created_at")
        .eq("store_id", storeId!)
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: shipments = [], isError: shipmentsError } = useQuery({
    queryKey: ["dashboard_shipments", storeId],
    enabled: !!storeId,
    staleTime: 30_000,
    queryFn: async () => {
      const all: ShipmentSummary[] = [];
      let offset = 0;
      const pageSize = 500;
      const maxRows = 200;
      const since = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString();
      for (;;) {
        const { data, error } = await supabase
          .from("shipments")
          .select("carrier, cod_amount, collected, created_at, status")
          .eq("store_id", storeId!)
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        const rows = data ?? [];
        all.push(...rows);
        if (rows.length < pageSize || all.length >= maxRows) break;
        offset += rows.length;
      }
      return all.slice(0, maxRows);
    },
  });

  const { data: profiles = [], isError: profilesError } = useQuery({
    queryKey: ["dashboard_profiles", storeId],
    enabled: !!storeId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, display_name").limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: merchantProfile, isError: merchantProfileError } = useQuery({
    queryKey: ["dashboard_merchant_profile", storeId, user?.id],
    enabled: !!storeId && !!user?.id,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const hasDataError =
    dashboardOrdersError ||
    productsError ||
    statsError ||
    currentStatsError ||
    previousStatsError ||
    dailySeriesError ||
    eventsError ||
    shipmentsError ||
    profilesError ||
    merchantProfileError;

  const retryDashboard = () => {
    void queryClient.invalidateQueries({ queryKey: ["dashboard_orders", storeId] });
    void queryClient.invalidateQueries({ queryKey: ["products", storeId] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard_stats", storeId] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard_daily_series", storeId] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard_order_events", storeId] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard_shipments", storeId] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard_profiles", storeId] });
    void queryClient.invalidateQueries({
      queryKey: ["dashboard_merchant_profile", storeId, user?.id],
    });
  };

  const metadata = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const merchantName =
    String(merchantProfile?.display_name ?? "").trim() ||
    String(metadata["full_name"] ?? "").trim() ||
    String(metadata["name"] ?? "").trim() ||
    user?.email?.split("@")[0] ||
    t.nav.yourStore;
  const headerStoreLabel = storeName
    ? [storeName, storeWilaya].filter(Boolean).join(" · ")
    : t.nav.yourStore;

  const attentionItems = useMemo(
    () => buildAttentionItems({ stats: flowStats, orders, products, copy, now }),
    [flowStats, orders, products, copy, now],
  );
  const attentionTotal = attentionItems.reduce((sum, item) => sum + item.count, 0);
  const inProgressOrders = useMemo(
    () =>
      orders.filter((order) => {
        const key = dateKey(parseOrderDate(order, now));
        return (
          key >= currentRange.from &&
          key <= currentRange.to &&
          (order.status === "new" || order.status === "confirmed" || order.status === "shipped")
        );
      }),
    [orders, currentRange, now],
  );
  const inProgressCount = inProgressOrders.length;
  const inProgressAmount = inProgressOrders.reduce(
    (sum, order) => sum + Number(order.amount ?? 0),
    0,
  );
  const returnedShipmentsCount = shipments.filter(
    (shipment) => String(shipment.status) === "returned",
  ).length;
  const lowStockCount = products.filter(
    (product) => Number(product.stock ?? 0) <= Number(product.lowStockThreshold ?? 5),
  ).length;
  const flowCounts = getStatusCounts(flowStats);
  const currentKpis = computeDashboardKpis(currentStats);
  const previousKpis = computeDashboardKpis(previousStats);
  const summaryStats = period === "today" ? currentStats : todayStats;
  const summaryLoading = period !== "today" && todayStatsLoading;
  const currentConfirmRate = confirmRateFromCounts(getStatusCounts(currentStats));
  const previousConfirmRate = confirmRateFromCounts(getStatusCounts(previousStats));

  const dailySeries = useMemo(
    () =>
      (dailyRows ?? []).map((row) => {
        const date = new Date(`${row.day}T00:00:00`);
        const total = Number(row.total_orders ?? 0);
        const delivered = Number(row.delivered_count ?? 0);
        // get_dashboard_daily_series returns { day, sales, profit, total_orders, delivered_count }.
        // Only delivery rate can be computed per day from that payload.
        const deliveryRate = total > 0 ? Math.round((delivered / total) * 1000) / 10 : 0;
        return {
          key: dateKey(date),
          label: `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`,
          sales: Number(row.sales ?? 0),
          profit: Number(row.profit ?? 0),
          confirmRate: 0,
          deliveryRate,
          returnRate: 0,
        };
      }),
    [dailyRows],
  );
  const sparkWindow = period === "today" ? 7 : period === "7d" ? 7 : 30;
  const orderRateByDay = useMemo(() => {
    const series = buildDailySeries(orders ?? [], flowStats, sparkWindow, now);
    return new Map(series.map((p) => [p.key, p]));
  }, [orders, flowStats, sparkWindow, now]);
  const sparkSeries = dailySeries.slice(-sparkWindow).map((d) => ({
    ...d,
    confirmRate: orderRateByDay.get(d.key)?.confirmRate ?? d.confirmRate,
    returnRate: orderRateByDay.get(d.key)?.returnRate ?? d.returnRate,
  }));
  const valuesFor = (key: DailyPointKey) => sparkSeries.map((point) => point[key]);

  const kpis: Array<{
    key: string;
    label: string;
    value: ReactNode;
    trend: number;
    color: string;
    secondary?: string | undefined;
    goodWhenDown?: boolean;
    to: string;
    onClick?: () => void;
  }> = [
    {
      key: "sales",
      label: copy.sales,
      value: <AnimatedNumber value={hasOrders ? currentKpis.revenue : 0} format="money" />,
      trend: hasOrders ? percentChange(currentKpis.revenue, previousKpis.revenue) : 0,
      color: "var(--primary)",
      to: "/analytics",
      secondary: hasOrders
        ? copy.inProgress
            .replace("{count}", String(inProgressCount))
            .replace(
              "{amount}",
              new Intl.NumberFormat(lang === "ar" ? "ar-DZ" : "fr-DZ").format(
                Math.round(inProgressAmount),
              ),
            )
        : undefined,
    },
    {
      key: "profit",
      label: copy.netProfit,
      value: <AnimatedNumber value={hasOrders ? currentKpis.netProfit : 0} format="money" />,
      trend: hasOrders ? percentChange(currentKpis.netProfit, previousKpis.netProfit) : 0,
      color: "var(--accent)",
      to: "/analytics",
    },
    {
      key: "confirmRate",
      label: copy.confirmRate,
      value: <AnimatedNumber value={hasOrders ? currentConfirmRate : 0} format="percent1" />,
      trend: hasOrders ? percentChange(currentConfirmRate, previousConfirmRate) : 0,
      color: "var(--status-confirmed)",
      to: "/confirmation",
    },
    {
      key: "deliveryRate",
      label: t.dashboard.deliveryRate,
      value: <AnimatedNumber value={hasOrders ? currentKpis.deliveryRate : 0} format="percent0" />,
      trend: hasOrders ? percentChange(currentKpis.deliveryRate, previousKpis.deliveryRate) : 0,
      color: "var(--status-shipped)",
      to: "/shipments",
    },
    {
      key: "returnRate",
      label: t.dashboard.returnRate,
      value: <AnimatedNumber value={hasOrders ? currentKpis.returnRate : 0} format="percent0" />,
      trend: hasOrders ? percentChange(currentKpis.returnRate, previousKpis.returnRate) : 0,
      color: "var(--status-returned)",
      goodWhenDown: true,
      to: "/shipments",
      onClick: () => {
        try {
          localStorage.setItem(`coddz.shipmentFilter.${storeId ?? "default"}`, "returned");
        } catch {
          // storage can be unavailable (private mode) — filter is best-effort
        }
      },
    },
  ];

  const pendingOrders = useMemo(
    () =>
      orders
        .filter((order) => order.status === "new")
        .sort((a, b) => parseOrderDate(a, now).getTime() - parseOrderDate(b, now).getTime())
        .slice(0, 4),
    [orders, now],
  );
  const collection = useMemo(() => buildCollection(orders, shipments), [orders, shipments]);
  const todaysTasks = useMemo<TaskItem[]>(
    () => [
      {
        id: "confirm",
        label: t.dashboard.morning.pendingConfirmation,
        count: flowCounts.new,
        to: "/orders",
        icon: "support_agent",
        tone: "bg-warning-container text-on-warning-container",
      },
      {
        id: "ship",
        label: t.dashboard.morning.statusConfirmed,
        count: flowCounts.confirmed,
        to: "/shipments",
        icon: "local_shipping",
        tone: "bg-surface-container-low text-primary",
      },
      {
        id: "returns",
        label: t.dashboard.morning.statusReturned,
        count: flowCounts.returned + returnedShipmentsCount,
        to: "/shipments",
        icon: "assignment_return",
        tone: "bg-error-container text-on-error-container",
      },
      {
        id: "collect",
        label: t.dashboard.morning.collected,
        count: collection.carriers.filter((carrier) => carrier.amount > 0).length,
        to: "/payouts",
        icon: "account_balance_wallet",
        tone: "bg-success-container text-on-success-container",
      },
    ],
    [
      t.dashboard.morning.pendingConfirmation,
      t.dashboard.morning.statusConfirmed,
      t.dashboard.morning.statusReturned,
      t.dashboard.morning.collected,
      flowCounts.new,
      flowCounts.confirmed,
      flowCounts.returned,
      returnedShipmentsCount,
      collection.carriers,
    ],
  );

  const heroCarriers = useMemo(() => {
    const names = new Set<string>();
    for (const order of orders) {
      const name = String(order.carrier ?? "").trim();
      if (name) names.add(name);
    }
    for (const shipment of shipments) {
      const name = String(shipment.carrier ?? "").trim();
      if (name) names.add(name);
    }
    const list = [...names];
    return { count: list.length, names: list.slice(0, 2).join(" • ") };
  }, [orders, shipments]);
  const heroPeriodLabel =
    period === "today" ? copy.today : period === "7d" ? copy.sevenDays : copy.thirtyDays;
  const topProducts = useMemo(() => buildTopProducts(orders, products), [orders, products]);
  const activities = useMemo(
    () => buildActivities({ orders, events, shipments, profiles, copy, now }),
    [orders, events, shipments, profiles, copy, now],
  );

  if (!dashboardReady) {
    return (
      <DashboardShell storeLabel={headerStoreLabel}>
        <MeshBackground>
          <div className="flex flex-col gap-gutter-xl">
            <Skeleton className="h-16 w-2/3" />
            <section className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-28" />
              ))}
            </section>
            <section className="grid grid-cols-2 gap-gutter-md md:grid-cols-3 xl:grid-cols-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-28" />
              ))}
            </section>
            <section className="grid grid-cols-1 items-stretch gap-gutter-lg lg:grid-cols-12">
              <Skeleton className="h-[320px] lg:col-span-8" />
              <Skeleton className="h-[320px] lg:col-span-4" />
            </section>
            <Skeleton className="h-96" />
          </div>
        </MeshBackground>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell storeLabel={headerStoreLabel}>
      <MeshBackground>
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="min-w-0">
            <h1 className="truncate font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {copy.greeting.replace("{name}", merchantName)}
            </h1>
            <bdi dir="ltr" className="font-body text-body-md text-on-surface-variant">
              {formatDate(now, lang)}
            </bdi>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => setSummaryOpen(true)}
              aria-label={t.dashboard.dailySummary.button}
              title={t.dashboard.dailySummary.button}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3 font-headline text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]">summarize</span>
              <span className="hidden sm:inline">{t.dashboard.dailySummary.button}</span>
            </button>
            <PeriodSelector value={period} onChange={setPeriod} />
            <Link
              to="/orders"
              hash="new-order"
              className="inline-flex shrink-0 items-center justify-center gap-1 rounded-md bg-primary px-3.5 py-2.5 font-headline text-label-md text-on-primary transition-colors duration-state-change hover:bg-success"
            >
              <span aria-hidden="true">+</span>
              {t.orders.newOrder}
            </Link>
          </div>
        </div>
        <DashboardHeroBanner
          merchantName={merchantName}
          storeLabel={headerStoreLabel}
          periodLabel={heroPeriodLabel}
          pendingCount={flowCounts.new}
          currentKpis={currentKpis}
          previousKpis={previousKpis}
          currentConfirmRate={currentConfirmRate}
          previousConfirmRate={previousConfirmRate}
          collected={collection.collected}
          carrierNames={heroCarriers.names}
          carrierCount={heroCarriers.count}
          hasOrders={hasOrders}
        />
        <div className="flex flex-col gap-gutter-xl">
          {hasDataError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-gutter-md rounded-xl border border-error bg-error-container px-4 py-3 text-on-error-container"
            >
              <div className="min-w-0">
                <p className="font-headline text-label-lg">{t.common.errorOccurred}</p>
                <p className="font-body text-body-md">{t.common.dashboardLoadError}</p>
              </div>
              <button
                type="button"
                onClick={retryDashboard}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-error px-3 py-2 font-headline text-label-md transition-colors hover:bg-error hover:text-on-error"
              >
                <span className="material-symbols-outlined text-[18px]">refresh</span>
                {t.common.retry}
              </button>
            </div>
          )}

          <WelcomeChecklist
            products={products}
            orders={orders}
            hasOrders={hasOrders}
            ready={dashboardReady}
          />

          <section ref={attentionRef} className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-headline text-title-lg text-on-surface">{copy.attentionTitle}</h2>
              <Link
                to="/notifications"
                className="font-headline text-label-md text-primary hover:underline"
              >
                {t.dashboard.morning.openNotificationCenter}
              </Link>
            </div>
            {notifications.alerts.length === 0 ? (
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 font-body text-body-md text-on-surface-variant">
                {t.dashboard.morning.allClear}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 xl:grid-cols-4">
                {notifications.alerts.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    to={item.to}
                    className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm transition-colors hover:bg-surface-container-low"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-headline text-headline-md text-on-surface tabular-nums">
                          {item.count}
                        </p>
                        <p className="mt-0.5 truncate font-body text-label-md text-on-surface-variant">
                          {item.title}
                        </p>
                        <p className="mt-1 line-clamp-2 font-body text-label-sm text-on-surface-variant">
                          {item.description}
                        </p>
                      </div>
                      <span
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.severity === "error" ? "bg-error-container text-error" : item.severity === "warning" ? "bg-warning-container text-warning" : "bg-primary-container text-primary"}`}
                      >
                        <span className="material-symbols-outlined text-[18px]">arrow_outward</span>
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="grid grid-cols-2 gap-gutter-md md:grid-cols-3 xl:grid-cols-5">
            {kpis.map((kpi) => (
              <KpiCard
                key={kpi.key}
                label={kpi.label}
                value={kpi.value}
                trend={kpi.trend}
                values={valuesFor(kpi.key as DailyPointKey)}
                color={kpi.color}
                title={copy.vsPrevious}
                showTrend={hasOrders}
                secondary={kpi.secondary}
                goodWhenDown={kpi.goodWhenDown ?? false}
                to={kpi.to}
                onClick={kpi.onClick}
              />
            ))}
          </section>

          <section className="grid items-stretch gap-gutter-lg lg:grid-cols-12">
            <div className="lg:col-span-8">
              <Suspense fallback={<Skeleton className="h-[320px] w-full rounded-xl" />}>
                <SalesChartCard data={dailySeries} copy={copy} lang={lang} />
              </Suspense>
            </div>
            <div className="lg:col-span-4">
              <StatusFlowCard counts={flowCounts} copy={copy} />
            </div>
          </section>

          <section className="grid items-start gap-gutter-lg lg:grid-cols-12">
            <div className="flex flex-col gap-gutter-md lg:col-span-8">
              <div className="flex items-center justify-between gap-gutter-md">
                <h2 className="font-headline text-title-lg text-on-surface">
                  {copy.pendingOrders}
                </h2>
                <Link
                  to="/orders"
                  className="font-headline text-label-md text-primary hover:text-success"
                >
                  {t.dashboard.viewAll}
                </Link>
              </div>
              {ordersLoading ? (
                <div className="rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm p-6 text-center font-body text-body-md text-on-surface-variant">
                  {t.common.loading}
                </div>
              ) : pendingOrders.length ? (
                pendingOrders.map((order) => (
                  <PendingOrderCard
                    key={order.id}
                    order={order}
                    onSend={setSendOrder}
                    now={now}
                    storeName={storeName ?? ""}
                    whatsappTemplates={whatsappTemplates}
                  />
                ))
              ) : (
                <EmptyState
                  title={t.orders.emptyTitle}
                  subtitle={t.orders.emptySub}
                  illustration="orders-empty"
                  actionLabel={t.orders.newOrder}
                  onAction={() => navigate({ to: "/orders" })}
                />
              )}
            </div>

            <div className="flex flex-col gap-gutter-md lg:col-span-4">
              <TodaysTasksCard tasks={todaysTasks} t={t} />
              <CollectionCard summary={collection} copy={copy} />
              <TopProductsCard rows={topProducts} copy={copy} />
              <ActivityTimeline activities={activities} copy={copy} />
            </div>
          </section>
        </div>

        <Suspense fallback={null}>
          {sendOrder ? (
            <SendOrderDialog order={sendOrder} onClose={() => setSendOrder(null)} />
          ) : null}
          {summaryOpen ? (
            <DailySummaryDialog
              open={summaryOpen}
              onClose={() => setSummaryOpen(false)}
              storeName={storeName || t.nav.yourStore}
              date={now}
              lang={lang}
              stats={summaryStats}
              loading={summaryLoading}
              copy={t.dashboard.dailySummary}
            />
          ) : null}
        </Suspense>
        <ProductTour
          storageKey={`product_tour_${storeId ?? "default"}`}
          steps={[
            {
              target: "h1",
              title: "Welcome to your dashboard",
              description:
                "This is your command center. See daily orders, revenue, and delivery performance at a glance.",
              placement: "bottom",
            },
            {
              target: '[aria-label*="notifications" i], .notifications-trigger',
              title: "Notifications",
              description:
                "Alerts for pending confirmations, returns, low stock, and stuck shipments appear here.",
              placement: "bottom",
            },
            {
              target: "nav, [role='navigation']",
              title: "Navigation",
              description:
                "Access orders, shipments, products, analytics, and settings from the sidebar.",
              placement: "right",
            },
          ]}
        />
      </MeshBackground>
    </DashboardShell>
  );
}

type DailyPointKey = keyof Pick<
  DailyPoint,
  "sales" | "profit" | "confirmRate" | "deliveryRate" | "returnRate"
>;
