import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useAllOrders, useTransitEvents } from "@/hooks/use-data";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { EmptyState } from "@/components/empty-state";
import { CarrierTile } from "@/components/carrier-logo";
import { downloadCsv } from "@/lib/csv";
import {
  SCORECARD_PERIODS,
  STUCK_DAYS,
  UNKNOWN_KEY,
  WILAYA_TOP,
  aggregateScorecard,
  carrierKey,
  periodStart,
  scorecardTotals,
  sortScorecard,
  wilayaKey,
  type ScorecardPeriod,
  type ScorecardRow,
  type ScorecardSortKey,
  type SortDir,
} from "@/lib/carrier-scorecard";

export const Route = createFileRoute("/carriers")({
  component: () => (
    <RequireAuth>
      <CarriersPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Carrier scorecard — COD YOU" }] }),
});

const PERIOD_LABEL_KEYS: Record<
  ScorecardPeriod,
  "period7d" | "period30d" | "period90d" | "periodAll"
> = {
  "7d": "period7d",
  "30d": "period30d",
  "90d": "period90d",
  all: "periodAll",
};

const HEADER_CLASS = "px-4 py-3.5 font-body text-label-md text-on-surface-variant";
const CELL_CLASS = "px-4 py-3.5 font-body text-body-md text-on-surface";
const NUM_CELL_CLASS = `${CELL_CLASS} tabular-nums`;

const PERIOD_BUTTON_IDLE =
  "rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-label-md text-on-surface-variant transition-colors hover:bg-surface-container-low";
const PERIOD_BUTTON_ACTIVE =
  "rounded-md border border-accent bg-accent-container px-3 py-2 font-headline text-label-md text-on-accent-container";

interface SortState {
  key: ScorecardSortKey;
  dir: SortDir;
}

function SortHeader({
  column,
  sort,
  onSort,
}: {
  column: { key: ScorecardSortKey; label: string; hint?: string };
  sort: SortState;
  onSort: (key: ScorecardSortKey) => void;
}) {
  const active = sort.key === column.key;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
      className={HEADER_CLASS}
    >
      <button
        type="button"
        onClick={() => onSort(column.key)}
        title={column.hint}
        className="inline-flex items-center gap-1 rounded font-headline text-label-md text-on-surface-variant transition-colors hover:text-on-surface"
      >
        {column.label}
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          {active ? (sort.dir === "asc" ? "arrow_upward" : "arrow_downward") : "unfold_more"}
        </span>
      </button>
    </th>
  );
}

