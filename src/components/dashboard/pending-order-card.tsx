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
    <article className="apple-card apple-card-hover flex flex-col gap-3 rounded-2xl p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span dir="ltr" className="font-mono text-[12px] font-bold text-on-surface tabular-nums">
            #{order.number || "—"}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              age > 30
                ? "bg-[#FFF7ED] text-[#C2410C]"
                : "bg-surface-container-low text-on-surface-variant"
            }`}
          >
            {formatOrderAge(age, copy)}
          </span>
          <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#065F46]">
            {sourceLabel(order.source, copy)}
          </span>
          {warnings.map((warning) => (
            <span
              key={warning}
              className="rounded-full bg-error-container px-2 py-0.5 text-[10px] font-semibold text-on-error-container"
            >
              {warning}
            </span>
          ))}
        </div>
        <span dir="ltr" className="font-mono text-[11px] text-on-surface-variant tabular-nums">
          {order.date}
        </span>
      </header>

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0" data-clarity-mask="true">
          <h3 className="font-headline text-[15px] font-bold text-on-surface">{order.name}</h3>
          <bdi dir="ltr" className="font-mono text-[12px] text-on-surface-variant tabular-nums">
            {phone || "—"}
            {order.product ? (
              <>
                {" · "}
                <span className="font-body text-on-surface-variant">{order.product}</span>
              </>
            ) : null}
          </bdi>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="rounded-full bg-surface-container-low px-2.5 py-0.5 text-[11px] font-semibold text-on-surface">
            {wilayaLabel(order.wilaya, lang)}
          </span>
          <span className="font-display text-[16px] font-bold text-on-surface tabular-nums">
            <Money value={order.amount} />
          </span>
        </div>
      </div>

      <footer className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onSend(order)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#064E3B] px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#047857]"
        >
          <span className="material-symbols-outlined text-[15px]">check_circle</span>
          {t.orders.confirmAndSend}
        </button>
        {phone ? (
          <a
            href={`tel:${phone.replace(/[^\d+]/g, "")}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-surface-container-low px-4 py-2 text-[12px] font-semibold text-on-surface transition-colors hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-[15px]">call</span>
            {t.orders.call}
          </a>
        ) : (
          <span className="rounded-full bg-surface-container-low px-4 py-2 text-[12px] font-semibold text-on-surface-variant opacity-60">
            {t.orders.call}
          </span>
        )}
        {phone ? (
          <a
            href={buildWhatsAppLink(phone, message)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-surface-container-low px-4 py-2 text-[12px] font-semibold text-on-surface transition-colors hover:bg-surface-container"
          >
            <WhatsAppLogo className="h-[15px] w-[15px]" ariaLabel="WhatsApp" />
            {t.orders.whatsapp}
          </a>
        ) : (
          <span className="inline-flex items-center justify-center gap-1.5 rounded-full bg-surface-container-low px-4 py-2 text-[12px] font-semibold text-on-surface-variant opacity-60">
            <WhatsAppLogo className="h-[15px] w-[15px]" ariaLabel="WhatsApp" />
            {t.orders.whatsapp}
          </span>
        )}
      </footer>
    </article>
  );
}
