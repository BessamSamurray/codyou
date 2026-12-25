import { formatDA } from "@/lib/coddz";
import { countOrderStatuses } from "@/lib/dashboard-morning";
import type { Order, Product, ShipmentSummary } from "@/lib/domain";

export type NotificationSeverity = "error" | "warning" | "info";

export type NotificationAlert = {
  id: string;
  severity: NotificationSeverity;
  title: string;
  description: string;
  count: number;
  to: string;
  cta: string;
};

export type NotificationCopy = {
  open: string;
  pendingConfirm: string;
  pendingConfirmDesc: string;
  returnedShipments: string;
  returnedShipmentsDesc: string;
  unpaidCod: string;
  unpaidCodDesc: string;
  stuckShipments: string;
  stuckShipmentsDesc: string;
  outOfStock: string;
  outOfStockDesc: string;
  lowStock: string;
  lowStockDesc: string;
  amount: string;
};

function daysSince(iso: unknown): number {
  const t = new Date(String(iso ?? "")).getTime();
  if (!Number.isFinite(t)) return 0;
  return (Date.now() - t) / (1000 * 60 * 60 * 24);
}

export function buildNotificationAlerts(args: {
  orders: Order[];
  shipments: ShipmentSummary[];
  products: Product[];
  copy: NotificationCopy;
  lang: "ar" | "fr" | "en";
}): NotificationAlert[] {
  const { orders, shipments, products, copy, lang } = args;
  const items: NotificationAlert[] = [];
  const flowCounts = countOrderStatuses(orders);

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

  const returnedShipments = shipments.filter((s) => String(s.status) === "returned");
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

  const unpaidCod = shipments.filter(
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

  const stuck = shipments.filter((s) => {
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

  const outOfStock = products.filter((p) => Number(p.stock ?? 0) <= 0);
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

  const lowStock = products.filter((p) => {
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
}

export function notificationsStorageKey(storeId: string | null | undefined) {
  return storeId ? `notifications_read_v2:${storeId}` : "notifications_read_v2:anon";
}

export function readNotificationIds(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

export function writeNotificationIds(key: string, ids: Set<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    // ignore
  }
}
