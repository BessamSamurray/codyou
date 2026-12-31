import type { MorningCopy, TopProductRow } from "@/lib/dashboard-morning";

export function TopProductsCard({ rows, copy }: { rows: TopProductRow[]; copy: MorningCopy }) {
  return (
    <article className="flex flex-col gap-3 apple-card rounded-3xl p-5">
      <h2 className="font-headline text-[15px] font-bold text-on-surface">{copy.topProducts}</h2>
      {rows.length ? (
        <ul className="flex flex-col gap-2.5 text-[12px]">
          {rows.map((row, index) => (
            <li key={row.name} className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="truncate font-medium text-on-surface">
                  {index + 1} · {row.name}
                </span>
                <span
                  dir="ltr"
                  className="shrink-0 font-mono font-bold text-on-surface tabular-nums"
                >
                  {row.units}
                </span>
              </div>
              <div
                dir="ltr"
                className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-low"
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${row.percent}%`,
                    backgroundColor: index === 0 ? "#047857" : "#6EE7B7",
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[12px] text-on-surface-variant">{copy.noSalesYet}</p>
      )}
    </article>
  );
}
