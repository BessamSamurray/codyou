import { useMemo } from "react";
import { useMutation, useQuery, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import {
  rowToProduct,
  rowToOrder,
  productToPayload,
  orderToPayload,
  type Product,
  type Order,
} from "@/lib/domain";
import { getStoredT } from "@/lib/i18n";
import { phoneKey, phoneVariants } from "@/lib/coddz";
import { algeriaDateISO, algeriaRangeBounds } from "@/lib/utils";
import { normalizeInviteEmail, type TeamInvite, type TeamInviteRole } from "@/lib/team";
import { orderFilterKey, orderFilterOps, type OrderQueryParams } from "@/lib/order-filters";
import type { TransitEvent } from "@/lib/carrier-scorecard";
import { toast } from "sonner";

const ownOrderIds = new Set<string>();

const PAGE_SIZE = 50;
const ORDER_SELECT = "*, order_items(name, quantity, price)";

/** Strip PostgREST filter syntax chars so user input can't break the .or() filter. */
function sanitizeSearchTerm(term: string): string {
  return term
    .replace(/[%_,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type { OrderQueryParams };

export interface ProductQueryParams {
  search?: string;
  category?: string | "all";
  /** out = stock<=0 (exact server-side); low = stock>0 server-side, exact per-product threshold applied by caller. */
  stock?: "all" | "low" | "out";
}

function applyOrderFilters<T>(query: T, params: OrderQueryParams): T {
  const q: any = query;
  for (const op of orderFilterOps(params)) {
    if (op.kind === "eq") q.eq(op.column, op.value);
    else if (op.kind === "in") q.in(op.column, op.value);
    else if (op.kind === "gte") q.gte(op.column, op.value);
    else q.lte(op.column, op.value);
  }
  const term = sanitizeSearchTerm(params.search ?? "");
  if (term) {
    const pattern = `%${term}%`;
    q.or(
      `customer_name.ilike.${pattern},phone.ilike.${pattern},wilaya.ilike.${pattern},number.ilike.${pattern}`,
    );
  }
  return q;
}

function applyProductFilters<T>(query: T, params: ProductQueryParams): T {
  const q: any = query;
  if (params.category && params.category !== "all") q.eq("category", params.category);
  if (params.stock === "out") q.lte("stock", 0);
  else if (params.stock === "low") q.gt("stock", 0);
  const term = sanitizeSearchTerm(params.search ?? "");
  if (term) {
    const pattern = `%${term}%`;
    q.or(`name.ilike.${pattern},sku.ilike.${pattern}`);
  }
  return q;
}

/** Fetch every order matching the filters (all pages) — used by CSV export. */
export async function fetchAllOrdersMatching(
  storeId: string,
  params: OrderQueryParams = {},
): Promise<Order[]> {
  return fetchAllOrderPages((offset) =>
    applyOrderFilters(
      supabase
        .from("orders")
        .select(ORDER_SELECT)
        .eq("store_id", storeId)
        .order("created_at", { ascending: false }),
      params,
    ),
  );
}

/** Fetch every product matching the filters (all pages) — used by CSV export. */
export async function fetchAllProductsMatching(
  storeId: string,
  params: ProductQueryParams = {},
): Promise<Product[]> {
  const products: Product[] = [];
  let offset = 0;
  for (;;) {
    const query = applyProductFilters(
      supabase
        .from("products")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false }),
      params,
    );
    const { data, error } = await query.range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = (data ?? []) as any[];
    products.push(...rows.map((row) => rowToProduct(row)));
    if (rows.length < PAGE_SIZE) break;
    offset += rows.length;
  }
  return products;
}

const ORDER_STATUSES_ALL = [
  "new",
  "confirmed",
  "shipped",
  "delivered",
  "returned",
  "canceled",
] as const;

/** Server-side per-status order counts (head count queries) for tab badges. */
export function useOrderStatusCounts() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["orders", storeId, "counts"],
    enabled: !!storeId,
    queryFn: async () => {
      const entries = await Promise.all(
        ORDER_STATUSES_ALL.map(async (status) => {
          const { count, error } = await (supabase as any)
            .from("orders")
            .select("id", { count: "exact", head: true })
            .eq("store_id", storeId!)
            .eq("status", status);
          if (error) throw error;
          return [status, count ?? 0] as const;
        }),
      );
      const counts: Record<string, number> = Object.fromEntries(entries);
      const total = Object.values(counts).reduce((s, n) => s + n, 0);
      return { counts, total };
    },
  });
}

