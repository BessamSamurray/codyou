import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { useOrdersByStatus, useUpdateOrderStatus, useRecordConfirmation } from "@/hooks/use-data";
import { useWhatsAppTemplates } from "@/hooks/use-whatsapp-templates";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { Money } from "@/components/money";
import { WhatsAppLogo } from "@/components/whatsapp-logo";
import { toast } from "sonner";
import { fireSuccessConfetti } from "@/lib/confetti";
import { buildWhatsAppLink, formatDA, wilayaLabel } from "@/lib/coddz";
import { renderWhatsAppTemplate } from "@/lib/whatsapp-templates";

export const Route = createFileRoute("/confirmation")({
  component: () => (
    <RequireAuth>
      <ConfirmationPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Confirmation — COD YOU" }] }),
});

function ConfirmationPage() {
  const { t, lang } = useLanguage();
  const CONFIRMATION_LABEL: Record<string, string> = {
    pending: t.confirmation.pendingCalls,
    answered: t.confirmation.answered,
    no_answer: t.confirmation.noAnswer,
    postponed: t.confirmation.postponed,
    refused: t.confirmation.refused,
  };
  const { storeId, storeName } = useAuth();
  // Only "new" orders need confirmation; confirmed orders leave the queue.
  const { data: pendingData, isLoading } = useOrdersByStatus(["new"]);
  const pending = useMemo(() => pendingData ?? [], [pendingData]);
  const updateStatus = useUpdateOrderStatus();
  const recordConfirmation = useRecordConfirmation();
  const { templates } = useWhatsAppTemplates(storeId);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [waQueue, setWaQueue] = useState<string[]>([]);

  const selectedOrders = useMemo(
    () => pending.filter((order) => selectedIds[order.id]),
    [pending, selectedIds],
  );

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAll = () => {
    const allSelected = pending.length > 0 && pending.every((order) => selectedIds[order.id]);
    if (allSelected) {
      setSelectedIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const order of pending) next[order.id] = true;
    setSelectedIds(next);
  };

  const buildMessage = (order: (typeof pending)[number]) =>
    renderWhatsAppTemplate(templates.confirmation ?? t.orders.whatsappTemplate, {
      name: order.name,
      number: order.number,
      product: order.product,
      amount: formatDA(order.amount, lang),
      wilaya: wilayaLabel(order.wilaya, lang),
      store: storeName ?? "",
    });

  const openWhatsAppFor = (order: (typeof pending)[number]) => {
    const phone = String(order.phone ?? "").trim();
    if (!phone) {
      toast.error(t.common.error);
      return;
    }
    window.open(buildWhatsAppLink(phone, buildMessage(order)), "_blank", "noopener,noreferrer");
  };

  const startBulkWhatsApp = () => {
    const queue = selectedOrders.filter((order) => String(order.phone ?? "").trim());
    const [first, ...rest] = queue;
    if (!first) {
      toast.error(t.common.error);
      return;
    }
    openWhatsAppFor(first);
    setWaQueue(rest.map((order) => order.id));
  };

  const openNextWhatsApp = () => {
    const nextId = waQueue[0];
    const next = pending.find((order) => order.id === nextId);
    setWaQueue((prev) => prev.slice(1));
    if (next) openWhatsAppFor(next);
  };
  const { data: confirmedToday = 0 } = useQuery({
    queryKey: ["orders", storeId, "confirmed_today"],
    enabled: !!storeId,
    queryFn: async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const { count, error } = await supabase
        .from("order_events")
        .select("order_id", { count: "exact", head: true })
        .eq("store_id", storeId!)
        .eq("type", "confirmation")
        .eq("note", "answered")
        .gte("created_at", start.toISOString());
      if (error) throw error;
      return count ?? 0;
    },
  });
  const rate =
    confirmedToday + pending.length > 0
      ? Math.round((confirmedToday / (confirmedToday + pending.length)) * 1000) / 10
      : 0;

  const handleConfirm = (id: string) => {
    recordConfirmation.mutate(
      { id, result: "answered" },
      {
        onSuccess: () => {
          updateStatus.mutate(
            { id, status: "confirmed" },
            {
              onSuccess: () => {
                toast.success(t.confirmation.orderConfirmed);
                void fireSuccessConfetti();
              },
            },
          );
        },
      },
    );
  };
  const handlePostpone = (id: string) => {
    recordConfirmation.mutate(
      { id, result: "postponed" },
      { onSuccess: () => toast(t.confirmation.postponeRecorded) },
    );
  };
  const handleNoAnswer = (id: string) => {
    recordConfirmation.mutate(
      { id, result: "no_answer" },
      { onSuccess: () => toast(t.confirmation.noAnswerRecorded) },
    );
  };
  const handleRefuse = (id: string) => {
    recordConfirmation.mutate(
      { id, result: "refused" },
      {
        onSuccess: () => {
          updateStatus.mutate(
            { id, status: "canceled" },
            { onSuccess: () => toast(t.confirmation.orderRefused) },
          );
        },
      },
    );
  };

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <section className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-3 items-stretch">
          <article className="flex h-full items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.confirmation.pendingCalls}
              </span>
              <span className="font-headline text-headline-md tabular-nums text-on-surface">
                {t.confirmation.ordersCount.replace("{count}", String(pending.length))}
              </span>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-warning-container text-on-warning-container">
              <span className="material-symbols-outlined text-[20px]">phone_callback</span>
            </span>
          </article>
          <article className="flex h-full items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.confirmation.confirmedToday}
              </span>
              <span className="font-headline text-headline-md tabular-nums text-primary">
                {t.confirmation.ordersCount.replace("{count}", String(confirmedToday))}
              </span>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-accent-container text-on-accent-container">
              <span className="material-symbols-outlined text-[20px]">check_circle</span>
            </span>
          </article>
          <article className="flex h-full items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.confirmation.confirmRate}
              </span>
              <span className="font-headline text-headline-md tabular-nums text-on-surface">
                {rate}%
              </span>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[20px]">trending_up</span>
            </span>
          </article>
        </section>

        {isLoading ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </div>
        ) : pending.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {t.common.empty}
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <label className="inline-flex items-center gap-2 font-body text-body-md text-on-surface">
                  <input
                    type="checkbox"
                    checked={pending.length > 0 && pending.every((order) => selectedIds[order.id])}
                    onChange={toggleAll}
                    className="h-4 w-4 rounded border-outline-variant"
                  />
                  <span>{t.common.all}</span>
                </label>
                <span className="font-body text-label-md text-on-surface-variant">
                  {selectedOrders.length}/{pending.length}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                {waQueue.length > 0 && (
                  <button
                    type="button"
                    onClick={openNextWhatsApp}
                    className="inline-flex items-center gap-1.5 rounded-md bg-success-container px-4 py-2.5 font-headline text-label-md text-on-success-container transition-opacity hover:opacity-90"
                  >
                    <WhatsAppLogo className="h-[18px] w-[18px]" ariaLabel="WhatsApp" />
                    WhatsApp ({waQueue.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={startBulkWhatsApp}
                  disabled={selectedOrders.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-md bg-success-container px-4 py-2.5 font-headline text-label-md text-on-success-container transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <WhatsAppLogo className="h-[18px] w-[18px]" ariaLabel="WhatsApp" />
                  WhatsApp
                </button>
              </div>
            </div>

            <section className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
              {pending.map((order) => (
                <article
                  key={order.id}
                  className={`flex h-full flex-col justify-between gap-4 rounded-xl border bg-surface-container-lowest p-5 shadow-sm ${selectedIds[order.id] ? "border-primary" : "border-outline-variant"}`}
                >
                  <header className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedIds[order.id])}
                        onChange={() => toggleSelected(order.id)}
                        aria-label={order.name}
                        className="h-4 w-4 rounded border-outline-variant"
                      />
                      <span className="font-mono text-mono-md text-on-surface">
                        #{order.number || "—"}
                      </span>
                      <span className="rounded-full bg-warning-container px-2.5 py-0.5 font-body text-label-sm text-on-warning-container">
                        {CONFIRMATION_LABEL[order.confirmation_status ?? "pending"] ??
                          t.confirmation.pendingCalls}
                      </span>
                    </div>
                    <span className="font-headline text-title-md tabular-nums text-primary">
                      <Money value={order.amount} />
                    </span>
                  </header>
                  <div className="flex flex-col gap-1.5" data-clarity-mask="true">
                    <h2 className="font-headline text-title-md text-on-surface">{order.name}</h2>
                    <p
                      className="font-mono text-mono-md tabular-nums text-on-surface-variant"
                      dir="ltr"
                    >
                      {order.phone}
                    </p>
                    <p className="font-body text-body-md text-on-surface-variant">
                      {wilayaLabel(order.wilaya, lang)} • {t.confirmation.via}{" "}
                      {order.carrier || "Yalidine"}
                    </p>
                  </div>
                  <footer className="flex flex-wrap items-center gap-2 border-t border-outline-variant pt-3">
                    <button
                      type="button"
                      onClick={() => openWhatsAppFor(order)}
                      className="inline-flex items-center justify-center gap-1 rounded-md bg-success-container px-3 py-2.5 font-body text-on-success-container transition-opacity hover:opacity-90"
                      aria-label="WhatsApp"
                      title="WhatsApp"
                    >
                      <WhatsAppLogo className="h-[16px] w-[16px]" ariaLabel="WhatsApp" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirm(order.id)}
                      disabled={recordConfirmation.isPending || updateStatus.isPending}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-primary py-2.5 px-3 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[16px]">check_circle</span>
                      {t.confirmation.confirm}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePostpone(order.id)}
                      disabled={recordConfirmation.isPending}
                      className="inline-flex items-center justify-center gap-1 rounded-md bg-surface-container-low px-3 py-2.5 font-body text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[16px]">schedule</span>
                      {t.confirmation.postpone}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNoAnswer(order.id)}
                      disabled={recordConfirmation.isPending}
                      className="inline-flex items-center justify-center gap-1 rounded-md bg-warning-container px-3 py-2.5 font-body text-label-md text-on-warning-container disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[16px]">phone_missed</span>
                      {t.confirmation.noAnswer}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRefuse(order.id)}
                      disabled={recordConfirmation.isPending || updateStatus.isPending}
                      className="inline-flex items-center justify-center gap-1 rounded-md bg-error-container px-3 py-2.5 font-body text-label-md text-on-error-container disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[16px]">cancel</span>
                      {t.confirmation.refuse}
                    </button>
                  </footer>
                </article>
              ))}
            </section>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
