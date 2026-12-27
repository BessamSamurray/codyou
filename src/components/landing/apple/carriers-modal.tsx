import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

interface CarriersModalProps {
  focusCarrier: string;
  onClose: () => void;
}

export function CarriersModal({ focusCarrier, onClose }: CarriersModalProps) {
  const { lang } = useLanguage();
  const {
    t1,
    t2,
    t3,
    t4,
    t5,
    t6,
    t7,
    t8,
    t9,
    t10,
    t11,
    t12,
    t13,
    t14,
    t15,
    t16,
    t17,
    t18,
    t19,
    t20,
    t21,
    t22,
    t23,
    t24,
    t25,
    t26,
    t27,
    t28,
    t29,
    t30,
  } = LANDING_COPY[lang].carriersModal;
  return (
    <div
      id="carriersModal"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="flex fixed inset-0 z-50 items-center justify-center bg-black/50 backdrop-blur-md p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="carriersModalTitle"
    >
      <div
        id="carriersDialog"
        className="w-full max-w-4xl rounded-2xl sm:rounded-3xl bg-[#F5F5F7] border border-white/60 shadow-2xl overflow-hidden flex flex-col min-h-0 max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)]"
      >
        <div className="px-4 sm:px-7 py-3.5 sm:py-5 border-b border-black/[0.07] flex items-center justify-between gap-3 sm:gap-4 bg-white/95 backdrop-blur-xl shrink-0">
          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-linear-to-br from-[#064E3B] to-[#047857] text-[#6EE7B7] flex items-center justify-center shadow-sm shrink-0">
              <span className="material-symbols-outlined text-[22px] sm:text-[24px]">
                local_shipping
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                <h2
                  id="carriersModalTitle"
                  className="font-display text-[18px] sm:text-[21px] font-bold text-on-surface"
                >
                  {t1}
                </h2>
                <span className="rounded-full bg-[#ECFDF5] border border-[#10B981]/35 text-[#047857] px-2.5 sm:px-3 py-0.5 text-[10px] sm:text-[11px] font-bold whitespace-nowrap">
                  {t2}
                </span>
              </div>
              <p className="text-[12px] sm:text-[13px] text-on-surface-variant mt-0.5">{t3}</p>
            </div>
          </div>
          <button
            id="closeCarriersModal"
            type="button"
            onClick={onClose}
            aria-label={t4}
            className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-on-surface flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div className="p-3 sm:p-6 overflow-y-auto min-h-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 auto-rows-max gap-3 sm:gap-3.5 content-start">
          <div
            data-carrier-card="yalidine"
            className={`rounded-2xl ${focusCarrier === "yalidine" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#D72E31]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <img
                  src="/images/landing/carrier-yalidine.webp"
                  alt="Yalidine"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-xl object-cover shadow-xs ring-1 ring-black/5 shrink-0"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  YALIDINE Express
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t6}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t8}</span>
              </div>
            </div>
          </div>
          <div
            data-carrier-card="zrexpress"
            className={`rounded-2xl ${focusCarrier === "zrexpress" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#FFCB05]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <img
                  src="/images/landing/carrier-zr-express.webp"
                  alt="ZR Express"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-xl object-cover shadow-xs ring-1 ring-black/5 shrink-0"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  ZR Express
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t9}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t10}</span>
              </div>
            </div>
          </div>
          <div
            data-carrier-card="dhd"
            className={`rounded-2xl ${focusCarrier === "dhd" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#EC6708]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <img
                  src="/images/landing/carrier-dhd.webp"
                  alt="DHD"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-xl object-cover shadow-xs ring-1 ring-black/5 shrink-0"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  DHD Livraison
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t11}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t12}</span>
              </div>
            </div>
          </div>
          <div
            data-carrier-card="noest"
            className={`rounded-2xl ${focusCarrier === "noest" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#003462]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <img
                  src="/images/landing/carrier-noest.webp"
                  alt="Noest"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-xl object-cover shadow-xs ring-1 ring-black/5 shrink-0"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  NOEST Express
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t13}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">Stop-Desk</span>
              </div>
            </div>
          </div>
          <div
            data-carrier-card="maystro"
            className={`rounded-2xl ${focusCarrier === "maystro" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#0099D5]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <img
                  src="/images/landing/carrier-maystro.webp"
                  alt="Maystro"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-xl object-cover shadow-xs ring-1 ring-black/5 shrink-0"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  Maystro Delivery
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t14}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t15}</span>
              </div>
            </div>
          </div>
          <div
            data-carrier-card="ecotrack"
            className={`rounded-2xl ${focusCarrier === "ecotrack" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#001A5F]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <img
                  src="/images/landing/carrier-ecotrack.webp"
                  alt="Ecotrack"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-xl object-cover shadow-xs ring-1 ring-black/5 shrink-0"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">ECOTRACK</div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t16}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t17}</span>
              </div>
            </div>
          </div>
          <div
            data-carrier-card="guepex"
            className={`rounded-2xl ${focusCarrier === "guepex" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#1B365D]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <img
                  src="/images/landing/carrier-guepex.webp"
                  alt="Guepex"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-xl object-cover shadow-xs ring-1 ring-black/5 shrink-0"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">GuepEX</div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t18}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t19}</span>
              </div>
            </div>
          </div>
          <div
            data-carrier-card="procolis"
            className={`rounded-2xl ${focusCarrier === "procolis" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#10B981]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <img
                  src="/images/landing/carrier-procolis.webp"
                  alt="Procolis"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-xl object-cover shadow-xs ring-1 ring-black/5 shrink-0"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">PROCOLIS</div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t20}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t21}</span>
              </div>
            </div>
          </div>
          <div
            data-carrier-card="zimou"
            className={`rounded-2xl ${focusCarrier === "zimou" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#C81018]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <img
                  src="/images/landing/carrier-zimou.webp"
                  alt="Zimou Express"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-xl object-cover shadow-xs ring-1 ring-black/5 shrink-0"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  Zimou Express
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t22}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t23}</span>
              </div>
            </div>
          </div>
          <div
            data-carrier-card="osen"
            className={`rounded-2xl ${focusCarrier === "osen" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#0A1A8C]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-12 h-12 rounded-xl bg-white p-1.5 shadow-xs ring-1 ring-black/10 shrink-0 flex items-center justify-center">
                  <img
                    src="/images/landing/carrier-osen.webp"
                    alt="OSEN Logistic"
                    width={48}
                    height={48}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  OSEN Logistic
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t24}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t25}</span>
              </div>
            </div>
          </div>
          <div
            data-carrier-card="ecom"
            className={`rounded-2xl ${focusCarrier === "ecom" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#251073]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-12 h-12 rounded-xl bg-white p-1.5 shadow-xs ring-1 ring-black/10 shrink-0 flex items-center justify-center">
                  <img
                    src="/images/landing/carrier-ecom.webp"
                    alt="Ecom Delivery"
                    width={48}
                    height={48}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  Ecom Delivery
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t26}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t27}</span>
              </div>
            </div>
          </div>
          <div
            data-carrier-card="terminal"
            className={`rounded-2xl ${focusCarrier === "terminal" ? "bg-[#ECFDF5] ring-2 ring-[#047857]" : "bg-white"} border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all`}
          >
            <div className="h-1 w-full bg-[#D49B1A]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <img
                  src="/images/landing/carrier-terminal-one.webp"
                  alt="Terminal One Delivery"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-xl object-cover shadow-xs ring-1 ring-black/5 shrink-0"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  Terminal One
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t28}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t5}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="px-4 sm:px-7 py-3.5 sm:py-4 bg-white/95 border-t border-black/[0.07] flex flex-wrap items-center justify-between gap-3 sm:gap-4 shrink-0">
          <span className="text-[11px] sm:text-[12px] text-on-surface-variant">{t29}</span>
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              id="closeCarriersModalFooter"
              type="button"
              onClick={onClose}
              className="rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-on-surface px-4 py-2 text-[12px] font-semibold transition-colors cursor-pointer"
            >
              {t4}
            </button>
            <Link
              to="/signup"
              className="rounded-full bg-[#047857] text-white px-5 py-2 text-[12px] font-bold hover:bg-[#065F46] transition-colors"
            >
              {t30}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
