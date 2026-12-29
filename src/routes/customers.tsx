import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, type ReactNode } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { useCustomers, useCustomerOrders, type CustomerAgg } from "@/hooks/use-data";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { EmptyState } from "@/components/empty-state";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { Money } from "@/components/money";
import { WhatsAppLogo } from "@/components/whatsapp-logo";
import { LocalDate } from "@/components/local-date";
import { CustomerNotes } from "@/components/customers/customer-notes";
import { wilayaLabel, buildWhatsAppLink, phoneVariants } from "@/lib/coddz";
import { initials, customerSegment, segmentToneClass, segmentLabel } from "@/lib/avatar";
import { downloadCsv } from "@/lib/csv";

export const Route = createFileRoute("/customers")({
  component: () => (
    <RequireAuth>
      <CustomersPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Customers — COD YOU" }] }),
});

type FilterKey = "all" | "repeat" | "new" | "risk" | "blacklisted";
type SortKey = "total" | "recent" | "orders" | "name";

function sortCustomers(list: CustomerAgg[], sort: SortKey, lang: string): CustomerAgg[] {
  const out = [...list];
  switch (sort) {
    case "recent":
      return out.sort((a, b) => b.lastDate.localeCompare(a.lastDate));
    case "orders":
      return out.sort((a, b) => b.orders - a.orders || b.total - a.total);
    case "name":
      return out.sort((a, b) => (a.name || a.phone).localeCompare(b.name || b.phone, lang));
    default:
      return out.sort((a, b) => b.total - a.total);
  }
}

function ProfileStat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-md border border-outline-variant bg-surface-container-low p-2.5">
      <dt className="font-body text-label-sm text-on-surface-variant">{label}</dt>
      <dd className="font-headline text-title-md text-on-surface">{children}</dd>
    </div>
  );
}

