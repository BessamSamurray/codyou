import type { OrderStatus } from "@/lib/coddz";
import type { MorningCopy } from "@/lib/dashboard-morning";

const FLOW_COLORS: Record<OrderStatus, string> = {
  new: "var(--status-new)",
  confirmed: "var(--status-confirmed)",
  shipped: "var(--status-shipped)",
  delivered: "var(--status-delivered)",
  returned: "var(--status-returned)",
  canceled: "var(--status-canceled)",
};

export function StatusFlowCard({
  counts,
  copy,
}: {
  counts: Record<OrderStatus, number>;
  copy: MorningCopy;
}) {
  const items: Array<{ key: OrderStatus; label: string; count: number }> = [
    { key: "new", label: copy.statusNew, count: counts.new },
    { key: "confirmed", label: copy.statusConfirmed, count: counts.confirmed },
    { key: "shipped", label: copy.statusShipped, count: counts.shipped },
    { key: "delivered", label: copy.statusDelivered, count: counts.delivered },
    { key: "returned", label: copy.statusReturned, count: counts.returned },
    { key: "canceled", label: copy.statusCanceled, count: counts.canceled },
  ];
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <article className="flex h-full flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm p-5">
      <h2 className="font-headline text-title-lg text-on-surface">{copy.orderFlow}</h2>
      <div
        dir="ltr"
        className="flex h-3 w-full overflow-hidden rounded-full bg-surface-container-low"
        aria-label={copy.orderFlow}
      >
        {total > 0 ? (
          items.map((item) =>
            item.count > 0 ? (
              <span
                key={item.key}
                style={{
                  width: `${(item.count / total) * 100}%`,
                  backgroundColor: FLOW_COLORS[item.key],
                }}
                title={`${item.label}: ${item.count}`}
              />
            ) : null,
          )
        ) : (
          <span className="w-full bg-surface-container" />
        )}
      </div>
      <ul className="grid grid-cols-2 gap-gutter-sm">
        {items.map((item) => (
          <li key={item.key} className="flex items-center justify-between gap-gutter-sm">
            <span className="flex min-w-0 items-center gap-gutter-sm">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: FLOW_COLORS[item.key] }}
              />
              <span className="truncate font-body text-label-md text-on-surface-variant">
                {item.label}
              </span>
            </span>
            <span dir="ltr" className="font-headline text-label-md text-on-surface tabular-nums">
              {item.count}
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}