/**
 * Exact inventory KPIs over the whole catalogue. Fetches only the light
 * columns needed (id/price/stock/threshold/payload) in 1000-row pages, so
 * totals are correct regardless of the 50-row infinite-query page size.
 */
export function useProductStats() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["products", storeId, "stats"],
    enabled: !!storeId,
    queryFn: async () => {
      const rows: any[] = [];
      let offset = 0;
      const pageSize = 1000;
      for (;;) {
        const { data, error } = await (supabase as any)
          .from("products")
          .select("id, price, stock, low_stock_threshold, payload")
          .eq("store_id", storeId!)
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        const page = data ?? [];
        rows.push(...page);
        if (page.length < pageSize) break;
        offset += page.length;
      }
      let low = 0;
      let out = 0;
      let stockValue = 0;
      for (const row of rows) {
        const p = rowToProduct(row);
        if (p.stock <= 0) out += 1;
        else if (p.stock <= (p.lowStockThreshold ?? 5)) low += 1;
        stockValue += p.price * p.stock;
      }
      return { total: rows.length, low, out, stockValue };
    },
  });
}

/** Distinct product categories across the whole catalogue (filter dropdown). */
export function useProductCategories() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["products", storeId, "categories"],
    enabled: !!storeId,
    queryFn: async (): Promise<string[]> => {
      const set = new Set<string>();
      let offset = 0;
      const pageSize = 1000;
      for (;;) {
        const { data, error } = await (supabase as any)
          .from("products")
          .select("category")
          .eq("store_id", storeId!)
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        const page = data ?? [];
        for (const row of page) if (row.category) set.add(String(row.category));
        if (page.length < pageSize) break;
        offset += page.length;
      }
      return [...set].sort();
    },
  });
}

async function fetchAllOrderPages(buildQuery: (offset: number) => any): Promise<Order[]> {
  const orders: Order[] = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await buildQuery(offset).range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = (data ?? []) as any[];
    orders.push(...rows.map((row) => rowToOrder(row)));
    if (rows.length < PAGE_SIZE) break;
    offset += rows.length;
  }
  return orders;
}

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

export function useUserRole() {
  const { storeId, user } = useAuth();
  return useQuery({
    queryKey: ["user_role", storeId, user?.id],
    enabled: !!storeId && !!user?.id,
    queryFn: async (): Promise<string> => {
      const { data, error } = await (supabase as any)
        .from("user_roles")
        .select("role")
        .eq("store_id", storeId!)
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return String((data as any)?.role ?? "agent");
    },
  });
}

export function useTeamInvites() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["team_invites", storeId],
    enabled: !!storeId,
    queryFn: async (): Promise<TeamInvite[]> => {
      const { data, error } = await supabase
        .from("team_invites")
        .select("*")
        .eq("store_id", storeId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as TeamInvite[];
    },
  });
}

export function useCreateTeamInvite() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { email: string; role: TeamInviteRole }) => {
      if (!storeId) throw new Error("No store");
      const { error } = await supabase.from("team_invites").insert({
        store_id: storeId,
        email: normalizeInviteEmail(input.email),
        role: input.role,
        status: "pending",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team_invites", storeId] });
    },
  });
}

export function useCancelTeamInvite() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inviteId: string) => {
      if (!storeId) throw new Error("No store");
      const { error } = await supabase
        .from("team_invites")
        .delete()
        .eq("id", inviteId)
        .eq("store_id", storeId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team_invites", storeId] });
    },
  });
}

