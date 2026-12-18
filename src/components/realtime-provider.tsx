import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { isOwnOrder } from "@/hooks/use-data";
import { getStoredT } from "@/lib/i18n";

export type RealtimeStatus = "offline" | "connecting" | "live" | "reconnecting";

interface RealtimeContextValue {
  status: RealtimeStatus;
}

const RealtimeContext = createContext<RealtimeContextValue>({ status: "offline" });

export function useRealtime() {
  return useContext(RealtimeContext);
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<RealtimeStatus>("offline");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!storeId) {
      setStatus("offline");
      return;
    }

    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let customerInvalidationTimer: ReturnType<typeof setTimeout> | undefined;
    let dashboardInvalidationTimer: ReturnType<typeof setTimeout> | undefined;
    const browserOffline = typeof navigator !== "undefined" && navigator.onLine === false;
    setStatus(browserOffline ? "offline" : attempt === 0 ? "connecting" : "reconnecting");

    const handleOffline = () => {
      if (!disposed) setStatus("offline");
    };
    const handleOnline = () => {
      if (disposed) return;
      const t = getStoredT();
      toast.success(t.realtime.backOnline);
      setStatus("reconnecting");
      setAttempt((value) => value + 1);
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    // Stats and activity queries are scoped differently from the base data
    // queries, so they need their own invalidation. Debounce bursts of events,
    // but always run once more when the window closes: dropping the trailing
    // call would let the last change of a burst go unseen until a remount.
    const runDashboardInvalidation = () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard_orders", storeId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard_stats", storeId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard_daily_series", storeId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard_order_events", storeId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard_shipments", storeId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard_profiles", storeId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard_merchant_profile", storeId] });
    };

    const invalidateDashboard = () => {
      // Within the window a trailing run is already scheduled, so skip this
      // one; the scheduled run will pick up every event in the burst.
      if (dashboardInvalidationTimer) return;
      runDashboardInvalidation();
      dashboardInvalidationTimer = setTimeout(() => {
        dashboardInvalidationTimer = undefined;
        runDashboardInvalidation();
      }, 1500);
    };

    const invalidate = () => {
      queryClient.invalidateQueries({ queryKey: ["orders", storeId] });
      queryClient.invalidateQueries({ queryKey: ["products", storeId] });
      queryClient.invalidateQueries({ queryKey: ["shipments", storeId] });
      queryClient.invalidateQueries({ queryKey: ["store_shipments_count", storeId] });
      invalidateDashboard();
    };

    // Order storms can produce many events in a row; refresh customers at most
    // once every 2 seconds while still reacting immediately to the first event.
    const runCustomersInvalidation = () => {
      queryClient.invalidateQueries({ queryKey: ["customers", storeId] });
    };

    const invalidateCustomers = () => {
      if (customerInvalidationTimer) return;
      runCustomersInvalidation();
      customerInvalidationTimer = setTimeout(() => {
        customerInvalidationTimer = undefined;
        runCustomersInvalidation();
      }, 2000);
    };

    const invalidateOrderChanges = () => {
      invalidate();
      invalidateCustomers();
    };

    const channel = supabase.channel(`store-${storeId}`);

    channel.on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "orders", filter: `store_id=eq.${storeId}` },
      (payload) => {
        invalidateOrderChanges();
        const row = payload.new as Record<string, unknown>;
        const id = typeof row["id"] === "string" ? row["id"] : "";
        if (!isOwnOrder(id)) {
          const t = getStoredT();
          toast(t.realtime.newOrder, { description: t.realtime.newOrderDescription });
        }
      },
    );

    for (const event of ["UPDATE", "DELETE"] as const) {
      channel.on(
        "postgres_changes",
        { event, schema: "public", table: "orders", filter: `store_id=eq.${storeId}` },
        invalidateOrderChanges,
      );
    }

    channel.on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "order_events",
        filter: `store_id=eq.${storeId}`,
      },
      invalidateOrderChanges,
    );

    for (const event of ["INSERT", "UPDATE", "DELETE"] as const) {
      channel.on(
        "postgres_changes",
        { event, schema: "public", table: "products", filter: `store_id=eq.${storeId}` },
        invalidate,
      );
    }

    for (const event of ["INSERT", "UPDATE", "DELETE"] as const) {
      channel.on(
        "postgres_changes",
        { event, schema: "public", table: "shipments", filter: `store_id=eq.${storeId}` },
        invalidate,
      );
    }

    channel.subscribe((channelStatus) => {
      if (disposed) return;
      if (channelStatus === "SUBSCRIBED") {
        setStatus("live");
        return;
      }
      if (
        channelStatus === "CHANNEL_ERROR" ||
        channelStatus === "TIMED_OUT" ||
        channelStatus === "CLOSED"
      ) {
        const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;
        setStatus(offlineNow ? "offline" : "reconnecting");
        invalidate();
        if (retryTimer) clearTimeout(retryTimer);
        retryTimer = setTimeout(() => {
          if (!disposed) setAttempt((value) => value + 1);
        }, 1500);
      }
    });

    return () => {
      disposed = true;
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      if (retryTimer) clearTimeout(retryTimer);
      if (customerInvalidationTimer) clearTimeout(customerInvalidationTimer);
      if (dashboardInvalidationTimer) clearTimeout(dashboardInvalidationTimer);
      void supabase.removeChannel(channel);
    };
  }, [storeId, queryClient, attempt]);

  return <RealtimeContext.Provider value={{ status }}>{children}</RealtimeContext.Provider>;
}
