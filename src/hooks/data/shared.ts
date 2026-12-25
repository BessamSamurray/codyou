import { useAuth } from "@/lib/auth-context";
import { rowToOrder, rowToProduct, type Order } from "@/lib/domain";
import type { Json } from "@/integrations/supabase/types";
import type { Role } from "@/lib/rbac";
import type { OrderQueryParams } from "@/lib/order-filters";
import { orderFilterOps } from "@/lib/order-filters";

export const PAGE_SIZE = 50;
export const ORDER_SELECT = "*, order_items(name, quantity, price)";

export type OrderRowInput = Parameters<typeof rowToOrder>[0];
export type ProductRowInput = Parameters<typeof rowToProduct>[0];

export const ORDER_STATUSES_ALL = [
  "new",
  "confirmed",
  "shipped",
  "delivered",
  "returned",
  "canceled",
] as const;

/** Strip PostgREST filter syntax chars so user input can't break the .or() filter. */
export function sanitizeSearchTerm(term: string): string {
  return term
    .replace(/[%_,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface OrderFilterable<Self> {
  eq(column: "status" | "carrier", value: string): Self;
  in(column: "wilaya", value: string[]): Self;
  gte(column: "created_at", value: string): Self;
  lte(column: "created_at", value: string): Self;
  or(filters: string): Self;
}

export function applyOrderFilters<T extends OrderFilterable<T>>(
  query: T,
  params: OrderQueryParams,
): T {
  let q = query;
  for (const op of orderFilterOps(params)) {
    if (op.kind === "eq") q = q.eq(op.column, op.value);
    else if (op.kind === "in") q = q.in(op.column, op.value);
    else if (op.kind === "gte") q = q.gte(op.column, op.value);
    else q = q.lte(op.column, op.value);
  }
  const term = sanitizeSearchTerm(params.search ?? "");
  if (term) {
    const pattern = `%${term}%`;
    q = q.or(
      `customer_name.ilike.${pattern},phone.ilike.${pattern},wilaya.ilike.${pattern},number.ilike.${pattern}`,
    );
  }
  return q;
}

export interface PageQuery<Row> {
  range(
    from: number,
    to: number,
  ): PromiseLike<{ data: Row[] | null; error: { message: string } | null }>;
}

export async function fetchAllOrderPages<Row extends OrderRowInput>(
  buildQuery: (offset: number) => PageQuery<Row>,
): Promise<Order[]> {
  const orders: Order[] = [];
  const seen = new Set<string>();
  let offset = 0;
  for (;;) {
    const { data, error } = await buildQuery(offset).range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = data ?? [];
    for (const row of rows) {
      const id = String(row.id);
      if (seen.has(id)) continue;
      seen.add(id);
      orders.push(rowToOrder(row));
    }
    if (rows.length < PAGE_SIZE) break;
    offset += rows.length;
  }
  return orders;
}

/** Read a JSONB column as a plain object so payload spreads stay type-safe. */
export function asJsonObject(value: unknown): { [key: string]: Json | undefined } {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as { [key: string]: Json | undefined })
    : {};
}

const ownOrderIds = new Set<string>();

export function markOwnOrder(id: string) {
  ownOrderIds.add(id);
  if (ownOrderIds.size > 200) {
    const oldest = ownOrderIds.values().next().value;
    if (oldest) ownOrderIds.delete(oldest);
  }
}

export function isOwnOrder(id: string) {
  return ownOrderIds.has(id);
}

/** Role for the active store, resolved once by the auth context. */
export function useUserRole(): { data: Role | null } {
  const { userRole } = useAuth();
  return { data: userRole };
}