export function useProducts(params: ProductQueryParams = {}) {
  const { storeId } = useAuth();
  const search = params.search ?? "";
  const category = params.category ?? "all";
  const stock = params.stock ?? "all";
  return useInfiniteQuery({
    queryKey: ["products", storeId, search, category, stock],
    enabled: !!storeId,
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<Product[]> => {
      const query = applyProductFilters(
        supabase
          .from("products")
          .select("*")
          .eq("store_id", storeId!)
          .order("created_at", { ascending: false }),
        { search, category, stock },
      );
      const { data, error } = await query.range(
        pageParam as number,
        (pageParam as number) + PAGE_SIZE - 1,
      );
      if (error) throw error;
      return (data ?? []).map((row) => rowToProduct(row as any));
    },
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) return undefined;
      return allPages.reduce((s, p) => s + p.length, 0);
    },
  });
}

export function useOrders(params: OrderQueryParams = {}) {
  const { storeId } = useAuth();
  const search = params.search ?? "";
  const filterKey = orderFilterKey(params);
  return useInfiniteQuery({
    queryKey: ["orders", storeId, search, filterKey],
    enabled: !!storeId,
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<Order[]> => {
      const query = applyOrderFilters(
        supabase
          .from("orders")
          .select("*, order_items(name, quantity, price)")
          .eq("store_id", storeId!)
          .order("created_at", { ascending: false }),
        params,
      );
      const { data, error } = await query.range(
        pageParam as number,
        (pageParam as number) + PAGE_SIZE - 1,
      );
      if (error) throw error;
      return (data ?? []).map((row) => rowToOrder(row as any));
    },
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) return undefined;
      return allPages.reduce((s, p) => s + p.length, 0);
    },
  });
}

/**
 * Full order set for analytics and other screens that must not be limited to
 * the first page. Shares the `["orders", storeId]` prefix so existing
 * invalidations (mutations and realtime) refresh it automatically.
 */
export function useAllOrders() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["orders", storeId, "all"],
    enabled: !!storeId,
    queryFn: () =>
      fetchAllOrderPages((offset) =>
        supabase
          .from("orders")
          .select(ORDER_SELECT)
          .eq("store_id", storeId!)
          .order("created_at", { ascending: false }),
      ),
  });
}

/** Every order matching one of the given statuses, across all pages. */
export function useOrdersByStatus(statuses: Order["status"][]) {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["orders", storeId, "status", ...statuses],
    enabled: !!storeId,
    queryFn: () =>
      fetchAllOrderPages((offset) =>
        supabase
          .from("orders")
          .select(ORDER_SELECT)
          .eq("store_id", storeId!)
          .in("status", statuses)
          .order("created_at", { ascending: false }),
      ),
  });
}

/**
 * Hand-off and delivery timestamps for every order in the store, so the
 * carrier scorecard can measure transit time and stuck parcels. Only the two
 * status transitions that matter are read, paged like the other full-table
 * queries so a busy store cannot truncate the metrics.
 */
export function useTransitEvents() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["order_events", storeId, "transit"],
    enabled: !!storeId,
    queryFn: async (): Promise<TransitEvent[]> => {
      const all: TransitEvent[] = [];
      let offset = 0;
      const pageSize = 500;
      for (;;) {
        const { data, error } = await supabase
          .from("order_events")
          .select("order_id, to_status, created_at")
          .eq("store_id", storeId!)
          .in("to_status", ["shipped", "delivered"])
          .order("created_at", { ascending: true })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        const rows = data ?? [];
        all.push(...(rows as unknown as TransitEvent[]));
        if (rows.length < pageSize) break;
        offset += rows.length;
      }
      return all;
    },
  });
}

/**
 * Dashboard charts and lists need every order in the visible window plus all
 * pending orders, even when an established store has more than one page.
 */
