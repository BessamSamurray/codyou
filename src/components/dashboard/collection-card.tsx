import { CarrierTile } from "@/components/carrier-logo";
import { Money } from "@/components/money";
import type { CarrierPending, CollectionSummary, MorningCopy } from "@/lib/dashboard-morning";

export function CollectionCard({
  summary,
  copy,
}: {
  summary: CollectionSummary;
  copy: MorningCopy;
}) {
  const carriers: CarrierPending[] = summary.carriers.slice(0, 4);
  return (
    <article className="flex flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm p-5">
      <h2 className="font-headline text-title-lg text-on-surface">{copy.collection}</h2>
      <div className="flex items-center justify-between gap-gutter-md">
        <span className="font-body text-label-md text-on-surface-variant">{copy.collected}</span>
        <span className="font-headline text-title-md text-primary tabular-nums">
          <Money value={summary.collected} />
        </span>
      </div>
      <div dir="ltr" className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container-low">
        <div className="h-full rounded-full bg-primary" style={{ width: `${summary.percent}%` }} />
      </div>
      <div className="flex items-center justify-between gap-gutter-md">
        <span className="font-body text-label-md text-on-surface-variant">{copy.pendingCod}</span>
        <span className="font-headline text-title-md text-on-surface tabular-nums">
          <Money value={summary.pending} />
        </span>
      </div>
      {carriers.length ? (
        <ul className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          {carriers.map((entry) => (
            <li key={entry.carrier} className="flex items-center gap-gutter-sm">
              <CarrierTile carrier={entry.carrier} size="xs" alt="" />
              <span className="min-w-0 flex-1 truncate font-body text-body-md text-on-surface">
                {entry.carrier}
              </span>
              <span className="shrink-0 font-headline text-label-md text-on-surface-variant tabular-nums">
                <Money value={entry.amount} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-outline-variant pt-gutter-md font-body text-body-md text-on-surface-variant">
          {copy.noPendingCod}
        </p>
      )}
    </article>
  );
}
