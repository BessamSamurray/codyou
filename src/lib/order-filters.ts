import { ORDER_STATUSES, WILAYAS, type OrderStatus } from "@/lib/coddz";
import { algeriaRangeBounds } from "@/lib/utils";

/**
 * Filter state for the orders list. Everything here is pure and serializable so
 * it can be persisted to localStorage, saved as a named view, and passed
 * straight to `useOrders` without any translation or UI concerns.
 */
export interface OrderFilters {
  status: OrderStatus | "all";
  /** Carrier name, "" = all carriers. */
  carrier: string;
  /** Wilaya code (what the filter dropdown stores), "" = all wilayas. */
  wilaya: string;
  /** Inclusive Algeria calendar days, YYYY-MM-DD; "" = open ended. */
  from: string;
  to: string;
}

/** What `useOrders` accepts: the list filters plus the free-text search. */
export interface OrderQueryParams {
  search?: string;
  status?: OrderStatus | "all";
  carrier?: string;
  wilaya?: string;
  from?: string;
  to?: string;
}

export const DEFAULT_ORDER_FILTERS: OrderFilters = {
  status: "all",
  carrier: "",
  wilaya: "",
  from: "",
  to: "",
};

const FILTERS_STORAGE_KEY = "coddz_orders_filters";
const VIEWS_STORAGE_KEY = "coddz_orders_views";

export interface OrderFilterView {
  name: string;
  filters: OrderFilters;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const asString = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;

const asDate = (value: unknown): string =>
  typeof value === "string" && DATE_RE.test(value) ? value : "";

/**
 * Coerce anything read from storage (or handed over by a stale tab) into a
 * well-formed filter set, so a corrupted value can never break the query.
 */
export function normalizeOrderFilters(raw: unknown): OrderFilters {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const statusRaw = asString(input["status"], "all");
  const status =
    statusRaw === "all" || (ORDER_STATUSES as readonly string[]).includes(statusRaw)
      ? (statusRaw as OrderStatus | "all")
      : "all";
  return {
    status,
    carrier: asString(input["carrier"]),
    wilaya: asString(input["wilaya"]),
    from: asDate(input["from"]),
    to: asDate(input["to"]),
  };
}

/** A date range never spans backwards: `from` wins so the UI stays truthful. */
export function normalizeDateRange(filters: OrderFilters): OrderFilters {
  if (filters.from && filters.to && filters.from > filters.to) {
    return { ...filters, to: filters.from };
  }
  return filters;
}

export function activeFilterCount(filters: OrderFilters): number {
  let count = 0;
  if (filters.status !== "all") count += 1;
  if (filters.carrier) count += 1;
  if (filters.wilaya) count += 1;
  if (filters.from) count += 1;
  if (filters.to) count += 1;
  return count;
}

export const hasActiveFilters = (filters: OrderFilters): boolean => activeFilterCount(filters) > 0;

/**
 * Every value `orders.wilaya` might hold for a wilaya — the create form stores
 * the latin name, other surfaces store the code or the Arabic name, and the
 * order row itself is compared against all three. Matching the whole set keeps
 * the filter honest regardless of how a row was written.
 */
export function wilayaVariants(value: string): string[] {
  const raw = String(value ?? "").trim();
  if (!raw) return [];
  const match = WILAYAS.find(
    (w) => w.code === raw || w.latin === raw || w.ar === raw || `${w.code} - ${w.latin}` === raw,
  );
  if (!match) return [raw];
  return Array.from(new Set([match.code, match.latin, match.ar, `${match.code} - ${match.latin}`]));
}

export type OrderFilterOp =
  | { kind: "eq"; column: "status" | "carrier"; value: string }
  | { kind: "in"; column: "wilaya"; value: string[] }
  | { kind: "gte"; column: "created_at"; value: string }
  | { kind: "lte"; column: "created_at"; value: string };

/**
 * Translate filters into the PostgREST calls `applyOrderFilters` replays, so the
 * exact query shape is unit-testable without a database. Dates are converted to
 * inclusive Algeria-day bounds because `created_at` is a timestamptz and the
 * merchant thinks in local calendar days.
 */
export function orderFilterOps(params: OrderQueryParams): OrderFilterOp[] {
  const ops: OrderFilterOp[] = [];

  if (params.status && params.status !== "all") {
    ops.push({ kind: "eq", column: "status", value: params.status });
  }
  const carrier = asString(params.carrier).trim();
  if (carrier) ops.push({ kind: "eq", column: "carrier", value: carrier });

  const wilaya = asString(params.wilaya).trim();
  if (wilaya) {
    const variants = wilayaVariants(wilaya);
    if (variants.length) ops.push({ kind: "in", column: "wilaya", value: variants });
  }

  const from = asString(params.from);
  const to = asString(params.to);
  if (DATE_RE.test(from) || DATE_RE.test(to)) {
    // algeriaRangeBounds needs both ends; feed it the same day twice when the
    // range is open and then only keep the bound we actually asked for.
    const anchor = DATE_RE.test(from) ? from : to;
    const bounds = algeriaRangeBounds({
      from: DATE_RE.test(from) ? from : anchor,
      to: DATE_RE.test(to) ? to : anchor,
    });
    if (DATE_RE.test(from)) ops.push({ kind: "gte", column: "created_at", value: bounds.from });
    if (DATE_RE.test(to)) ops.push({ kind: "lte", column: "created_at", value: bounds.to });
  }

  return ops;
}

/** Stable cache key for a filter set — used in the orders query key. */
export function orderFilterKey(params: OrderQueryParams): string {
  return JSON.stringify(orderFilterOps(params));
}

function readJson(key: string, fallback: unknown): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    // Storage can be unavailable (private mode, quota, SSR) — fall back quietly.
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Persisting is a nicety; a full disk must not break filtering.
  }
}

function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // noop
  }
}

export function loadOrderFilters(): OrderFilters {
  return normalizeOrderFilters(readJson(FILTERS_STORAGE_KEY, null));
}

export function saveOrderFilters(filters: OrderFilters): void {
  writeJson(FILTERS_STORAGE_KEY, filters);
}

export function clearStoredOrderFilters(): void {
  removeKey(FILTERS_STORAGE_KEY);
}

export function loadOrderFilterViews(): OrderFilterView[] {
  const raw = readJson(VIEWS_STORAGE_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object",
    )
    .map((entry) => ({
      name: asString(entry["name"]).trim(),
      filters: normalizeOrderFilters(entry["filters"]),
    }))
    .filter((entry) => entry.name.length > 0);
}

export function saveOrderFilterViews(views: OrderFilterView[]): void {
  writeJson(VIEWS_STORAGE_KEY, views);
}

/** Newest first, replacing any view that shares the name (case-insensitively). */
export function upsertOrderFilterView(
  views: OrderFilterView[],
  name: string,
  filters: OrderFilters,
): OrderFilterView[] {
  const trimmed = name.trim();
  if (!trimmed) return views;
  const rest = views.filter((view) => view.name.toLowerCase() !== trimmed.toLowerCase());
  return [{ name: trimmed, filters }, ...rest];
}

export function removeOrderFilterView(views: OrderFilterView[], name: string): OrderFilterView[] {
  return views.filter((view) => view.name !== name);
}