export function useDashboardOrders(range: { from: string; to: string } | null) {
  const { storeId } = useAuth();

  const rangeQuery = useQuery({
    queryKey: ["dashboard_orders", storeId, "range", range?.from, range?.to],
    enabled: !!storeId && !!range,
    queryFn: () => {
      const bounds = algeriaRangeBounds(range!);
      return fetchAllOrderPages((offset) =>
        supabase
          .from("orders")
          .select(ORDER_SELECT)
          .eq("store_id", storeId!)
          .gte("created_at", bounds.from)
          .lte("created_at", bounds.to)
          .order("created_at", { ascending: false }),
      );
    },
  });

  const pendingQuery = useQuery({
    queryKey: ["dashboard_orders", storeId, "pending"],
    enabled: !!storeId,
    queryFn: () =>
      fetchAllOrderPages((offset) =>
        supabase
          .from("orders")
          .select(ORDER_SELECT)
          .eq("store_id", storeId!)
          .eq("status", "new")
          .order("created_at", { ascending: false }),
      ),
  });

  const orders = useMemo(() => {
    const byId = new Map<string, Order>();
    for (const order of [...(rangeQuery.data ?? []), ...(pendingQuery.data ?? [])]) {
      byId.set(order.id, order);
    }
    return [...byId.values()];
  }, [rangeQuery.data, pendingQuery.data]);

  return {
    data: orders,
    isLoading: rangeQuery.isLoading || pendingQuery.isLoading,
    isError: rangeQuery.isError || pendingQuery.isError,
    isSuccess: rangeQuery.isSuccess && pendingQuery.isSuccess,
  };
}

export function useCustomerOrders(phone: string | null, name?: string | null) {
  const { storeId } = useAuth();
  const byPhone = !!phone;
  const byName = !phone && !!name;
  return useQuery({
    queryKey: ["customer_orders", storeId, phone ?? null, name ?? null],
    enabled: !!storeId && (byPhone || byName),
    queryFn: async (): Promise<Order[]> => {
      // Match every stored format of the number so `+213…` orders show up for
      // a customer keyed as `0…`; phoneless customers fall back to name.
      const base = supabase
        .from("orders")
        .select("*, order_items(name, quantity, price)")
        .eq("store_id", storeId!);
      const scoped = byPhone
        ? base.in("phone", phoneVariants(phone))
        : base.eq("customer_name", String(name ?? ""));
      const { data, error } = await scoped.order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []).map((row) => rowToOrder(row as any));
    },
  });
}

export function useSaveProduct() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (product: Partial<Product> & { id?: string }) => {
      if (!storeId) throw new Error("No store");
      const payload = productToPayload(product);
      // Products keep real columns in sync with the JSON payload so edits
      // survive a reload and dashboard/inventory reads stay accurate.
      const row: Record<string, unknown> = { payload: payload as any };
      if (product.name !== undefined) row["name"] = product.name;
      if (product.sku !== undefined) row["sku"] = product.sku || null;
      if (product.category !== undefined) row["category"] = product.category || null;
      if (product.price !== undefined) row["price"] = Number(product.price) || 0;
      if (product.cost !== undefined) row["cost"] = Number(product.cost) || 0;
      if (product.stock !== undefined) row["stock"] = Number(product.stock) || 0;
      if (product.lowStockThreshold !== undefined) {
        row["low_stock_threshold"] = Number(product.lowStockThreshold) || 5;
      }

      if (product.id) {
        const { error } = await supabase
          .from("products")
          .update(row as any)
          .eq("id", product.id)
          .eq("store_id", storeId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("products")
          .insert({ ...row, store_id: storeId } as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products", storeId] });
    },
  });
}

export function useDeleteProduct() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!storeId) throw new Error("No store");
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["products", storeId] }),
  });
}

