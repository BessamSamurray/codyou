import { useLanguage } from "@/hooks/use-language";
import { Money } from "@/components/money";
import { WhatsAppLogo } from "@/components/whatsapp-logo";
import { buildWhatsAppLink, formatDA, wilayaLabel } from "@/lib/coddz";
import type { Order } from "@/lib/domain";
import {
  formatOrderAge,
  orderAgeMinutes,
  sourceLabel,
  type MorningCopy,
} from "@/lib/dashboard-morning";
import { renderWhatsAppTemplate, type WhatsAppTemplates } from "@/lib/whatsapp-templates";

export function PendingOrderCard({
  order,
  onSend,
  now,
  storeName,
  whatsappTemplates,
}: {
  order: Order;
  onSend: (order: Order) => void;
  now: Date;
  storeName: string;
  whatsappTemplates: WhatsAppTemplates;
}) {
  const { t, lang } = useLanguage();
  const copy = t.dashboard.morning;
  const age = orderAgeMinutes(order, now);
  const flags = (order.flags ?? {}) as Record<string, unknown>;
  const warnings = [
    flags["duplicate"] === true ? copy.duplicate : null,
    Number(flags["previous_returns"] ?? 0) > 0 ? copy.previousReturns : null,
  ].filter(Boolean) as string[];
  const message = renderWhatsAppTemplate(
    whatsappTemplates.confirmation ?? t.orders.whatsappTemplate,
    {
      name: order.name,
      number: order.number,
      product: order.product,
      amount: formatDA(order.amount, lang),
      wilaya: wilayaLabel(order.wilaya, lang),
      store: storeName ?? "",
    },
  );
  const phone = String(order.phone ?? "").trim();

  return (
    <article className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm p-4">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span dir="ltr" className="font-mono text-mono-md text-on-surface tabular-nums">
            #{order.number || "—"}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 font-body text-label-sm ${
              age > 30
                ? "bg-warning-container text-on-warning-container"
                : "bg-surface-container-low text-on-surface-variant"
            }`}
          >
            {formatOrderAge(age, copy)}
          </span>
          <span className="rounded-full bg-primary-container px-2 py-0.5 font-body text-label-sm text-on-primary-container">
            {sourceLabel(order.source, copy)}
          </span>
          {warnings.map((warning) => (
            <span
              key={warning}
              className="rounded-full bg-error-container px-2 py-0.5 font-body text-label-sm text-on-error-container"
            >
              {warning}
            </span>
          ))}
        </div>
        <span dir="ltr" className="font-body text-label-sm text-on-surface-variant">
          {order.date}
        </span>
      </header>

      <div className="flex items-start justify-between gap-gutter-md">
        <div className="min-w-0" data-clarity-mask="true">
          <h3 className="font-headline text-title-md text-on-surface">{order.name}</h3>
          <bdi dir="ltr" className="font-mono text-mono-md text-on-surface-variant">
            {phone || "—"}
          </bdi>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-gutter-xs">
          <span className="rounded-full bg-surface-container-low px-2.5 py-0.5 font-body text-label-sm text-on-surface-variant">
            {wilayaLabel(order.wilaya, lang)}
          </span>
          <span className="font-headline text-title-md text-primary tabular-nums">
            <Money value={order.amount} />
          </span>
        </div>
      </div>

      {order.product && (
        <p className="truncate font-body text-body-md text-on-surface-variant">{order.product}</p>
      )}

      <footer className="flex flex-wrap items-center gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
        <button
          type="button"
          onClick={() => onSend(order)}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary transition-colors duration-state-change hover:bg-success"
        >
          <span className="material-symbols-outlined text-[16px]">check_circle</span>
          {t.orders.confirmAndSend}
        </button>
        {phone ? (
          <a
            href={`tel:${phone.replace(/[^\d+]/g, "")}`}
            className="inline-flex items-center justify-center gap-1 rounded-md bg-surface-container-low px-3 py-2 font-headline text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-[16px]">call</span>
            {t.orders.call}
          </a>
        ) : (
          <span className="rounded-md bg-surface-container-low px-3 py-2 font-headline text-label-md text-on-surface-variant opacity-60">
            {t.orders.call}
          </span>
        )}
        {phone ? (
          <a
            href={buildWhatsAppLink(phone, message)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1 rounded-md px-3 py-2 font-headline text-label-md text-on-success-container bg-success-container transition-opacity duration-state-change hover:opacity-90"
          >
            <WhatsAppLogo className="h-[16px] w-[16px]" ariaLabel="WhatsApp" />
            {t.orders.whatsapp}
          </a>
        ) : (
          <span className="inline-flex items-center justify-center gap-1 rounded-md px-3 py-2 font-headline text-label-md text-on-surface-variant bg-surface-container-low opacity-60">
            <WhatsAppLogo className="h-[16px] w-[16px]" ariaLabel="WhatsApp" />
            {t.orders.whatsapp}
          </span>
        )}
      </footer>
    </article>
  );
}
