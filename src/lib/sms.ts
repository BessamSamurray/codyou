import { supabase } from "@/integrations/supabase/client";
import { normalizeAlgerianPhone } from "./coddz";

export type SmsStatus = "queued" | "sent" | "delivered" | "failed" | "retrying";

export interface SmsNotification {
  id: string;
  store_id: string | null;
  order_id: string | null;
  phone: string;
  status: SmsStatus;
  provider: string;
  message: string;
  error: string | null;
  provider_message_id: string | null;
  delivered_at: string | null;
  retry_count: number;
  next_retry_at: string | null;
  created_at: string;
}

export interface SendSmsResult {
  ok: boolean;
  provider: string;
  error: string | undefined;
}

/** Convert an Algerian number (`0550123456`) to international format (`+213550123456`). */
export function toInternationalPhone(phone: string): string | null {
  const normalized = normalizeAlgerianPhone(phone);
  if (!normalized) return null;
  return `+213${normalized.slice(1)}`;
}

/** Send an SMS for an order status change via the send-sms edge function. */
export async function sendOrderSms(args: {
  orderId: string;
  phone: string;
  message: string;
  statusKind?: "confirmation" | "shipped" | "delivered" | "manual";
}): Promise<SendSmsResult> {
  const { orderId, phone, message, statusKind = "manual" } = args;
  const to = toInternationalPhone(phone);
  if (!to) {
    return { ok: false, provider: "test", error: "Invalid phone number" };
  }

  const { data, error } = await supabase.functions.invoke("send-sms", {
    body: { order_id: orderId, phone: to, message, status_kind: statusKind },
  });

  if (error) {
    return { ok: false, provider: "test", error: error.message ?? "Failed to send SMS" };
  }
  const result = (data ?? {}) as Record<string, unknown>;
  return {
    ok: Boolean(result["success"]),
    provider: String(result["provider"] ?? "test"),
    error: result["error"] ? String(result["error"]) : undefined,
  };
}

/** Fetch the store's SMS notification history (most recent first). */
export async function fetchSmsNotifications(storeId: string): Promise<SmsNotification[]> {
  const { data, error } = await (supabase as any)
    .from("sms_notifications")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as unknown as SmsNotification[];
}
