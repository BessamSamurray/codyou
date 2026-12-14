/**
 * Pure carrier/wilaya scorecard math: delivery rate, return rate, transit
 * speed and stuck-order counts. No React and no Supabase here, so the numbers
 * can be tested directly.
 */
import type { Order } from "./domain";
import { wilayaLabel, type Lang3 } from "./coddz";
import { algeriaDateISO, algeriaRangeBounds } from "./utils";

/** Orders still in transit this long after hand-off count as stuck. */
export const STUCK_DAYS = 5;
/** The wilaya table lists only the busiest rows; the rest are summarised. */
export const WILAYA_TOP = 12;

export type ScorecardPeriod = "7d" | "30d" | "90d" | "all";
export const SCORECARD_PERIODS: readonly ScorecardPeriod[] = ["7d", "30d", "90d", "all"];

const PERIOD_DAYS: Record<Exclude<ScorecardPeriod, "all">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

/** Shown wherever an order has no carrier or wilaya to group under. */
export const UNKNOWN_KEY = "—";

/** A `order_events` status change into or out of the carrier's hands. */
export interface TransitEvent {
  order_id: string;
  created_at: string;
  to_status?: string | null;
}

/** Hand-off and delivery instants for one order, in epoch milliseconds. */
export interface TransitTimes {
  shippedAt: number | null;
  deliveredAt: number | null;
}

export interface ScorecardRow {
  key: string;
  total: number;
  delivered: number;
  returned: number;
  canceled: number;
  /** Orders still new/confirmed/shipped. */
  inFlight: number;
  /** Orders that reached a final state (delivered + returned + canceled). */
  settled: number;
  /** Percentage of `settled` orders delivered, 0 when nothing settled. */
  deliveryRate: number;
  /** Percentage of `settled` orders returned, 0 when nothing settled. */
  returnRate: number;
  /** Mean days from hand-off to delivery, null when nothing delivered. */
  avgDays: number | null;
  /** Orders handed over and not settled after `stuckDays`. */
  stuck: number;
  /** Sum of order amounts (COD) in the row. */
  amount: number;
}

export interface ScorecardInput {
  orders: readonly Order[];
  events?: readonly TransitEvent[];
  keyOf: (order: Order) => string;
  /** Inclusive lower bound; null or omitted = no period filter. */
  start?: Date | null;
  now?: Date;
  stuckDays?: number;
}

export type ScorecardSortKey =
  "key" | "total" | "delivered" | "deliveryRate" | "returnRate" | "avgDays" | "stuck" | "amount";

export type SortDir = "asc" | "desc";

function timeOf(value: string | undefined | null): number {
  if (!value) return Number.NaN;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : Number.NaN;
}

function orderTimestamp(order: Order): number {
  const created = timeOf(order.created_at);
  if (Number.isFinite(created)) return created;
  return timeOf(order.date);
}

/**
 * Inclusive start of the period in Algeria time (no DST, so a fixed +01:00
 * offset is exact). "7 days" means today plus the six previous calendar days.
 * Returns null for "all time".
 */
export function periodStart(period: ScorecardPeriod, now: Date = new Date()): Date | null {
  if (period === "all") return null;
  const from = new Date(now.getTime() - (PERIOD_DAYS[period] - 1) * 86_400_000);
  const bounds = algeriaRangeBounds({ from: algeriaDateISO(from), to: algeriaDateISO(now) });
  return new Date(bounds.from);
}

/** True when the order falls inside the period (always true with no start). */
export function inPeriod(order: Order, start: Date | null): boolean {
  if (!start) return true;
  const t = orderTimestamp(order);
  return Number.isFinite(t) && t >= start.getTime();
}

/**
 * First hand-off and first delivery per order. Events are read in any order;
 * the earliest timestamp wins so a later correction cannot move history.
 */
export function indexTransitEvents(events: readonly TransitEvent[]): Map<string, TransitTimes> {
  const map = new Map<string, TransitTimes>();
  for (const ev of events) {
    const t = timeOf(ev.created_at);
    if (!Number.isFinite(t)) continue;
    const entry = map.get(ev.order_id) ?? { shippedAt: null, deliveredAt: null };
    if (ev.to_status === "shipped" && (entry.shippedAt === null || t < entry.shippedAt)) {
      entry.shippedAt = t;
    }
    if (ev.to_status === "delivered" && (entry.deliveredAt === null || t < entry.deliveredAt)) {
      entry.deliveredAt = t;
    }
    map.set(ev.order_id, entry);
  }
  return map;
}

/**
 * Days the parcel spent in the carrier's hands: delivery minus hand-off.
 * Falls back to delivery minus order creation when no hand-off was logged,
 * and stays null until the order has actually been delivered.
 */