export function useSaveOrder() {
  const { storeId, user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      order: Partial<Order> & {
        id?: string;
        productId?: string | null;
        quantity?: number;
        delivery_type?: string;
        delivery_price?: number;
        commune?: string;
        address?: string;
      },
    ) => {
      const t = getStoredT();
      if (!storeId) throw new Error("No store");
      const payload = orderToPayload(order);
      const status = order.status ?? "new";
      const total = Number(order.amount) || 0;
      const deliveryPrice = Number(order.delivery_price ?? 0);
      const deliveryType = order.delivery_type ?? "home";

      if (order.id) {
        const { error } = await (supabase as any)
          .from("orders")
          .update({
            payload: payload as any,
            status,
            phone: order.phone ?? null,
            customer_name: order.name ?? null,
            wilaya: order.wilaya ?? null,
            commune: order.commune ?? null,
            address: order.address ?? null,
            delivery_type: deliveryType,
            delivery_price: deliveryPrice,
            total,
            carrier: order.carrier ?? null,
            notes: order.notes ?? null,
          })
          .eq("id", order.id)
          .eq("store_id", storeId);
        if (error) throw error;
        // status change event
        try {
          await (supabase as any).from("order_events").insert({
            order_id: order.id,
            store_id: storeId,
            type: "status_change",
            from_status: null,
            to_status: status,
            user_id: user?.id ?? null,
          });
        } catch {
          // Ignore storage errors (private mode / quota / unavailable).
        }
        return;
      }

      // create
      const { data, error } = await (supabase as any)
        .from("orders")
        .insert({
          payload: payload as any,
          store_id: storeId,
          status,
          phone: order.phone ?? null,
          customer_name: order.name ?? null,
          wilaya: order.wilaya ?? null,
          commune: order.commune ?? null,
          address: order.address ?? null,
          delivery_type: deliveryType,
          delivery_price: deliveryPrice,
          total,
          carrier: order.carrier ?? null,
          notes: order.notes ?? null,
          source: "manual",
          external_order_id: null,
          confirmation_status: "pending",
        })
        .select("id, number, status")
        .single();
      if (error) throw error;
      const orderId = data.id;
      markOwnOrder(String(orderId));

      // fetch product cost if productId
      let productCost = 0;
      if (order.productId) {
        const { data: prod } = await (supabase as any)
          .from("products")
          .select("cost, name")
          .eq("id", order.productId)
          .eq("store_id", storeId)
          .maybeSingle();
        if (prod) productCost = Number(prod.cost ?? 0);
      }

      const qty = Number(order.quantity ?? 1) || 1;
      const price = Number(order.amount ?? total) || 0;
      // insert order_items
      const itemRow = {
        order_id: orderId,
        store_id: storeId,
        product_id: order.productId ?? null,
        name: order.product ?? order.name ?? "",
        quantity: qty,
        price,
        cost: productCost,
      };
      const { error: itemErr } = await (supabase as any).from("order_items").insert(itemRow);
      if (itemErr) {
        await (supabase as any).from("orders").delete().eq("id", orderId).eq("store_id", storeId);
        throw itemErr;
      }

      // order_events created
      const { error: evErr } = await (supabase as any).from("order_events").insert({
        order_id: orderId,
        store_id: storeId,
        type: "created",
        to_status: "new",
        user_id: user?.id ?? null,
      });
      if (evErr) toast.warning(evErr.message ?? t.common.eventLogError);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders", storeId] });
    },
  });
}

export function useRecordConfirmation() {
  const { storeId, user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, result }: { id: string; result: string }) => {
      const t = getStoredT();
      if (!storeId) throw new Error("No store");
      const { error } = await (supabase as any)
        .from("orders")
        .update({ confirmation_status: result })
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
      const { error: evErr } = await (supabase as any).from("order_events").insert({
        order_id: id,
        store_id: storeId,
        type: "confirmation",
        note: result,
        user_id: user?.id ?? null,
      });
      if (evErr) toast.warning(evErr.message ?? t.common.eventLogError);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders", storeId] });
    },
  });
}

