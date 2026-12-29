import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { supabase } from "@/integrations/supabase/client";
import { fetchSmsNotifications, type SmsNotification } from "@/lib/sms";

const statusClass = (status: string) => {
  if (status === "delivered") return "bg-success-container text-on-success-container";
  if (status === "failed") return "bg-error-container text-on-error-container";
  if (status === "queued" || status === "retrying")
    return "bg-warning-container text-on-warning-container";
  return "bg-surface-container-low text-on-surface-variant";
};

export function SmsNotificationLog({ storeId }: { storeId: string | null }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["sms-notifications", storeId],
    enabled: !!storeId,
    queryFn: () => fetchSmsNotifications(storeId!),
  });

  const resend = async (notification: SmsNotification) => {
    const { data: result, error } = await supabase.functions.invoke("send-sms", {
      body: {
        order_id: notification.order_id,
        phone: notification.phone,
        message: notification.message,
        status_kind: "manual",
      },
    });
    if (error) {
      toast.error(error.message ?? t.common.error);
      return;
    }
    const payload = (result ?? {}) as Record<string, unknown>;
    if (payload["success"]) {
      toast.success(t.orders.smsSent);
    } else {
      toast.error(String(payload["error"] ?? t.common.error));
    }
    void queryClient.invalidateQueries({ queryKey: ["sms-notifications", storeId] });
  };

  if (!storeId) return null;

  const rows = (data ?? []).slice(0, 20);

  return (
    <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
      <h2 className="font-headline text-title-md text-on-surface mb-3">SMS delivery log</h2>
      {isLoading ? (
        <div className="text-center text-on-surface-variant">{t.common.loading}</div>
      ) : rows.length === 0 ? (
        <div className="text-center text-on-surface-variant">{t.common.empty}</div>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((row) => (
            <div
              key={row.id}
              className="flex flex-col gap-2 rounded-lg border border-outline-variant p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-col gap-1 min-w-0" data-clarity-mask="true">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-mono-md text-on-surface">{row.phone}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-label-sm ${statusClass(row.status)}`}
                  >
                    {row.status}
                  </span>
                  <span className="text-label-sm text-on-surface-variant">{row.provider}</span>
                </div>
                <p className="truncate text-body-sm text-on-surface-variant">{row.message}</p>
                {row.error ? <p className="text-label-sm text-error">{row.error}</p> : null}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-label-sm text-on-surface-variant">
                  {new Date(row.created_at).toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() => void resend(row)}
                  className="rounded-md border border-outline-variant px-3 py-1.5 text-label-sm text-on-surface transition-colors hover:bg-surface-container-low"
                >
                  Resend
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
