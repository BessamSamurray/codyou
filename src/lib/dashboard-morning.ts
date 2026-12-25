import { ORDER_STATUSES, type OrderStatus } from "./coddz";
import type { Order, OrderEventSummary, Product, ProfileSummary, ShipmentSummary } from "./domain";
import type { TranslationBundle } from "./i18n";

export type MorningCopy = TranslationBundle["dashboard"]["morning"];

export type DashboardPeriod = "today" | "7d" | "30d";

export interface DateRange {
  from: string;
  to: string;
}

export interface AttentionItem {
  key: string;
  count: number;
  icon: string;
  tone: "amber" | "peach" | "red" | "neutral";
  label: string;
  detail?: string | undefined;
  actionLabel: string;
  to: string;
}

export interface DailyPoint {
  key: string;
  label: string;
  sales: number;
  profit: number;
  confirmRate: number;
  deliveryRate: number;
  returnRate: number;
}

export interface CarrierPending {
  carrier: string;
  amount: number;
}

export interface CollectionSummary {
  collected: number;
  pending: number;
  total: number;
  percent: number;
  carriers: CarrierPending[];
}

export interface TopProductRow {
  name: string;
  units: number;
  percent: number;
}

export interface ActivityItem {
  id: string;
  text: string;
  createdAt: number;
}

