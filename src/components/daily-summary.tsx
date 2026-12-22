import { useMemo } from "react";
import { toast } from "sonner";
import { formatDA, formatDate, type Lang } from "@/lib/coddz";
import type { TranslationBundle } from "@/lib/i18n";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { WhatsAppLogo } from "@/components/whatsapp-logo";
import {
  buildDailySummaryText,
  buildDailySummaryWhatsAppLink,
  dailySummaryMetrics,
} from "@/lib/daily-summary";

type DailySummaryCopy = TranslationBundle["dashboard"]["dailySummary"];

interface DailySummaryDialogProps {
  open: boolean;
  onClose: () => void;
  storeName: string;
  date: Date;
  lang: Lang;
  stats: unknown;
  loading: boolean;
  copy: DailySummaryCopy;
}

export function DailySummaryDialog({
  open,
  onClose,
  storeName,
  date,
  lang,
  stats,
  loading,
  copy,
}: DailySummaryDialogProps) {
  const metrics = useMemo(() => dailySummaryMetrics(stats), [stats]);
  const text = useMemo(
    () => buildDailySummaryText({ storeName, date, lang, metrics, labels: copy }),
    [storeName, date, lang, metrics, copy],
  );

  const dialogRef = useModalA11y<HTMLDivElement>(open, onClose);

  if (!open) return null;

  const rows: Array<{ key: string; label: string; value: string }> = [
    { key: "orders", label: copy.orders, value: String(metrics.totalOrders) },
    { key: "confirmed", label: copy.confirmed, value: String(metrics.confirmed) },
    { key: "delivered", label: copy.delivered, value: String(metrics.delivered) },
    { key: "returned", label: copy.returned, value: String(metrics.returned) },
    { key: "revenue", label: copy.revenue, value: formatDA(metrics.revenue, lang) },
    { key: "netProfit", label: copy.netProfit, value: formatDA(metrics.netProfit, lang) },
  ];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(copy.copied);
    } catch {
      toast.error(copy.copyFailed);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-summary-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl outline-none"
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <h2 id="daily-summary-title" className="font-headline text-title-lg text-on-surface">
              {copy.title}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">{copy.subtitle}</p>
            <bdi dir="ltr" className="font-body text-label-md text-on-surface-variant">
              {formatDate(date, lang)}
            </bdi>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {loading ? (
          <div className="mt-6 flex items-center gap-2 font-body text-body-md text-on-surface-variant">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-outline-variant border-t-primary" />
            {copy.loading}
          </div>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {rows.map((row) => (
                <div
                  key={row.key}
                  className="flex flex-col gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2.5"
                >
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {row.label}
                  </span>
                  <bdi
                    dir={lang === "ar" ? "rtl" : "ltr"}
                    className="font-headline text-title-md tabular-nums text-on-surface"
                  >
                    {row.value}
                  </bdi>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2.5">
              <span className="font-body text-label-md text-on-surface-variant">
                {copy.confirmRate}
              </span>
              <bdi dir="ltr" className="font-headline text-title-md tabular-nums text-primary">
                {metrics.confirmRate.toFixed(1)}%
              </bdi>
            </div>

            {metrics.totalOrders === 0 && (
              <p className="mt-3 font-body text-body-md text-on-surface-variant">{copy.empty}</p>
            )}

            <div className="mt-4 max-h-48 overflow-y-auto whitespace-pre-line rounded-lg border border-dashed border-outline-variant bg-surface-container-low p-3 font-body text-body-md text-on-surface">
              {text}
            </div>
          </>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-gutter-md border-t border-outline-variant pt-4">
          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant px-4 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">content_copy</span>
            {copy.copy}
          </button>
          <a
            href={buildDailySummaryWhatsAppLink(text)}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={loading}
            onClick={(event) => {
              if (loading) event.preventDefault();
            }}
            className={`inline-flex items-center gap-1.5 rounded-md bg-success-container px-5 py-2.5 font-headline text-label-md text-on-success-container transition-opacity hover:opacity-90 ${
              loading ? "pointer-events-none opacity-60" : ""
            }`}
          >
            <WhatsAppLogo className="h-[18px] w-[18px]" ariaLabel="WhatsApp" />
            {copy.shareWhatsApp}
          </a>
        </div>
      </div>
    </div>
  );
}
