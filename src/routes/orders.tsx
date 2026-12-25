import { Link, createFileRoute } from "@tanstack/react-router";
import { useDeferredValue, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { WhatsAppLogo } from "@/components/whatsapp-logo";
import type { Database } from "@/integrations/supabase/types";
import {
  useOrders,
  useOrderStatusCounts,
  fetchAllOrdersMatching,
  useSaveOrder,
  useUpdateOrderStatus,
  useBulkSetOrderCarrier,
  useRecordReturn,
} from "@/hooks/use-data";
import {
  DEFAULT_ORDER_FILTERS,
  hasActiveFilters,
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
import { Money } from "@/components/money";
import { LocalDate } from "@/components/local-date";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { EmptyState } from "@/components/empty-state";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { asJsonObject } from "@/hooks/data/shared";
import { SendOrderDialog } from "@/components/send-order-dialog";
import { CarrierSendButton } from "@/components/carrier-send-button";
import type { Order } from "@/lib/domain";
import {
  buildWhatsAppLink,
  CARRIERS,
  formatDA,
  isValidAlgerianPhone,
  normalizeAlgerianPhone,
  ORDER_STATUSES,
  STATUS_BADGE_CLASS,
  WILAYAS,
  wilayaLabel,
  type OrderStatus,
} from "@/lib/coddz";
import { downloadCsv } from "@/lib/csv";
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

const fieldClass =
  "w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

/** Compact control size for the filter toolbar, where labels sit above. */
const filterFieldClass =
  "rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

const filterButtonClass =
  "inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-container-low disabled:opacity-50";

const emptyForm = {
  name: "",
  phone: "",
  wilaya: "",
  product: "",
  amount: "",
  carrier: "Yalidine",
  deliveryType: "home" as "home" | "stopdesk",
  notes: "",
};

function OrdersPage() {
  const { t, lang } = useLanguage();
  const { storeId, storeName, user } = useAuth();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  // Filters are restored after mount so the server render and the first client
  // render agree — reading localStorage during render would mismatch hydration.
  const [filters, setFilters] = useState<OrderFilters>(DEFAULT_ORDER_FILTERS);
  const [filtersReady, setFiltersReady] = useState(false);
  const [views, setViews] = useState<OrderFilterView[]>([]);
  const [viewName, setViewName] = useState("");
  const [activeView, setActiveView] = useState("");
  const [bulkCarrier, setBulkCarrier] = useState("");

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
  const saveOrder = useSaveOrder();
  const updateStatus = useUpdateOrderStatus();
  const bulkSetCarrier = useBulkSetOrderCarrier();
  const recordReturn = useRecordReturn();
  const qc = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const createDialogRef = useModalA11y<HTMLDivElement>(createOpen, () => setCreateOpen(false));
  const [phoneError, setPhoneError] = useState("");
  const [form, setForm] = useState({ ...emptyForm });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sendOrderId, setSendOrderId] = useState<string | null>(null);
  const { templates: whatsappTemplates } = useWhatsAppTemplates(storeId);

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
  const [notesDraft, setNotesDraft] = useState("");
  const [wilayaDraft, setWilayaDraft] = useState("");
  const [savingWilaya, setSavingWilaya] = useState(false);
  const [blacklistReason, setBlacklistReason] = useState("");
  const [showBlacklist, setShowBlacklist] = useState(false);
  const [showReturn, setShowReturn] = useState(false);
  const [returnReason, setReturnReason] = useState("");
  const [restock, setRestock] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkWhatsAppOpen, setBulkWhatsAppOpen] = useState(false);
  const bulkWhatsAppRef = useModalA11y<HTMLDivElement>(bulkWhatsAppOpen, () =>
    setBulkWhatsAppOpen(false),
  );
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>("confirmed");
  const [bulkCarrierChoice, setBulkCarrierChoice] = useState("");

  const selectedOrder = orders.find((o) => o.id === selectedId) ?? null;
  const sendOrder = orders.find((o) => o.id === sendOrderId) ?? null;
  const canSendToCarrier = (order: Order) =>
    (order.status === "new" || order.status === "confirmed") && !order.tracking_number;

  const saveCorrectedWilaya = async () => {
    if (!selectedOrder || !wilayaDraft || !storeId) return;
    setSavingWilaya(true);
    try {
      const { error } = await supabase
        .from("orders")
        .update({
          wilaya: wilayaDraft,
          flags: { ...(selectedOrder.flags ?? {}), wilaya_unverified: false },
        })
        .eq("id", selectedOrder.id)
        .eq("store_id", storeId);
      if (error) throw error;
      const { error: eventError } = await supabase.from("order_events").insert({
        order_id: selectedOrder.id,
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
    queryKey: ["order_events", selectedId],
    enabled: !!selectedId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("order_events")
        .select("*")
        .eq("order_id", selectedId!)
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

  useEffect(() => {
    if (window.location.hash === "#new-order") setCreateOpen(true);
  }, []);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCreateOpen(false);
        setSelectedId(null);
        setShowReturn(false);
        setShowBlacklist(false);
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
  const canBulkShip =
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

  const handleCreate = async () => {
    if (!form.name.trim()) {
      toast.error(t.products.name);
      return;
    }
    const phone = normalizeAlgerianPhone(form.phone);
    if (!phone) {
      setPhoneError(t.orders.invalidPhone);
      return;
    }
    setPhoneError("");
    try {
      await saveOrder.mutateAsync({
        name: form.name.trim(),
        phone,
        wilaya: form.wilaya,
        product: form.product,
        amount: Number(form.amount) || 0,
        carrier: form.carrier,
        delivery_type: form.deliveryType,
        status: "new",
        notes: form.notes,
        date: algeriaDateISO(),
      });
      setCreateOpen(false);
      setForm({ ...emptyForm });
      toast.success(t.orders.newOrder);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    }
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

        <div
          className="flex flex-wrap items-end gap-gutter-sm"
          role="group"
          aria-label={t.orders.filtersLabel}
        >
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-on-surface-variant">
              {t.orders.carrier}
            </span>
            <select
              value={filters.carrier}
              onChange={(event) => patchAndForgetView({ carrier: event.target.value })}
              aria-label={t.orders.carrier}
              className={filterFieldClass}
            >
              <option value="">{t.orders.allCarriers}</option>
              {CARRIERS.map((carrier) => (
                <option key={carrier} value={carrier}>
                  {carrier}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-on-surface-variant">
              {t.orders.wilaya}
            </span>
            <select
              value={filters.wilaya}
              onChange={(event) => patchAndForgetView({ wilaya: event.target.value })}
              aria-label={t.orders.wilaya}
              className={filterFieldClass}
            >
              <option value="">{t.orders.allWilayas}</option>
              {WILAYAS.map((wilaya) => (
                <option key={wilaya.code} value={wilaya.code}>
                  {wilaya.code} - {lang === "ar" ? wilaya.ar : wilaya.latin}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-on-surface-variant">
              {t.orders.dateFrom}
            </span>
            <input
              type="date"
              value={filters.from}
              onChange={(event) => patchAndForgetView({ from: event.target.value })}
              aria-label={t.orders.dateFrom}
              className={filterFieldClass}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-on-surface-variant">
              {t.orders.dateTo}
            </span>
            <input
              type="date"
              value={filters.to}
              onChange={(event) => patchAndForgetView({ to: event.target.value })}
              aria-label={t.orders.dateTo}
              className={filterFieldClass}
            />
          </label>

          {(hasActiveFilters(filters) || Boolean(search)) && (
            <button type="button" onClick={clearAllFilters} className={filterButtonClass}>
              <span className="material-symbols-outlined text-[16px]">filter_alt_off</span>
              {t.orders.clearFilters}
            </button>
          )}

          <div className="flex items-end gap-2 sm:ml-auto">
            <label className="flex flex-col gap-1">
              <span className="sr-only">{t.orders.viewsLabel}</span>
              <select
                value={activeView}
                onChange={(event) => {
                  const view = views.find((item) => item.name === event.target.value);
                  if (view) applyView(view);
                }}
                aria-label={t.orders.viewsLabel}
                className={filterFieldClass}
              >
                <option value="">{t.orders.viewsLabel}</option>
                {views.map((view) => (
                  <option key={view.name} value={view.name}>
                    {view.name}
                  </option>
                ))}
              </select>
            </label>

            <input
              type="text"
              value={viewName}
              onChange={(event) => setViewName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  saveCurrentView();
                }
              }}
              placeholder={t.orders.viewNamePlaceholder}
              aria-label={t.orders.viewNamePlaceholder}
              className={`${filterFieldClass} w-40`}
            />

            <button
              type="button"
              onClick={saveCurrentView}
              disabled={!viewName.trim()}
              className={filterButtonClass}
            >
              <span className="material-symbols-outlined text-[16px]">bookmark_add</span>
              {t.orders.saveView}
            </button>

            <button
              type="button"
              onClick={deleteActiveView}
              disabled={!activeView}
              aria-label={t.orders.deleteView}
              title={t.orders.deleteView}
              className={`${filterButtonClass} px-2.5`}
            >
              <span className="material-symbols-outlined text-[16px]">delete</span>
            </button>
          </div>
        </div>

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
              <div className="flex items-center justify-between gap-gutter-md rounded-xl border border-accent bg-accent-container px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-body text-body-md text-on-accent-container">
                    {selectedCount} {t.orders.selected}
                  </span>
                  <select
                    value={bulkStatus}
                    onChange={(e) => setBulkStatus(e.target.value as OrderStatus)}
                    aria-label={t.orders.statusCol}
                    className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body text-label-md text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="confirmed">{t.status.confirmed}</option>
                    <option value="shipped">{t.status.shipped}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => bulkUpdateStatus(bulkStatus)}
                    disabled={updateStatus.isPending || !canBulkConfirm}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                    {t.orders.confirmAndSend}
                  </button>
                  <select
                    value={bulkCarrierChoice}
                    onChange={(e) => setBulkCarrierChoice(e.target.value)}
                    aria-label={t.orders.bulkSetCarrier}
                    className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body text-label-md text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="">{t.orders.allCarriers}</option>
                    {CARRIERS.map((carrier) => (
                      <option key={carrier} value={carrier}>
                        {carrier}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={applyBulkCarrier}
                    disabled={bulkSetCarrier.isPending || !bulkCarrierChoice}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[16px]">local_shipping</span>
                    {t.orders.bulkSetCarrier}
                  </button>
                  <button
                    type="button"
                    onClick={bulkExportCSV}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
                  >
                    <span className="material-symbols-outlined text-[16px]">download</span>
                    {t.orders.exportSelected}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkWhatsAppOpen(true)}
                    disabled={bulkWhatsAppOrders.length === 0}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
                  >
                    <WhatsAppLogo className="h-[16px] w-[16px]" ariaLabel="WhatsApp" />
                    {t.orders.bulkWhatsApp}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="text-on-accent-container hover:text-on-surface"
                  aria-label="Clear selection"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>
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
                              onClick={() =>
                                updateStatus.mutate({ id: order.id, status: "shipped" })
                              }
                              disabled={updateStatus.isPending}
                              className="rounded-md bg-primary px-2.5 py-1.5 font-headline text-label-sm text-on-primary transition-colors hover:bg-success disabled:opacity-60"
                            >
                              {t.orders.confirmAndSend}
                            </button>
                          )}
                          {order.phone && (
                            <a
                              href={buildWhatsAppLink(order.phone, whatsappMessage(order))}
                              className="inline-flex items-center gap-1 rounded-md bg-surface-container-low px-2.5 py-1.5 font-body text-label-sm text-on-surface transition-colors hover:bg-surface-container"
                            >
                              <span className="material-symbols-outlined text-[16px]">call</span>
                              {t.orders.call}
                            </a>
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="orders-create-title"
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl"
            ref={createDialogRef}
          >
            <div className="mb-4 flex items-center justify-between gap-gutter-md">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label={t.common.close}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
              <div className="flex items-center gap-2">
                <div>
                  <h2
                    id="orders-create-title"
                    className="font-headline text-title-lg text-on-surface"
                  >
                    {t.orders.newOrder}
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {t.orders.subtitle}
                  </p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent-container text-on-accent-container">
                  <span className="material-symbols-outlined text-[20px]">add_box</span>
                </span>
              </div>
            </div>
            <div className="grid gap-gutter-md">
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md text-on-surface-variant">
                  {t.orders.customer}
                </span>
                <input
                  className={fieldClass}
                  placeholder={t.orders.customer}
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md text-on-surface-variant">
                  {t.orders.phone}
                </span>
                <input
                  className={fieldClass}
                  dir="ltr"
                  value={form.phone}
                  onChange={(event) => {
                    setForm({ ...form, phone: event.target.value });
                    setPhoneError("");
                  }}
                  placeholder="0551 23 45 67"
                />
                {phoneError && (
                  <span className="font-body text-label-sm text-error">{phoneError}</span>
                )}
              </label>
              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.orders.wilaya}
                  </span>
                  <select
                    className={fieldClass}
                    value={form.wilaya}
                    onChange={(event) => setForm({ ...form, wilaya: event.target.value })}
                  >
                    <option value="">{t.orders.allWilayas}</option>
                    {WILAYAS.map((wilaya) => (
                      <option key={wilaya.code} value={wilaya.latin}>
                        {wilaya.code} - {lang === "ar" ? wilaya.ar : wilaya.latin}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.orders.carrier}
                  </span>
                  <select
                    className={fieldClass}
                    value={form.carrier}
                    onChange={(event) => setForm({ ...form, carrier: event.target.value })}
                  >
                    {CARRIERS.map((carrier) => (
                      <option key={carrier} value={carrier}>
                        {carrier}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md text-on-surface-variant">
                  {lang === "ar"
                    ? "نوع التوصيل"
                    : lang === "fr"
                      ? "Type de livraison"
                      : "Delivery type"}
                </span>
                <select
                  className={fieldClass}
                  value={form.deliveryType}
                  onChange={(event) =>
                    setForm({ ...form, deliveryType: event.target.value as "home" | "stopdesk" })
                  }
                >
                  <option value="home">
                    {lang === "ar" ? "إلى المنزل" : lang === "fr" ? "Domicile" : "Home delivery"}
                  </option>
                  <option value="stopdesk">
                    {lang === "ar"
                      ? "مكتب (Stop Desk)"
                      : lang === "fr"
                        ? "Bureau (Stop Desk)"
                        : "Stop desk"}
                  </option>
                </select>
              </label>
              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.orders.product}
                  </span>
                  <input
                    className={fieldClass}
                    placeholder={t.orders.product}
                    value={form.product}
                    onChange={(event) => setForm({ ...form, product: event.target.value })}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.orders.amount}
                  </span>
                  <input
                    type="number"
                    min="0"
                    className={fieldClass}
                    placeholder={t.orders.amount}
                    value={form.amount}
                    onChange={(event) => setForm({ ...form, amount: event.target.value })}
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md text-on-surface-variant">
                  {t.orders.notes}
                </span>
                <textarea
                  rows={3}
                  className={fieldClass}
                  placeholder={t.orders.notesPlaceholder}
                  value={form.notes}
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                />
              </label>
              <div className="flex items-center gap-gutter-md border-t border-outline-variant pt-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-md bg-surface-container-low px-4 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container"
                >
                  {t.orders.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCreate()}
                  disabled={saveOrder.isPending}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[18px]">check_circle</span>
                  {t.orders.save}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedOrder &&
        (() => {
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
          const sm = statusMeta[selectedOrder.status] ?? {
            label: selectedOrder.status,
            cls: "bg-surface-container text-on-surface-variant",
            dot: "bg-outline",
          };
          const stepDone = (step: number) => {
            const order = ["new", "confirmed", "shipped", "delivered"];
            const idx = order.indexOf(selectedOrder.status);
            if (selectedOrder.status === "returned" || selectedOrder.status === "canceled")
              return step === 1;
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
            return (map[selectedOrder.status] ?? 0) === step;
          };
          const steps = [
            { n: 1, label: t.orders.statusStepReceived },
            { n: 2, label: t.orders.statusStepConfirm },
            { n: 3, label: t.orders.statusStepShip },
            { n: 4, label: t.orders.statusStepDeliver },
          ];
          const returnsCount = Number(selectedOrder.flags?.previous_returns ?? 0);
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
                          #{selectedOrder.number}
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
                              <LocalDate value={selectedOrder.date} />
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-on-surface-variant">
                            <span className="material-symbols-outlined text-[15px] text-primary">
                              inventory_2
                            </span>
                            <span className="font-body text-label-sm truncate">
                              {selectedOrder.product} · <Money value={selectedOrder.amount} />
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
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
                            {(selectedOrder.name || "?").trim().charAt(0) || "?"}
                          </span>
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h2
                                id="orders-detail-title"
                                className="font-headline text-title-md text-on-surface truncate"
                              >
                                {selectedOrder.name}
                              </h2>
                              {!selectedOrder.flags?.blacklisted && returnsCount === 0 && (
                                <span
                                  className="material-symbols-outlined text-[16px] text-primary"
                                  style={{ fontVariationSettings: "'FILL' 1" }}
                                >
                                  verified
                                </span>
                              )}
                            </div>
                            <span
                              className="font-mono text-body-md text-primary tabular-nums"
                              dir="ltr"
                            >
                              {selectedOrder.phone}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                          {selectedOrder.phone && (
                            <a
                              href={`tel:${selectedOrder.phone}`}
                              className="inline-flex items-center gap-1.5 rounded-md bg-primary text-on-primary px-3.5 py-2 font-headline text-label-md hover:bg-success shadow-sm transition-colors"
                            >
                              <span className="material-symbols-outlined text-[17px]">call</span>
                              <span>{t.orders.call}</span>
                            </a>
                          )}
                          {selectedOrder.phone && (
                            <a
                              href={buildWhatsAppLink(
                                selectedOrder.phone,
                                whatsappMessage(selectedOrder),
                              )}
                              className="inline-flex items-center gap-1.5 rounded-md bg-success-container px-3.5 py-2 font-headline text-label-md text-on-success-container transition-opacity hover:opacity-90"
                            >
                              <WhatsAppLogo className="h-[17px] w-[17px]" ariaLabel="WhatsApp" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="rounded-md bg-primary-container/40 border border-primary/15 px-3.5 py-2.5 flex flex-col gap-2">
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
                            {wilayaLabel(selectedOrder.wilaya, lang as import("@/lib/coddz").Lang)}
                            {selectedOrder.commune ? ` • ${selectedOrder.commune}` : ""}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                          <div
                            className={`h-full rounded-full ${returnsCount > 0 ? "bg-warning w-[45%]" : "bg-primary w-[94%]"}`}
                          ></div>
                        </div>
                      </div>
                      {canSendToCarrier(selectedOrder) && (
                        <div className="flex justify-start">
                          <CarrierSendButton
                            carrierKey={selectedOrder.carrier}
                            carrierName={selectedOrder.carrier}
                            subtitle={t.orders.sendTo}
                            onClick={() => setSendOrderId(selectedOrder.id)}
                          />
                        </div>
                      )}
                    </div>

                    <div className="rounded-lg bg-surface-container-lowest border border-outline-variant p-4 shadow-sm flex flex-col gap-3.5">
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
                            {wilayaLabel(selectedOrder.wilaya, lang as import("@/lib/coddz").Lang)}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="font-body text-label-sm text-on-surface-variant">
                            {t.orders.commune}
                          </span>
                          <div className="rounded-md bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface">
                            {selectedOrder.commune || "—"}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="font-body text-label-sm text-on-surface-variant">
                          {t.orders.address}
                        </span>
                        <div className="rounded-md bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface">
                          {selectedOrder.address || "—"}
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
                          {selectedOrder.delivery_type === "stopdesk"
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
                              {selectedOrder.product}
                            </h3>
                            <span className="font-body text-label-sm text-on-surface-variant">
                              {t.orders.statusLabel}: {t.status[selectedOrder.status]}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end shrink-0">
                          <span className="font-headline text-title-lg text-on-surface tabular-nums">
                            <Money value={selectedOrder.amount} />
                          </span>
                          {selectedOrder.delivery_price != null && (
                            <span className="font-body text-label-sm text-on-surface-variant">
                              {t.orders.deliveryFee}:{" "}
                              <Money value={selectedOrder.delivery_price ?? 0} />
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between font-headline text-title-md text-on-surface">
                        <span>{t.orders.total}</span>
                        <span className="tabular-nums">
                          <Money value={selectedOrder.amount} />
                        </span>
                      </div>
                    </div>

                    {selectedOrder.flags && (
                      <div className="flex flex-wrap gap-1">
                        {selectedOrder.flags.duplicate && (
                          <span className="rounded-full bg-warning-container px-2 py-0.5 font-body text-label-sm text-on-warning-container">
                            {t.orders.badgeDuplicate}
                          </span>
                        )}
                        {selectedOrder.flags.blacklisted && (
                          <span className="rounded-full bg-error-container px-2 py-0.5 font-body text-label-sm text-on-error-container">
                            {t.orders.badgeBlacklist}
                          </span>
                        )}
                        {(selectedOrder.flags.previous_returns ?? 0) > 0 && (
                          <span className="rounded-full bg-warning-container px-2 py-0.5 font-body text-label-sm text-on-warning-container">
                            {t.orders.badgePreviousReturns}
                          </span>
                        )}
                        {selectedOrder.flags.wilaya_unverified && (
                          <span className="rounded-full bg-error-container px-2 py-0.5 font-body text-label-sm text-on-error-container">
                            {t.orders.badgeWilayaUnverified}
                          </span>
                        )}
                      </div>
                    )}

                    {selectedOrder.flags?.wilaya_unverified && (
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
                      <h3 className="font-headline text-title-md text-on-surface">
                        {t.orders.notes}
                      </h3>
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
                              .eq("id", selectedOrder.id)
                              .eq("store_id", storeId!)
                              .single();
                            const pl = {
                              ...asJsonObject(cur?.payload),
                              notes: notesDraft,
                            };
                            const { error } = await supabase
                              .from("orders")
                              .update({ payload: pl, notes: notesDraft })
                              .eq("id", selectedOrder.id)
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
                            onClick={() =>
                              updateStatus.mutate({ id: selectedOrder.id, status: st })
                            }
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
                        {selectedOrder.status === "shipped" ||
                        selectedOrder.status === "delivered" ? (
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
                                  selectedOrder.status === "shipped" ||
                                  selectedOrder.status === "delivered";
                                await recordReturn.mutateAsync({
                                  id: selectedOrder.id,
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
                                    phone: selectedOrder.phone,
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
                              <span className="font-headline text-label-md text-on-surface">
                                {ev.type}
                              </span>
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
                              <p className="font-body text-body-md text-on-surface-variant">
                                {ev.note}
                              </p>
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
        })()}

      {bulkWhatsAppOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div
            ref={bulkWhatsAppRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-whatsapp-title"
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl outline-none"
          >
            <div className="flex items-start justify-between gap-gutter-md">
              <div>
                <h2
                  id="bulk-whatsapp-title"
                  className="font-headline text-title-md text-on-surface"
                >
                  {t.orders.bulkWhatsApp} ({bulkWhatsAppOrders.length})
                </h2>
                <p className="mt-1 font-body text-body-md text-on-surface-variant">
                  {t.orders.bulkWhatsAppHint}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkWhatsAppOpen(false)}
                aria-label={t.common.close}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <ul className="mt-4 flex flex-col gap-gutter-sm">
              {bulkWhatsAppOrders.map((o) => (
                <li
                  key={o.id}
                  className="flex items-center justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface p-3"
                >
                  <div className="min-w-0">
                    <span className="font-headline text-label-md text-on-surface">
                      #{o.number || "-"} · {o.name}
                    </span>
                    <span
                      className="block font-mono text-mono-md tabular-nums text-on-surface-variant"
                      dir="ltr"
                    >
                      {o.phone}
                    </span>
                  </div>
                  <a
                    href={buildWhatsAppLink(o.phone, whatsappMessage(o))}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-success-container px-3 py-1.5 font-headline text-label-md text-on-success-container transition-opacity hover:opacity-90"
                  >
                    <WhatsAppLogo className="h-[16px] w-[16px]" ariaLabel="WhatsApp" />
                    {t.orders.whatsapp}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={openAllWhatsApp}
                disabled={bulkWhatsAppOrders.length === 0}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-success-container px-4 py-2 font-headline text-label-md text-on-success-container transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <WhatsAppLogo className="h-[16px] w-[16px]" ariaLabel="WhatsApp" />
                {t.orders.bulkWhatsAppSendAll}
              </button>
            </div>
          </div>
        </div>
      )}

      <SendOrderDialog order={sendOrder} onClose={() => setSendOrderId(null)} />
    </DashboardShell>
  );
}
