import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { useDashboardOrders, useProducts } from "@/hooks/use-data";
import { useWhatsAppTemplates } from "@/hooks/use-whatsapp-templates";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { DashboardHeroBanner } from "@/components/dashboard-hero-banner";
import { CarrierTile } from "@/components/carrier-logo";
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
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Illustration } from "@/components/illustration";
import { Money } from "@/components/money";
import { AnimatedNumber } from "@/components/animated-number";
import {
  buildWhatsAppLink,
  formatDA,
  formatDate,
  wilayaLabel,
  type OrderStatus,
} from "@/lib/coddz";
import type { Order, Product } from "@/lib/domain";
import { computeDashboardKpis } from "@/lib/kpi";
import { renderWhatsAppTemplate, type WhatsAppTemplates } from "@/lib/whatsapp-templates";
import {
  buildActivities,
  buildAttentionItems,
  buildCollection,
  buildDailySeries,
  dateKey,
  buildTopProducts,
  confirmRateFromCounts,
  formatOrderAge,
  getPreviousStatsRange,
  getStatsRange,
  getStatusCounts,
  orderAgeMinutes,
  parseOrderDate,
  percentChange,
  sourceLabel,
  type ActivityItem,
  type AttentionItem,
  type CarrierPending,
  type CollectionSummary,
  type DashboardPeriod,
  type DailyPoint,
  type MorningCopy,
  type TopProductRow,
} from "@/lib/dashboard-morning";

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

const TONE_CLASS: Record<AttentionItem["tone"], string> = {
  amber: "bg-warning-container text-on-warning-container",
  peach: "bg-[#FFE3C8] text-[#5A2A00]",
  red: "bg-error-container text-on-error-container",
  neutral: "bg-surface-container text-on-surface-variant",
};

const FLOW_COLORS: Record<OrderStatus, string> = {
  new: "#E5A000",
  confirmed: "#3D7BD6",
  shipped: "#2B9CA8",
  delivered: "#2c6e49",
  returned: "#E05B2A",
  canceled: "#8B9490",
};

// Realtime pushes keep these numbers live; the interval is only a safety net
// so a missed event can never leave a home-screen stat frozen. React Query
// pauses it while the tab is in the background.
const STATS_REFETCH_MS = 60_000;

function trendText(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;
}

function TrendBadge({
  value,
  title,
  goodWhenDown = false,
}: {
  value: number;
  title: string;
  goodWhenDown?: boolean;
}) {
  const positive = goodWhenDown ? value <= 0 : value >= 0;
  return (
    <span
      dir="ltr"
      title={title}
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 font-body text-label-sm tabular-nums ${
        positive
          ? "bg-success-container text-on-success-container"
          : "bg-error-container text-on-error-container"
      }`}
    >
      {trendText(value)}
    </span>
  );
}

export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const safe = values.length ? values : [0];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = max - min || 1;
  const points = safe
    .map((value, index) => {
      const x = safe.length === 1 ? 40 : (index / (safe.length - 1)) * 80;
      const y = 21 - ((value - min) / span) * 17;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox="0 0 80 24" className="h-6 w-20 shrink-0" aria-hidden="true">
      <polygon points={`0,24 ${points} 80,24`} fill={color} opacity="0.12" />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PeriodSelector({
  value,
  onChange,
}: {
  value: DashboardPeriod;
  onChange: (period: DashboardPeriod) => void;
}) {
  const { t } = useLanguage();
  const copy = t.dashboard.morning;
  const options: Array<{ value: DashboardPeriod; label: string }> = [
    { value: "today", label: copy.today },
    { value: "7d", label: copy.sevenDays },
    { value: "30d", label: copy.thirtyDays },
  ];

  return (
    <div
      role="group"
      aria-label={copy.periodLabel}
      className="inline-flex shrink-0 items-center rounded-full bg-surface-container-low p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-full px-3 py-1.5 font-body text-label-sm transition-colors duration-state-change ${
            value === option.value
              ? "bg-surface-container-lowest font-headline text-label-md text-primary shadow-sm"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function AttentionCard({ item }: { item: AttentionItem }) {
  const { t } = useLanguage();
  const isZero = item.count === 0;

  return (
    <article
      data-tone={item.tone}
      className={`flex min-h-[132px] flex-col justify-between gap-gutter-sm rounded-xl border p-4 shadow-sm ${
        isZero
          ? "border-outline-variant bg-surface-container-low text-on-surface-variant opacity-70"
          : "border-outline-variant bg-surface-container-lowest"
      }`}
    >
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <p className="font-headline text-headline-md text-on-surface tabular-nums">
            {isZero ? <Check className="h-6 w-6 text-success" aria-hidden="true" /> : item.count}
          </p>
          <p className="mt-0.5 truncate font-body text-label-md text-on-surface-variant">
            {isZero ? t.dashboard.morning.allClear : item.label}
          </p>
          {!isZero && item.detail && (
            <p className="mt-1 truncate font-body text-label-sm text-on-surface-variant">
              {item.detail}
            </p>
          )}
        </div>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            isZero ? "bg-surface-container text-on-surface-variant" : TONE_CLASS[item.tone]
          }`}
        >
          {isZero ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <span className="material-symbols-outlined text-[19px]">{item.icon}</span>
          )}
        </span>
      </div>
      {isZero ? (
        <span className="font-body text-label-sm text-on-surface-variant">
          {t.dashboard.morning.allClear}
        </span>
      ) : (
        <Link
          to={item.to}
          className="w-fit font-headline text-label-md text-primary transition-colors hover:text-success"
        >
          {item.actionLabel}
        </Link>
      )}
    </article>
  );
}

