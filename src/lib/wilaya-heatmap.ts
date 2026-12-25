import { WILAYAS, phoneKey, resolveWilaya, wilayaLabel, type Lang3 } from "./coddz";
import type { Order } from "./domain";

export interface WilayaHeatmapRow {
  code: string;
  name: string;
  orders: number;
  revenue: number;
  delivered: number;
  returned: number;
  clients: number;
  deliveryRate: number;
  returnRate: number;
}

export interface WilayaHeatmapSummary {
  rows: WilayaHeatmapRow[];
  totalOrders: number;
  mappedOrders: number;
  unmappedOrders: number;
  unmappedRevenue: number;
}

function clientKey(order: Order): string {
  const phone = phoneKey(order.phone);
  if (phone) return `phone:${phone}`;
  const name = String(order.name ?? "")
    .trim()
    .toLowerCase();
  if (name) return `name:${name}`;
  return `order:${order.id}`;
}

/**
 * Aggregates every order into its wilaya, resolving codes, combined labels
 * and Latin/Arabic names alike. Orders whose wilaya cannot be resolved are
 * counted separately so the totals still reconcile with the full order list.
 */
export function buildWilayaHeatmap(
  orders: readonly Order[],
  lang: Lang3 = "ar",
): WilayaHeatmapSummary {
  const rows = new Map<string, WilayaHeatmapRow>();
  const clients = new Map<string, Set<string>>();
  for (const w of WILAYAS) {
    rows.set(w.code, {
      code: w.code,
      name: wilayaLabel(w.code, lang),
      orders: 0,
      revenue: 0,
      delivered: 0,
      returned: 0,
      clients: 0,
      deliveryRate: 0,
      returnRate: 0,
    });
    clients.set(w.code, new Set());
  }

  let mappedOrders = 0;
  let unmappedOrders = 0;
  let unmappedRevenue = 0;

  for (const order of orders) {
    const wilaya = resolveWilaya(order.wilaya);
    const amount = Number(order.amount) || 0;
    const row = wilaya ? rows.get(wilaya.code) : undefined;
    if (!row) {
      unmappedOrders += 1;
      unmappedRevenue += amount;
      continue;
    }
    mappedOrders += 1;
    row.orders += 1;
    row.revenue += amount;
    if (order.status === "delivered") row.delivered += 1;
    if (order.status === "returned") row.returned += 1;
    clients.get(row.code)?.add(clientKey(order));
  }

  for (const row of rows.values()) {
    row.clients = clients.get(row.code)?.size ?? 0;
    row.deliveryRate = row.orders > 0 ? (row.delivered / row.orders) * 100 : 0;
    row.returnRate = row.orders > 0 ? (row.returned / row.orders) * 100 : 0;
  }

  return {
    rows: Array.from(rows.values()),
    totalOrders: orders.length,
    mappedOrders,
    unmappedOrders,
    unmappedRevenue,
  };
}
