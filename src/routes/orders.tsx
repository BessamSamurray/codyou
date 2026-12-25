import { Link, createFileRoute } from "@tanstack/react-router";
import { useDeferredValue, useEffect, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { EmptyState } from "@/components/empty-state";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { SendOrderDialog } from "@/components/send-order-dialog";
import { BulkActionsBar } from "@/components/orders/bulk-actions-bar";
import { BulkWhatsAppDialog } from "@/components/orders/bulk-whatsapp-dialog";
import { CreateOrderDialog } from "@/components/orders/create-order-dialog";
import { OrderDetailDrawer } from "@/components/orders/order-detail-drawer";
import { OrdersFilters } from "@/components/orders/orders-filters";
import { OrdersTable } from "@/components/orders/orders-table";
import { fieldClass } from "@/components/orders/field-classes";
import {
  useOrders,
  useOrderStatusCounts,
  fetchAllOrdersMatching,
  useUpdateOrderStatus,
  useBulkSetOrderCarrier,
} from "@/hooks/use-data";
import {
  DEFAULT_ORDER_FILTERS,
  loadOrderFilterViews,
  loadOrderFilters,
  normalizeDateRange,
  removeOrderFilterView,
  saveOrderFilterViews,
  saveOrderFilters,
  upsertOrderFilterView,
  type OrderFilterView,
  type OrderFilters,
} from "@/lib/order-filters";
import { useWhatsAppTemplates } from "@/hooks/use-whatsapp-templates";
import type { Order } from "@/lib/domain";
import {
  buildWhatsAppLink,
  formatDA,
  ORDER_STATUSES,
  wilayaLabel,
  type OrderStatus,
} from "@/lib/coddz";
import { downloadCsv } from "@/lib/csv";
import { sendOrderSms } from "@/lib/sms";
import { readFlag, PREF_SMS_AUTO_STATUS } from "@/lib/preferences";
import { algeriaDateISO } from "@/lib/utils";
import {
  renderWhatsAppTemplate,
  templateKindForStatus,
  type WhatsAppTemplateKind,
} from "@/lib/whatsapp-templates";

export const Route = createFileRoute("/orders")({
  component: () => (
    <RequireAuth>
      <OrdersPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Orders — COD YOU" }] }),
});

function OrdersPage() {
  const { t, lang } = useLanguage();
  const { storeId, storeName, user } = useAuth();
  const [smsAutoStatus] = useState(() => readFlag(PREF_SMS_AUTO_STATUS, true));
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  // Filters are restored after mount so the server render and the first client
  // render agree — reading localStorage during render would mismatch hydration.
  const [filters, setFilters] = useState<OrderFilters>(DEFAULT_ORDER_FILTERS);
  const [filtersReady, setFiltersReady] = useState(false);
  const [views, setViews] = useState<OrderFilterView[]>([]);
  const [viewName, setViewName] = useState("");
  const [activeView, setActiveView] = useState("");

  useEffect(() => {
    setFilters(loadOrderFilters());
    setViews(loadOrderFilterViews());
    setFiltersReady(true);
  }, []);

  // Only persist once the stored filters have been read back, otherwise the
  // defaults would overwrite them on the very first effect pass.
  useEffect(() => {
    if (filtersReady) saveOrderFilters(filters);
  }, [filters, filtersReady]);

  const patchFilters = (patch: Partial<OrderFilters>) =>
    setFilters((current) => normalizeDateRange({ ...current, ...patch }));

  /** A hand edit invalidates the saved view that was last applied. */
  const patchAndForgetView = (patch: Partial<OrderFilters>) => {
    setActiveView("");
    patchFilters(patch);
  };

  const statusFilter = filters.status;
  const setStatusFilter = (status: OrderStatus | "all") => patchAndForgetView({ status });

  const {
    data: ordersData,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useOrders({ search: deferredSearch, ...filters });
  const orders = ordersData?.pages.flat() ?? [];
  const { data: statusCounts } = useOrderStatusCounts();
  const updateStatus = useUpdateOrderStatus();
  const bulkSetCarrier = useBulkSetOrderCarrier();

  const [createOpen, setCreateOpen] = useState(false);
  const createDialogRef = useModalA11y<HTMLDivElement>(createOpen, () => setCreateOpen(false));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sendOrderId, setSendOrderId] = useState<string | null>(null);
  const { templates: whatsappTemplates } = useWhatsAppTemplates(storeId);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkWhatsAppOpen, setBulkWhatsAppOpen] = useState(false);
  const bulkWhatsAppRef = useModalA11y<HTMLDivElement>(bulkWhatsAppOpen, () =>
    setBulkWhatsAppOpen(false),
  );
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>("confirmed");
  const [bulkCarrierChoice, setBulkCarrierChoice] = useState("");

  const exportCSV = async () => {
    if (!storeId) return;
    const all = await fetchAllOrdersMatching(storeId, {
      search: deferredSearch,
      ...filters,
    });
    const rows = [
      [
        t.orders.orderNumber,
        t.orders.customer,
        t.orders.phone,
        t.orders.wilaya,
        t.orders.product,
        t.orders.amount,
        t.orders.statusCol,
        t.orders.carrier,
        t.orders.date,
      ],
      ...all.map((o) => [
        o.number,
        o.name,
        o.phone,
        o.wilaya,
        o.product,
        String(o.amount),
        o.status,
        o.carrier,
        o.date,
      ]),
    ];
    downloadCsv("orders.csv", rows);
  };
  const selectedOrder = orders.find((o) => o.id === selectedId) ?? null;
  const sendOrder = orders.find((o) => o.id === sendOrderId) ?? null;
  const canSendToCarrier = (order: Order) =>
    (order.status === "new" || order.status === "confirmed") && !order.tracking_number;

  useEffect(() => {
    if (window.location.hash === "#new-order") setCreateOpen(true);
  }, []);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCreateOpen(false);
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const counts = ORDER_STATUSES.reduce(
    (acc, status) => {
      acc[status] =
        statusCounts?.counts[status] ?? orders.filter((order) => order.status === status).length;
      return acc;
    },
    {} as Record<OrderStatus, number>,
  );

  // Search + status are applied server-side by useOrders; loaded pages are already filtered.
  const filtered = orders;

  const selectedCount = selectedIds.size;
  const canBulkConfirm =
    selectedCount > 0 &&
    filtered.some((o) => selectedIds.has(o.id) && (o.status === "new" || o.status === "confirmed"));
  const toggleSelectAll = () => {
    if (selectedCount === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((o) => o.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const bulkUpdateStatus = async (status: OrderStatus) => {
    const ids = Array.from(selectedIds).filter((id) => {
      const order = filtered.find((o) => o.id === id);
      return order && (order.status === "new" || order.status === "confirmed");
    });
    if (!ids.length) return;
    try {
      await Promise.all(ids.map((id) => updateStatus.mutateAsync({ id, status })));
      if (smsAutoStatus && (status === "shipped" || status === "delivered")) {
        const selectedOrders = filtered.filter((o) => selectedIds.has(o.id));
        await Promise.all(selectedOrders.map((o) => notifyOrderStatus(o, status)));
      }
      toast.success(`${ids.length} ${t.orders.confirmAndSend}`);
      setSelectedIds(new Set());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    }
  };

  const applyBulkCarrier = async () => {
    const ids = Array.from(selectedIds);
    if (!ids.length || !bulkCarrierChoice) return;
    try {
      await bulkSetCarrier.mutateAsync({ ids, carrier: bulkCarrierChoice });
      toast.success(`${ids.length} ${t.orders.bulkCarrierUpdated}`);
      setBulkCarrierChoice("");
      setSelectedIds(new Set());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    }
  };

  const applyView = (view: OrderFilterView) => {
    setFilters(normalizeDateRange(view.filters));
    setActiveView(view.name);
  };

  const saveCurrentView = () => {
    const trimmed = viewName.trim();
    if (!trimmed) return;
    const next = upsertOrderFilterView(views, trimmed, filters);
    setViews(next);
    saveOrderFilterViews(next);
    setActiveView(trimmed);
    setViewName("");
    toast.success(t.orders.viewSaved);
  };

  const deleteActiveView = () => {
    if (!activeView) return;
    const next = removeOrderFilterView(views, activeView);
    setViews(next);
    saveOrderFilterViews(next);
    setActiveView("");
  };

  const clearAllFilters = () => {
    setFilters(DEFAULT_ORDER_FILTERS);
    setSearch("");
    setActiveView("");
    setViewName("");
  };

  const bulkExportCSV = () => {
    const selectedOrders = filtered.filter((o) => selectedIds.has(o.id));
    if (!selectedOrders.length) return;
    const rows = [
      [
        t.orders.orderNumber,
        t.orders.customer,
        t.orders.phone,
        t.orders.wilaya,
        t.orders.product,
        t.orders.amount,
        t.orders.statusCol,
        t.orders.carrier,
        t.orders.date,
      ],
      ...selectedOrders.map((o) => [
        o.number,
        o.name,
        o.phone,
        o.wilaya,
        o.product,
        String(o.amount),
        o.status,
        o.carrier,
        o.date,
      ]),
    ];
    downloadCsv(`orders-${selectedOrders.length}-${algeriaDateISO()}.csv`, rows);
  };
  const whatsappDefaults: Record<WhatsAppTemplateKind, string> = {
    confirmation: t.orders.whatsappTemplate,
    shipped: t.orders.whatsappShippedTemplate,
    delivered: t.orders.whatsappDeliveredTemplate,
  };

  const whatsappMessage = (order: Order) => {
    const kind = templateKindForStatus(order.status);
    return renderWhatsAppTemplate(whatsappTemplates[kind] ?? whatsappDefaults[kind], {
      name: order.name,
      number: order.number,
      product: order.product,
      amount: formatDA(order.amount, lang),
      wilaya: wilayaLabel(order.wilaya, lang),
      store: storeName ?? "",
    });
  };

  /** Auto-send an SMS when an order moves to shipped/delivered (if enabled). */
  const notifyOrderStatus = async (order: Order, newStatus: OrderStatus) => {
    if (!smsAutoStatus) return;
    if (newStatus !== "shipped" && newStatus !== "delivered") return;
    const phone = order.phone?.trim();
    if (!phone) return;
    const kind = templateKindForStatus(newStatus);
    const message = renderWhatsAppTemplate(whatsappTemplates[kind] ?? whatsappDefaults[kind], {
      name: order.name,
      number: order.number,
      product: order.product,
      amount: formatDA(order.amount, lang),
      wilaya: wilayaLabel(order.wilaya, lang),
      store: storeName ?? "",
    });
    const result = await sendOrderSms({ orderId: order.id, phone, message, statusKind: kind });
    if (!result.ok) {
      toast.error(result.error ?? t.orders.sendFailed);
    }
  };

  const bulkWhatsAppOrders = orders.filter((o) => selectedIds.has(o.id) && o.phone?.trim());
  const openAllWhatsApp = () => {
    bulkWhatsAppOrders.forEach((o, i) => {
      window.setTimeout(() => {
        window.open(
          buildWhatsAppLink(o.phone, whatsappMessage(o)),
          "_blank",
          "noopener,noreferrer",
        );
      }, i * 700);
    });
  };
  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {t.orders.title}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">{t.orders.subtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-gutter-sm">
            <button
              type="button"
              onClick={exportCSV}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              {t.orders.exportCSV}
            </button>
            <Link
              to="/checkout"
              aria-label={t.nav.checkout}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]">shopping_cart_checkout</span>
              <span className="hidden sm:inline">{t.nav.checkout}</span>
            </Link>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 py-2.5 font-headline text-label-md text-on-primary transition-colors duration-state-change hover:bg-success"
            >
              <span className="material-symbols-outlined text-[18px]">add_circle</span>
              {t.orders.newOrder}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <label className="flex w-full flex-col gap-1.5 sm:w-64">
            <span className="sr-only font-body text-label-md">{t.orders.searchPlaceholder}</span>
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute right-3.5 flex items-center text-outline">
                <span className="material-symbols-outlined text-[20px]">search</span>
              </span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t.orders.searchPlaceholder}
                className={`${fieldClass} pr-10`}
              />
            </div>
          </label>
          <div
            className="flex flex-wrap items-center gap-gutter-xs"
            role="tablist"
            aria-label={t.orders.statusCol}
          >
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              role="tab"
              aria-selected={statusFilter === "all"}
              className={`rounded-full border px-3 py-1.5 font-body text-label-md transition-colors duration-state-change ${
                statusFilter === "all"
                  ? "border-accent bg-accent-container text-on-accent-container"
                  : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
              }`}
            >
              {t.orders.allStatuses} ({statusCounts?.total ?? orders.length})
            </button>
            {ORDER_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                role="tab"
                aria-selected={statusFilter === status}
                className={`rounded-full border px-3 py-1.5 font-body text-label-md transition-colors duration-state-change ${
                  statusFilter === status
                    ? "border-accent bg-accent-container text-on-accent-container"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                {t.status[status]} ({counts[status]})
              </button>
            ))}
          </div>
        </div>

        <OrdersFilters
          filters={filters}
          search={search}
          views={views}
          activeView={activeView}
          viewName={viewName}
          onPatch={patchAndForgetView}
          onClearAll={clearAllFilters}
          onViewNameChange={setViewName}
          onApplyView={applyView}
          onSaveView={saveCurrentView}
          onDeleteView={deleteActiveView}
        />

        {isLoading ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col gap-gutter-md">
            <EmptyState
              title={t.orders.emptyTitle}
              subtitle={t.orders.emptySub}
              illustration="orders-empty"
              actionLabel={t.orders.newOrder}
              onAction={() => setCreateOpen(true)}
            />
            {hasNextPage && (
              <button
                type="button"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                className="self-center rounded-md border border-outline-variant bg-surface-container-lowest px-5 py-2.5 font-body text-body-md text-on-surface transition-colors duration-state-change hover:bg-surface-container-low disabled:opacity-50"
              >
                {isFetchingNextPage ? t.common.loading : t.common.loadMore}
              </button>
            )}
          </div>
        ) : (
          <>
            {selectedCount > 0 && (
              <BulkActionsBar
                selectedCount={selectedCount}
                bulkStatus={bulkStatus}
                onBulkStatusChange={setBulkStatus}
                onBulkUpdate={() => bulkUpdateStatus(bulkStatus)}
                bulkUpdatePending={updateStatus.isPending}
                canBulkConfirm={canBulkConfirm}
                bulkCarrierChoice={bulkCarrierChoice}
                onBulkCarrierChange={setBulkCarrierChoice}
                onApplyBulkCarrier={applyBulkCarrier}
                bulkCarrierPending={bulkSetCarrier.isPending}
                onBulkExport={bulkExportCSV}
                canBulkWhatsApp={bulkWhatsAppOrders.length > 0}
                onBulkWhatsApp={() => setBulkWhatsAppOpen(true)}
                onClearSelection={() => setSelectedIds(new Set())}
              />
            )}
            <div className="w-full overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
              <table className="w-full min-w-[760px] border-collapse text-start">
                <thead className="border-b border-outline-variant bg-surface-container-low">
                  <tr>
                    <th
                      scope="col"
                      className="px-4 py-3.5 font-body text-label-md text-on-surface-variant w-12"
                    >
                      <input
                        type="checkbox"
                        checked={selectedCount === filtered.length && filtered.length > 0}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-outline-variant text-primary focus:ring-primary"
                        aria-label="Select all"
                      />
                    </th>
                    {[
                      t.orders.statusCol,
                      t.orders.customer,
                      t.orders.phone,
                      t.orders.wilaya,
                      t.orders.product,
                      t.orders.amount,
                      t.orders.carrier,
                      t.orders.actions,
                    ].map((header) => (
                      <th
                        key={header}
                        scope="col"
                        className="px-4 py-3.5 font-body text-label-md text-on-surface-variant"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {filtered.map((order) => (
                    <tr
                      key={order.id}
                      className="transition-colors duration-state-change hover:bg-surface-container-low"
                    >
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(order.id)}
                          onChange={() => toggleSelect(order.id)}
                          className="h-4 w-4 rounded border-outline-variant text-primary focus:ring-primary"
                          aria-label={`Select order ${order.number}`}
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col gap-1">
                          <span className="font-mono text-mono-md tabular-nums text-on-surface">
                            #{order.number || "—"}
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {order.source && order.source !== "manual" && (
                              <span className="rounded-full bg-primary-container px-2 py-0.5 font-body text-label-sm text-on-primary-container">
                                {order.source === "api"
                                  ? t.integrations.api
                                  : order.source === "shopify"
                                    ? t.integrations.shopify
                                    : order.source === "woocommerce"
                                      ? t.integrations.woocommerce
                                      : order.source}
                              </span>
                            )}
                            {order.flags?.duplicate && (
                              <span className="rounded-full bg-warning-container px-2 py-0.5 font-body text-label-sm text-on-warning-container">
                                {t.orders.badgeDuplicate}
                              </span>
                            )}
                            {order.flags?.blacklisted && (
                              <span className="rounded-full bg-error-container px-2 py-0.5 font-body text-label-sm text-on-error-container">
                                {t.orders.badgeBlacklist}
                              </span>
                            )}
                            {(order.flags?.previous_returns ?? 0) > 0 && (
                              <span className="rounded-full bg-warning-container px-2 py-0.5 font-body text-label-sm text-on-warning-container">
                                {t.orders.badgePreviousReturns}
                              </span>
                            )}
                            {order.flags?.wilaya_unverified && (
                              <span className="rounded-full bg-error-container px-2 py-0.5 font-body text-label-sm text-on-error-container">
                                {t.orders.badgeWilayaUnverified}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                        {order.name}
                      </td>
                      <td
                        className="px-4 py-3.5 font-mono text-mono-md tabular-nums text-on-surface-variant"
                        dir="ltr"
                      >
                        {order.phone}
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                        {wilayaLabel(order.wilaya, lang as import("@/lib/coddz").Lang)}
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                        {order.product}
                      </td>
                      <td className="px-4 py-3.5 font-headline text-label-lg tabular-nums text-on-surface">
                        <Money value={order.amount} />
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-body text-label-sm ${STATUS_BADGE_CLASS[order.status]}`}
                        >
                          {t.status[order.status as OrderStatus]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-gutter-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(order.id);
                              setNotesDraft(order.notes ?? "");
                              const known = WILAYAS.find(
                                (w) =>
                                  w.latin === order.wilaya ||
                                  w.ar === order.wilaya ||
                                  w.code === order.wilaya,
                              );
                              setWilayaDraft(known?.latin ?? "");
                            }}
                            className="rounded-md bg-surface-container-low px-2.5 py-1.5 font-body text-label-sm text-on-surface transition-colors hover:bg-surface-container"
                          >
                            {t.common.view}
                          </button>
                          {canSendToCarrier(order) && (
                            <CarrierSendButton
                              carrierKey={order.carrier}
                              carrierName={order.carrier}
                              subtitle={t.orders.sendTo}
                              onClick={() => setSendOrderId(order.id)}
                            />
                          )}
                          {(order.status === "new" || order.status === "confirmed") && (
                            <button
                              type="button"
                              onClick={() => {
                                updateStatus
                                  .mutateAsync({ id: order.id, status: "shipped" })
                                  .then(() => {
                                    void notifyOrderStatus(order, "shipped");
                                  });
                              }}
                              disabled={updateStatus.isPending}
                              className="rounded-md bg-primary px-2.5 py-1.5 font-headline text-label-sm text-on-primary transition-colors hover:bg-success disabled:opacity-60"
                            >
                              {t.orders.confirmAndSend}
                            </button>
                          )}
                          {order.phone && (
                            <>
                              <a
                                href={buildWhatsAppLink(order.phone, whatsappMessage(order))}
                                className="inline-flex items-center gap-1 rounded-md bg-surface-container-low px-2.5 py-1.5 font-body text-label-sm text-on-surface transition-colors hover:bg-surface-container"
                              >
                                <span className="material-symbols-outlined text-[16px]">call</span>
                                {t.orders.call}
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  const kind = templateKindForStatus(order.status);
                                  const message = renderWhatsAppTemplate(
                                    whatsappTemplates[kind] ?? whatsappDefaults[kind],
                                    {
                                      name: order.name,
                                      number: order.number,
                                      product: order.product,
                                      amount: formatDA(order.amount, lang),
                                      wilaya: wilayaLabel(order.wilaya, lang),
                                      store: storeName ?? "",
                                    },
                                  );
                                  void sendOrderSms({
                                    orderId: order.id,
                                    phone: order.phone,
                                    message,
                                    statusKind: kind,
                                  }).then((result) => {
                                    if (result.ok) {
                                      toast.success(t.orders.smsSent);
                                    } else {
                                      toast.error(result.error ?? t.orders.sendFailed);
                                    }
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 font-body text-label-sm text-on-surface-variant transition-colors hover:bg-surface-container-low"
                              >
                                <span className="material-symbols-outlined text-[16px]">sms</span>
                                {t.orders.sendSms}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hasNextPage && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="rounded-md bg-surface-container-low px-4 py-2 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                >
                  {isFetchingNextPage ? t.common.loading : t.common.loadMore}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {createOpen && (
        <CreateOrderDialog dialogRef={createDialogRef} onClose={() => setCreateOpen(false)} />
      )}

      {selectedOrder && (
        <OrderDetailDrawer
          key={selectedOrder.id}
          order={selectedOrder}
          whatsappMessage={whatsappMessage}
          canSendToCarrier={canSendToCarrier}
          onClose={() => setSelectedId(null)}
          onSendToCarrier={setSendOrderId}
        />
      )}

      {bulkWhatsAppOpen && (
        <BulkWhatsAppDialog
          orders={bulkWhatsAppOrders}
          whatsappMessage={whatsappMessage}
          dialogRef={bulkWhatsAppRef}
          onClose={() => setBulkWhatsAppOpen(false)}
          onSendAll={openAllWhatsApp}
        />
      )}

      <SendOrderDialog order={sendOrder} onClose={() => setSendOrderId(null)} />
    </DashboardShell>
  );
}
