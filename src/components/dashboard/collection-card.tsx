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
    <article className="flex flex-col gap-3.5 apple-card rounded-3xl p-5">
      <h2 className="font-headline text-[15px] font-bold text-on-surface">{copy.collection}</h2>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-on-surface-variant">{copy.collected}</span>
          <span className="font-display font-bold text-[#065F46] tabular-nums">
            <Money value={summary.collected} />
          </span>
        </div>
        <div dir="ltr" className="h-2 w-full overflow-hidden rounded-full bg-surface-container-low">
          <div
            className="h-full rounded-full bg-[#047857]"
            style={{ width: `${summary.percent}%` }}
          />
        </div>
        <div className="flex items-center justify-between pt-1 text-[12px]">
          <span className="text-on-surface-variant">{copy.pendingCod}</span>
          <span className="font-display font-bold text-on-surface tabular-nums">
            <Money value={summary.pending} />
          </span>
        </div>
      </div>
      {carriers.length ? (
        <ul className="flex flex-col gap-2 border-t border-black/[0.06] pt-2">
          {carriers.map((entry) => (
            <li key={entry.carrier} className="flex items-center justify-between text-[12px]">
              <span className="inline-flex min-w-0 items-center gap-2">
                <CarrierTile carrier={entry.carrier} size="xs" alt="" />
                <span className="truncate font-medium text-on-surface">{entry.carrier}</span>
              </span>
              <span className="shrink-0 font-mono font-bold text-on-surface tabular-nums">
                <Money value={entry.amount} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-black/[0.06] pt-2 text-[12px] text-on-surface-variant">
          {copy.noPendingCod}
        </p>
      )}
    </article>
  );
}
