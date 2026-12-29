import type { RefObject } from "react";
import { useLanguage } from "@/hooks/use-language";
import { WhatsAppLogo } from "@/components/whatsapp-logo";
import { buildWhatsAppLink } from "@/lib/coddz";
import type { Order } from "@/lib/domain";

export function BulkWhatsAppDialog({
  orders,
  whatsappMessage,
  dialogRef,
  onClose,
  onSendAll,
}: {
  orders: Order[];
  whatsappMessage: (order: Order) => string;
  dialogRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onSendAll: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-whatsapp-title"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl outline-none"
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="bulk-whatsapp-title" className="font-headline text-title-md text-on-surface">
              {t.orders.bulkWhatsApp} ({orders.length})
            </h2>
            <p className="mt-1 font-body text-body-md text-on-surface-variant">
              {t.orders.bulkWhatsAppHint}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onClose()}
            aria-label={t.common.close}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <ul className="mt-4 flex flex-col gap-gutter-sm">
          {orders.map((o) => (
            <li
              key={o.id}
              className="flex items-center justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface p-3"
            >
              <div className="min-w-0" data-clarity-mask="true">
                <span className="font-headline text-label-md text-on-surface">
                  #{o.number || "-"} · {o.name}
                </span>
                <span
                  className="block font-mono text-mono-md tabular-nums text-on-surface-variant"
                  dir="ltr"
                >
                  {o.phone}
                </span>
              </div>
              <a
                href={buildWhatsAppLink(o.phone, whatsappMessage(o))}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-success-container px-3 py-1.5 font-headline text-label-md text-on-success-container transition-opacity hover:opacity-90"
              >
                <WhatsAppLogo className="h-[16px] w-[16px]" ariaLabel="WhatsApp" />
                {t.orders.whatsapp}
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={onSendAll}
            disabled={orders.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-success-container px-4 py-2 font-headline text-label-md text-on-success-container transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <WhatsAppLogo className="h-[16px] w-[16px]" ariaLabel="WhatsApp" />
            {t.orders.bulkWhatsAppSendAll}
          </button>
        </div>
      </div>
    </div>
  );
}