export function KpiCard({
  label,
  value,
  trend,
  values,
  color,
  title,
  showTrend = true,
  secondary,
  goodWhenDown = false,
  to,
  onClick,
}: {
  label: string;
  value: ReactNode;
  trend: number;
  values: number[];
  color: string;
  title: string;
  showTrend?: boolean;
  secondary?: string | undefined;
  goodWhenDown?: boolean;
  to?: string;
  onClick?: (() => void) | undefined;
}) {
  const content = (
    <>
      <div className="flex items-center justify-between gap-gutter-sm">
        <h3 className="truncate font-body text-label-md text-on-surface-variant">{label}</h3>
        <Sparkline values={values} color={color} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-gutter-sm">
        <span className="font-headline text-headline-md text-on-surface tabular-nums">{value}</span>
        {showTrend && <TrendBadge value={trend} title={title} goodWhenDown={goodWhenDown} />}
      </div>
      {secondary && (
        <p className="font-body text-body-md text-on-surface-variant tabular-nums">{secondary}</p>
      )}
    </>
  );

  const className =
    "flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm transition-colors hover:bg-surface-container-low";
  if (to) {
    return (
      <Link to={to} onClick={onClick} className={className}>
        {content}
      </Link>
    );
  }
  return <article className={className}>{content}</article>;
}

