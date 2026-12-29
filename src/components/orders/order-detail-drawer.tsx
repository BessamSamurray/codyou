import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { useRecordReturn, useUpdateOrderStatus } from "@/hooks/use-data";
import { asJsonObject } from "@/hooks/data/shared";
import { Money } from "@/components/money";
import { LocalDate } from "@/components/local-date";
import { CarrierSendButton } from "@/components/carrier-send-button";
import { WhatsAppLogo } from "@/components/whatsapp-logo";
import { buildWhatsAppLink, resolveWilaya, wilayaLabel, WILAYAS } from "@/lib/coddz";
import type { Order } from "@/lib/domain";
import { fieldClass } from "./field-classes";

export function OrderDetailDrawer({
  order,
  whatsappMessage,
  canSendToCarrier,
  onClose,
  onSendToCarrier,
}: {
  order: Order;
  whatsappMessage: (order: Order) => string;
  canSendToCarrier: (order: Order) => boolean;
  onClose: () => void;
  onSendToCarrier: (id: string) => void;
}) {
  const { t, lang } = useLanguage();
  const { storeId, user } = useAuth();
  const qc = useQueryClient();
  const updateStatus = useUpdateOrderStatus();
  const recordReturn = useRecordReturn();
  const [notesDraft, setNotesDraft] = useState(order.notes ?? "");
  const [wilayaDraft, setWilayaDraft] = useState(() => resolveWilaya(order.wilaya)?.latin ?? "");
  const [savingWilaya, setSavingWilaya] = useState(false);
  const [blacklistReason, setBlacklistReason] = useState("");
  const [showBlacklist, setShowBlacklist] = useState(false);
  const [showReturn, setShowReturn] = useState(false);
  const [returnReason, setReturnReason] = useState("");
  const [restock, setRestock] = useState(true);

  const saveCorrectedWilaya = async () => {
    if (!wilayaDraft || !storeId) return;
    setSavingWilaya(true);
    try {
      const { error } = await supabase
        .from("orders")
        .update({
          wilaya: wilayaDraft,
          flags: { ...(order.flags ?? {}), wilaya_unverified: false },
        })
        .eq("id", order.id)
        .eq("store_id", storeId);
      if (error) throw error;
      const { error: eventError } = await supabase.from("order_events").insert({
        order_id: order.id,
        store_id: storeId,
        type: "wilaya_corrected",
        note: `wilaya: ${wilayaDraft}`,
        user_id: user?.id ?? null,
      });
      if (eventError) toast.warning(eventError.message ?? t.common.eventLogError);
      qc.invalidateQueries({ queryKey: ["orders", storeId] });
      toast.success(t.orders.wilayaUpdated);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.common.error);
    } finally {
      setSavingWilaya(false);
    }
  };

  const { data: events = [] } = useQuery({
    queryKey: ["order_events", order.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("order_events")
        .select("*")
        .eq("order_id", order.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const userIds = Array.from(new Set(events.map((e) => e.user_id).filter(Boolean))) as string[];
  const { data: profiles = [] } = useQuery({
    queryKey: ["profiles", userIds.join(",")],
    enabled: userIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", userIds);
      if (error) throw error;
      return data ?? [];
    },
  });
  const profileMap = new Map(profiles.map((p) => [p.id, p.display_name]));

  const statusMeta: Record<string, { label: string; cls: string; dot: string }> = {
    new: {
      label: t.status.new,
      cls: "bg-warning-container text-on-warning-container",
      dot: "bg-warning",
    },
    confirmed: {
      label: t.status.confirmed,
      cls: "bg-primary-container text-on-primary-container",
      dot: "bg-primary",
    },
    shipped: {
      label: t.status.shipped,
      cls: "bg-secondary-container text-on-secondary-container",
      dot: "bg-secondary",
    },
    delivered: {
      label: t.status.delivered,
      cls: "bg-accent-container text-on-accent-container",
      dot: "bg-accent",
    },
    returned: {
      label: t.status.returned,
      cls: "bg-error-container text-on-error-container",
      dot: "bg-error",
    },
    canceled: {
      label: t.status.canceled,
      cls: "bg-surface-container text-on-surface-variant",
      dot: "bg-outline",
    },
  };
  const sm = statusMeta[order.status] ?? {
    label: order.status,
    cls: "bg-surface-container text-on-surface-variant",
    dot: "bg-outline",
  };
  const stepDone = (step: number) => {
    const flow = ["new", "confirmed", "shipped", "delivered"];
    const idx = flow.indexOf(order.status);
    if (order.status === "returned" || order.status === "canceled") return step === 1;
    return idx >= step - 1;
  };
  const stepActive = (step: number) => {
    const map: Record<string, number> = {
      new: 2,
      confirmed: 2,
      shipped: 3,
      delivered: 4,
      returned: 0,
      canceled: 0,
    };
    return (map[order.status] ?? 0) === step;
  };
  const steps = [
    { n: 1, label: t.orders.statusStepReceived },
    { n: 2, label: t.orders.statusStepConfirm },
    { n: 3, label: t.orders.statusStepShip },
    { n: 4, label: t.orders.statusStepDeliver },
  ];
  const returnsCount = Number(order.flags?.previous_returns ?? 0);
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orders-detail-title"
    >
      <div className="h-full w-full max-w-[620px] overflow-y-auto bg-surface-container-lowest border-s border-outline-variant shadow-[0_20px_50px_rgba(25,28,25,0.16)]">
        <div className="flex flex-col min-h-full">
          <div className="px-5 pt-5 pb-4 border-b border-outline-variant bg-surface-container-lowest flex flex-col gap-4 sticky top-0 z-10">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="font-mono text-title-lg text-primary bg-primary-container/70 border border-primary/15 px-3 py-1.5 rounded-md tabular-nums"
                  dir="ltr"
                >
                  #{order.number}
                </span>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-headline text-label-sm ${sm.cls}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`}></span>
                      <span>{sm.label}</span>
                    </span>
                    <span className="font-body text-label-sm text-on-surface-variant">
                      <LocalDate value={order.date} />
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 text-on-surface-variant">
                    <span className="material-symbols-outlined text-[15px] text-primary">
                      inventory_2
                    </span>
                    <span className="font-body text-label-sm truncate">
                      {order.product} · <Money value={order.amount} />
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onClose()}
                aria-label={t.common.close}
                className="w-9 h-9 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-surface-container hover:text-on-surface flex items-center justify-center shrink-0 transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="grid grid-cols-[auto_1fr_auto_1fr_auto_1fr_auto] items-center gap-2 rounded-lg bg-surface px-3.5 py-2.5 border border-outline-variant/80">
              {steps.map((step, idx) => (
                <div key={step.n} className="contents">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center ${stepDone(step.n) ? "bg-primary text-on-primary" : "bg-surface-container border border-outline-variant text-on-surface-variant"}`}
                    >
                      {stepDone(step.n) && !stepActive(step.n) ? (
                        <span className="material-symbols-outlined text-[13px]">check</span>
                      ) : stepActive(step.n) ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
                      ) : (
                        <span className="font-mono text-[10px]">{step.n}</span>
                      )}
                    </span>
                    <span
                      className={`text-label-sm ${stepDone(step.n) || stepActive(step.n) ? "font-headline text-on-surface" : "font-body text-on-surface-variant"}`}
                    >
                      {step.label}
                    </span>
                  </div>
                  {idx < steps.length - 1 && (
                    <div
                      className={`h-1 rounded-full ${stepDone(step.n) && (stepDone(step.n + 1) || stepActive(step.n + 1)) ? "bg-primary" : "bg-outline-variant"}`}
                    ></div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 flex flex-col gap-4 bg-surface/60 flex-1">
            <div className="rounded-lg bg-surface-container-lowest border border-outline-variant p-4 shadow-sm flex flex-col gap-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-11 h-11 rounded-full bg-primary text-on-primary ring-4 ring-primary-container/60 flex items-center justify-center font-headline text-title-md shrink-0">
                    {(order.name || "?").trim().charAt(0) || "?"}
                  </span>
                  <div className="flex flex-col min-w-0" data-clarity-mask="true">
                    <div className="flex items-center gap-1.5">
                      <h2
                        id="orders-detail-title"
                        className="font-headline text-title-md text-on-surface truncate"
                      >
                        {order.name}
                      </h2>
                      {!order.flags?.blacklisted && returnsCount === 0 && (
                        <span
                          className="material-symbols-outlined text-[16px] text-primary"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          verified
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-body-md text-primary tabular-nums" dir="ltr">
                      {order.phone}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                  {order.phone && (
                    <a
                      href={`tel:${order.phone}`}
                      className="inline-flex items-center gap-1.5 rounded-md bg-primary text-on-primary px-3.5 py-2 font-headline text-label-md hover:bg-success shadow-sm transition-colors"
                    >
                      <span className="material-symbols-outlined text-[17px]">call</span>
                      <span>{t.orders.call}</span>
                    </a>
                  )}
                  {order.phone && (
                    <a
                      href={buildWhatsAppLink(order.phone, whatsappMessage(order))}
                      className="inline-flex items-center gap-1.5 rounded-md bg-success-container px-3.5 py-2 font-headline text-label-md text-on-success-container transition-opacity hover:opacity-90"
                    >
                      <WhatsAppLogo className="h-[17px] w-[17px]" ariaLabel="WhatsApp" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>
              <div
                className="rounded-md bg-primary-container/40 border border-primary/15 px-3.5 py-2.5 flex flex-col gap-2"
                data-clarity-mask="true"
              >
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span
                      className="material-symbols-outlined text-[18px] text-primary"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      verified_user
                    </span>
                    <span className="font-headline text-label-md text-on-primary-container">
                      {returnsCount > 0
                        ? `${t.orders.previousReturns}: ${returnsCount}`
                        : t.orders.noPreviousReturns}
                    </span>
                  </div>
                  <span className="font-body text-label-sm text-on-primary-container">
                    {wilayaLabel(order.wilaya, lang)}
                    {order.commune ? ` • ${order.commune}` : ""}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                  <div
                    className={`h-full rounded-full ${returnsCount > 0 ? "bg-warning w-[45%]" : "bg-primary w-[94%]"}`}
                  ></div>
                </div>
              </div>
              {canSendToCarrier(order) && (
                <div className="flex justify-start">
                  <CarrierSendButton
                    carrierKey={order.carrier}
                    carrierName={order.carrier}
                    subtitle={t.orders.sendTo}
                    onClick={() => onSendToCarrier(order.id)}
                  />
                </div>
              )}
            </div>

            <div
              className="rounded-lg bg-surface-container-lowest border border-outline-variant p-4 shadow-sm flex flex-col gap-3.5"
              data-clarity-mask="true"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-headline text-title-md text-on-surface">
                  <span className="material-symbols-outlined text-[19px] text-primary">
                    location_on
                  </span>
                  <span>{t.orders.deliveryAddress}</span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.orders.wilaya}
                  </span>
                  <div className="rounded-md bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface">
                    {wilayaLabel(order.wilaya, lang)}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.orders.commune}
                  </span>
                  <div className="rounded-md bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface">
                    {order.commune || "—"}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-on-surface-variant">
                  {t.orders.address}
                </span>
                <div className="rounded-md bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface">
                  {order.address || "—"}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-on-surface-variant">
                  {lang === "ar"
                    ? "نوع التوصيل"
                    : lang === "fr"
                      ? "Type de livraison"
                      : "Delivery type"}
                </span>
                <div className="rounded-md bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface">
                  {order.delivery_type === "stopdesk"
                    ? lang === "ar"
                      ? "مكتب (Stop Desk)"
                      : lang === "fr"
                        ? "Bureau (Stop Desk)"
                        : "Stop desk"
                    : lang === "ar"
                      ? "إلى المنزل"
                      : lang === "fr"
                        ? "Domicile"
                        : "Home delivery"}
                </div>
              </div>
            </div>

            <div className="rounded-lg bg-surface-container-lowest border border-outline-variant p-4 shadow-sm flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-outline-variant">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-md bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px] text-primary">
                      inventory_2
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <h3 className="font-headline text-title-md text-on-surface leading-snug">
                      {order.product}
                    </h3>
                    <span className="font-body text-label-sm text-on-surface-variant">
                      {t.orders.statusLabel}: {t.status[order.status]}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col items-end shrink-0">
                  <span className="font-headline text-title-lg text-on-surface tabular-nums">
                    <Money value={order.amount} />
                  </span>
                  {order.delivery_price != null && (
                    <span className="font-body text-label-sm text-on-surface-variant">
                      {t.orders.deliveryFee}: <Money value={order.delivery_price ?? 0} />
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between font-headline text-title-md text-on-surface">
                <span>{t.orders.total}</span>
                <span className="tabular-nums">
                  <Money value={order.amount} />
                </span>
              </div>
            </div>

            {order.flags && (
              <div className="flex flex-wrap gap-1">
                {order.flags.duplicate && (
                  <span className="rounded-full bg-warning-container px-2 py-0.5 font-body text-label-sm text-on-warning-container">
                    {t.orders.badgeDuplicate}
                  </span>
                )}
                {order.flags.blacklisted && (
                  <span className="rounded-full bg-error-container px-2 py-0.5 font-body text-label-sm text-on-error-container">
                    {t.orders.badgeBlacklist}
                  </span>
                )}
                {(order.flags.previous_returns ?? 0) > 0 && (
                  <span className="rounded-full bg-warning-container px-2 py-0.5 font-body text-label-sm text-on-warning-container">
                    {t.orders.badgePreviousReturns}
                  </span>
                )}
                {order.flags.wilaya_unverified && (
                  <span className="rounded-full bg-error-container px-2 py-0.5 font-body text-label-sm text-on-error-container">
                    {t.orders.badgeWilayaUnverified}
                  </span>
                )}
              </div>
            )}

            {order.flags?.wilaya_unverified && (
              <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
                <h3 className="font-headline text-title-md text-on-surface">
                  {t.orders.correctWilaya}
                </h3>
                <select
                  aria-label={t.orders.correctWilaya}
                  value={wilayaDraft}
                  onChange={(event) => setWilayaDraft(event.target.value)}
                  className={`${fieldClass} mt-2`}
                >
                  {WILAYAS.map((wilaya) => (
                    <option key={wilaya.code} value={wilaya.latin}>
                      {wilaya.code} - {lang === "ar" ? wilaya.ar : wilaya.latin}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={saveCorrectedWilaya}
                  disabled={!wilayaDraft || savingWilaya}
                  className="mt-2 rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary disabled:opacity-60"
                >
                  {t.common.save}
                </button>
              </section>
            )}

            <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
              <h3 className="font-headline text-title-md text-on-surface">{t.orders.notes}</h3>
              <textarea
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="mt-2 w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    const { data: cur } = await supabase
                      .from("orders")
                      .select("payload")
                      .eq("id", order.id)
                      .eq("store_id", storeId!)
                      .single();
                    const pl = {
                      ...asJsonObject(cur?.payload),
                      notes: notesDraft,
                    };
                    const { error } = await supabase
                      .from("orders")
                      .update({ payload: pl, notes: notesDraft })
                      .eq("id", order.id)
                      .eq("store_id", storeId!);
                    if (error) throw error;
                    qc.invalidateQueries({ queryKey: ["orders", storeId] });
                    toast.success(t.orders.notesSaved);
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : t.common.error);
                  }
                }}
                className="mt-2 rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary"
              >
                {t.common.save}
              </button>
            </section>

            <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
              <h3 className="font-headline text-title-md text-on-surface mb-3">
                {t.orders.statusLabel}
              </h3>
              <div className="flex flex-wrap gap-gutter-sm">
                {(["confirmed", "shipped", "delivered", "canceled"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateStatus.mutate({ id: order.id, status: st })}
                    disabled={updateStatus.isPending}
                    className="rounded-md bg-surface-container-low px-3 py-1.5 font-headline text-label-sm text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                  >
                    {t.status[st]}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowReturn(true)}
                  className="rounded-md bg-error-container px-3 py-1.5 font-headline text-label-sm text-on-error-container"
                >
                  {t.orders.returned}
                </button>
              </div>
            </section>

            {showReturn && (
              <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
                <h3 className="font-headline text-title-md text-on-surface">
                  {t.orders.recordReturn}
                </h3>
                <div
                  className="mt-3 flex flex-wrap gap-gutter-sm"
                  role="group"
                  aria-label={t.orders.reason}
                >
                  {[
                    t.orders.returnReasonUnreachable,
                    t.orders.returnReasonRefused,
                    t.orders.returnReasonDamaged,
                    t.orders.returnReasonWrongItem,
                    t.orders.returnReasonDuplicate,
                    t.orders.returnReasonOther,
                  ].map((label) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={returnReason === label}
                      onClick={() => setReturnReason(returnReason === label ? "" : label)}
                      className={
                        returnReason === label
                          ? "rounded-full bg-error-container px-3 py-1.5 font-headline text-label-md text-on-error-container"
                          : "rounded-full border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder={t.orders.reason}
                  className="mt-2 w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
                {order.status === "shipped" || order.status === "delivered" ? (
                  <label className="mt-2 flex items-center gap-2 font-body text-body-md text-on-surface">
                    <input
                      type="checkbox"
                      checked={restock}
                      onChange={(e) => setRestock(e.target.checked)}
                      className="h-4 w-4 rounded border-outline-variant text-primary focus:ring-primary"
                    />
                    {t.orders.restock}
                  </label>
                ) : (
                  <p className="mt-2 font-body text-body-md text-on-surface-variant">
                    {t.orders.restockHint}
                  </p>
                )}
                <div className="mt-3 flex gap-gutter-sm">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const canRestock =
                          order.status === "shipped" || order.status === "delivered";
                        await recordReturn.mutateAsync({
                          id: order.id,
                          reason: returnReason,
                          restock: canRestock ? restock : false,
                        });
                        toast.success(t.orders.returnRecorded);
                        setShowReturn(false);
                        setReturnReason("");
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : t.common.error);
                      }
                    }}
                    disabled={recordReturn.isPending}
                    className="rounded-md bg-error px-3 py-1.5 font-headline text-label-md text-on-error disabled:opacity-60"
                  >
                    {recordReturn.isPending ? "..." : t.common.confirm}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReturn(false)}
                    className="rounded-md bg-surface-container-low px-3 py-1.5 font-headline text-label-md text-on-surface"
                  >
                    {t.common.cancel}
                  </button>
                </div>
              </section>
            )}

            <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
              {!showBlacklist ? (
                <button
                  type="button"
                  onClick={() => setShowBlacklist(true)}
                  className="rounded-md bg-error-container px-3 py-1.5 font-headline text-label-md text-on-error-container"
                >
                  {t.orders.blacklistAdd}
                </button>
              ) : (
                <div className="flex flex-col gap-2">
                  <input
                    value={blacklistReason}
                    onChange={(e) => setBlacklistReason(e.target.value)}
                    placeholder={t.orders.blacklistReasonOptional}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                  <div className="flex gap-gutter-sm">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const { error } = await supabase.from("blacklist").insert({
                            store_id: storeId!,
                            phone: order.phone,
                            reason: blacklistReason || null,
                          });
                          if (error) throw error;
                          toast.success(t.orders.blacklistAddedFull);
                          setShowBlacklist(false);
                          setBlacklistReason("");
                        } catch (e) {
                          toast.error(e instanceof Error ? e.message : t.common.error);
                        }
                      }}
                      className="rounded-md bg-error px-3 py-1.5 font-headline text-label-md text-on-error"
                    >
                      {t.common.confirm}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBlacklist(false)}
                      className="rounded-md bg-surface-container-low px-3 py-1.5 font-headline text-label-md text-on-surface"
                    >
                      {t.common.cancel}
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
              <h3 className="font-headline text-title-md text-on-surface">
                {t.orders.timelineSection}
              </h3>
              <ul className="mt-3 flex flex-col gap-gutter-sm">
                {events.map((ev) => (
                  <li
                    key={ev.id}
                    className="rounded-md border border-outline-variant bg-surface p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-headline text-label-md text-on-surface">{ev.type}</span>
                      <span className="font-body text-label-sm text-on-surface-variant">
                        <LocalDate value={ev.created_at} />
                      </span>
                    </div>
                    {(ev.from_status || ev.to_status) && (
                      <p className="font-body text-body-md text-on-surface-variant">
                        {ev.from_status ?? "—"} → {ev.to_status ?? "—"}
                      </p>
                    )}
                    {ev.note && (
                      <p className="font-body text-body-md text-on-surface-variant">{ev.note}</p>
                    )}
                    {ev.user_id && (
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {profileMap.get(ev.user_id) ?? ev.user_id}
                      </p>
                    )}
                  </li>
                ))}
                {events.length === 0 && (
                  <p className="font-body text-body-md text-on-surface-variant">
                    {t.orders.noEvents}
                  </p>
                )}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