export interface CustomerBlacklistEntry {
  id: string;
  phone: string;
  reason: string | null;
  createdAt: string;
}

export interface CustomerAgg {
  /** Stable identity: canonical phone, or `name:…` when no phone exists. */
  key: string;
  name: string;
  phone: string;
  wilaya: string;
  orders: number;
  total: number;
  delivered: number;
  returned: number;
  confirmed: number;
  firstDate: string;
  lastDate: string;
  blacklisted: boolean;
  blacklist: CustomerBlacklistEntry | null;
}

function isConfirmedStatus(status: unknown): boolean {
  return status === "confirmed" || status === "shipped" || status === "delivered";
}

export function useCustomers(options: { enabled?: boolean } = {}) {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["customers", storeId],
    enabled: !!storeId && (options.enabled ?? true),
    queryFn: async (): Promise<CustomerAgg[]> => {
      // read all orders in pages of 1000, cap 20000
      const all: any[] = [];
      let offset = 0;
      const pageSize = 1000;
      const cap = 20000;
      while (offset < cap) {
        const { data, error } = await (supabase as any)
          .from("orders")
          .select("phone, customer_name, wilaya, total, status, created_at")
          .eq("store_id", storeId!)
          .order("created_at", { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        const rows = data ?? [];
        all.push(...rows);
        if (rows.length < pageSize) break;
        offset += pageSize;
      }
      // blacklist (kept with id/reason/date so the profile can show and undo it)
      const { data: bl } = await (supabase as any)
        .from("blacklist")
        .select("id, phone, reason, created_at")
        .eq("store_id", storeId!);
      const blacklistByPhone = new Map<string, CustomerBlacklistEntry>();
      for (const r of bl ?? []) {
        const entry: CustomerBlacklistEntry = {
          id: String(r.id ?? r.phone ?? ""),
          phone: String(r.phone ?? ""),
          reason: r.reason ?? null,
          createdAt: String(r.created_at ?? ""),
        };
        const k = phoneKey(entry.phone);
        if (k && !blacklistByPhone.has(k)) blacklistByPhone.set(k, entry);
      }

      const map = new Map<string, CustomerAgg>();
      let anon = 0;
      for (const o of all) {
        const phone = phoneKey(o.phone);
        const name = String(o.customer_name ?? "").trim();
        // One identity per phone (any format); phoneless orders group by name
        // instead of becoming a separate card each.
        const key = phone || (name ? `name:${name.toLowerCase()}` : `order:${anon++}`);
        const created = String(o.created_at ?? "");
        const cur = map.get(key);
        if (!cur) {
          map.set(key, {
            key,
            name,
            phone,
            wilaya: o.wilaya ?? "",
            orders: 1,
            total: Number(o.total ?? 0),
            delivered: o.status === "delivered" ? 1 : 0,
            returned: o.status === "returned" ? 1 : 0,
            confirmed: isConfirmedStatus(o.status) ? 1 : 0,
            firstDate: created,
            lastDate: created,
            blacklisted: blacklistByPhone.has(key),
            blacklist: blacklistByPhone.get(key) ?? null,
          });
        } else {
          cur.orders += 1;
          cur.total += Number(o.total ?? 0);
          if (o.status === "delivered") cur.delivered += 1;
          if (o.status === "returned") cur.returned += 1;
          if (isConfirmedStatus(o.status)) cur.confirmed += 1;
          if (created) {
            if (!cur.firstDate || created < cur.firstDate) cur.firstDate = created;
            if (created > cur.lastDate) cur.lastDate = created;
          }
          if (!cur.name && name) cur.name = name;
          if (!cur.wilaya && o.wilaya) cur.wilaya = o.wilaya;
          if (blacklistByPhone.has(key)) {
            cur.blacklisted = true;
            cur.blacklist = blacklistByPhone.get(key) ?? null;
          }
        }
      }
      return [...map.values()].sort((a, b) => b.total - a.total);
    },
  });
}