export function WelcomeChecklist({
  products,
  orders,
  hasOrders = orders.length > 0,
  ready = true,
}: {
  products: Product[];
  orders: Order[];
  hasOrders?: boolean;
  ready?: boolean;
}) {
  const { storeId, storeName, storeWilaya, storePhone } = useAuth();
  const { t } = useLanguage();

  const { data: carriers = [] } = useQuery({
    queryKey: ["store_carriers", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("store_delivery_companies")
        .select("company")
        .eq("store_id", storeId!);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: roles = [] } = useQuery({
    queryKey: ["user_roles", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("user_roles")
        .select("id")
        .eq("store_id", storeId!);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: shipments = [] } = useQuery({
    queryKey: ["store_shipments_count", storeId],
    enabled: !!storeId,
    refetchInterval: STATS_REFETCH_MS,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("shipments")
        .select("id")
        .eq("store_id", storeId!)
        .limit(1);
      if (error) throw error;
      return data ?? [];
    },
  });

  const dismissKey = `welcome_checklist_dismissed_${storeId ?? "default"}`;
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(dismissKey) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(dismissKey) === "1");
    } catch {
      setDismissed(false);
    }
  }, [dismissKey]);

  const tasks = [
    {
      key: "profile",
      label: t.settings.basicData,
      done: Boolean(storeName && storeWilaya),
      to: "/settings",
    },
    {
      key: "product",
      label: t.dashboard.taskAddProduct,
      done: products.length > 0,
      to: "/products",
    },
    {
      key: "carrier",
      label: t.dashboard.taskConnectCarrier,
      done: carriers.length > 0,
      to: "/integrations",
    },
    { key: "order", label: t.dashboard.taskCreateOrder, done: hasOrders, to: "/orders" },
    {
      key: "shipment",
      label: t.dashboard.taskCreateShipment,
      done: shipments.length > 0,
      to: "/shipments",
    },
    { key: "team", label: t.dashboard.taskInviteTeam, done: roles.length > 1, to: "/team" },
  ];
  const doneCount = tasks.filter((task) => task.done).length;
  const allDone = doneCount === tasks.length;
  const showIllustration = !hasOrders;

  if (!ready || dismissed || allDone) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(dismissKey, "1");
    } catch {
      // Ignore storage errors (private mode / quota / unavailable).
    }
  };

  return (
    <section
      aria-label={t.dashboard.welcomeTasks}
      className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm"
    >
      <div className="flex flex-col gap-gutter-lg sm:flex-row sm:items-start">
        {showIllustration && (
          <Illustration
            name="orders-empty"
            title={t.orders.emptyTitle}
            className="h-24 w-32 shrink-0 self-center sm:self-start"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-gutter-md">
            <div className="min-w-0">
              <p className="font-body text-label-sm text-on-surface-variant">
                {showIllustration ? t.dashboard.newMerchantTitle : t.dashboard.welcomeTasks}
              </p>
              <h2 className="mt-0.5 font-headline text-title-lg text-on-surface">
                {t.dashboard.welcomeTasks}
              </h2>
              <p className="mt-1 font-body text-body-md text-on-surface-variant">
                {showIllustration
                  ? t.dashboard.newMerchantHint
                  : t.dashboard.welcomeHint
                      .replace("{done}", String(doneCount))
                      .replace("{total}", String(tasks.length))}
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              className="shrink-0 rounded-full p-1.5 text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low hover:text-on-surface"
              aria-label={t.common.close}
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <div className="mt-4 flex items-center gap-gutter-sm">
            <div
              dir="ltr"
              role="progressbar"
              aria-label={t.dashboard.welcomeTasks}
              aria-valuenow={doneCount}
              aria-valuemin={0}
              aria-valuemax={tasks.length}
              className="h-2 flex-1 overflow-hidden rounded-full bg-surface-container-low"
            >
              <div
                className="h-full rounded-full bg-accent transition-all duration-state-change"
                style={{ width: `${(doneCount / tasks.length) * 100}%` }}
              />
            </div>
            <span
              dir="ltr"
              className="font-headline text-label-md text-on-surface-variant tabular-nums"
            >
              {doneCount}/{tasks.length}
            </span>
          </div>

          <ul className="mt-4 grid gap-gutter-sm sm:grid-cols-2">
            {tasks.map((task) => (
              <li
                key={task.key}
                className="flex items-center justify-between gap-gutter-sm rounded-lg bg-surface-container-low px-3 py-2.5"
              >
                <span className="flex min-w-0 items-center gap-gutter-sm">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      task.done
                        ? "bg-accent-container text-on-accent-container"
                        : "bg-surface-container text-on-surface-variant"
                    }`}
                  >
                    {task.done ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-current" />
                    )}
                  </span>
                  <span
                    className={`truncate font-body text-body-md ${
                      task.done ? "text-on-surface-variant line-through" : "text-on-surface"
                    }`}
                  >
                    {task.label}
                  </span>
                </span>
                {!task.done && (
                  <Link
                    to={task.to}
                    className="shrink-0 rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary transition-colors duration-state-change hover:bg-success"
                  >
                    {t.dashboard.start}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function StatusFlowCard({
  counts,
  copy,
}: {
  counts: Record<OrderStatus, number>;
  copy: MorningCopy;
}) {
  const items: Array<{ key: OrderStatus; label: string; count: number }> = [
    { key: "new", label: copy.statusNew, count: counts.new },
    { key: "confirmed", label: copy.statusConfirmed, count: counts.confirmed },
    { key: "shipped", label: copy.statusShipped, count: counts.shipped },
    { key: "delivered", label: copy.statusDelivered, count: counts.delivered },
    { key: "returned", label: copy.statusReturned, count: counts.returned },
    { key: "canceled", label: copy.statusCanceled, count: counts.canceled },
  ];
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <article className="flex h-full flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
      <h2 className="font-headline text-title-lg text-on-surface">{copy.orderFlow}</h2>
      <div
        dir="ltr"
        className="flex h-3 w-full overflow-hidden rounded-full bg-surface-container-low"
        aria-label={copy.orderFlow}
      >
        {total > 0 ? (
          items.map((item) =>
            item.count > 0 ? (
              <span
                key={item.key}
                style={{
                  width: `${(item.count / total) * 100}%`,
                  backgroundColor: FLOW_COLORS[item.key],
                }}
                title={`${item.label}: ${item.count}`}
              />
            ) : null,
          )
        ) : (
          <span className="w-full bg-surface-container" />
        )}
      </div>
      <ul className="grid grid-cols-2 gap-gutter-sm">
        {items.map((item) => (
          <li key={item.key} className="flex items-center justify-between gap-gutter-sm">
            <span className="flex min-w-0 items-center gap-gutter-sm">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: FLOW_COLORS[item.key] }}
              />
              <span className="truncate font-body text-label-md text-on-surface-variant">
                {item.label}
              </span>
            </span>
            <span dir="ltr" className="font-headline text-label-md text-on-surface tabular-nums">
              {item.count}
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export function PendingOrderCard({
  order,
  onSend,
  now,
  storeName,
  whatsappTemplates,
}: {
  order: Order;
  onSend: (order: Order) => void;
  now: Date;
  storeName: string;
  whatsappTemplates: WhatsAppTemplates;
}) {
  const { t, lang } = useLanguage();
  const copy = t.dashboard.morning;
  const age = orderAgeMinutes(order, now);
  const flags = (order.flags ?? {}) as Record<string, unknown>;
  const warnings = [
    flags["duplicate"] === true ? copy.duplicate : null,
    Number(flags["previous_returns"] ?? 0) > 0 ? copy.previousReturns : null,
  ].filter(Boolean) as string[];
  const message = renderWhatsAppTemplate(
    whatsappTemplates.confirmation ?? t.orders.whatsappTemplate,
    {
      name: order.name,
      number: order.number,
      product: order.product,
      amount: formatDA(order.amount, lang),
      wilaya: wilayaLabel(order.wilaya, lang),
      store: storeName ?? "",
    },
  );
  const phone = String(order.phone ?? "").trim();

  return (
    <article className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span dir="ltr" className="font-mono text-mono-md text-on-surface tabular-nums">
            #{order.number || "—"}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 font-body text-label-sm ${
              age > 30
                ? "bg-warning-container text-on-warning-container"
                : "bg-surface-container-low text-on-surface-variant"
            }`}
          >
            {formatOrderAge(age, copy)}
          </span>
          <span className="rounded-full bg-primary-container px-2 py-0.5 font-body text-label-sm text-on-primary-container">
            {sourceLabel(order.source, copy)}
          </span>
          {warnings.map((warning) => (
            <span
              key={warning}
              className="rounded-full bg-error-container px-2 py-0.5 font-body text-label-sm text-on-error-container"
            >
              {warning}
            </span>
          ))}
        </div>
        <span dir="ltr" className="font-body text-label-sm text-on-surface-variant">
          {order.date}
        </span>
      </header>

      <div className="flex items-start justify-between gap-gutter-md">
        <div className="min-w-0">
          <h3 className="font-headline text-title-md text-on-surface">{order.name}</h3>
          <bdi dir="ltr" className="font-mono text-mono-md text-on-surface-variant">
            {phone || "—"}
          </bdi>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-gutter-xs">
          <span className="rounded-full bg-surface-container-low px-2.5 py-0.5 font-body text-label-sm text-on-surface-variant">
            {wilayaLabel(order.wilaya, lang)}
          </span>
          <span className="font-headline text-title-md text-primary tabular-nums">
            <Money value={order.amount} />
          </span>
        </div>
      </div>

      {order.product && (
        <p className="truncate font-body text-body-md text-on-surface-variant">{order.product}</p>
      )}

      <footer className="flex flex-wrap items-center gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
        <button
          type="button"
          onClick={() => onSend(order)}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary transition-colors duration-state-change hover:bg-success"
        >
          <span className="material-symbols-outlined text-[16px]">check_circle</span>
          {t.orders.confirmAndSend}
        </button>
        {phone ? (
          <a
            href={`tel:${phone.replace(/[^\d+]/g, "")}`}
            className="inline-flex items-center justify-center gap-1 rounded-md bg-surface-container-low px-3 py-2 font-headline text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-[16px]">call</span>
            {t.orders.call}
          </a>
        ) : (
          <span className="rounded-md bg-surface-container-low px-3 py-2 font-headline text-label-md text-on-surface-variant opacity-60">
            {t.orders.call}
          </span>
        )}
        <a
          href={phone ? buildWhatsAppLink(phone, message) : "#"}
          target="_blank"
          rel="noreferrer"
          aria-disabled={!phone}
          className={`inline-flex items-center justify-center gap-1 rounded-md px-3 py-2 font-headline text-label-md transition-colors duration-state-change ${
            phone
              ? "bg-accent-container text-on-accent-container hover:bg-primary-container"
              : "bg-surface-container-low text-on-surface-variant opacity-60"
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">chat</span>
          {t.orders.whatsapp}
        </a>
      </footer>
    </article>
  );
}

function CollectionCard({ summary, copy }: { summary: CollectionSummary; copy: MorningCopy }) {
  const carriers: CarrierPending[] = summary.carriers.slice(0, 4);
  return (
    <article className="flex flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
      <h2 className="font-headline text-title-lg text-on-surface">{copy.collection}</h2>
      <div className="flex items-center justify-between gap-gutter-md">
        <span className="font-body text-label-md text-on-surface-variant">{copy.collected}</span>
        <span className="font-headline text-title-md text-primary tabular-nums">
          <Money value={summary.collected} />
        </span>
      </div>
      <div dir="ltr" className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container-low">
        <div className="h-full rounded-full bg-primary" style={{ width: `${summary.percent}%` }} />
      </div>
      <div className="flex items-center justify-between gap-gutter-md">
        <span className="font-body text-label-md text-on-surface-variant">{copy.pendingCod}</span>
        <span className="font-headline text-title-md text-on-surface tabular-nums">
          <Money value={summary.pending} />
        </span>
      </div>
      {carriers.length ? (
        <ul className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          {carriers.map((entry) => (
            <li key={entry.carrier} className="flex items-center gap-gutter-sm">
              <CarrierTile carrier={entry.carrier} size="xs" alt="" />
              <span className="min-w-0 flex-1 truncate font-body text-body-md text-on-surface">
                {entry.carrier}
              </span>
              <span className="shrink-0 font-headline text-label-md text-on-surface-variant tabular-nums">
                <Money value={entry.amount} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-outline-variant pt-gutter-md font-body text-body-md text-on-surface-variant">
          {copy.noPendingCod}
        </p>
      )}
    </article>
  );
}

function TopProductsCard({ rows, copy }: { rows: TopProductRow[]; copy: MorningCopy }) {
  return (
    <article className="flex flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
      <h2 className="font-headline text-title-lg text-on-surface">{copy.topProducts}</h2>
      {rows.length ? (
        <ul className="flex flex-col gap-gutter-md">
          {rows.map((row, index) => (
            <li key={row.name} className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="flex min-w-0 items-center gap-gutter-sm">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-container-low font-body text-label-sm text-on-surface-variant">
                    {index + 1}
                  </span>
                  <span className="truncate font-body text-body-md text-on-surface">
                    {row.name}
                  </span>
                </span>
                <span
                  dir="ltr"
                  className="shrink-0 font-headline text-label-md text-on-surface-variant tabular-nums"
                >
                  {row.units}
                </span>
              </div>
              <div
                dir="ltr"
                className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-low"
              >
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${row.percent}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-body text-body-md text-on-surface-variant">{copy.noSalesYet}</p>
      )}
    </article>
  );
}

type TaskItem = {
  id: string;
  label: string;
  count: number;
  to: string;
  icon: string;
  tone: string;
};

function TodaysTasksCard({
  tasks,
  t,
}: {
  tasks: TaskItem[];
  t: ReturnType<typeof useLanguage>["t"];
}) {
  const pending = tasks.filter((task) => task.count > 0);
  return (
    <article className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
      <div className="flex items-start justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-title-lg text-on-surface">{t.dashboard.todayTasks}</h2>
          <p className="mt-1 font-body text-body-sm text-on-surface-variant">
            {t.dashboard.todayTasksSub}
          </p>
        </div>
        <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-full bg-surface-container-low px-2 font-headline text-label-md text-on-surface tabular-nums">
          {pending.length}
        </span>
      </div>

      {pending.length === 0 ? (
        <div className="mt-4 rounded-lg bg-success-container/40 px-4 py-4">
          <p className="font-headline text-label-md text-on-success-container">
            {t.dashboard.allCaughtUp}
          </p>
          <p className="mt-1 font-body text-body-sm text-on-success-container/80">
            {t.dashboard.allCaughtUpDesc}
          </p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {pending.map((task) => (
            <li key={task.id}>
              <Link
                to={task.to}
                className="flex items-center gap-gutter-sm rounded-lg border border-outline-variant bg-surface px-3 py-2.5 transition-colors hover:bg-surface-container-low"
              >
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${task.tone}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {task.icon}
                  </span>
                </span>
                <span className="min-w-0 flex-1 font-body text-body-md text-on-surface">
                  {task.label}
                </span>
                <span
                  dir="ltr"
                  className="font-headline text-label-md text-on-surface tabular-nums"
                >
                  {task.count}
                </span>
                <span
                  className="material-symbols-outlined text-[18px] text-on-surface-variant rtl:rotate-180"
                  aria-hidden="true"
                >
                  chevron_right
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function ActivityTimeline({ activities, copy }: { activities: ActivityItem[]; copy: MorningCopy }) {
  return (
    <article className="flex flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
      <h2 className="font-headline text-title-lg text-on-surface">{copy.latestActivity}</h2>
      {activities.length ? (
        <ol className="flex flex-col gap-gutter-md">
          {activities.map((activity, index) => (
            <li key={activity.id} className="relative flex gap-gutter-sm ps-gutter-md">
              <span className="absolute start-0 top-1.5 h-2 w-2 rounded-full bg-accent" />
              {index < activities.length - 1 && (
                <span className="absolute start-[3px] top-4 h-full w-px bg-outline-variant" />
              )}
              <p className="font-body text-body-md text-on-surface">{activity.text}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="font-body text-body-md text-on-surface-variant">{copy.noActivity}</p>
      )}
    </article>
  );
}

function DashboardPage() {
  const { t, lang } = useLanguage();
  const { storeId, storeName, storeWilaya, user } = useAuth();
  const queryClient = useQueryClient();
  const copy = t.dashboard.morning;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("dashboard_notifications_read");
      if (raw) setReadNotifications(new Set(JSON.parse(raw)));
    } catch {
      // Ignore storage errors (private mode / quota / unavailable).
    }
  }, []);
  const attentionRef = useRef<HTMLElement>(null);
  const [period, setPeriod] = useState<DashboardPeriod>("today");
  const [sendOrder, setSendOrder] = useState<Order | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readNotifications, setReadNotifications] = useState<Set<string>>(() => new Set());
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
      const { data, error } = await (supabase as any).rpc("get_dashboard_stats", {
        _store_id: storeId,
        _from: null,
        _to: null,
      });
      if (error) throw error;
      return Array.isArray(data) ? data[0] : data;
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
      const { data, error } = await (supabase as any).rpc("get_dashboard_stats", {
        _store_id: storeId,
        _from: currentRange.from,
        _to: currentRange.to,
      });
      if (error) throw error;
      return Array.isArray(data) ? data[0] : data;
    },
  });

  // The daily summary always shows today, even when the dashboard period is 7d/30d.
  // Reusing the current-period query key lets React Query dedupe when period === "today".
  const { data: todayStats, isLoading: todayStatsLoading } = useQuery({
    queryKey: ["dashboard_stats", storeId, "current", todayRange.from, todayRange.to],
    enabled: !!storeId && summaryOpen && period !== "today",
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_dashboard_stats", {
        _store_id: storeId,
        _from: todayRange.from,
        _to: todayRange.to,
      });
      if (error) throw error;
      return Array.isArray(data) ? data[0] : data;
    },
  });

  const { data: previousStats, isError: previousStatsError } = useQuery({
    queryKey: ["dashboard_stats", storeId, "previous", previousRange.from, previousRange.to],
    enabled: !!storeId,
    refetchInterval: STATS_REFETCH_MS,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_dashboard_stats", {
        _store_id: storeId,
        _from: previousRange.from,
        _to: previousRange.to,
      });
      if (error) throw error;
      return Array.isArray(data) ? data[0] : data;
    },
  });

  const { data: dailyRows = [], isError: dailySeriesError } = useQuery({
    queryKey: ["dashboard_daily_series", storeId, chartRange.from, chartRange.to],
    enabled: !!storeId,
    refetchInterval: STATS_REFETCH_MS,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_dashboard_daily_series", {
        _store_id: storeId,
        _from: chartRange.from,
        _to: chartRange.to,
      });
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    },
  });

  const { data: events = [], isError: eventsError } = useQuery({
    queryKey: ["dashboard_order_events", storeId],
    enabled: !!storeId,
    refetchInterval: STATS_REFETCH_MS,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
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
    refetchInterval: STATS_REFETCH_MS,
    queryFn: async () => {
      const all: any[] = [];
      let offset = 0;
      const pageSize = 500;
      for (;;) {
        const { data, error } = await (supabase as any)
          .from("shipments")
          .select("carrier, cod_amount, collected, created_at, status")
          .eq("store_id", storeId!)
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

  const { data: profiles = [], isError: profilesError } = useQuery({
    queryKey: ["dashboard_profiles", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("profiles")
        .select("id, display_name")
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: merchantProfile, isError: merchantProfileError } = useQuery({
    queryKey: ["dashboard_merchant_profile", storeId, user?.id],
    enabled: !!storeId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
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
    (shipment: any) => String(shipment.status) === "returned",
  ).length;
  const lowStockCount = products.filter(
    (product) => Number(product.stock ?? 0) <= Number(product.lowStockThreshold ?? 5),
  ).length;
  const flowCounts = getStatusCounts(flowStats);
  const notificationItems = [
    {
      id: "pending-confirmation",
      label: copy.pendingConfirmation,
      count: flowCounts.new,
      to: "/confirmation",
      tone: "warning",
    },
    {
      id: "returned-shipments",
      label: copy.returnedShipments,
      count: returnedShipmentsCount,
      to: "/shipments",
      tone: "error",
    },
    {
      id: "low-stock",
      label: copy.lowStock,
      count: lowStockCount,
      to: "/inventory",
      tone: "error",
    },
  ].filter((item) => item.count > 0);
  const unreadNotificationCount = notificationItems.filter(
    (item) => !readNotifications.has(item.id),
  ).length;
  const markNotificationsRead = () => {
    const next = new Set(readNotifications);
    notificationItems.forEach((item) => next.add(item.id));
    setReadNotifications(next);
    try {
      localStorage.setItem("dashboard_notifications_read", JSON.stringify([...next]));
    } catch {
      // Ignore storage errors (private mode / quota / unavailable).
    }
  };
  const currentKpis = computeDashboardKpis(currentStats);
  const previousKpis = computeDashboardKpis(previousStats);
  const summaryStats = period === "today" ? currentStats : todayStats;
  const summaryLoading = period !== "today" && todayStatsLoading;
  const currentConfirmRate = confirmRateFromCounts(getStatusCounts(currentStats));
  const previousConfirmRate = confirmRateFromCounts(getStatusCounts(previousStats));

  const dailySeries = useMemo(
    () =>
      (dailyRows ?? []).map((row: any) => {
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
      color: "#2c6e49",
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
      color: "#52b788",
      to: "/analytics",
    },
    {
      key: "confirmRate",
      label: copy.confirmRate,
      value: <AnimatedNumber value={hasOrders ? currentConfirmRate : 0} format="percent1" />,
      trend: hasOrders ? percentChange(currentConfirmRate, previousConfirmRate) : 0,
      color: "#3D7BD6",
      to: "/confirmation",
    },
    {
      key: "deliveryRate",
      label: t.dashboard.deliveryRate,
      value: <AnimatedNumber value={hasOrders ? currentKpis.deliveryRate : 0} format="percent0" />,
      trend: hasOrders ? percentChange(currentKpis.deliveryRate, previousKpis.deliveryRate) : 0,
      color: "#2B9CA8",
      to: "/shipments",
    },
    {
      key: "returnRate",
      label: t.dashboard.returnRate,
      value: <AnimatedNumber value={hasOrders ? currentKpis.returnRate : 0} format="percent0" />,
      trend: hasOrders ? percentChange(currentKpis.returnRate, previousKpis.returnRate) : 0,
      color: "#E05B2A",
      goodWhenDown: true,
      to: "/shipments",
      onClick: () => {
        try {
          localStorage.setItem(`coddz.shipmentFilter.${storeId ?? "default"}`, "returned");
        } catch {}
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
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      storeLabel={headerStoreLabel}
      notificationCount={unreadNotificationCount}
      onNotificationsOpen={() => setNotificationsOpen(true)}
    >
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
          <div className="relative">
            <button
              type="button"
              aria-label={copy.notifications}
              onClick={() => setNotificationsOpen((open) => !open)}
              className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface transition-colors duration-state-change hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              {unreadNotificationCount > 0 && (
                <span
                  dir="ltr"
                  className="absolute -start-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1 font-body text-label-sm text-on-error tabular-nums"
                >
                  {unreadNotificationCount}
                </span>
              )}
            </button>
            {notificationsOpen && (
              <button
                type="button"
                aria-label={t.common.close}
                onClick={() => setNotificationsOpen(false)}
                className="fixed inset-0 z-30 cursor-default bg-transparent"
              />
            )}
            {notificationsOpen && (
              <div className="fixed end-4 top-16 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-outline-variant bg-surface-container-lowest p-3 shadow-xl lg:absolute lg:end-0 lg:top-12">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-headline text-title-md text-on-surface">
                    {copy.notifications}
                  </h3>
                  <button
                    type="button"
                    aria-label={t.common.close}
                    onClick={() => setNotificationsOpen(false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container-low"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                </div>
                {notificationItems.length ? (
                  <>
                    <ul className="flex flex-col gap-gutter-xs">
                      {notificationItems.map((item) => (
                        <li key={item.id}>
                          <Link
                            to={item.to}
                            onClick={() => {
                              setNotificationsOpen(false);
                              markNotificationsRead();
                            }}
                            className="flex items-center justify-between rounded-md px-3 py-2 hover:bg-surface-container-low"
                          >
                            <span className="font-body text-body-md text-on-surface">
                              {item.label}
                            </span>
                            <span
                              className={`font-headline text-label-md tabular-nums ${
                                item.tone === "warning" ? "text-warning" : "text-error"
                              }`}
                            >
                              {item.count}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-2 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={markNotificationsRead}
                        className="w-full rounded-md border border-outline-variant px-3 py-2 font-headline text-label-md text-primary transition-colors hover:bg-surface-container-low"
                      >
                        {copy.markAllRead}
                      </button>
                      <Link
                        to={"/notifications" as any}
                        onClick={() => setNotificationsOpen(false)}
                        className="w-full rounded-md bg-primary px-3 py-2 text-center font-headline text-label-md text-on-primary transition-colors hover:bg-success"
                      >
                        {{
                          ar: "فتح مركز الإشعارات",
                          fr: "Ouvrir le centre",
                          en: "Open notification center",
                        }[lang] ?? "Open notification center"}
                      </Link>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col gap-2">
                    <p className="font-body text-body-md text-on-surface-variant">
                      {copy.allClear}
                    </p>
                    <Link
                      to={"/notifications" as any}
                      onClick={() => setNotificationsOpen(false)}
                      className="w-full rounded-md bg-primary px-3 py-2 text-center font-headline text-label-md text-on-primary transition-colors hover:bg-success"
                    >
                      {{
                        ar: "فتح مركز الإشعارات",
                        fr: "Ouvrir le centre",
                        en: "Open notification center",
                      }[lang] ?? "Open notification center"}
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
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
          <h2 className="font-headline text-title-lg text-on-surface">{copy.attentionTitle}</h2>
          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 xl:grid-cols-4">
            {attentionItems.map((item) => (
              <AttentionCard key={item.key} item={item} />
            ))}
          </div>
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
              <h2 className="font-headline text-title-lg text-on-surface">{copy.pendingOrders}</h2>
              <Link
                to="/orders"
                className="font-headline text-label-md text-primary hover:text-success"
              >
                {t.dashboard.viewAll}
              </Link>
            </div>
            {ordersLoading ? (
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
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
    </DashboardShell>
  );
}

type DailyPointKey = keyof Pick<
  DailyPoint,
  "sales" | "profit" | "confirmRate" | "deliveryRate" | "returnRate"
>;
