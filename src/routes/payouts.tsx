import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { formatDA } from "@/lib/coddz";
import { useAuth } from "@/lib/auth-context";
import { useShipments, usePayouts, useRecordPayout, useDeletePayout } from "@/hooks/use-data";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { Money } from "@/components/money";
import { EmptyState } from "@/components/empty-state";
import { LocalDate } from "@/components/local-date";
import { CarrierTile } from "@/components/carrier-logo";
import { downloadCsv } from "@/lib/csv";
import {
  awaitingPayoutShipments,
  computePayoutSummary,
  isPayoutsTableMissing,
  payoutExpected,
} from "@/lib/payouts";

export const Route = createFileRoute("/payouts")({
  component: () => (
    <RequireAuth>
      <PayoutsPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Payouts — COD YOU" }] }),
});

function todayISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function PayoutsPage() {
  const { t, lang } = useLanguage();
  const { storeId } = useAuth();
  const { data: shipments = [], isLoading: loadingShipments } = useShipments();
  const { data: payouts = [], isLoading: loadingPayouts, error: payoutsError } = usePayouts();
  const recordPayout = useRecordPayout();
  const deletePayout = useDeletePayout();

  const tableMissing = isPayoutsTableMissing(payoutsError);
  const awaiting = useMemo(() => awaitingPayoutShipments(shipments), [shipments]);
  const summary = useMemo(() => computePayoutSummary(shipments, payouts), [shipments, payouts]);

  const [open, setOpen] = useState(false);
  const dialogRef = useModalA11y<HTMLDivElement>(open, () => setOpen(false));
  const [carrier, setCarrier] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [actual, setActual] = useState("");
  const [paidAt, setPaidAt] = useState(todayISO);
  const [note, setNote] = useState("");

  const carriers = useMemo(() => {
    const map = new Map<string, { carrier: string; count: number; total: number }>();
    for (const s of awaiting) {
      const key = String(s.carrier ?? "").trim() || "—";
      const entry = map.get(key) ?? { carrier: key, count: 0, total: 0 };
      entry.count += 1;
      entry.total += Number(s.cod_amount ?? 0);
      map.set(key, entry);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [awaiting]);

  const carrierShipments = useMemo(
    () => awaiting.filter((s) => (String(s.carrier ?? "").trim() || "—") === carrier),
    [awaiting, carrier],
  );
  const expected = useMemo(
    () =>
      carrierShipments
        .filter((s) => selected.has(String(s.id)))
        .reduce((sum, s) => sum + Number(s.cod_amount ?? 0), 0),
    [carrierShipments, selected],
  );
  const actualNumber = Number(actual);
  const difference = expected - actualNumber;

  const openDialog = (presetCarrier?: string) => {
    const first = presetCarrier ?? carriers[0]?.carrier ?? "";
    setCarrier(first);
    const ids = new Set(
      awaiting
        .filter((s) => (String(s.carrier ?? "").trim() || "—") === first)
        .map((s) => String(s.id)),
    );
    setSelected(ids);
    const total = awaiting
      .filter((s) => (String(s.carrier ?? "").trim() || "—") === first)
      .reduce((sum, s) => sum + Number(s.cod_amount ?? 0), 0);
    setActual(String(total));
    setPaidAt(todayISO());
    setNote("");
    setOpen(true);
  };

  const switchCarrier = (next: string) => {
    setCarrier(next);
    const rows = awaiting.filter((s) => (String(s.carrier ?? "").trim() || "—") === next);
    setSelected(new Set(rows.map((s) => String(s.id))));
    setActual(String(rows.reduce((sum, s) => sum + Number(s.cod_amount ?? 0), 0)));
  };

  const toggleShipment = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSave = async () => {
    if (!carrier) {
      toast.error(t.payouts.selectCarrier);
      return;
    }
    if (!selected.size) {
      toast.error(t.payouts.selectAtLeastOne);
      return;
    }
    if (!Number.isFinite(actualNumber) || actualNumber < 0) {
      toast.error(t.payouts.invalidAmount);
      return;
    }
    try {
      await recordPayout.mutateAsync({
        carrier,
        amount: actualNumber,
        paidAt,
        note,
        shipmentIds: [...selected],
      });
      toast.success(t.payouts.created);
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.common.error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.payouts.deleteConfirm)) return;
    try {
      await deletePayout.mutateAsync(id);
      toast.success(t.payouts.deleted);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.common.error);
    }
  };

  const exportCSV = () => {
    const rows = [
      [
        t.payouts.carrier,
        t.payouts.expected,
        t.payouts.actual,
        t.payouts.difference,
        t.payouts.date,
        t.payouts.note,
      ],
      ...payouts.map((p) => {
        const exp = payoutExpected(String(p.id), shipments);
        return [
          p.carrier,
          String(exp),
          String(p.amount),
          String(exp - Number(p.amount ?? 0)),
          String(p.paid_at ?? ""),
          String(p.note ?? ""),
        ];
      }),
    ];
    downloadCsv("payouts.csv", rows);
  };

  const isLoading = loadingShipments || loadingPayouts;

  const kpis = [
    {
      key: "awaiting",
      label: t.payouts.awaiting,
      hint: t.payouts.awaitingHint,
      value: <Money value={summary.awaitingTotal} />,
      secondary:
        summary.awaitingCount > 0
          ? t.payouts.shipmentCount.replace("{count}", String(summary.awaitingCount))
          : undefined,
    },
    {
      key: "received",
      label: t.payouts.received,
      hint: t.payouts.receivedHint,
      value: <Money value={summary.receivedTotal} />,
      secondary:
        summary.historyCount > 0
          ? t.payouts.payoutCount.replace("{count}", String(summary.historyCount))
          : undefined,
    },
    {
      key: "fees",
      label: t.payouts.fees,
      hint: t.payouts.feesHint,
      value: <Money value={summary.feesTotal} />,
      secondary: undefined,
    },
  ];

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-gutter-md">
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {t.payouts.title}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">{t.payouts.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={exportCSV}
              disabled={!payouts.length}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              {t.payouts.exportCSV}
            </button>
            <button
              type="button"
              onClick={() => openDialog()}
              aria-label={t.payouts.record}
              disabled={tableMissing || !carriers.length}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 py-2.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              {t.payouts.record}
            </button>
          </div>
        </div>

        {tableMissing && (
          <div className="rounded-xl border border-outline-variant bg-warning-container p-5">
            <h2 className="font-headline text-title-md text-on-warning-container">
              {t.payouts.setupTitle}
            </h2>
            <p className="mt-1 font-body text-body-md text-on-warning-container">
              {t.payouts.setupDescription}
            </p>
          </div>
        )}

        {payouts.some(
          (p) => payoutExpected(String(p.id), shipments) - Number(p.amount ?? 0) !== 0,
        ) && (
          <div className="rounded-xl border border-warning bg-warning-container p-5">
            <h2 className="font-headline text-title-md text-on-warning-container">
              Mismatched payouts
            </h2>
            <p className="mt-1 font-body text-body-md text-on-warning-container">
              {
                payouts.filter(
                  (p) => payoutExpected(String(p.id), shipments) - Number(p.amount ?? 0) !== 0,
                ).length
              }{" "}
              payouts differ from expected COD.
            </p>
          </div>
        )}

        <section className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
          {kpis.map((kpi) => (
            <article
              key={kpi.key}
              className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
            >
              <h3
                title={kpi.hint}
                className="truncate font-body text-label-md text-on-surface-variant"
              >
                {kpi.label}
              </h3>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                {kpi.value}
              </span>
              {kpi.secondary && (
                <p className="font-body text-body-md text-on-surface-variant">{kpi.secondary}</p>
              )}
            </article>
          ))}
        </section>

        <section className="flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg text-on-surface">{t.payouts.awaitingList}</h2>
          {isLoading ? (
            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
              {t.common.loading}
            </div>
          ) : tableMissing ? null : awaiting.length === 0 ? (
            <EmptyState title={t.payouts.noAwaiting} illustration="shipments-empty" />
          ) : (
            <>
              <div className="flex flex-col gap-gutter-md md:hidden">
                {awaiting.map((s) => (
                  <article
                    key={String(s.id)}
                    className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-body text-body-md text-on-surface">
                          <CarrierTile carrier={String(s.carrier ?? "")} size="xs" alt="" />
                          <span className="truncate">{s.carrier || "—"}</span>
                        </div>
                        <p
                          className="mt-1 font-mono text-mono-md text-on-surface-variant"
                          dir="ltr"
                        >
                          {s.tracking_number || "—"}
                        </p>
                      </div>
                      <div className="text-end">
                        <p className="font-headline text-label-lg tabular-nums text-on-surface">
                          <Money value={Number(s.cod_amount ?? 0)} />
                        </p>
                        <p className="font-body text-label-sm text-on-surface-variant">
                          <LocalDate value={s.collected_at ?? s.created_at} />
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openDialog(String(s.carrier ?? "").trim() || "—")}
                      className="mt-3 w-full rounded-md bg-primary-container px-3 py-2 font-headline text-label-sm text-on-primary-container"
                    >
                      {t.payouts.record}
                    </button>
                  </article>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
                <table className="w-full min-w-[560px] border-collapse text-start">
                  <thead className="border-b border-outline-variant bg-surface-container-low">
                    <tr>
                      {[
                        t.payouts.carrier,
                        t.payouts.tracking,
                        "COD",
                        t.shipments.collected,
                        "",
                      ].map((h, i) => (
                        <th
                          key={`${h}-${i}`}
                          className="px-4 py-3.5 font-body text-label-md text-on-surface-variant"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {awaiting.map((s) => (
                      <tr key={String(s.id)}>
                        <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                          <span className="flex items-center gap-2">
                            <CarrierTile carrier={String(s.carrier ?? "")} size="xs" alt="" />
                            <span>{s.carrier || "—"}</span>
                          </span>
                        </td>
                        <td
                          className="px-4 py-3.5 font-mono text-mono-md text-on-surface-variant"
                          dir="ltr"
                        >
                          {s.tracking_number || "—"}
                        </td>
                        <td className="px-4 py-3.5 font-headline text-label-lg tabular-nums text-on-surface">
                          <Money value={Number(s.cod_amount ?? 0)} />
                        </td>
                        <td className="px-4 py-3.5 font-body text-label-sm text-on-surface-variant">
                          <LocalDate value={s.collected_at ?? s.created_at} />
                        </td>
                        <td className="px-4 py-3.5 text-end">
                          <button
                            type="button"
                            onClick={() => openDialog(String(s.carrier ?? "").trim() || "—")}
                            aria-label={`${t.payouts.record} — ${s.tracking_number || `#${String(s.id).slice(0, 8)}`}`}
                            className="rounded-md bg-primary-container px-2.5 py-1.5 font-headline text-label-sm text-on-primary-container"
                          >
                            {t.payouts.record}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        <section className="flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg text-on-surface">{t.payouts.history}</h2>
          {isLoading ? (
            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
              {t.common.loading}
            </div>
          ) : tableMissing ? null : payouts.length === 0 ? (
            <EmptyState title={t.payouts.noHistory} illustration="expenses-empty" />
          ) : (
            <>
              <div className="flex flex-col gap-gutter-md md:hidden">
                {payouts.map((p) => {
                  const exp = payoutExpected(String(p.id), shipments);
                  const diff = exp - Number(p.amount ?? 0);
                  return (
                    <article
                      key={String(p.id)}
                      className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 font-body text-body-md text-on-surface">
                            <CarrierTile carrier={String(p.carrier ?? "")} size="xs" alt="" />
                            <span className="truncate">{p.carrier || "—"}</span>
                          </div>
                          <p className="mt-1 font-body text-label-sm text-on-surface-variant">
                            <LocalDate value={p.paid_at} />
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(String(p.id))}
                          disabled={deletePayout.isPending}
                          className="rounded-md bg-error-container px-2.5 py-1.5 font-headline text-label-sm text-on-error-container disabled:opacity-60"
                        >
                          {t.payouts.delete}
                        </button>
                      </div>
                      <dl className="mt-3 grid grid-cols-3 gap-2">
                        <div>
                          <dt className="font-body text-label-sm text-on-surface-variant">
                            {t.payouts.expected}
                          </dt>
                          <dd className="font-headline text-label-md tabular-nums text-on-surface-variant">
                            <Money value={exp} />
                          </dd>
                        </div>
                        <div>
                          <dt className="font-body text-label-sm text-on-surface-variant">
                            {t.payouts.actual}
                          </dt>
                          <dd className="font-headline text-label-md tabular-nums text-on-surface">
                            <Money value={Number(p.amount ?? 0)} />
                          </dd>
                        </div>
                        <div>
                          <dt className="font-body text-label-sm text-on-surface-variant">
                            {t.payouts.difference}
                          </dt>
                          <dd
                            className={`font-headline text-label-md tabular-nums ${diff > 0 ? "text-error" : diff < 0 ? "text-success" : "text-on-surface-variant"}`}
                          >
                            <Money value={diff} />
                          </dd>
                        </div>
                      </dl>
                      {p.note ? (
                        <p className="mt-2 font-body text-body-sm text-on-surface-variant">
                          {p.note}
                        </p>
                      ) : null}
                    </article>
                  );
                })}
              </div>
              <div className="hidden md:block overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
                <table className="w-full min-w-[640px] border-collapse text-start">
                  <thead className="border-b border-outline-variant bg-surface-container-low">
                    <tr>
                      {[
                        t.payouts.date,
                        t.payouts.carrier,
                        t.payouts.expected,
                        t.payouts.actual,
                        t.payouts.difference,
                        t.payouts.note,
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
                    {payouts.map((p) => {
                      const exp = payoutExpected(String(p.id), shipments);
                      const diff = exp - Number(p.amount ?? 0);
                      return (
                        <tr key={String(p.id)}>
                          <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                            <LocalDate value={p.paid_at} />
                          </td>
                          <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                            <span className="flex items-center gap-2">
                              <CarrierTile carrier={String(p.carrier ?? "")} size="xs" alt="" />
                              <span>{p.carrier || "—"}</span>
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-headline text-label-lg tabular-nums text-on-surface-variant">
                            <Money value={exp} />
                          </td>
                          <td className="px-4 py-3.5 font-headline text-label-lg tabular-nums text-on-surface">
                            <Money value={Number(p.amount ?? 0)} />
                          </td>
                          <td
                            className={`px-4 py-3.5 font-headline text-label-lg tabular-nums ${diff > 0 ? "text-error" : diff < 0 ? "text-success" : "text-on-surface-variant"}`}
                          >
                            <Money value={diff} />
                          </td>
                          <td className="px-4 py-3.5 font-body text-body-md text-on-surface-variant">
                            {p.note || "—"}
                          </td>
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              onClick={() => handleDelete(String(p.id))}
                              disabled={deletePayout.isPending}
                              className="rounded-md bg-error-container px-2.5 py-1.5 font-headline text-label-sm text-on-error-container disabled:opacity-60"
                            >
                              {t.payouts.delete}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
            <div
              ref={dialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="payout-dialog-title"
              className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl outline-none"
            >
              <h2 id="payout-dialog-title" className="font-headline text-title-lg text-on-surface">
                {t.payouts.dialogTitle}
              </h2>
              <div className="mt-4 flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.payouts.carrier}
                  </span>
                  <select
                    value={carrier}
                    onChange={(e) => switchCarrier(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="">{t.payouts.selectCarrier}</option>
                    {carriers.map((c) => (
                      <option key={c.carrier} value={c.carrier}>
                        {`${c.carrier} (${c.count}) — ${formatDA(c.total, lang || "ar")}`}
                      </option>
                    ))}
                  </select>
                </label>

                {carrierShipments.length > 0 && (
                  <fieldset className="flex flex-col gap-2 rounded-md border border-outline-variant p-3">
                    <legend className="px-1 font-body text-label-md text-on-surface-variant">
                      {t.payouts.covers.replace("{count}", String(selected.size))}
                    </legend>
                    <div className="max-h-48 overflow-y-auto">
                      {carrierShipments.map((s) => (
                        <label
                          key={String(s.id)}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-surface-container-low"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selected.has(String(s.id))}
                              onChange={() => toggleShipment(String(s.id))}
                              className="h-4 w-4 accent-primary"
                            />
                            <span
                              className="font-mono text-mono-md text-on-surface-variant"
                              dir="ltr"
                            >
                              {s.tracking_number || `#${String(s.id).slice(0, 8)}`}
                            </span>
                          </span>
                          <span className="font-headline text-label-md tabular-nums text-on-surface">
                            <Money value={Number(s.cod_amount ?? 0)} />
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}

                <div className="flex items-center justify-between rounded-md bg-surface-container-low px-3 py-2">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.payouts.expected}
                  </span>
                  <span className="font-headline text-title-md tabular-nums text-on-surface">
                    <Money value={expected} />
                  </span>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.payouts.actual}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={actual}
                    placeholder={t.payouts.actualPlaceholder}
                    onChange={(e) => setActual(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                  {actual !== "" && Number.isFinite(actualNumber) && difference !== 0 && (
                    <span
                      className={`font-body text-label-sm ${
                        difference > 0 ? "text-error" : "text-success"
                      }`}
                    >
                      {t.payouts.difference}: <Money value={difference} />
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.payouts.date}
                  </span>
                  <input
                    type="date"
                    value={paidAt}
                    onChange={(e) => setPaidAt(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.payouts.note}
                  </span>
                  <input
                    value={note}
                    placeholder={t.payouts.notePlaceholder}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>

                <div className="flex gap-gutter-md">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={recordPayout.isPending}
                    className="flex-1 rounded-md bg-primary py-2 font-headline text-label-md text-on-primary disabled:opacity-60"
                  >
                    {recordPayout.isPending ? "..." : t.payouts.save}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-md bg-surface-container-low px-4 py-2 font-headline text-label-md text-on-surface"
                  >
                    {t.payouts.cancel}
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