export function useShipments() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["shipments", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("shipments")
        .select("*")
        .eq("store_id", storeId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCreateShipment() {
  const { storeId, user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      orderId: string;
      carrier: string;
      trackingNumber?: string;
      codAmount?: number;
    }) => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await (supabase as any)
        .from("shipments")
        .insert({
          store_id: storeId,
          order_id: input.orderId,
          carrier: input.carrier,
          tracking_number: input.trackingNumber || null,
          cod_amount: input.codAmount ?? 0,
          status: "pending",
        })
        .select("*")
        .single();
      if (error) throw error;
      // update order carrier/status to shipped? keep status change separate
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shipments", storeId] });
    },
  });
}

export function useUpdateShipment() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      status?: string;
      tracking_number?: string;
      collected?: boolean;
    }) => {
      if (!storeId) throw new Error("No store");
      const patch: any = {};
      if (input.status) patch.status = input.status;
      if (input.tracking_number !== undefined) patch.tracking_number = input.tracking_number;
      if (input.collected !== undefined) {
        patch.collected = input.collected;
        if (input.collected) patch.collected_at = new Date().toISOString();
      }
      const { error } = await (supabase as any)
        .from("shipments")
        .update(patch)
        .eq("id", input.id)
        .eq("store_id", storeId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shipments", storeId] });
    },
  });
}

export function usePayouts() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["payouts", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("payouts")
        .select("*")
        .eq("store_id", storeId!)
        .order("paid_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

/**
 * Records a payout and links it to the shipments it covers (payout_id), so the
 * covered COD moves out of "awaiting" and fees become computable.
 */
export function useRecordPayout() {
  const { storeId, user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      carrier: string;
      amount: number;
      paidAt: string;
      note?: string;
      shipmentIds: string[];
    }) => {
      if (!storeId) throw new Error("No store");
      if (!input.shipmentIds.length) throw new Error("No shipments selected");
      const { data, error } = await (supabase as any)
        .from("payouts")
        .insert({
          store_id: storeId,
          carrier: input.carrier,
          amount: input.amount,
          paid_at: input.paidAt,
          note: input.note?.trim() || null,
          created_by: user?.id ?? null,
        })
        .select("*")
        .single();
      if (error) throw error;
      const payout = data as { id: string };
      const { error: linkError } = await (supabase as any)
        .from("shipments")
        .update({ payout_id: payout.id })
        .in("id", input.shipmentIds)
        .eq("store_id", storeId);
      if (linkError) throw linkError;
      return payout;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payouts", storeId] });
      queryClient.invalidateQueries({ queryKey: ["shipments", storeId] });
    },
  });
}

/** Deletes a payout and unlinks its shipments (payout_id back to null). */
export function useDeletePayout() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!storeId) throw new Error("No store");
      // Unlink first so the delete works whether the FK is SET NULL or RESTRICT.
      await (supabase as any)
        .from("shipments")
        .update({ payout_id: null })
        .eq("payout_id", id)
        .eq("store_id", storeId);
      const { error } = await (supabase as any)
        .from("payouts")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payouts", storeId] });
      queryClient.invalidateQueries({ queryKey: ["shipments", storeId] });
    },
  });
}

export function useStockMovements() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["stock_movements", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("stock_movements")
        .select("*")
        .eq("store_id", storeId!)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAdjustStock() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { productId: string; delta: number; reason: string }) => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase.rpc("adjust_stock", {
        p_product_id: input.productId,
        p_change: input.delta,
        p_reason: input.reason || "adjustment",
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products", storeId] });
      queryClient.invalidateQueries({ queryKey: ["stock_movements", storeId] });
    },
  });
}

