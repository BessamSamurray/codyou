import { Link } from "@tanstack/react-router";
import { BrandMark } from "@/components/brand-logo";
import type { MorningCopy } from "@/lib/dashboard-morning";
import syncMeta from "@/assets/sync-meta.svg";
import syncSheets from "@/assets/sync-sheets.svg";

function signedPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe > 0 ? "+" : ""}${safe.toFixed(1)}%`;
}

/**
 * Deep-emerald auto-sync hero from the Stitch dashboard redesign: Meta CAPI
 * and Google Sheets sync pitch with a live confirmation-rate card.
 */
export function SyncHeroBanner({
  copy,
  confirmRate,
  confirmDelta,
  pendingCount,
  hasOrders,
  lang,
}: {
  copy: MorningCopy;
  confirmRate: number;
  confirmDelta: number;
  pendingCount: number;
  hasOrders: boolean;
  lang: string;
}) {
  const rate = hasOrders ? confirmRate : 0;
  const rateText = `${rate.toFixed(1)}%`;

  return (
    <section
      aria-label={copy.syncTitle}
      className="relative overflow-hidden rounded-3xl bg-[#064E3B] p-7 text-white shadow-md"
    >
      <div
        className={`pointer-events-none absolute -top-24 ${
          lang === "ar" ? "-left-24" : "-right-24"
        } h-80 w-80 rounded-full bg-[#10B981]/20 blur-3xl`}
      />
      <div
        className={`pointer-events-none absolute -bottom-24 ${
          lang === "ar" ? "right-1/3" : "left-1/3"
        } h-72 w-72 rounded-full bg-[#6EE7B7]/10 blur-3xl`}
      />

      <div className="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-3.5 lg:col-span-5">
          <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-white/15 bg-white/15 px-3 py-1 text-[11px] font-semibold text-[#D1FAE5] backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#6EE7B7]" aria-hidden="true" />
            {copy.syncEyebrow}
          </span>
          <h2 className="font-display text-[26px] leading-[1.2] font-bold tracking-tight text-white">
            {copy.syncTitle}
          </h2>
          <p className="max-w-md text-[13px] leading-relaxed text-[#D1FAE5]/90">
            {copy.syncDesc.replace("{rate}", rateText)}
          </p>
          <div className="pt-1">
            <Link
              to="/integrations"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[12px] font-bold text-[#064E3B] shadow-sm transition-colors hover:bg-[#ECFDF5]"
            >
              <span>{copy.manageAutoSync}</span>
              <span
                className="material-symbols-outlined text-[16px] rtl:rotate-180"
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </Link>
          </div>
        </div>

        <div className="flex items-center justify-center lg:col-span-4">
          <div
            dir="ltr"
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md"
          >
            <div className="flex flex-col items-center gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-sm">
                <img src={syncMeta} alt={copy.syncMetaLabel} className="h-6 w-6 object-contain" />
              </div>
              <span className="text-[10px] font-semibold text-[#D1FAE5]">{copy.syncMetaLabel}</span>
            </div>
            <div className="flex flex-1 items-center justify-center gap-1.5" aria-hidden="true">
              <span className="h-[2px] flex-1 bg-gradient-to-r from-[#6EE7B7]/30 to-[#6EE7B7]" />
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-md">
                <BrandMark size={28} />
              </div>
              <span className="h-[2px] flex-1 bg-gradient-to-l from-[#6EE7B7]/30 to-[#6EE7B7]" />
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-sm">
                <img
                  src={syncSheets}
                  alt={copy.syncSheetsLabel}
                  className="h-6 w-6 object-contain"
                />
              </div>
              <span className="text-[10px] font-semibold text-[#D1FAE5]">
                {copy.syncSheetsLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3">
          <div className="flex flex-col gap-2 rounded-2xl border border-white/15 bg-[#043927]/75 p-4 backdrop-blur-md">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#ECFDF5]">{copy.confirmRate}</span>
              <span
                dir="ltr"
                className="rounded-full border border-white/15 bg-[#064E3B] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#ECFDF5] tabular-nums"
              >
                {signedPercent(confirmDelta)}
              </span>
            </div>
            <span className="font-display text-[28px] leading-none font-bold text-white tabular-nums">
              {rateText}
            </span>
            <span className="text-[11px] text-[#ECFDF5]">
              {copy.ordersAwaitingCall.replace("{count}", String(pendingCount))}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
