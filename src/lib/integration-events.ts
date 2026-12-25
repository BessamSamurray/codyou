import { supabase } from "@/integrations/supabase/client";

export type OrderEventName =
  "order.created" | "order.updated" | "order.status_changed" | "order.returned";

export interface OrderEventPayload {
  orderId: string;
  event: OrderEventName;
  fromStatus?: string;
  toStatus?: string;
}

/**
 * Fire-and-forget notification to the integration hub so active Telegram,
 * WhatsApp, Zapier, Google Sheets and ad-platform integrations react to order
 * changes. Failures never block or surface in the order flow.
 */
export function dispatchOrderEvent(storeId: string | null, payload: OrderEventPayload): void {
  if (!storeId || typeof window === "undefined") return;
  try {
    const result = supabase.functions?.invoke("integration-hub", {
      body: {
        store_id: storeId,
        action: "order-event",
        event: payload.event,
        order_id: payload.orderId,
        ...(payload.fromStatus ? { from_status: payload.fromStatus } : {}),
        ...(payload.toStatus ? { to_status: payload.toStatus } : {}),
      },
    });
    void Promise.resolve(result).catch(() => undefined);
  } catch {
    // Notification failures must never break the order action itself.
  }
}
