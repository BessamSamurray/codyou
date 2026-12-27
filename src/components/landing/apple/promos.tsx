import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";
import { Link } from "@tanstack/react-router";

export function LandingPromos() {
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
  } = LANDING_COPY[lang].promos;
  return (
    <section className="bg-surface py-6 px-4">
      <div className="max-w-[1240px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
        <article className="rounded-3xl bg-surface-container-low pt-8 px-5 pb-6 sm:pt-12 sm:px-8 sm:pb-8 flex flex-col items-center text-center justify-between gap-6 sm:gap-8 overflow-hidden">
          <div className="flex flex-col items-center gap-2 max-w-md">
            <span className="text-[12px] font-semibold text-primary">{t1}</span>
            <h2 className="font-display text-[24px] sm:text-[32px] font-bold tracking-tight text-on-surface leading-tight">
              {t2}
            </h2>
            <p className="text-[15px] text-on-surface-variant leading-relaxed">{t3}</p>
            <Link
              to="/confirmation"
              className="mt-2 inline-flex items-center gap-1 text-[14px] font-semibold text-primary hover:underline"
            >
              <span>{t4}</span>
              <span className="material-symbols-outlined text-[17px] dir-flip">chevron_left</span>
            </Link>
          </div>
          <div className="w-full min-h-[260px] rounded-2xl overflow-hidden shadow-md bg-linear-to-br from-white via-[#ECFDF5]/60 to-white border border-outline-variant/60 p-4 flex flex-col justify-between gap-2 text-end">
            <div className="flex items-center justify-between bg-white rounded-xl border border-outline-variant/50 px-3.5 py-2.5 shadow-xs">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="anim-live-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981]"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#047857]"></span>
                </span>
                <div className="flex flex-col">
                  <span className="text-[12px] font-bold text-on-surface">{t5}</span>
                  <span className="text-[10px] text-[#047857] font-mono">{t6}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 h-5" dir="ltr" aria-hidden="true">
                <span className="anim-wave-1 w-1 h-4 rounded-full bg-[#10B981]"></span>
                <span className="anim-wave-2 w-1 h-5 rounded-full bg-[#047857]"></span>
                <span className="anim-wave-3 w-1 h-3.5 rounded-full bg-[#10B981]"></span>
                <span className="anim-wave-4 w-1 h-5 rounded-full bg-[#047857]"></span>
                <span className="anim-wave-5 w-1 h-4 rounded-full bg-[#10B981]"></span>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <div className="anim-store-float rounded-xl bg-[#ECFDF5] border border-[#10B981]/30 px-3.5 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[17px] text-[#047857]">
                    verified_user
                  </span>
                  <span className="text-[12px] font-bold text-on-surface">{t7}</span>
                </div>
                <span className="rounded-full bg-white text-[#047857] px-2 py-0.5 text-[10px] font-bold border border-[#10B981]/30">
                  {t8}
                </span>
              </div>
              <div className="anim-store-float-alt rounded-xl bg-white border border-outline-variant/50 px-3.5 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[17px] text-on-surface-variant">
                    shield
                  </span>
                  <span className="text-[12px] font-semibold text-on-surface-variant">{t9}</span>
                </div>
                <span className="rounded-full bg-[#F5F5F7] text-on-surface-variant px-2 py-0.5 text-[10px] font-semibold">
                  {t10}
                </span>
              </div>
            </div>
            <div className="anim-order-toast rounded-full bg-[#047857] text-white px-4 py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[12px] font-bold">
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                <span>{t11}</span>
              </span>
              <span className="font-mono text-[11px] text-[#D1FAE5]">{t24}</span>
            </div>
          </div>
        </article>
        <article className="rounded-3xl bg-[#064E3B] text-white pt-8 px-5 pb-6 sm:pt-12 sm:px-8 sm:pb-8 flex flex-col items-center text-center justify-between gap-6 sm:gap-8 overflow-hidden">
          <div className="flex flex-col items-center gap-2 max-w-md">
            <span className="text-[12px] font-semibold text-[#6EE7B7]">{t12}</span>
            <h2 className="font-display text-[24px] sm:text-[32px] font-bold tracking-tight text-white leading-tight">
              {t13}
            </h2>
            <p className="text-[15px] text-[#D1FAE5] leading-relaxed">{t14}</p>
            <Link
              to="/analytics"
              className="mt-2 inline-flex items-center gap-1 text-[14px] font-semibold text-[#6EE7B7] hover:underline"
            >
              <span>{t15}</span>
              <span className="material-symbols-outlined text-[17px] dir-flip">chevron_left</span>
            </Link>
          </div>
          <div className="w-full min-h-[260px] rounded-2xl overflow-hidden shadow-md bg-[#043927] border border-white/15 p-4 flex flex-col justify-between gap-2 text-end">
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[11px] text-[#D1FAE5]">{t16}</span>
                <span className="font-display text-[26px] font-bold text-white tabular-nums">
                  {t17}
                </span>
              </div>
              <span className="anim-store-float rounded-full bg-white/15 border border-white/20 text-[#6EE7B7] px-3 py-1 text-[11px] font-bold">
                {t18}
              </span>
            </div>
            <div className="flex flex-col gap-2.5 my-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#D1FAE5]">{t19}</span>
                <span className="font-mono font-bold text-white">{t20}</span>
              </div>
              <div className="relative h-2 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full w-[92%] rounded-full bg-[#6EE7B7]"></div>
                <div className="anim-sweep absolute inset-y-0 w-1/3 rounded-full bg-linear-to-r from-transparent via-white/70 to-transparent"></div>
              </div>
              <div className="flex items-center justify-between text-[11px] mt-1">
                <span className="text-[#D1FAE5]">{t21}</span>
                <span className="font-mono font-bold text-[#6EE7B7]">{t22}</span>
              </div>
              <div className="relative h-2 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full w-[64%] rounded-full bg-[#10B981]"></div>
                <div className="anim-sweep absolute inset-y-0 w-1/3 rounded-full bg-linear-to-r from-transparent via-[#D1FAE5]/80 to-transparent"></div>
              </div>
            </div>
            <div className="anim-store-float-alt rounded-xl bg-[#065F46] border border-white/15 px-3.5 py-2.5 flex items-center justify-between text-[12px]">
              <span className="flex items-center gap-2 text-[#ECFDF5]">
                <span className="relative flex h-2 w-2">
                  <span className="anim-live-ping absolute inline-flex h-full w-full rounded-full bg-[#6EE7B7]"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#6EE7B7]"></span>
                </span>
                <span>{t23}</span>
              </span>
              <span className="font-mono font-bold text-[#6EE7B7]">{t25}</span>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
