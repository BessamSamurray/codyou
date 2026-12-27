import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

export function LandingWorkflow() {
  const { lang, dir } = useLanguage();
  const { t1, t2, t3, t4, t5, t6, t7, t8, t9 } = LANDING_COPY[lang].workflow;
  return (
    <section id="workflow" className="bg-surface py-16 px-4 sm:px-6">
      <div className="max-w-[1024px] mx-auto flex flex-col gap-10">
        <div className="text-center flex flex-col items-center gap-2">
          <span className="text-[13px] font-semibold text-primary">{t1}</span>
          <h2 className="font-display text-[26px] sm:text-[36px] font-bold tracking-tight text-on-surface">
            {t2}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <article className="rounded-3xl bg-surface-container-low p-5 sm:p-6 flex flex-col gap-5">
            <div
              className="rounded-2xl overflow-hidden bg-linear-to-br from-[#ECFDF5] via-white to-[#F5F5F7] border border-outline-variant/50 h-44 relative flex items-center justify-center p-4"
              dir="ltr"
            >
              <svg
                viewBox="0 0 280 150"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <path
                  d="M 54 42 Q 98 42 140 75"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="1.75"
                  strokeDasharray="4 4"
                  className="anim-flow-dash"
                ></path>
                <path
                  d="M 226 42 Q 182 42 140 75"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="1.75"
                  strokeDasharray="4 4"
                  className="anim-flow-dash"
                ></path>
                <path
                  d="M 54 110 Q 98 110 140 75"
                  fill="none"
                  stroke="#047857"
                  strokeWidth="1.75"
                  strokeDasharray="4 4"
                  className="anim-flow-dash"
                ></path>
                <path
                  d="M 226 110 Q 182 110 140 75"
                  fill="none"
                  stroke="#047857"
                  strokeWidth="1.75"
                  strokeDasharray="4 4"
                  className="anim-flow-dash"
                ></path>
              </svg>
              <div className="anim-store-float absolute top-2.5 left-3 rounded-xl bg-white border border-outline-variant/70 shadow-xs px-2 py-1 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#10B981]"></span>
                <span className="text-[10px] font-bold text-on-surface">Shopify</span>
              </div>
              <div className="anim-store-float-alt absolute top-2.5 right-3 rounded-xl bg-white border border-outline-variant/70 shadow-xs px-2 py-1 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#047857]"></span>
                <span className="text-[10px] font-bold text-on-surface">YouCan</span>
              </div>
              <div className="anim-store-float-alt absolute bottom-2.5 left-3 rounded-xl bg-white border border-outline-variant/70 shadow-xs px-2 py-1 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#065F46]"></span>
                <span className="text-[10px] font-bold text-on-surface">WooCommerce</span>
              </div>
              <div className="anim-store-float absolute bottom-2.5 right-3 rounded-xl bg-white border border-outline-variant/70 shadow-xs px-2 py-1 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#10B981]"></span>
                <span className="text-[10px] font-bold text-on-surface">Sheets</span>
              </div>
              <div className="relative z-10 flex flex-col items-center gap-1.5 -mt-1">
                <div className="relative flex items-center justify-center">
                  <span className="anim-hub-pulse absolute w-14 h-14 rounded-2xl bg-[#10B981]/35"></span>
                  <div className="relative w-11 h-11 rounded-2xl bg-[#064E3B] border border-white/25 shadow-md flex items-center justify-center">
                    <img
                      src="/images/landing/logo.svg"
                      alt="COD YOU"
                      width={24}
                      height={24}
                      loading="lazy"
                      decoding="async"
                      className="w-6 h-6 object-contain"
                    />
                  </div>
                </div>
                <div
                  className="anim-order-toast rounded-full bg-[#047857] text-white px-2.5 py-0.5 text-[10px] font-semibold flex items-center gap-1"
                  dir={dir}
                >
                  <span className="material-symbols-outlined text-[12px]">sync</span>
                  <span>{t3}</span>
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[12px] font-semibold text-primary">01</span>
              <h3 className="font-headline text-[19px] font-bold text-on-surface">{t4}</h3>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">{t5}</p>
            </div>
          </article>
          <article className="rounded-3xl bg-surface-container-low p-5 sm:p-6 flex flex-col gap-5">
            <div className="rounded-2xl overflow-hidden bg-surface h-44">
              <img
                src="/images/landing/workflow-step-2.webp"
                alt={t6}
                width={640}
                height={478}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[12px] font-semibold text-primary">02</span>
              <h3 className="font-headline text-[19px] font-bold text-on-surface">{t6}</h3>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">{t7}</p>
            </div>
          </article>
          <article className="rounded-3xl bg-surface-container-low p-5 sm:p-6 flex flex-col gap-5">
            <div className="rounded-2xl overflow-hidden bg-surface h-44">
              <img
                src="/images/landing/workflow-step-3.webp"
                alt={t8}
                width={640}
                height={478}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[12px] font-semibold text-primary">03</span>
              <h3 className="font-headline text-[19px] font-bold text-on-surface">{t8}</h3>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">{t9}</p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