const PERIOD_DAYS: Record<DashboardPeriod, number> = {
  today: 1,
  "7d": 7,
  "30d": 30,
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function shiftDays(date: Date, days: number): Date {
  const result = startOfDay(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function getStatsRange(period: DashboardPeriod, now: Date): DateRange {
  const to = startOfDay(now);
  const from = shiftDays(to, -(PERIOD_DAYS[period] - 1));
  return { from: dateKey(from), to: dateKey(to) };
}

export function getPreviousStatsRange(period: DashboardPeriod, now: Date): DateRange {
  const days = PERIOD_DAYS[period];
  const to = shiftDays(startOfDay(now), -days);
  const from = shiftDays(to, -(days - 1));
  return { from: dateKey(from), to: dateKey(to) };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function statsNumber(stats: unknown, key: string): number {
  const value = Number(asRecord(stats)[key] ?? 0);
  return Number.isFinite(value) ? value : 0;
}

export function getStatusCounts(stats: unknown): Record<OrderStatus, number> {
  const source = asRecord(asRecord(stats)["orders_by_status"]);
  const counts = {} as Record<OrderStatus, number>;
  for (const status of ORDER_STATUSES) {
    const value = Number(source[status] ?? 0);
    counts[status] = Number.isFinite(value) ? value : 0;
  }
  return counts;
}

export function countOrderStatuses(orders: Order[]): Record<OrderStatus, number> {
  const counts = getStatusCounts(null);
  for (const order of orders) {
    if (order.status in counts) counts[order.status] += 1;
  }
  return counts;
}

export function confirmRateFromCounts(counts: Record<OrderStatus, number>): number {
  const total = ORDER_STATUSES.reduce((sum, status) => sum + counts[status], 0);
  if (!total) return 0;
  const confirmed = counts.confirmed + counts.shipped + counts.delivered;
  return Math.round((confirmed / total) * 1000) / 10;
}

export function percentChange(current: number, previous: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return 0;
  if (previous === 0) return current === 0 ? 0 : 100;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function parseOrderDate(order: Pick<Order, "created_at" | "date">, now: Date): Date {
  const raw = order.created_at || order.date;
  if (!raw) return now;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [year = now.getFullYear(), month = now.getMonth() + 1, day = now.getDate()] = raw
      .split("-")
      .map(Number);
    return new Date(year, month - 1, day);
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? now : parsed;
}

export function orderAgeMinutes(order: Order, now: Date): number {
  const created = parseOrderDate(order, now).getTime();
  if (!Number.isFinite(created)) return 0;
  return Math.max(0, Math.floor((now.getTime() - created) / 60_000));
}

export function formatOrderAge(minutes: number, copy: MorningCopy): string {
  if (minutes >= 60) {
    return copy.hoursAgo.replace("{count}", String(Math.floor(minutes / 60)));
  }
  return copy.minutesAgo.replace("{count}", String(minutes));
}

export function buildAttentionItems({
  stats,
  orders,
  products,
  copy,
  now,
}: {
  stats: unknown;
  orders: Order[];
  products: Product[];
  copy: MorningCopy;
  now: Date;
}): AttentionItem[] {
  const counts = getStatusCounts(stats);
  const pendingOrders = orders.filter((order) => order.status === "new");
  const oldest = pendingOrders.reduce<Order | null>((current, order) => {
    if (!current) return order;
    return parseOrderDate(order, now).getTime() < parseOrderDate(current, now).getTime()
      ? order
      : current;
  }, null);
  const oldestDetail = oldest
    ? copy.oldestWaiting.replace("{count}", String(orderAgeMinutes(oldest, now)))
    : undefined;

  const returnsPending = orders.filter((order) => {
    const flags = (order.flags ?? {}) as Record<string, unknown>;
    return (
      (order.status === "returned" && order.confirmation_status !== "confirmed") ||
      flags["return_pending"] === true ||
      flags["returnPending"] === true
    );
  }).length;

  const lowStock = products.filter((product) => {
    const threshold = Number(product.lowStockThreshold ?? 5);
    return Number(product.stock ?? 0) <= (Number.isFinite(threshold) ? threshold : 5);
  }).length;

  const unverifiedWilaya = orders.filter((order) => {
    const flags = (order.flags ?? {}) as Record<string, unknown>;
    return flags["wilaya_unverified"] === true || !String(order.wilaya ?? "").trim();
  }).length;

  return [
    {
      key: "confirm",
      count: counts.new,
      icon: "schedule",
      tone: "amber",
      label: copy.pendingConfirmation,
      detail: oldestDetail,
      actionLabel: copy.startConfirmation,
      to: "/confirmation",
    },
    {
      key: "returns",
      count: returnsPending,
      icon: "keyboard_return",
      tone: "peach",
      label: copy.returnsPending,
      actionLabel: copy.reviewThem,
      to: "/orders",
    },
    {
      key: "stock",
      count: lowStock,
      icon: "inventory_2",
      tone: "red",
      label: copy.lowStock,
      actionLabel: copy.orderStock,
      to: "/inventory",
    },
    {
      key: "wilaya",
      count: unverifiedWilaya,
      icon: "location_on",
      tone: "neutral",
      label: copy.unverifiedWilaya,
      actionLabel: copy.fixThem,
      to: "/orders",
    },
  ];
}

export function buildDailySeries(
  orders: Order[],
  stats: unknown,
  days: number,
  now: Date,
): DailyPoint[] {
  const count = Math.max(1, days);
  const revenue = statsNumber(stats, "revenue");
  const netProfit = statsNumber(stats, "net_profit");
  const profitRatio = revenue > 0 ? Math.min(1, Math.max(0, netProfit / revenue)) : 0;
  const start = shiftDays(startOfDay(now), -(count - 1));
  const buckets = new Map<
    string,
    {
      key: string;
      label: string;
      sales: number;
      profit: number;
      total: number;
      counts: Record<OrderStatus, number>;
    }
  >();

  for (let index = 0; index < count; index += 1) {
    const date = shiftDays(start, index);
    const key = dateKey(date);
    buckets.set(key, {
      key,
      label: `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`,
      sales: 0,
      profit: 0,
      total: 0,
      counts: getStatusCounts(null),
    });
  }

  for (const order of orders) {
    const bucket = buckets.get(dateKey(parseOrderDate(order, now)));
    if (!bucket) continue;
    bucket.total += 1;
    if (order.status in bucket.counts) bucket.counts[order.status] += 1;
    if (order.status === "delivered") {
      const amount = Number(order.amount ?? 0);
      bucket.sales += amount;
      bucket.profit += amount * profitRatio;
    }
  }

  return [...buckets.values()].map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    sales: Math.round(bucket.sales),
    profit: Math.round(bucket.profit),
    confirmRate: bucket.total ? confirmRateFromCounts(bucket.counts) : 0,
    deliveryRate: bucket.total
      ? Math.round((bucket.counts.delivered / bucket.total) * 1000) / 10
      : 0,
    returnRate: bucket.total ? Math.round((bucket.counts.returned / bucket.total) * 1000) / 10 : 0,
  }));
}

export function buildCollection(orders: Order[], shipments: ShipmentSummary[]): CollectionSummary {
  let collected = 0;
  let pending = 0;
  const carrierMap = new Map<string, number>();

  if (shipments.length) {
    for (const shipment of shipments) {
      const amount = Number(shipment.cod_amount ?? 0);
      if (shipment.collected) {
        collected += amount;
      } else {
        pending += amount;
        const carrier = String(shipment.carrier ?? "").trim() || "—";
        carrierMap.set(carrier, (carrierMap.get(carrier) ?? 0) + amount);
      }
    }
  } else {
    for (const order of orders) {
      const amount = Number(order.amount ?? 0);
      if (order.status === "delivered") {
        collected += amount;
      } else if (
        order.status === "new" ||
        order.status === "confirmed" ||
        order.status === "shipped"
      ) {
        pending += amount;
        const carrier = String(order.carrier ?? "").trim() || "—";
        carrierMap.set(carrier, (carrierMap.get(carrier) ?? 0) + amount);
      }
    }
  }

  const total = collected + pending;
  const carriers = [...carrierMap.entries()]
    .map(([carrier, amount]) => ({ carrier, amount }))
    .sort((a, b) => b.amount - a.amount);

  return {
    collected,
    pending,
    total,
    percent: total ? Math.round((collected / total) * 100) : 0,
    carriers,
  };
}

function firstProductName(product: string): string {
  return (String(product ?? "").split("+")[0] ?? "").trim();
}

export function buildTopProducts(orders: Order[], products: Product[], limit = 4): TopProductRow[] {
  const counts = new Map<string, number>();
  for (const order of orders) {
    const name = firstProductName(order.product);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  for (const product of products) {
    const name = String(product.name ?? "").trim();
    if (name && !counts.has(name)) counts.set(name, 0);
  }

  const rows = [...counts.entries()]
    .map(([name, units]) => ({ name, units }))
    .sort((a, b) => b.units - a.units || a.name.localeCompare(b.name))
    .slice(0, limit);
  const max = Math.max(...rows.map((row) => row.units), 1);

  return rows.map((row) => ({
    ...row,
    percent: max ? Math.round((row.units / max) * 100) : 0,
  }));
}

export function sourceLabel(source: string | undefined, copy: MorningCopy): string {
  const raw = String(source ?? "").trim();
  const normalized = raw.toLowerCase();
  if (normalized.includes("woo")) return copy.sourceWooCommerce;
  if (normalized === "api") return copy.sourceApi;
  if (!normalized || normalized === "manual" || normalized === "يدوي") return copy.sourceManual;
  return raw;
}

export function buildActivities({
  orders,
  events,
  shipments,
  profiles,
  copy,
  now,
}: {
  orders: Order[];
  events: OrderEventSummary[];
  shipments: ShipmentSummary[];
  profiles: ProfileSummary[];
  copy: MorningCopy;
  now: Date;
}): ActivityItem[] {
  const activities: ActivityItem[] = [];
  const orderById = new Map(orders.map((order) => [order.id, order]));
  const profileById = new Map(
    profiles.map((profile) => [String(profile.id), String(profile.display_name ?? "")]),
  );

  for (const event of events) {
    if (event.type !== "status_change" || event.to_status !== "confirmed") continue;
    const number =
      orderById.get(String(event.order_id))?.number ?? String(event.order_id).slice(0, 8);
    const actor = (event.user_id ? profileById.get(String(event.user_id)) : "") || copy.teamActor;
    const created = new Date(String(event.created_at ?? ""));
    activities.push({
      id: String(event.id ?? `${event.order_id}-${event.created_at}`),
      text: copy.orderConfirmedBy.replace("{number}", number).replace("{actor}", actor),
      createdAt: Number.isNaN(created.getTime()) ? 0 : created.getTime(),
    });
  }

  for (const order of orders.slice(0, 2)) {
    activities.push({
      id: `order-${order.id}`,
      text: copy.newOrderFrom.replace("{source}", sourceLabel(order.source, copy)),
      createdAt: parseOrderDate(order, now).getTime(),
    });
  }

  const shipmentGroups = new Map<string, { count: number; createdAt: number }>();
  for (const shipment of shipments) {
    const carrier = String(shipment.carrier ?? "").trim();
    if (!carrier) continue;
    const created = new Date(String(shipment.created_at ?? "")).getTime();
    const group = shipmentGroups.get(carrier) ?? { count: 0, createdAt: 0 };
    group.count += 1;
    if (Number.isFinite(created)) group.createdAt = Math.max(group.createdAt, created);
    shipmentGroups.set(carrier, group);
  }
  for (const [carrier, group] of shipmentGroups.entries()) {
    activities.push({
      id: `shipment-${carrier}`,
      text: copy.ordersSentVia
        .replace("{count}", String(group.count))
        .replace("{carrier}", carrier),
      createdAt: group.createdAt,
    });
  }

  return activities
    .filter((item) => Number.isFinite(item.createdAt) && item.createdAt > 0)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 4);
}
