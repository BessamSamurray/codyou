import { useLanguage } from "@/hooks/use-language";
import { WhatsAppLogo } from "@/components/whatsapp-logo";
import { CARRIERS, type OrderStatus } from "@/lib/coddz";

export function BulkActionsBar({
  selectedCount,
  bulkStatus,
  onBulkStatusChange,
  onBulkUpdate,
  bulkUpdatePending,
  canBulkConfirm,
  bulkCarrierChoice,
  onBulkCarrierChange,
  onApplyBulkCarrier,
  bulkCarrierPending,
  onBulkExport,
  canBulkWhatsApp,
  onBulkWhatsApp,
  onClearSelection,
}: {
  selectedCount: number;
  bulkStatus: OrderStatus;
  onBulkStatusChange: (status: OrderStatus) => void;
  onBulkUpdate: () => void;
  bulkUpdatePending: boolean;
  canBulkConfirm: boolean;
  bulkCarrierChoice: string;
  onBulkCarrierChange: (value: string) => void;
  onApplyBulkCarrier: () => void;
  bulkCarrierPending: boolean;
  onBulkExport: () => void;
  canBulkWhatsApp: boolean;
  onBulkWhatsApp: () => void;
  onClearSelection: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent bg-accent-container px-4 py-3">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:gap-3">
        <span className="font-body text-body-md text-on-accent-container">
          {selectedCount} {t.orders.selected}
        </span>
        <select
          value={bulkStatus}
          onChange={(e) => onBulkStatusChange(e.target.value as OrderStatus)}
          aria-label={t.orders.statusCol}
          className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body text-label-md text-on-surface focus:border-primary focus:outline-none"
        >
          <option value="confirmed">{t.status.confirmed}</option>
          <option value="shipped">{t.status.shipped}</option>
        </select>
        <button
          type="button"
          onClick={() => onBulkUpdate()}
          disabled={bulkUpdatePending || !canBulkConfirm}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[16px]">check_circle</span>
          {t.orders.confirmAndSend}
        </button>
        <select
          value={bulkCarrierChoice}
          onChange={(e) => onBulkCarrierChange(e.target.value)}
          aria-label={t.orders.bulkSetCarrier}
          className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body text-label-md text-on-surface focus:border-primary focus:outline-none"
        >
          <option value="">{t.orders.allCarriers}</option>
          {CARRIERS.map((carrier) => (
            <option key={carrier} value={carrier}>
              {carrier}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={onApplyBulkCarrier}
          disabled={bulkCarrierPending || !bulkCarrierChoice}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[16px]">local_shipping</span>
          {t.orders.bulkSetCarrier}
        </button>
        <button
          type="button"
          onClick={onBulkExport}
          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
        >
          <span className="material-symbols-outlined text-[16px]">download</span>
          {t.orders.exportSelected}
        </button>
        <button
          type="button"
          onClick={() => onBulkWhatsApp()}
          disabled={!canBulkWhatsApp}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
        >
          <WhatsAppLogo className="h-[16px] w-[16px]" ariaLabel="WhatsApp" />
          {t.orders.bulkWhatsApp}
        </button>
      </div>
      <button
        type="button"
        onClick={() => onClearSelection()}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-on-accent-container hover:bg-surface-container-low hover:text-on-surface"
        aria-label="Clear selection"
      >
        <span className="material-symbols-outlined text-[20px]">close</span>
      </button>
    </div>
  );
}
