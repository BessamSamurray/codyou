import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import {
  useOrdersByStatus,
  useShipments,
  useCreateShipment,
  useUpdateShipment,
} from "@/hooks/use-data";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { downloadCsv } from "@/lib/csv";
import { Money } from "@/components/money";
import { EmptyState } from "@/components/empty-state";
import { LocalDate } from "@/components/local-date";
import { CarrierTile } from "@/components/carrier-logo";

export const Route = createFileRoute("/shipments")({
  component: () => (
    <RequireAuth>
      <ShipmentsPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Shipments — COD YOU" }] }),
});

const STATUS_CLASS: Record<string, string> = {
  pending: "bg-warning-container text-on-warning-container",
  shipped: "bg-primary-container text-on-primary-container",
  in_transit: "bg-primary-container text-on-primary-container",
  delivered: "bg-accent-container text-on-accent-container",
  returned: "bg-error-container text-on-error-container",
  canceled: "bg-surface-container-low text-on-surface-variant",
};

function ShipmentsPage() {
  const { t } = useLanguage();
  const { storeId } = useAuth();
  const statusLabel = (s: string) => {
    const labels: Record<string, string> = {
      pending: t.shipments.pending,
      shipped: t.shipments.shipped,
      in_transit: t.shipments.inTransit,
      delivered: t.shipments.delivered,
      returned: t.shipments.returned,
      canceled: t.shipments.canceled,
    };
    return labels[s] ?? s;
  };
  const { data: shipments = [], isLoading } = useShipments();
  const { data: ordersData } = useOrdersByStatus(["new", "confirmed"]);
  const orders = ordersData ?? [];
  const createShipment = useCreateShipment();
  const updateShipment = useUpdateShipment();

  const [open, setOpen] = useState(false);
  const shipmentDialogRef = useModalA11y<HTMLDivElement>(open, () => setOpen(false));
  const [orderId, setOrderId] = useState("");
  const [carrier, setCarrier] = useState("Yalidine");
  const [tracking, setTracking] = useState("");
  const [cod, setCod] = useState("");
  type ShipmentFilter = "all" | "stuck" | "pending" | "delivered" | "returned" | "collected";
  type ShipmentView = { id: string; name: string; filter: ShipmentFilter };
  const viewsKey = `coddz.shipmentViews.${storeId ?? "default"}`;
  const lastFilterKey = `coddz.shipmentFilter.${storeId ?? "default"}`;
  const [filter, setFilter] = useState<ShipmentFilter>(() => {
    if (typeof window === "undefined") return "all";
    const raw = window.localStorage.getItem(lastFilterKey);
    if (
      raw === "all" ||
      raw === "stuck" ||
      raw === "pending" ||
      raw === "delivered" ||
      raw === "returned" ||
      raw === "collected"
    )
      return raw;
    return "all";
  });
  const [savedViews, setSavedViews] = useState<ShipmentView[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(viewsKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter(
            (v) =>
              v &&
              typeof v.id === "string" &&
              typeof v.name === "string" &&
              typeof v.filter === "string",
          )
        : [];
    } catch {
      return [];
    }
  });
  const [viewName, setViewName] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(lastFilterKey, filter);
  }, [filter, lastFilterKey]);

  const persistViews = (next: ShipmentView[]) => {
    setSavedViews(next);
    if (typeof window !== "undefined") window.localStorage.setItem(viewsKey, JSON.stringify(next));
  };

  const saveCurrentView = () => {
    const name = viewName.trim();
    if (!name) return;
    const next = [
      ...savedViews.filter((v) => v.name !== name),
      { id: crypto.randomUUID(), name, filter },
    ];
    persistViews(next);
    setViewName("");
    toast.success(name);
  };

  const removeView = (id: string) => {
    persistViews(savedViews.filter((v) => v.id !== id));
  };

  const isStuck = (s: { status: string; created_at: string }) => {
    if (["delivered", "returned", "canceled"].includes(String(s.status))) return false;
    const created = new Date(String(s.created_at ?? "")).getTime();
    if (!Number.isFinite(created)) return false;
    return Date.now() - created > 48 * 60 * 60 * 1000;
  };
  const filteredShipments = shipments.filter((s) => {
    if (filter === "all") return true;
    if (filter === "stuck") return isStuck(s);
    if (filter === "collected") return Boolean(s.collected);
    return String(s.status) === filter;
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const exportCSV = () => {
    const rows = [
      [
        t.shipments.order,
        t.shipments.carrier,
        t.shipments.tracking,
        t.shipments.cod,
        t.shipments.status,
      ],
      ...shipments.map((s) => [
        s.order_id,
        s.carrier,
        s.tracking_number ?? "",
        String(s.cod_amount),
        s.status,
      ]),
    ];
    downloadCsv("shipments.csv", rows);
  };

  const openLabel = async (url: string) => {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("fetch failed");
      const blob = await res.blob();
      const pdfBlob =
        blob.type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" });
      const objectUrl = URL.createObjectURL(pdfBlob);
      window.open(objectUrl, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };
  const shippableOrders = orders.filter((o) => o.status === "confirmed" || o.status === "new");

  const handleCreate = async () => {
    if (!orderId) {
      toast.error(t.shipments.selectOrder);
      return;
    }
    try {
      await createShipment.mutateAsync({
        orderId,
        carrier,
        trackingNumber: tracking,
        codAmount: Number(cod) || 0,
      });
      toast.success(t.shipments.created);
      setOpen(false);
      setOrderId("");
      setTracking("");
      setCod("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.common.error);
    }
  };

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-gutter-md">
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {t.shipments.title}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">{t.shipments.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={exportCSV}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              {t.orders.exportCSV}
            </button>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 py-2.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              {t.shipments.new}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {(
              [
                ["all", t.orders.allStatuses],
                ["stuck", t.shipments.stuck],
                ["pending", statusLabel("pending")],
                ["delivered", statusLabel("delivered")],
                ["returned", statusLabel("returned")],
                ["collected", t.shipments.codCollected],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full border px-3 py-1.5 font-body text-label-md transition-colors ${
                  filter === key
                    ? "border-accent bg-accent-container text-on-accent-container"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <input
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              placeholder={t.common.save + "..."}
              className="w-44 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-sm text-on-surface placeholder:text-outline"
            />
            <button
              type="button"
              onClick={saveCurrentView}
              disabled={!viewName.trim()}
              className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-label-md text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">bookmark_add</span>
              {t.common.save}
            </button>
            {savedViews.map((view) => (
              <span
                key={view.id}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 font-body text-label-sm ${
                  filter === view.filter
                    ? "border-primary bg-primary-container text-on-primary-container"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface-variant"
                }`}
              >
                <button type="button" onClick={() => setFilter(view.filter)} className="px-1">
                  {view.name}
                </button>
                <button
                  type="button"
                  onClick={() => removeView(view.id)}
                  aria-label={t.common.delete}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-surface-container"
                >
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              </span>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </div>
        ) : filteredShipments.length === 0 ? (
          <EmptyState
            title={shipments.length === 0 ? t.shipments.noShipments : t.search.noResults}
            illustration="shipments-empty"
            {...(shipments.length === 0
              ? { actionLabel: t.shipments.create, onAction: () => setOpen(true) }
              : {})}
          />
        ) : (
          <>
            <div className="flex flex-col gap-gutter-md md:hidden">
              {filteredShipments.map((s) => (
                <article
                  key={s.id}
                  className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-mono-md tabular-nums text-on-surface">
                        #{s.order_id?.slice(0, 8)}
                      </p>
                      <div className="mt-1 flex items-center gap-2 font-body text-body-md text-on-surface">
                        <CarrierTile carrier={String(s.carrier ?? "")} size="xs" alt="" />
                        <span className="truncate">{s.carrier || "—"}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-1">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-body text-label-sm ${STATUS_CLASS[s.status] ?? "bg-surface-container-low text-on-surface-variant"}`}
                      >
                        {statusLabel(s.status)}
                      </span>
                      {isStuck(s) && (
                        <span className="rounded-full bg-warning-container px-2 py-0.5 font-body text-label-sm text-on-warning-container">
                          {t.shipments.stuck}
                        </span>
                      )}
                      {Number((s as { attempt_count?: number }).attempt_count ?? 0) > 0 && (
                        <span className="rounded-full bg-surface-container-low px-2 py-0.5 font-body text-label-sm text-on-surface-variant">
                          Attempt {(s as { attempt_count?: number }).attempt_count}
                        </span>
                      )}
                    </div>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2">
                    <div>
                      <dt className="font-body text-label-sm text-on-surface-variant">
                        {t.shipments.tracking}
                      </dt>
                      <dd className="font-mono text-mono-md text-on-surface-variant" dir="ltr">
                        {s.tracking_number || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-body text-label-sm text-on-surface-variant">COD</dt>
                      <dd className="font-headline text-label-lg tabular-nums text-on-surface">
                        <Money value={Number(s.cod_amount)} />
                        {s.collected && (
                          <span className="ms-2 rounded-full bg-accent-container px-2 py-0.5 font-body text-label-sm text-on-accent-container">
                            {t.shipments.collected}
                          </span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-body text-label-sm text-on-surface-variant">
                        {t.shipments.date}
                      </dt>
                      <dd className="font-body text-body-sm text-on-surface">
                        <LocalDate value={s.created_at} />
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-3 flex flex-wrap gap-gutter-xs">
                    {s.label_url ? (
                      <button
                        type="button"
                        onClick={() => void openLabel(String(s.label_url))}
                        className="inline-flex items-center gap-1 rounded-md bg-surface-container-low px-2.5 py-1.5 font-headline text-label-sm text-on-surface border border-outline-variant"
                      >
                        <span className="material-symbols-outlined text-[14px]">print</span>
                        Bordereau
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => updateShipment.mutate({ id: s.id, status: "shipped" })}
                      disabled={updateShipment.isPending}
                      className="rounded-md bg-primary px-2.5 py-1.5 font-headline text-label-sm text-on-primary disabled:opacity-60"
                    >
                      {t.shipments.ship}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateShipment.mutate({ id: s.id, status: "delivered", collected: true })
                      }
                      disabled={updateShipment.isPending}
                      className="rounded-md bg-accent-container px-2.5 py-1.5 font-headline text-label-sm text-on-accent-container disabled:opacity-60"
                    >
                      {t.shipments.deliver}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateShipment.mutate({ id: s.id, status: "returned" })}
                      disabled={updateShipment.isPending}
                      className="rounded-md bg-error-container px-2.5 py-1.5 font-headline text-label-sm text-on-error-container disabled:opacity-60"
                    >
                      {t.shipments.return}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateShipment.mutate({
                          id: s.id,
                          attempt_count:
                            Number((s as { attempt_count?: number }).attempt_count ?? 0) + 1,
                        })
                      }
                      disabled={updateShipment.isPending}
                      className="rounded-md bg-surface-container-low px-2.5 py-1.5 font-headline text-label-sm text-on-surface border border-outline-variant disabled:opacity-60"
                    >
                      Attempt
                    </button>
                  </div>
                </article>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
              <table className="w-full min-w-[640px] border-collapse text-start">
                <thead className="border-b border-outline-variant bg-surface-container-low">
                  <tr>
                    {[
                      t.shipments.order,
                      t.shipments.carrier,
                      t.shipments.tracking,
                      "COD",
                      t.shipments.status,
                      t.shipments.date,
                      t.shipments.actions,
                    ].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-3.5 font-body text-label-md text-on-surface-variant"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {filteredShipments.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3.5 font-mono text-mono-md tabular-nums text-on-surface">
                        #{s.order_id?.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                        <span className="flex items-center gap-2">
                          <CarrierTile carrier={String(s.carrier ?? "")} size="xs" alt="" />
                          <span>{s.carrier}</span>
                        </span>
                      </td>
                      <td
                        className="px-4 py-3.5 font-mono text-mono-md text-on-surface-variant"
                        dir="ltr"
                      >
                        {s.tracking_number || "—"}
                      </td>
                      <td className="px-4 py-3.5 font-headline text-label-lg tabular-nums text-on-surface">
                        <div className="flex flex-col gap-1">
                          <Money value={Number(s.cod_amount)} />
                          {s.collected && (
                            <span className="w-fit rounded-full bg-accent-container px-2 py-0.5 font-body text-label-sm text-on-accent-container">
                              {t.shipments.collected}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-body text-label-sm ${STATUS_CLASS[s.status] ?? "bg-surface-container-low text-on-surface-variant"}`}
                          >
                            {statusLabel(s.status)}
                          </span>
                          {isStuck(s) && (
                            <span className="rounded-full bg-warning-container px-2 py-0.5 font-body text-label-sm text-on-warning-container">
                              {t.shipments.stuck}
                            </span>
                          )}
                          {Number((s as { attempt_count?: number }).attempt_count ?? 0) > 0 && (
                            <span className="rounded-full bg-surface-container-low px-2 py-0.5 font-body text-label-sm text-on-surface-variant">
                              Attempt {(s as { attempt_count?: number }).attempt_count}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-body text-label-sm text-on-surface-variant">
                        <LocalDate value={s.created_at} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-gutter-xs">
                          {s.label_url ? (
                            <button
                              type="button"
                              onClick={() => void openLabel(String(s.label_url))}
                              className="inline-flex items-center gap-1 rounded-md bg-surface-container-low px-2.5 py-1.5 font-headline text-label-sm text-on-surface border border-outline-variant"
                            >
                              <span className="material-symbols-outlined text-[14px]">print</span>
                              Bordereau
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => updateShipment.mutate({ id: s.id, status: "shipped" })}
                            disabled={updateShipment.isPending}
                            className="rounded-md bg-primary px-2.5 py-1.5 font-headline text-label-sm text-on-primary disabled:opacity-60"
                          >
                            {t.shipments.ship}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateShipment.mutate({
                                id: s.id,
                                status: "delivered",
                                collected: true,
                              })
                            }
                            disabled={updateShipment.isPending}
                            className="rounded-md bg-accent-container px-2.5 py-1.5 font-headline text-label-sm text-on-accent-container disabled:opacity-60"
                          >
                            {t.shipments.deliver}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateShipment.mutate({ id: s.id, status: "returned" })}
                            disabled={updateShipment.isPending}
                            className="rounded-md bg-error-container px-2.5 py-1.5 font-headline text-label-sm text-on-error-container disabled:opacity-60"
                          >
                            {t.shipments.return}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateShipment.mutate({
                                id: s.id,
                                attempt_count:
                                  Number((s as { attempt_count?: number }).attempt_count ?? 0) + 1,
                              })
                            }
                            disabled={updateShipment.isPending}
                            className="rounded-md bg-surface-container-low px-2.5 py-1.5 font-headline text-label-sm text-on-surface border border-outline-variant disabled:opacity-60"
                          >
                            Attempt
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
            <div
              ref={shipmentDialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="shipment-new-title"
              className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl outline-none"
            >
              <h2 id="shipment-new-title" className="font-headline text-title-lg text-on-surface">
                {t.shipments.new}
              </h2>
              <div className="mt-4 flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.shipments.order}
                  </span>
                  <select
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="">{t.shipments.selectOrder}</option>
                    {shippableOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        #{o.number} — {o.name} (<Money value={o.amount} />)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.shipments.carrier}
                  </span>
                  <select
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  >
                    {[
                      "Yalidine",
                      "ZR Express",
                      "DHD",
                      "Noest",
                      "Maystro",
                      "Procolis",
                      "Ecotrack",
                      "Guepex",
                    ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.shipments.trackingNumber}
                  </span>
                  <input
                    value={tracking}
                    onChange={(e) => setTracking(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.shipments.codAmount}
                  </span>
                  <input
                    type="number"
                    value={cod}
                    onChange={(e) => setCod(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>
                <div className="flex gap-gutter-md">
                  <button
                    type="button"
                    onClick={handleCreate}
                    disabled={createShipment.isPending}
                    className="flex-1 rounded-md bg-primary py-2 font-headline text-label-md text-on-primary disabled:opacity-60"
                  >
                    {createShipment.isPending ? "..." : t.shipments.create}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-md bg-surface-container-low px-4 py-2 font-headline text-label-md text-on-surface"
                  >
                    {t.shipments.cancel}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