function ScorecardTable({
  label,
  nameHeader,
  rows,
  sort,
  onSort,
  renderName,
}: {
  label: string;
  nameHeader: string;
  rows: ScorecardRow[];
  sort: SortState;
  onSort: (key: ScorecardSortKey) => void;
  renderName: (row: ScorecardRow) => ReactNode;
}) {
  const { t } = useLanguage();
  const columns: { key: ScorecardSortKey; label: string; hint?: string }[] = [
    { key: "total", label: t.scorecard.orders },
    { key: "delivered", label: t.status.delivered },
    { key: "deliveryRate", label: t.scorecard.deliveryRate, hint: t.scorecard.rateHint },
    { key: "returnRate", label: t.scorecard.returnRate, hint: t.scorecard.rateHint },
    { key: "avgDays", label: t.scorecard.avgDays },
    {
      key: "stuck",
      label: t.shipments.stuck,
      hint: t.scorecard.stuckHint.replace("{days}", String(STUCK_DAYS)),
    },
  ];

  return (
    <div className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
      <table className="w-full min-w-[760px] border-collapse text-start" aria-label={label}>
        <thead className="border-b border-outline-variant bg-surface-container-low">
          <tr>
            <SortHeader column={{ key: "key", label: nameHeader }} sort={sort} onSort={onSort} />
            {columns.map((column) => (
              <SortHeader key={column.key} column={column} sort={sort} onSort={onSort} />
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {rows.map((row) => (
            <tr key={row.key}>
              <td className={CELL_CLASS}>{renderName(row)}</td>
              <td className={NUM_CELL_CLASS}>{row.total}</td>
              <td className={NUM_CELL_CLASS}>{row.delivered}</td>
              <td className={NUM_CELL_CLASS}>{row.deliveryRate}%</td>
              <td className={NUM_CELL_CLASS}>{row.returnRate}%</td>
              <td className={NUM_CELL_CLASS}>
                {row.avgDays === null ? "—" : row.avgDays.toFixed(1)}
              </td>
              <td className={NUM_CELL_CLASS}>{row.stuck > 0 ? row.stuck : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CarriersPage() {
  const { t, lang } = useLanguage();
  const { data: orders = [], isLoading } = useAllOrders();
  const { data: events = [] } = useTransitEvents();

  const [period, setPeriod] = useState<ScorecardPeriod>("30d");
  const [sort, setSort] = useState<SortState>({ key: "total", dir: "desc" });

  // Fixed for the lifetime of the page so every table agrees on "now".
  const now = useMemo(() => new Date(), []);
  const start = useMemo(() => periodStart(period, now), [period, now]);

  const base = useMemo(() => ({ orders, events, start, now }), [orders, events, start, now]);

  // One aggregate with a constant key doubles as the all-carrier totals row.
  const totals = useMemo(() => scorecardTotals(base), [base]);
  const carrierRows = useMemo(
    () => sortScorecard(aggregateScorecard({ ...base, keyOf: carrierKey }), sort.key, sort.dir),
    [base, sort],
  );
  const allWilayaRows = useMemo(
    () => aggregateScorecard({ ...base, keyOf: (order) => wilayaKey(order, lang) }),
    [base, lang],
  );
  const wilayaRows = useMemo(
    () => sortScorecard(allWilayaRows.slice(0, WILAYA_TOP), sort.key, sort.dir),
    [allWilayaRows, sort],
  );

  const onSort = (key: ScorecardSortKey) =>
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "desc" ? "asc" : "desc" }
        : { key, dir: key === "key" ? "asc" : "desc" },
    );

  const kpis = [
    { key: "orders", label: t.scorecard.orders, value: String(totals.total) },
    {
      key: "deliveryRate",
      label: t.scorecard.deliveryRate,
      value: `${totals.deliveryRate}%`,
      hint: t.scorecard.rateHint,
    },
    {
      key: "returnRate",
      label: t.scorecard.returnRate,
      value: `${totals.returnRate}%`,
      hint: t.scorecard.rateHint,
    },
    {
      key: "stuck",
      label: t.shipments.stuck,
      value: String(totals.stuck),
      hint: t.scorecard.stuckHint.replace("{days}", String(STUCK_DAYS)),
    },
  ];

  const exportCSV = () => {
    const header = [
      "",
      t.scorecard.orders,
      t.status.delivered,
      t.scorecard.deliveryRate,
      t.scorecard.returnRate,
      t.scorecard.avgDays,
      t.shipments.stuck,
    ];
    const toRow = (row: ScorecardRow) => [
      row.key,
      row.total,
      row.delivered,
      `${row.deliveryRate}%`,
      `${row.returnRate}%`,
      row.avgDays === null ? "" : row.avgDays,
      row.stuck,
    ];
    downloadCsv("carrier-scorecard.csv", [
      [t.scorecard.byCarrier],
      [t.orders.carrier, ...header.slice(1)],
      ...carrierRows.map(toRow),
      [],
      [t.scorecard.byWilaya],
      [t.orders.wilaya, ...header.slice(1)],
      ...wilayaRows.map(toRow),
    ]);
  };

  const hasOrders = !isLoading && orders.length > 0;
  const hasRows = carrierRows.length > 0;

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <div className="flex flex-wrap items-end justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {t.scorecard.title}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">{t.scorecard.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div
              role="group"
              aria-label={t.scorecard.periodLabel}
              className="flex flex-wrap items-center gap-gutter-xs"
            >
              <span className="font-body text-label-sm text-on-surface-variant">
                {t.scorecard.periodLabel}
              </span>
              {SCORECARD_PERIODS.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPeriod(value)}
                  aria-pressed={period === value}
                  className={period === value ? PERIOD_BUTTON_ACTIVE : PERIOD_BUTTON_IDLE}
                >
                  {t.scorecard[PERIOD_LABEL_KEYS[value]]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={exportCSV}
              disabled={!hasRows}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              {t.scorecard.exportCSV}
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            title={t.scorecard.emptyTitle}
            subtitle={t.scorecard.emptyHint}
            illustration="analytics-empty"
          />
        ) : (
          <>
            <section className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-4">
              {kpis.map((kpi) => (
                <article
                  key={kpi.key}
                  className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
                >
                  <h2
                    title={kpi.hint}
                    className="truncate font-body text-label-md text-on-surface-variant"
                  >
                    {kpi.label}
                  </h2>
                  <span className="font-headline text-headline-md text-on-surface tabular-nums">
                    {kpi.value}
                  </span>
                  {kpi.hint && (
                    <p className="font-body text-body-sm text-on-surface-variant">{kpi.hint}</p>
                  )}
                </article>
              ))}
            </section>

            {!hasRows ? (
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
                {t.scorecard.noDataInPeriod}
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-lg">
                <section className="flex flex-col gap-gutter-md">
                  <h2 className="font-headline text-title-lg text-on-surface">
                    {t.scorecard.byCarrier}
                  </h2>
                  <ScorecardTable
                    label={t.scorecard.byCarrier}
                    nameHeader={t.orders.carrier}
                    rows={carrierRows}
                    sort={sort}
                    onSort={onSort}
                    renderName={(row) => (
                      <span className="flex items-center gap-2">
                        {row.key !== UNKNOWN_KEY && (
                          <CarrierTile carrier={row.key} size="xs" alt="" />
                        )}
                        <span>{row.key}</span>
                      </span>
                    )}
                  />
                </section>

                <section className="flex flex-col gap-gutter-md">
                  <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
                    <h2 className="font-headline text-title-lg text-on-surface">
                      {t.scorecard.byWilaya}
                    </h2>
                    {allWilayaRows.length > WILAYA_TOP && (
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {t.scorecard.showingTop
                          .replace("{count}", String(wilayaRows.length))
                          .replace("{total}", String(allWilayaRows.length))}
                      </p>
                    )}
                  </div>
                  <ScorecardTable
                    label={t.scorecard.byWilaya}
                    nameHeader={t.orders.wilaya}
                    rows={wilayaRows}
                    sort={sort}
                    onSort={onSort}
                    renderName={(row) => <span>{row.key}</span>}
                  />
                </section>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
