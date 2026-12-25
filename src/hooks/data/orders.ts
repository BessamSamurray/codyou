import { useMemo } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { rowToOrder, orderToPayload, type Order } from "@/lib/domain";
import { getStoredT } from "@/lib/i18n";
import { phoneVariants } from "@/lib/coddz";
import { algeriaRangeBounds } from "@/lib/utils";
import { orderFilterKey, type OrderQueryParams } from "@/lib/order-filters";
import { dispatchOrderEvent } from "@/lib/integration-events";
import type { TransitEvent } from "@/lib/carrier-scorecard";
import type { Database, Json } from "@/integrations/supabase/types";
import { toast } from "sonner";
import {
  applyOrderFilters,
  asJsonObject,
  fetchAllOrderPages,
  markOwnOrder,
  ORDER_SELECT,
  ORDER_STATUSES_ALL,
  PAGE_SIZE,
} from "./shared";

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

/** Server-side per-status order counts (head count queries) for tab badges. */
export function useOrderStatusCounts() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["orders", storeId, "counts"],
    enabled: !!storeId,
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const entries = await Promise.all(
        ORDER_STATUSES_ALL.map(async (status) => {
          const { count, error } = await supabase
            .from("orders")
            .select("id", { count: "exact", head: true })
            .eq("store_id", storeId)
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

export function useOrders(params: OrderQueryParams = {}) {
  const { storeId } = useAuth();
  const search = params.search ?? "";
  const filterKey = orderFilterKey(params);
  return useInfiniteQuery({
    queryKey: ["orders", storeId, search, filterKey],
    enabled: !!storeId,
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<Order[]> => {
      if (!storeId) throw new Error("No store");
      const query = applyOrderFilters(
        supabase
          .from("orders")
          .select(ORDER_SELECT)
          .eq("store_id", storeId)
          .order("created_at", { ascending: false }),
        params,
      );
      const { data, error } = await query.range(
        pageParam as number,
        (pageParam as number) + PAGE_SIZE - 1,
      );
      if (error) throw error;
      return (data ?? []).map((row) => rowToOrder(row));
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
    queryFn: () => {
      if (!storeId) throw new Error("No store");
      return fetchAllOrderPages((offset) =>
        supabase
          .from("orders")
          .select(ORDER_SELECT)
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false }),
      );
    },
  });
}

/** Every order matching one of the given statuses, across all pages. */
export function useOrdersByStatus(statuses: Order["status"][]) {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["orders", storeId, "status", ...statuses],
    enabled: !!storeId,
    queryFn: () => {
      if (!storeId) throw new Error("No store");
      return fetchAllOrderPages((offset) =>
        supabase
          .from("orders")
          .select(ORDER_SELECT)
          .eq("store_id", storeId)
          .in("status", statuses)
          .order("created_at", { ascending: false }),
      );
    },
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
      if (!storeId) throw new Error("No store");
      const all: TransitEvent[] = [];
      let offset = 0;
      const pageSize = 500;
      for (;;) {
        const { data, error } = await supabase
          .from("order_events")
          .select("order_id, to_status, created_at")
          .eq("store_id", storeId)
          .in("to_status", ["shipped", "delivered"])
          .order("created_at", { ascending: true })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        const rows = data ?? [];
        all.push(
          ...rows.map((row) => ({
            order_id: row.order_id,
            created_at: row.created_at,
            to_status: row.to_status,
          })),
        );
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
      if (!storeId || !range) throw new Error("No store");
      const bounds = algeriaRangeBounds(range);
      return fetchAllOrderPages((offset) =>
        supabase
          .from("orders")
          .select(ORDER_SELECT)
          .eq("store_id", storeId)
          .gte("created_at", bounds.from)
          .lte("created_at", bounds.to)
          .order("created_at", { ascending: false }),
      );
    },
  });

  const pendingQuery = useQuery({
    queryKey: ["dashboard_orders", storeId, "pending"],
    enabled: !!storeId,
    queryFn: () => {
      if (!storeId) throw new Error("No store");
      return fetchAllOrderPages((offset) =>
        supabase
          .from("orders")
          .select(ORDER_SELECT)
          .eq("store_id", storeId)
          .eq("status", "new")
          .order("created_at", { ascending: false }),
      );
    },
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
      if (!storeId) throw new Error("No store");
      // Match every stored format of the number so `+213…` orders show up for
      // a customer keyed as `0…`; phoneless customers fall back to name.
      const base = supabase.from("orders").select(ORDER_SELECT).eq("store_id", storeId);
      const scoped = byPhone
        ? base.in("phone", phoneVariants(phone))
        : base.eq("customer_name", String(name ?? ""));
      const { data, error } = await scoped.order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []).map((row) => rowToOrder(row));
    },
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
      const payload = orderToPayload(order) as unknown as NonNullable<Json>;
      const status = order.status ?? "new";
      const total = Number(order.amount) || 0;
      const deliveryPrice = Number(order.delivery_price ?? 0);
      const deliveryType = order.delivery_type ?? "home";

      if (order.id) {
        const { error } = await supabase
          .from("orders")
          .update({
            payload,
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
          await supabase.from("order_events").insert({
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
        dispatchOrderEvent(storeId, {
          orderId: order.id,
          event: "order.updated",
          toStatus: status,
        });
        return;
      }

      // create
      const { data, error } = await supabase
        .from("orders")
        .insert({
          payload,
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
      if (!data) throw new Error("Order was not created");
      const orderId = data.id;
      markOwnOrder(String(orderId));

      // fetch product cost if productId
      let productCost = 0;
      if (order.productId) {
        const { data: prod } = await supabase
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
      const itemRow: Database["public"]["Tables"]["order_items"]["Insert"] = {
        order_id: orderId,
        store_id: storeId,
        product_id: order.productId ?? null,
        name: order.product ?? order.name ?? "",
        quantity: qty,
        price,
        cost: productCost,
      };
      const { error: itemErr } = await supabase.from("order_items").insert(itemRow);
      if (itemErr) {
        await supabase.from("orders").delete().eq("id", orderId).eq("store_id", storeId);
        throw itemErr;
      }

      // order_events created
      const { error: evErr } = await supabase.from("order_events").insert({
        order_id: orderId,
        store_id: storeId,
        type: "created",
        to_status: "new",
        user_id: user?.id ?? null,
      });
      if (evErr) toast.warning(evErr.message ?? t.common.eventLogError);
      dispatchOrderEvent(storeId, {
        orderId: orderId,
        event: "order.created",
        toStatus: status,
      });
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
      const { error } = await supabase
        .from("orders")
        .update({ confirmation_status: result })
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
      const { error: evErr } = await supabase.from("order_events").insert({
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

export function useRecordReturn() {
  const { storeId, user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; reason: string; restock: boolean }) => {
      const t = getStoredT();
      if (!storeId) throw new Error("No store");
      // update order status to returned
      const { data: current } = await supabase
        .from("orders")
        .select("status, payload")
        .eq("id", input.id)
        .eq("store_id", storeId)
        .single();
      const fromStatus = current?.status ?? null;
      const payload: NonNullable<Json> = {
        ...asJsonObject(current?.payload),
        status: "returned",
      };
      const { error: upErr } = await supabase
        .from("orders")
        .update({
          payload,
          status: "returned",
          notes: input.reason || null,
          return_restock: input.restock,
        })
        .eq("id", input.id)
        .eq("store_id", storeId);
      if (upErr) throw upErr;
      // order_events: status_change + return
      const { error: evErr1 } = await supabase.from("order_events").insert({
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
      const { error: evErr2 } = await supabase.from("order_events").insert({
        order_id: input.id,
        store_id: storeId,
        type: "return",
        note: `${returnReason} ${restockNote}`,
        to_status: "returned",
        user_id: user?.id ?? null,
      });
      if (evErr2) toast.warning(evErr2.message ?? t.common.eventLogError);
      dispatchOrderEvent(storeId, {
        orderId: input.id,
        event: "order.returned",
        ...(fromStatus ? { fromStatus } : {}),
        toStatus: "returned",
      });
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
      const { data: current } = await supabase
        .from("orders")
        .select("status, payload")
        .eq("id", id)
        .eq("store_id", storeId)
        .single();
      const fromStatus = current?.status ?? null;
      const payload: NonNullable<Json> = { ...asJsonObject(current?.payload), status };
      const { error: updateError } = await supabase
        .from("orders")
        .update({ payload, status })
        .eq("id", id)
        .eq("store_id", storeId);
      if (updateError) throw updateError;
      const { error: evErr } = await supabase.from("order_events").insert({
        order_id: id,
        store_id: storeId,
        type: "status_change",
        from_status: fromStatus,
        to_status: status,
        user_id: user?.id ?? null,
      });
      if (evErr) toast.warning(evErr.message ?? t.common.eventLogError);
      dispatchOrderEvent(storeId, {
        orderId: id,
        event: "order.status_changed",
        ...(fromStatus ? { fromStatus } : {}),
        toStatus: status,
      });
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
      const { error } = await supabase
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