export function transitDays(order: Order, times: TransitTimes | undefined): number | null {
  const delivered = times?.deliveredAt;
  if (delivered === null || delivered === undefined) return null;
  const start = times?.shippedAt ?? orderTimestamp(order);
  if (!Number.isFinite(start)) return null;
  const days = (delivered - start) / 86_400_000;
  return days >= 0 ? days : null;
}

/**
 * Shipped and still not settled after `stuckDays`. Uses the logged hand-off
 * when there is one, otherwise the order's age.
 */
export function isStuck(
  order: Order,
  times: TransitTimes | undefined,
  now: Date = new Date(),
  stuckDays: number = STUCK_DAYS,
): boolean {
  if (order.status !== "shipped") return false;
  const handoff = times?.shippedAt ?? orderTimestamp(order);
  if (!Number.isFinite(handoff)) return false;
  return handoff < now.getTime() - stuckDays * 86_400_000;
}

/** All-carrier totals for the period — always a row, even with no orders. */
export function scorecardTotals(input: Omit<ScorecardInput, "keyOf">): ScorecardRow {
  return aggregateScorecard({ ...input, keyOf: () => "" })[0] ?? emptyScorecardRow("");
}

interface MutableRow extends ScorecardRow {
  daysSum: number;
  daysCount: number;
}

export function emptyScorecardRow(key: string): ScorecardRow {
  return {
    key,
    total: 0,
    delivered: 0,
    returned: 0,
    canceled: 0,
    inFlight: 0,
    settled: 0,
    deliveryRate: 0,
    returnRate: 0,
    avgDays: null,
    stuck: 0,
    amount: 0,
  };
}

function emptyRow(key: string): MutableRow {
  return { ...emptyScorecardRow(key), daysSum: 0, daysCount: 0 };
}

/**
 * Groups the orders that fall inside the period by `keyOf` and computes the
 * scorecard numbers for each group. Rows come back sorted by volume, biggest
 * first.
 */
export function aggregateScorecard(input: ScorecardInput): ScorecardRow[] {
  const { orders, keyOf, start = null, now = new Date(), stuckDays = STUCK_DAYS } = input;
  const times = indexTransitEvents(input.events ?? []);
  const rows = new Map<string, MutableRow>();

  for (const order of orders) {
    if (!inPeriod(order, start)) continue;
    const key = keyOf(order).trim() || UNKNOWN_KEY;
    let row = rows.get(key);
    if (!row) {
      row = emptyRow(key);
      rows.set(key, row);
    }
    row.total += 1;
    row.amount += Number.isFinite(Number(order.amount)) ? Number(order.amount) : 0;

    if (order.status === "delivered") row.delivered += 1;
    else if (order.status === "returned") row.returned += 1;
    else if (order.status === "canceled") row.canceled += 1;
    else row.inFlight += 1;

    const orderTimes = times.get(order.id);
    if (isStuck(order, orderTimes, now, stuckDays)) row.stuck += 1;

    const days = transitDays(order, orderTimes);
    if (days !== null) {
      row.daysSum += days;
      row.daysCount += 1;
    }
  }

  return [...rows.values()]
    .map((row) => {
      const settled = row.delivered + row.returned + row.canceled;
      return {
        key: row.key,
        total: row.total,
        delivered: row.delivered,
        returned: row.returned,
        canceled: row.canceled,
        inFlight: row.inFlight,
        settled,
        deliveryRate: settled ? Math.round((row.delivered / settled) * 100) : 0,
        returnRate: settled ? Math.round((row.returned / settled) * 100) : 0,
        avgDays: row.daysCount ? Math.round((row.daysSum / row.daysCount) * 10) / 10 : null,
        stuck: row.stuck,
        amount: row.amount,
      } satisfies ScorecardRow;
    })
    .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key));
}

/** Orders grouped under the carrier they were handed to. */
export function carrierKey(order: Order): string {
  return String(order.carrier ?? "").trim() || UNKNOWN_KEY;
}

/** Orders grouped under their wilaya, whichever spelling the row stores. */
export function wilayaKey(order: Order, lang: Lang3): string {
  return wilayaLabel(order.wilaya, lang) || UNKNOWN_KEY;
}

/**
 * Sorts a copy of the rows. Null averages always sink to the bottom so a
 * carrier with no deliveries yet never tops the speed column.
 */
export function sortScorecard(
  rows: readonly ScorecardRow[],
  key: ScorecardSortKey,
  dir: SortDir,
): ScorecardRow[] {
  const sign = dir === "asc" ? 1 : -1;
  const byName = (a: ScorecardRow, b: ScorecardRow) => a.key.localeCompare(b.key);
  return [...rows].sort((a, b) => {
    if (key === "key") return sign * a.key.localeCompare(b.key);
    const av = a[key];
    const bv = b[key];
    if (av === null && bv === null) return byName(a, b);
    if (av === null) return 1;
    if (bv === null) return -1;
    if (av === bv) return byName(a, b);
    return sign * (av - bv);
  });
}
