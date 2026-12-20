import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { useLanguage } from "@/hooks/use-language";
import { useAllOrders, useProducts, useShipments } from "@/hooks/use-data";
import { useAuth } from "@/lib/auth-context";
import { formatDA } from "@/lib/coddz";
import { getStatusCounts } from "@/lib/dashboard-morning";

// @ts-expect-error routeTree.gen.ts is generated during build/dev
export const Route = createFileRoute("/notifications")({
  component: () => (
    <RequireAuth>
      <NotificationsPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Notifications — COD YOU" }] }),
});

type Severity = "error" | "warning" | "info";

type AlertItem = {
  id: string;
  severity: Severity;
  title: string;
  description: string;
  count: number;
  to: string;
  cta: string;
};

const COPY = {
  ar: {
    title: "مركز الإشعارات",
    subtitle: "تنبيهات حقيقية من طلباتك وشحناتك ومخزونك لتعرف ما يحتاج انتباهك الآن.",
    markAllRead: "تحديد الكل كمقروء",
    markRead: "مقروء",
    unread: "غير مقروء",
    allClear: "لا توجد تنبيهات حالياً. عملك مستقر.",
    needsAction: "يحتاج إجراء",
    all: "الكل",
    open: "فتح",
    pendingConfirm: "طلبات بانتظار التأكيد",
    pendingConfirmDesc: "طلبات جديدة لم يتم تأكيدها بعد.",
    returnedShipments: "شحنات مرتجعة",
    returnedShipmentsDesc: "شحنات أعيدت وتحتاج متابعة أو قرار.",
    unpaidCod: "COD مُسلّم غير محصّل",
    unpaidCodDesc: "شحنات مسلّمة لكن مبلغ الدفع عند الاستلام لم يُحصّل بعد.",
    stuckShipments: "شحنات متأخرة",
    stuckShipmentsDesc: "شحنات مضى عليها أكثر من 3 أيام دون تسليم أو إرجاع.",
    outOfStock: "منتجات نفدت من المخزون",
    outOfStockDesc: "منتجات بكمية 0 وتحتاج إعادة تزويد.",
    lowStock: "مخزون منخفض",
    lowStockDesc: "منتجات وصلت إلى حد المخزون المنخفض.",
    orders: "طلبات",
    shipments: "شحنات",
    products: "منتجات",
    amount: "المبلغ",
  },
  fr: {
    title: "Centre de notifications",
    subtitle: "Alertes réelles basées sur vos commandes, expéditions et stock.",
    markAllRead: "Tout marquer comme lu",
    markRead: "Lu",
    unread: "Non lu",
    allClear: "Aucune alerte pour le moment. Tout est stable.",
    needsAction: "Action requise",
    all: "Tout",
    open: "Ouvrir",
    pendingConfirm: "Commandes à confirmer",
    pendingConfirmDesc: "Nouvelles commandes qui ne sont pas encore confirmées.",
    returnedShipments: "Expéditions retournées",
    returnedShipmentsDesc: "Expéditions retournées qui nécessitent un suivi.",
    unpaidCod: "COD livré non encaissé",
    unpaidCodDesc: "Expéditions livrées dont le COD n'a pas encore été encaissé.",
    stuckShipments: "Expéditions en retard",
    stuckShipmentsDesc: "Expéditions de plus de 3 jours sans livraison ni retour.",
    outOfStock: "Produits en rupture",
    outOfStockDesc: "Produits avec un stock à 0.",
    lowStock: "Stock faible",
    lowStockDesc: "Produits au seuil de stock faible.",
    orders: "commandes",
    shipments: "expéditions",
    products: "produits",
    amount: "Montant",
  },
  en: {
    title: "Notification Center",
    subtitle:
      "Real alerts from your orders, shipments, and inventory so you know what needs attention.",
    markAllRead: "Mark all as read",
    markRead: "Read",
    unread: "Unread",
    allClear: "No alerts right now. Everything looks stable.",
    needsAction: "Needs action",
    all: "All",
    open: "Open",
    pendingConfirm: "Orders waiting for confirmation",
    pendingConfirmDesc: "New orders that have not been confirmed yet.",
    returnedShipments: "Returned shipments",
    returnedShipmentsDesc: "Shipments that were returned and need follow-up.",
    unpaidCod: "Delivered COD not collected",
    unpaidCodDesc: "Delivered shipments whose COD amount has not been collected yet.",
    stuckShipments: "Stuck shipments",
    stuckShipmentsDesc: "Shipments older than 3 days without delivery or return.",
    outOfStock: "Out of stock products",
    outOfStockDesc: "Products with zero stock that need restocking.",
    lowStock: "Low stock products",
    lowStockDesc: "Products at or below their low-stock threshold.",
    orders: "orders",
    shipments: "shipments",
    products: "products",
    amount: "Amount",
  },
} as const;

function daysSince(iso: unknown): number {
  const t = new Date(String(iso ?? "")).getTime();
  if (!Number.isFinite(t)) return 0;
  return (Date.now() - t) / (1000 * 60 * 60 * 24);
}

function NotificationsPage() {
  const { lang, t } = useLanguage();
  const copy = COPY[lang] ?? COPY.ar;
  const { storeId } = useAuth();
  const { data: orders = [], isLoading: ordersLoading } = useAllOrders();
  const { data: shipments = [], isLoading: shipmentsLoading } = useShipments();
  const { data: productsData, isLoading: productsLoading } = useProducts();
  const products = useMemo(() => productsData?.pages.flat() ?? [], [productsData]);

  const storageKey = storeId ? `notifications_read_v2:${storeId}` : "notifications_read_v2:anon";
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<"all" | "unread">("all");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setReadIds(raw ? new Set(JSON.parse(raw)) : new Set());
    } catch {
      setReadIds(new Set());
    }
  }, [storageKey]);

  const alerts = useMemo<AlertItem[]>(() => {
    const items: AlertItem[] = [];
    const flowCounts = getStatusCounts(orders as any);
    if (flowCounts.new > 0) {
      items.push({
        id: "pending-confirmation",
        severity: "warning",
        title: copy.pendingConfirm,
        description: copy.pendingConfirmDesc,
        count: flowCounts.new,
        to: "/confirmation",
        cta: copy.open,
      });
    }

    const returnedShipments = (shipments as any[]).filter((s) => String(s.status) === "returned");
    if (returnedShipments.length > 0) {
      items.push({
        id: "returned-shipments",
        severity: "error",
        title: copy.returnedShipments,
        description: copy.returnedShipmentsDesc,
        count: returnedShipments.length,
        to: "/shipments?status=returned",
        cta: copy.open,
      });
    }

    const unpaidCod = (shipments as any[]).filter(
      (s) => String(s.status) === "delivered" && !s.collected && Number(s.cod_amount ?? 0) > 0,
    );
    if (unpaidCod.length > 0) {
      const amount = unpaidCod.reduce((sum, s) => sum + (Number(s.cod_amount ?? 0) || 0), 0);
      items.push({
        id: "unpaid-cod",
        severity: "warning",
        title: copy.unpaidCod,
        description: `${copy.unpaidCodDesc} ${copy.amount}: ${formatDA(Math.round(amount), lang)}`,
        count: unpaidCod.length,
        to: "/payouts",
        cta: copy.open,
      });
    }

    const stuck = (shipments as any[]).filter((s) => {
      const status = String(s.status ?? "");
      const active = [
        "pending",
        "processing",
        "shipped",
        "in_transit",
        "out_for_delivery",
        "ready",
        "pickup",
      ].includes(status);
      return active && daysSince(s.updated_at || s.created_at) > 3;
    });
    if (stuck.length > 0) {
      items.push({
        id: "stuck-shipments",
        severity: "warning",
        title: copy.stuckShipments,
        description: copy.stuckShipmentsDesc,
        count: stuck.length,
        to: "/shipments",
        cta: copy.open,
      });
    }

    const outOfStock = products.filter((p: any) => Number(p.stock ?? 0) <= 0);
    if (outOfStock.length > 0) {
      items.push({
        id: "out-of-stock",
        severity: "error",
        title: copy.outOfStock,
        description: copy.outOfStockDesc,
        count: outOfStock.length,
        to: "/inventory?stock=out",
        cta: copy.open,
      });
    }

    const lowStock = products.filter((p: any) => {
      const stock = Number(p.stock ?? 0);
      const threshold = Number(p.lowStockThreshold ?? 5);
      return stock > 0 && stock <= threshold;
    });
    if (lowStock.length > 0) {
      items.push({
        id: "low-stock",
        severity: "warning",
        title: copy.lowStock,
        description: copy.lowStockDesc,
        count: lowStock.length,
        to: "/inventory?stock=low",
        cta: copy.open,
      });
    }

    return items;
  }, [orders, shipments, products, copy, lang]);

  const unreadCount = alerts.filter((a) => !readIds.has(a.id)).length;
  const visible = filter === "unread" ? alerts.filter((a) => !readIds.has(a.id)) : alerts;

  function markRead(id: string) {
    const next = new Set(readIds);
    next.add(id);
    setReadIds(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...next]));
    } catch {
      /* ignore */
    }
  }
  function markAllRead() {
    const next = new Set(readIds);
    alerts.forEach((a) => next.add(a.id));
    setReadIds(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...next]));
    } catch {
      /* ignore */
    }
  }

  const loading = ordersLoading || shipmentsLoading || productsLoading;

  const tone = (severity: Severity) =>
    severity === "error"
      ? "border-error/30 bg-error-container/40 text-error"
      : severity === "warning"
        ? "border-warning/30 bg-warning-container/40 text-warning"
        : "border-outline-variant bg-surface-container-low text-primary";

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {copy.title}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">{copy.subtitle}</p>
          </div>
          {alerts.length > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center justify-center rounded-md border border-outline-variant px-3.5 py-2.5 font-headline text-label-md text-primary transition-colors hover:bg-surface-container-low"
            >
              {copy.markAllRead}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-3">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
            <p className="font-body text-body-sm text-on-surface-variant">{copy.needsAction}</p>
            <p className="mt-1 font-headline text-display-sm text-on-surface tabular-nums">
              {alerts.length}
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
            <p className="font-body text-body-sm text-on-surface-variant">{copy.unread}</p>
            <p className="mt-1 font-headline text-display-sm text-warning tabular-nums">
              {unreadCount}
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm col-span-2 lg:col-span-1">
            <p className="font-body text-body-sm text-on-surface-variant">{copy.all}</p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`rounded-md px-3 py-2 font-headline text-label-md ${filter === "all" ? "bg-primary text-on-primary" : "border border-outline-variant text-on-surface-variant"}`}
              >
                {copy.all}
              </button>
              <button
                type="button"
                onClick={() => setFilter("unread")}
                className={`rounded-md px-3 py-2 font-headline text-label-md ${filter === "unread" ? "bg-primary text-on-primary" : "border border-outline-variant text-on-surface-variant"}`}
              >
                {copy.unread}
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-8 text-center">
            <p className="font-headline text-title-lg text-on-surface">{copy.allClear}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {visible.map((alert) => {
              const read = readIds.has(alert.id);
              return (
                <article
                  key={alert.id}
                  className={`rounded-xl border bg-surface-container-lowest p-4 shadow-sm ${read ? "border-outline-variant opacity-75" : "border-outline-variant"}`}
                >
                  <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-1 font-headline text-label-sm ${tone(alert.severity)}`}
                        >
                          {alert.count}{" "}
                          {alert.id === "unpaid-cod" ||
                          alert.id === "returned-shipments" ||
                          alert.id === "stuck-shipments"
                            ? copy.shipments
                            : alert.id.includes("stock")
                              ? copy.products
                              : copy.orders}
                        </span>
                        {!read && (
                          <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-1 font-headline text-label-sm text-primary">
                            {copy.unread}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-2 font-headline text-title-lg text-on-surface">
                        {alert.title}
                      </h2>
                      <p className="mt-1 font-body text-body-md text-on-surface-variant">
                        {alert.description}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {!read && (
                        <button
                          type="button"
                          onClick={() => markRead(alert.id)}
                          className="rounded-md border border-outline-variant px-3 py-2 font-headline text-label-md text-on-surface-variant hover:bg-surface-container-low"
                        >
                          {copy.markRead}
                        </button>
                      )}
                      <Link
                        to={alert.to}
                        className="inline-flex items-center justify-center rounded-md bg-primary px-3.5 py-2 font-headline text-label-md text-on-primary hover:bg-success"
                      >
                        {alert.cta}
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