function CustomersPage() {
  const { t, lang } = useLanguage();
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  const { data: customers = [], isLoading } = useCustomers();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("total");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [blacklistReason, setBlacklistReason] = useState("");
  const [blacklistPending, setBlacklistPending] = useState(false);
  const [showBlacklist, setShowBlacklist] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedKey(null);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const selectedCustomer = customers.find((c) => c.key === selectedKey) ?? null;
  const {
    data: customerOrders = [],
    isLoading: ordersLoading,
    isError: ordersError,
  } = useCustomerOrders(
    selectedCustomer?.phone || null,
    selectedCustomer?.phone ? null : selectedCustomer?.name || null,
  );

  const filtered = customers.filter((c) => {
    const seg = customerSegment(c);
    if (filter === "repeat" && seg !== "repeat") return false;
    if (filter === "new" && seg !== "new") return false;
    if (filter === "risk" && seg !== "risk") return false;
    if (filter === "blacklisted" && seg !== "blacklisted") return false;
    if (search) {
      const hay = `${c.name} ${c.phone} ${c.wilaya}`.toLowerCase();
      if (!hay.includes(search.toLowerCase())) return false;
    }
    return true;
  });

  const totalCustomers = customers.length;
  const repeatCustomers = customers.filter((c) => customerSegment(c) === "repeat").length;
  const riskCustomers = customers.filter((c) => customerSegment(c) === "risk").length;
  const blacklistedCustomers = customers.filter((c) => c.blacklisted).length;
  const newCustomers = customers.filter((c) => customerSegment(c) === "new").length;

  const visible = sortCustomers(filtered, sort, lang);

  const customerDialogRef = useModalA11y<HTMLDivElement>(Boolean(selectedCustomer), () => {
    setSelectedKey(null);
    setShowBlacklist(false);
  });

  const handleBlacklist = async () => {
    if (!selectedCustomer || !storeId) return;
    try {
      const { error } = await supabase.from("blacklist").insert({
        store_id: storeId,
        phone: selectedCustomer.phone,
        reason: blacklistReason || null,
      });
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ["customers", storeId] });
      toast.success(t.customers.blacklistAdded);
      setShowBlacklist(false);
      setBlacklistReason("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.common.error);
    }
  };

  const handleRemoveBlacklist = async () => {
    if (!selectedCustomer?.blacklisted) return;
    try {
      // Delete every stored format of the number so mixed-format rows go too.
      const { error } = await supabase
        .from("blacklist")
        .delete()
        .eq("store_id", storeId!)
        .in("phone", phoneVariants(selectedCustomer.phone));
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ["customers", storeId] });
      toast.success(t.customers.blacklistRemoved);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.common.error);
    }
  };

  const filters: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: t.customers.filterAll, count: totalCustomers },
    { key: "repeat", label: t.customers.filterRepeat, count: repeatCustomers },
    { key: "new", label: t.customers.filterNew, count: newCustomers },
    { key: "risk", label: t.customers.filterRisk, count: riskCustomers },
    { key: "blacklisted", label: t.customers.filterBlacklisted, count: blacklistedCustomers },
  ];

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <div>
          <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            {t.customers.title}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">{t.customers.subtitle}</p>
        </div>

        {/* filters + export */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {filters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`rounded-full border px-4 py-2 font-headline text-label-md transition-colors duration-state-change ${
                  filter === f.key
                    ? "border-primary bg-primary text-on-primary"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                {f.label} ({f.count})
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 font-body text-label-md text-on-surface-variant">
              {t.customers.sortLabel}
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label={t.customers.sortLabel}
                className="rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-2 font-headline text-label-md text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="total">{t.customers.sortTotal}</option>
                <option value="recent">{t.customers.sortRecent}</option>
                <option value="orders">{t.customers.sortOrders}</option>
                <option value="name">{t.customers.sortName}</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                const rows = [
                  [
                    t.customers.csvName,
                    t.customers.csvPhone,
                    t.customers.csvWilaya,
                    t.customers.csvOrders,
                    t.customers.csvSales,
                    t.customers.csvDelivered,
                    t.customers.csvReturns,
                    t.customers.csvLastOrder,
                    t.customers.csvSegment,
                    t.customers.csvBlacklistReason,
                  ],
                  ...customers.map((c) => [
                    c.name,
                    c.phone,
                    c.wilaya,
                    String(c.orders),
                    String(c.total),
                    String(c.delivered),
                    String(c.returned),
                    c.lastDate,
                    segmentLabel(customerSegment(c), lang),
                    c.blacklist?.reason ?? "",
                  ]),
                ];
                downloadCsv("customers.csv", rows);
              }}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              {t.customers.exportCSV}
            </button>
          </div>
        </div>

        {/* search */}
        <div className="relative max-w-md">
          <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
            search
          </span>
          <input
            type="search"
            placeholder={t.customers.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-outline-variant bg-surface-container-lowest py-2 pl-3 pr-10 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-primary"
          />
        </div>

        <p className="font-body text-label-md text-on-surface-variant">
          {t.customers.count.replace("{count}", String(filtered.length))}
        </p>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl border border-outline-variant bg-surface-container-lowest"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={t.customers.emptyTitle}
            subtitle={t.customers.emptySub}
            illustration="customers-empty"
          />
        ) : (
          <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
            {visible.map((c) => {
              const seg = customerSegment(c);
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setSelectedKey(c.key)}
                  className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-4 text-start shadow-sm transition-shadow hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <div className="flex items-center justify-between gap-gutter-md">
                    <div className="flex min-w-0 items-center gap-gutter-md">
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-headline text-title-md ${segmentToneClass(seg)}`}
                      >
                        {initials(c.name, lang)}
                      </span>
                      <div className="min-w-0 flex flex-col gap-1" data-clarity-mask="true">
                        <div className="flex min-w-0 items-center gap-2">
                          <h3 className="truncate font-headline text-title-md text-on-surface">
                            {c.name || c.phone}
                          </h3>
                          <span className="shrink-0 rounded-full bg-surface-container-low px-2 py-0.5 font-body text-label-sm text-on-surface-variant">
                            {wilayaLabel(c.wilaya, lang)}
                          </span>
                        </div>
                        <span
                          className="truncate font-mono text-mono-md tabular-nums text-on-surface-variant"
                          dir="ltr"
                        >
                          {c.phone}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-body text-label-sm ${seg === "blacklisted" ? "bg-error-container text-on-error-container" : seg === "risk" ? "bg-warning-container text-on-warning-container" : seg === "repeat" ? "bg-accent-container text-on-accent-container" : "bg-surface-container-low text-on-surface-variant"}`}
                      >
                        {segmentLabel(seg, lang)}
                      </span>
                      <Money value={c.total} className="font-headline text-title-md text-primary" />
                      <div className="flex items-center gap-1">
                        <span className="font-body text-label-sm text-on-surface-variant">
                          {t.customers.ordersCount.replace("{count}", String(c.orders))}
                        </span>
                        <a
                          href="#"
                          onClick={(event) => {
                            event.preventDefault();
                            setSelectedKey(c.key);
                          }}
                          className="text-xs font-body text-primary underline-offset-2 hover:decoration-primary underline decoration-transparent transition-colors"
                          aria-label={`${t.customers.viewOrders} ${c.name || c.phone}`}
                        >
                          {t.customers.viewOrders}
                        </a>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-outline-variant pt-2 text-on-surface-variant">
                    <span className="font-body text-label-sm">
                      {t.customers.deliveryReturns
                        .replace("{delivered}", String(c.delivered))
                        .replace("{returned}", String(c.returned))}
                    </span>
                    <LocalDate value={c.lastDate} className="font-body text-label-sm" />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {selectedCustomer && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-black/40"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-detail-title"
          >
            <div
              ref={customerDialogRef}
              tabIndex={-1}
              className="h-full w-full max-w-md overflow-y-auto bg-surface-container-lowest p-5 shadow-xl outline-none"
            >
              <div className="flex items-center justify-between">
                <h2
                  id="customer-detail-title"
                  data-clarity-mask="true"
                  className="font-headline text-title-lg text-on-surface"
                >
                  {selectedCustomer.name || selectedCustomer.phone}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedKey(null);
                    setShowBlacklist(false);
                  }}
                  aria-label={t.common.close}
                  className="text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              <div className="mt-4 flex gap-gutter-sm">
                {selectedCustomer.phone && (
                  <a
                    href={`tel:${selectedCustomer.phone}`}
                    className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary"
                  >
                    <span className="material-symbols-outlined text-[16px]">call</span>
                    {t.common.call}
                  </a>
                )}
                {selectedCustomer.phone && (
                  <a
                    href={buildWhatsAppLink(selectedCustomer.phone, "")}
                    className="inline-flex items-center gap-1 rounded-md bg-success-container px-3 py-1.5 font-headline text-label-md text-on-success-container"
                  >
                    <WhatsAppLogo className="h-[16px] w-[16px]" ariaLabel="WhatsApp" />
                    WhatsApp
                  </a>
                )}
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-2">
                <ProfileStat label={t.customers.lifetimeValue}>
                  <Money value={selectedCustomer.total} />
                </ProfileStat>
                <ProfileStat label={t.customers.avgOrder}>
                  <Money
                    value={
                      selectedCustomer.orders
                        ? Math.round(selectedCustomer.total / selectedCustomer.orders)
                        : 0
                    }
                  />
                </ProfileStat>
                <ProfileStat label={t.customers.orders}>
                  <span className="tabular-nums">{selectedCustomer.orders}</span>
                </ProfileStat>
                <ProfileStat label={t.customers.confirmRate}>
                  <span className="tabular-nums">
                    {selectedCustomer.orders
                      ? Math.round((selectedCustomer.confirmed / selectedCustomer.orders) * 100)
                      : 0}
                    %
                  </span>
                </ProfileStat>
                <ProfileStat label={t.customers.firstOrder}>
                  <LocalDate value={selectedCustomer.firstDate} className="text-title-sm" />
                </ProfileStat>
                <ProfileStat label={t.customers.lastOrder}>
                  <LocalDate value={selectedCustomer.lastDate} className="text-title-sm" />
                </ProfileStat>
              </dl>

              <p className="mt-2 font-body text-label-sm text-on-surface-variant">
                {t.customers.deliveryReturns
                  .replace("{delivered}", String(selectedCustomer.delivered))
                  .replace("{returned}", String(selectedCustomer.returned))}
              </p>

              {selectedCustomer.blacklisted ? (
                <div className="mt-3 flex flex-col gap-1.5 rounded-md bg-error-container p-3 text-on-error-container">
                  <p className="font-headline text-label-lg">{t.customers.blacklisted}</p>
                  {selectedCustomer.blacklist?.reason && (
                    <p className="font-body text-body-md">
                      {t.customers.blacklistReasonLabel}: {selectedCustomer.blacklist.reason}
                    </p>
                  )}
                  {selectedCustomer.blacklist?.createdAt && (
                    <p className="font-body text-label-sm">
                      {t.customers.blacklistSince}:{" "}
                      <LocalDate value={selectedCustomer.blacklist.createdAt} />
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={handleRemoveBlacklist}
                    disabled={blacklistPending}
                    className="mt-1 self-start rounded-md bg-surface px-3 py-1.5 font-headline text-label-md text-error transition-colors hover:bg-surface-container disabled:opacity-60"
                  >
                    {t.customers.removeFromBlacklist}
                  </button>
                </div>
              ) : selectedCustomer.phone ? (
                <div className="mt-3">
                  {!showBlacklist ? (
                    <button
                      type="button"
                      onClick={() => setShowBlacklist(true)}
                      className="rounded-md bg-error-container px-3 py-1.5 font-headline text-label-md text-on-error-container"
                    >
                      {t.customers.addToBlacklist}
                    </button>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <input
                        value={blacklistReason}
                        onChange={(e) => setBlacklistReason(e.target.value)}
                        placeholder={t.customers.reasonOptional}
                        className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                      />
                      <div className="flex gap-gutter-sm">
                        <button
                          type="button"
                          onClick={handleBlacklist}
                          disabled={blacklistPending}
                          className="rounded-md bg-error px-3 py-1.5 font-headline text-label-md text-on-error disabled:opacity-60"
                        >
                          {t.common.confirm}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowBlacklist(false)}
                          disabled={blacklistPending}
                          className="rounded-md bg-surface-container-low px-3 py-1.5 font-headline text-label-md text-on-surface disabled:opacity-60"
                        >
                          {t.common.cancel}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}

              <CustomerNotes phone={selectedCustomer.phone} />

              <section className="mt-4">
                <h3 className="font-headline text-title-md text-on-surface">
                  {t.customers.orders}
                </h3>
                <ul className="mt-2 flex flex-col gap-gutter-sm">
                  {ordersLoading ? (
                    <li className="font-body text-body-md text-on-surface-variant">
                      {t.common.loading}
                    </li>
                  ) : ordersError ? (
                    <li className="font-body text-body-md text-error">{t.common.error}</li>
                  ) : customerOrders.length === 0 ? (
                    <li className="font-body text-body-md text-on-surface-variant">
                      {t.customers.noOrders}
                    </li>
                  ) : (
                    customerOrders.map((o) => (
                      <li
                        key={o.id}
                        className="rounded-md border border-outline-variant bg-surface p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-mono-md tabular-nums text-on-surface">
                            #{o.number}
                          </span>
                          <Money
                            value={o.amount}
                            className="font-headline text-label-md text-primary"
                          />
                        </div>
                        <div className="mt-1 flex items-center justify-between font-body text-label-sm text-on-surface-variant">
                          <span>{(t.status as Record<string, string>)[o.status] ?? o.status}</span>
                          <LocalDate value={o.date} />
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </section>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