export function useExpenses() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["expenses", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("expenses")
        .select("*")
        .eq("store_id", storeId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAdSpend() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["ad_spend", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("ad_spend")
        .select("*")
        .eq("store_id", storeId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAddExpense() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { amount: number; category: string; note?: string }) => {
      if (!storeId) throw new Error("No store");
      const { error } = await (supabase as any).from("expenses").insert({
        store_id: storeId,
        amount: input.amount,
        category: input.category,
        note: input.note ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expenses", storeId] });
    },
  });
}

export function useAddAdSpend() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { amount: number; platform: string; date?: string }) => {
      if (!storeId) throw new Error("No store");
      const { error } = await (supabase as any).from("ad_spend").insert({
        store_id: storeId,
        amount: input.amount,
        platform: input.platform,
        date: input.date ?? algeriaDateISO(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ad_spend", storeId] });
    },
  });
}

export function useRecordReturn() {
  const { storeId, user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; reason: string; restock: boolean }) => {
      const t = getStoredT();
      if (!storeId) throw new Error("No store");
      // update order status to returned
      const { data: current } = await (supabase as any)
        .from("orders")
        .select("status, payload")
        .eq("id", input.id)
        .eq("store_id", storeId)
        .single();
      const fromStatus = current?.status ?? null;
      const payload = {
        ...((current?.payload as Record<string, unknown>) ?? {}),
        status: "returned",
      };
      const { error: upErr } = await (supabase as any)
        .from("orders")
        .update({
          payload: payload as any,
          status: "returned",
          notes: input.reason || null,
          return_restock: input.restock,
        })
        .eq("id", input.id)
        .eq("store_id", storeId);
      if (upErr) throw upErr;
      // order_events: status_change + return
      const { error: evErr1 } = await (supabase as any).from("order_events").insert({
        order_id: input.id,
        store_id: storeId,
        type: "status_change",
        from_status: fromStatus,
        to_status: "returned",
        user_id: user?.id ?? null,
      });
      if (evErr1) toast.warning(evErr1.message ?? t.common.eventLogError);
      const returnReason = input.reason || t.orders.returned;
      const restockNote = input.restock ? t.orders.restockNote : t.orders.noRestockNote;
      const { error: evErr2 } = await (supabase as any).from("order_events").insert({
        order_id: input.id,
        store_id: storeId,
        type: "return",
        note: `${returnReason} ${restockNote}`,
        to_status: "returned",
        user_id: user?.id ?? null,
      });
      if (evErr2) toast.warning(evErr2.message ?? t.common.eventLogError);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders", storeId] });
    },
  });
}

export function useUpdateOrderStatus() {
  const { storeId, user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Order["status"] }) => {
      const t = getStoredT();
      if (!storeId) throw new Error("No store");
      const { data: current } = await (supabase as any)
        .from("orders")
        .select("status, payload")
        .eq("id", id)
        .eq("store_id", storeId)
        .single();
      const fromStatus = current?.status ?? null;
      const payload = { ...((current?.payload as Record<string, unknown>) ?? {}), status };
      const { error: updateError } = await (supabase as any)
        .from("orders")
        .update({ payload: payload as any, status })
        .eq("id", id)
        .eq("store_id", storeId);
      if (updateError) throw updateError;
      const { error: evErr } = await (supabase as any).from("order_events").insert({
        order_id: id,
        store_id: storeId,
        type: "status_change",
        from_status: fromStatus,
        to_status: status,
        user_id: user?.id ?? null,
      });
      if (evErr) toast.warning(evErr.message ?? t.common.eventLogError);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders", storeId] });
    },
  });
}

/**
 * Assigns one carrier to every selected order in a single UPDATE. Deliberately
 * writes no `order_events` row: carrier assignment is routing bookkeeping, not
 * a status transition, and the timeline should stay readable.
 */
export function useBulkSetOrderCarrier() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ ids, carrier }: { ids: string[]; carrier: string }) => {
      if (!storeId) throw new Error("No store");
      if (!ids.length) throw new Error("No orders selected");
      const { error } = await (supabase as any)
        .from("orders")
        .update({ carrier })
        .in("id", ids)
        .eq("store_id", storeId);
      if (error) throw error;
      return ids.length;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders", storeId] });
    },
  });
}
