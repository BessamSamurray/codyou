import type { MorningCopy, TopProductRow } from "@/lib/dashboard-morning";

export function TopProductsCard({ rows, copy }: { rows: TopProductRow[]; copy: MorningCopy }) {
  return (
    <article className="flex flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm p-5">
      <h2 className="font-headline text-title-lg text-on-surface">{copy.topProducts}</h2>
      {rows.length ? (
        <ul className="flex flex-col gap-gutter-md">
          {rows.map((row, index) => (
            <li key={row.name} className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="flex min-w-0 items-center gap-gutter-sm">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-container-low font-body text-label-sm text-on-surface-variant">
                    {index + 1}
                  </span>
                  <span className="truncate font-body text-body-md text-on-surface">
                    {row.name}
                  </span>
                </span>
                <span
                  dir="ltr"
                  className="shrink-0 font-headline text-label-md text-on-surface-variant tabular-nums"
                >
                  {row.units}
                </span>
              </div>
              <div
                dir="ltr"
                className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-low"
              >
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${row.percent}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-body text-body-md text-on-surface-variant">{copy.noSalesYet}</p>
      )}
    </article>
  );
}
