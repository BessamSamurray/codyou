import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

export function LandingFeatures() {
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
    t31,
    t32,
    t33,
    t34,
    t35,
    t36,
    t37,
    t38,
    t39,
    t40,
    t41,
    t42,
    t43,
  } = LANDING_COPY[lang].features;
  return (
    <section id="features" className="bg-surface-container-low py-16 sm:py-20 px-4 sm:px-6">
      <div className="max-w-[1024px] mx-auto flex flex-col gap-10 sm:gap-12">
        <div className="text-center flex flex-col items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 px-3.5 py-1 text-[12px] font-semibold text-[#047857]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#047857]"></span>
            <span>{t1}</span>
          </span>
          <h2 className="font-display text-[26px] sm:text-[38px] font-bold tracking-tight text-on-surface">
            {t2}
          </h2>
          <p className="text-[15px] sm:text-[16px] text-on-surface-variant max-w-xl leading-relaxed">
            {t3}
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <article className="bento-card md:col-span-2 rounded-3xl bg-linear-to-br from-white via-white to-[#ECFDF5]/80 border border-outline-variant/60 p-5 sm:p-7 flex flex-col justify-between gap-6 shadow-xs relative overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
              <div className="flex flex-col gap-2.5 max-w-md">
                <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 flex items-center justify-center text-[#047857]">
                  <span className="material-symbols-outlined text-[24px]">receipt_long</span>
                </div>
                <h3 className="font-headline text-[20px] font-bold text-on-surface">{t4}</h3>
                <p className="text-[14px] text-on-surface-variant leading-relaxed">{t5}</p>
              </div>
              <span className="anim-store-float shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#064E3B] text-white px-3 py-1.5 text-[11px] font-bold shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-[#6EE7B7]"></span>
                <span>{t6}</span>
              </span>
            </div>
            <div className="rounded-2xl bg-[#F5F5F7]/90 border border-outline-variant/50 p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 bg-white rounded-xl px-3 py-2 border border-outline-variant/40 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-[#10B981]"></span>
                <span className="text-[11px] font-bold text-on-surface">{t7}</span>
              </div>
              <div className="hidden sm:block flex-1 min-w-4 h-1 rounded-full bg-[#D2D2D7]/70 relative overflow-hidden">
                <div className="anim-sweep absolute inset-y-0 w-1/2 rounded-full bg-[#047857]"></div>
              </div>
              <div className="flex items-center gap-2 bg-white rounded-xl px-3 py-2 border border-outline-variant/40 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-[#047857]"></span>
                <span className="text-[11px] font-bold text-on-surface">{t8}</span>
              </div>
              <div className="hidden sm:block flex-1 min-w-4 h-1 rounded-full bg-[#D2D2D7]/70 relative overflow-hidden">
                <div className="anim-sweep absolute inset-y-0 w-1/2 rounded-full bg-[#10B981]"></div>
              </div>
              <div className="flex items-center gap-2 bg-white rounded-xl px-3 py-2 border border-outline-variant/40 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-[#065F46]"></span>
                <span className="text-[11px] font-bold text-on-surface">{t9}</span>
              </div>
              <div className="hidden sm:block flex-1 min-w-4 h-1 rounded-full bg-[#D2D2D7]/70 relative overflow-hidden">
                <div className="anim-sweep absolute inset-y-0 w-1/2 rounded-full bg-[#047857]"></div>
              </div>
              <div className="flex items-center gap-1.5 bg-[#047857] text-white rounded-xl px-3 py-2 shadow-xs">
                <span className="material-symbols-outlined text-[14px]">check_circle</span>
                <span className="text-[11px] font-bold">{t10}</span>
              </div>
            </div>
          </article>
          <article className="bento-card md:col-span-1 rounded-3xl bg-[#064E3B] text-white p-5 sm:p-7 flex flex-col justify-between gap-6 shadow-sm relative overflow-hidden">
            <div
              className="pointer-events-none absolute -top-12 -left-12 w-36 h-36 rounded-full bg-[#10B981]/25 blur-2xl"
              aria-hidden="true"
            ></div>
            <div className="flex flex-col gap-2.5 relative z-10">
              <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-[#6EE7B7]">
                <span className="material-symbols-outlined text-[24px]">support_agent</span>
              </div>
              <h3 className="font-headline text-[20px] font-bold text-white">{t11}</h3>
              <p className="text-[14px] text-[#D1FAE5] leading-relaxed">{t12}</p>
            </div>
            <div className="rounded-2xl bg-[#043927]/90 border border-white/15 p-3.5 flex items-center justify-between relative z-10">
              <div className="flex flex-col">
                <span className="text-[10px] text-[#D1FAE5]">{t13}</span>
                <span className="font-display text-[22px] font-bold text-[#6EE7B7] tabular-nums">
                  92.4%
                </span>
              </div>
              <div className="flex items-end gap-1 h-7" dir="ltr" aria-hidden="true">
                <span className="anim-wave-1 w-1.5 h-5 rounded-full bg-[#34D399]"></span>
                <span className="anim-wave-2 w-1.5 h-7 rounded-full bg-[#6EE7B7]"></span>
                <span className="anim-wave-3 w-1.5 h-4 rounded-full bg-[#34D399]"></span>
                <span className="anim-wave-4 w-1.5 h-6 rounded-full bg-[#6EE7B7]"></span>
              </div>
            </div>
          </article>
          <article className="bento-card rounded-3xl bg-surface border border-outline-variant/60 p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xs">
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 flex items-center justify-center text-[#047857]">
                  <span className="material-symbols-outlined text-[24px]">verified_user</span>
                </div>
                <span className="rounded-full bg-[#ECFDF5] text-[#047857] px-2.5 py-1 text-[10px] font-bold border border-[#10B981]/30">
                  {t14}
                </span>
              </div>
              <h3 className="font-headline text-[18px] font-bold text-on-surface">{t15}</h3>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">{t16}</p>
            </div>
            <div className="rounded-xl bg-[#F5F5F7] px-3 py-2 flex items-center justify-between text-[11px]">
              <span className="text-on-surface-variant font-medium">{t17}</span>
              <span className="font-bold text-[#047857] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                {t18}
              </span>
            </div>
          </article>
          <article
            role="button"
            tabIndex={0}
            data-open-carriers
            className="bento-card cursor-pointer rounded-3xl bg-surface border border-outline-variant/60 hover:border-[#047857]/50 p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xs group"
          >
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 flex items-center justify-center text-[#047857]">
                  <span className="material-symbols-outlined text-[24px]">local_shipping</span>
                </div>
                <span className="rounded-full bg-[#064E3B] text-white px-2.5 py-1 text-[10px] font-bold">
                  {t19}
                </span>
              </div>
              <h3 className="font-headline text-[18px] font-bold text-on-surface">{t20}</h3>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">{t21}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F5F5F7] group-hover:bg-[#ECFDF5] transition-colors px-3 py-2">
              <div className="flex items-center -space-x-2 space-x-reverse">
                <img
                  src="/images/landing/carrier-yalidine.webp"
                  loading="lazy"
                  decoding="async"
                  alt="Yalidine"
                  width={24}
                  height={24}
                  className="w-6 h-6 rounded-full object-cover ring-2 ring-white"
                />
                <img
                  src="/images/landing/carrier-zr-express.webp"
                  loading="lazy"
                  decoding="async"
                  alt="ZR Express"
                  width={24}
                  height={24}
                  className="w-6 h-6 rounded-full object-cover ring-2 ring-white"
                />
                <img
                  src="/images/landing/carrier-maystro.webp"
                  loading="lazy"
                  decoding="async"
                  alt="Maystro"
                  width={24}
                  height={24}
                  className="w-6 h-6 rounded-full object-cover ring-2 ring-white"
                />
                <img
                  src="/images/landing/carrier-noest.webp"
                  loading="lazy"
                  decoding="async"
                  alt="Noest"
                  width={24}
                  height={24}
                  className="w-6 h-6 rounded-full object-cover ring-2 ring-white"
                />
              </div>
              <span className="text-[11px] font-bold text-[#047857] inline-flex items-center gap-1">
                <span>{t22}</span>
                <span className="material-symbols-outlined text-[14px] dir-flip">chevron_left</span>
              </span>
            </div>
          </article>
          <article className="bento-card rounded-3xl bg-surface border border-outline-variant/60 p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xs">
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 flex items-center justify-center text-[#047857]">
                  <span className="material-symbols-outlined text-[24px]">inventory_2</span>
                </div>
                <span className="rounded-full bg-[#ECFDF5] text-[#047857] px-2.5 py-1 text-[10px] font-bold border border-[#10B981]/30">
                  {t23}
                </span>
              </div>
              <h3 className="font-headline text-[18px] font-bold text-on-surface">{t24}</h3>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">{t25}</p>
            </div>
            <div className="flex flex-col gap-1.5 rounded-xl bg-[#F5F5F7] px-3 py-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-on-surface-variant font-medium">{t26}</span>
                <span className="font-mono font-bold text-[#047857]">84%</span>
              </div>
              <div className="relative h-1.5 rounded-full bg-[#D2D2D7]/70 overflow-hidden">
                <div className="h-full w-[84%] rounded-full bg-[#047857]"></div>
                <div className="anim-sweep absolute inset-y-0 w-1/3 rounded-full bg-linear-to-r from-transparent via-[#6EE7B7] to-transparent"></div>
              </div>
            </div>
          </article>
          <article className="bento-card md:col-span-1 rounded-3xl bg-surface border border-outline-variant/60 p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xs">
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 flex items-center justify-center text-[#047857]">
                  <span className="material-symbols-outlined text-[24px]">bar_chart</span>
                </div>
                <span className="rounded-full bg-[#ECFDF5] text-[#047857] px-2.5 py-1 text-[10px] font-bold border border-[#10B981]/30">
                  {t27}
                </span>
              </div>
              <h3 className="font-headline text-[18px] font-bold text-on-surface">{t28}</h3>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">{t29}</p>
            </div>
            <div
              className="rounded-xl bg-[#F5F5F7] px-3 py-2 flex items-end justify-between h-12"
              dir="ltr"
              aria-hidden="true"
            >
              <span className="anim-bar-1 w-2.5 h-4 rounded-t bg-[#A7F3D0]"></span>
              <span className="anim-bar-2 w-2.5 h-6 rounded-t bg-[#6EE7B7]"></span>
              <span className="anim-bar-3 w-2.5 h-5 rounded-t bg-[#34D399]"></span>
              <span className="anim-bar-4 w-2.5 h-7 rounded-t bg-[#10B981]"></span>
              <span className="anim-bar-5 w-2.5 h-9 rounded-t bg-[#047857]"></span>
            </div>
          </article>
          <article
            role="button"
            tabIndex={0}
            data-open-integrations
            className="bento-card cursor-pointer md:col-span-2 rounded-3xl bg-linear-to-br from-[#F0FDF4] via-white to-white border border-[#10B981]/25 hover:border-[#047857]/50 p-5 sm:p-7 flex flex-col justify-between gap-6 shadow-xs group"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
              <div className="flex flex-col gap-2.5 max-w-md">
                <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 flex items-center justify-center text-[#047857]">
                  <span className="material-symbols-outlined text-[24px]">hub</span>
                </div>
                <h3 className="font-headline text-[20px] font-bold text-on-surface">{t30}</h3>
                <p className="text-[14px] text-on-surface-variant leading-relaxed">{t31}</p>
              </div>
              <span className="anim-order-toast shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#047857] text-white px-3.5 py-1.5 text-[11px] font-bold">
                <span>{t32}</span>
                <span className="material-symbols-outlined text-[14px] dir-flip">chevron_left</span>
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" dir="ltr">
              <div className="anim-store-float rounded-2xl bg-white border border-outline-variant/60 px-3 py-2.5 flex items-center justify-center gap-2 shadow-2xs">
                <img
                  src="/images/landing/shopify.svg"
                  alt="Shopify"
                  width={16}
                  height={16}
                  loading="lazy"
                  decoding="async"
                  className="w-4 h-4 shrink-0 object-contain"
                />
                <span className="text-[12px] font-bold text-on-surface">Shopify</span>
              </div>
              <div className="anim-store-float-alt rounded-2xl bg-white border border-outline-variant/60 px-3 py-2.5 flex items-center justify-center gap-2 shadow-2xs">
                <img
                  src="/images/landing/youcan.svg"
                  alt="YouCan"
                  width={16}
                  height={16}
                  loading="lazy"
                  decoding="async"
                  className="w-4 h-4 shrink-0 rounded-[4px] object-contain"
                />
                <span className="text-[12px] font-bold text-on-surface">YouCan</span>
              </div>
              <div className="anim-store-float rounded-2xl bg-white border border-outline-variant/60 px-3 py-2.5 flex items-center justify-center gap-2 shadow-2xs">
                <img
                  src="/images/landing/woocommerce.svg"
                  alt="WooCommerce"
                  width={20}
                  height={16}
                  loading="lazy"
                  decoding="async"
                  className="w-5 h-4 shrink-0 object-contain"
                />
                <span className="text-[12px] font-bold text-on-surface">WooCommerce</span>
              </div>
              <div className="anim-store-float-alt rounded-2xl bg-white border border-outline-variant/60 px-3 py-2.5 flex items-center justify-center gap-2 shadow-2xs">
                <img
                  src="/images/landing/google-sheets.svg"
                  alt="Google Sheets"
                  width={16}
                  height={16}
                  loading="lazy"
                  decoding="async"
                  className="w-4 h-4 shrink-0 object-contain"
                />
                <span className="text-[12px] font-bold text-on-surface">Google Sheets</span>
              </div>
            </div>
          </article>
          <article className="bento-card md:col-span-2 rounded-3xl bg-surface border border-outline-variant/60 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 sm:gap-6 shadow-xs">
            <div className="flex flex-col gap-2.5 max-w-sm">
              <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 flex items-center justify-center text-[#047857]">
                <span className="material-symbols-outlined text-[24px]">chat</span>
              </div>
              <h3 className="font-headline text-[20px] font-bold text-on-surface">{t33}</h3>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">{t34}</p>
            </div>
            <div className="anim-store-float w-full sm:flex-1 sm:max-w-[270px] rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 p-3.5 flex flex-col gap-2 shadow-xs">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#047857]">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  <span>{t35}</span>
                </span>
                <span className="font-mono">{t36}</span>
              </div>
              <p className="text-[11px] text-[#064E3B] leading-relaxed font-medium">{t37}</p>
              <div className="flex items-center justify-end gap-1 text-[10px] text-[#047857] font-semibold">
                <span>{t38}</span>
                <span className="material-symbols-outlined text-[13px]">done_all</span>
              </div>
            </div>
          </article>
          <article className="bento-card md:col-span-1 rounded-3xl bg-surface border border-outline-variant/60 p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xs">
            <div className="flex flex-col gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 flex items-center justify-center text-[#047857]">
                <span className="material-symbols-outlined text-[24px]">group</span>
              </div>
              <h3 className="font-headline text-[18px] font-bold text-on-surface">{t39}</h3>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">{t40}</p>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="rounded-full bg-[#ECFDF5] text-[#047857] px-2.5 py-1 text-[10px] font-bold border border-[#10B981]/30">
                {t41}
              </span>
              <span className="rounded-full bg-[#F5F5F7] text-on-surface px-2.5 py-1 text-[10px] font-semibold">
                {t42}
              </span>
              <span className="rounded-full bg-[#F5F5F7] text-on-surface px-2.5 py-1 text-[10px] font-semibold">
                {t43}
              </span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
