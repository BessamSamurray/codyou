import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";
import { Link } from "@tanstack/react-router";

export function LandingPricing() {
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
  } = LANDING_COPY[lang].pricing;
  return (
    <section id="pricing" className="bg-surface py-16 px-4 sm:px-6">
      <div className="max-w-[1024px] mx-auto flex flex-col gap-10">
        <div className="text-center flex flex-col items-center gap-2">
          <span className="text-[13px] font-semibold text-primary">{t1}</span>
          <h2 className="font-display text-[26px] sm:text-[36px] font-bold tracking-tight text-on-surface">
            {t2}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          <article className="rounded-3xl bg-surface-container-low p-5 sm:p-7 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-[20px] font-bold text-on-surface">Starter</h3>
                <span className="text-[12px] text-on-surface-variant font-medium">{t3}</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-[32px] font-bold text-on-surface tabular-nums">
                  {t4}
                </span>
                <span className="text-[14px] text-on-surface-variant">{t5}</span>
              </div>
              <ul className="flex flex-col gap-2.5 pt-4 border-t border-outline-variant/60 text-[14px] text-on-surface-variant">
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[17px] text-primary">
                    check_circle
                  </span>
                  <span>{t6}</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[17px] text-primary">
                    check_circle
                  </span>
                  <span>{t7}</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[17px] text-primary">
                    check_circle
                  </span>
                  <span>{t8}</span>
                </li>
              </ul>
            </div>
            <Link
              to="/signup"
              className="w-full rounded-full bg-surface border border-outline-variant text-on-surface py-2.5 text-center text-[14px] font-semibold hover:bg-surface-container transition-colors"
            >
              {t9}
            </Link>
          </article>
          <article className="rounded-3xl bg-[#064E3B] text-white p-5 sm:p-7 flex flex-col justify-between gap-6 shadow-lg">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-[20px] font-bold text-white">Pro</h3>
                <span className="rounded-full bg-white/15 text-[#D1FAE5] px-3 py-0.5 text-[11px] font-semibold">
                  {t10}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-[32px] font-bold text-white tabular-nums">
                  {t11}
                </span>
                <span className="text-[14px] text-[#D1FAE5]">{t5}</span>
              </div>
              <ul className="flex flex-col gap-2.5 pt-4 border-t border-white/20 text-[14px] text-[#ECFDF5]">
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[17px] text-[#6EE7B7]">
                    check_circle
                  </span>
                  <span>{t12}</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[17px] text-[#6EE7B7]">
                    check_circle
                  </span>
                  <span>{t13}</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[17px] text-[#6EE7B7]">
                    check_circle
                  </span>
                  <span>{t14}</span>
                </li>
              </ul>
            </div>
            <Link
              to="/signup"
              className="w-full rounded-full bg-white text-[#064E3B] py-2.5 text-center text-[14px] font-bold hover:bg-[#D1FAE5] transition-colors"
            >
              {t15}
            </Link>
          </article>
          <article className="rounded-3xl bg-surface-container-low p-5 sm:p-7 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-[20px] font-bold text-on-surface">Business</h3>
                <span className="text-[12px] text-on-surface-variant font-medium">{t16}</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-[32px] font-bold text-on-surface tabular-nums">
                  {t17}
                </span>
                <span className="text-[14px] text-on-surface-variant">{t5}</span>
              </div>
              <ul className="flex flex-col gap-2.5 pt-4 border-t border-outline-variant/60 text-[14px] text-on-surface-variant">
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[17px] text-primary">
                    check_circle
                  </span>
                  <span>{t18}</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[17px] text-primary">
                    check_circle
                  </span>
                  <span>{t19}</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[17px] text-primary">
                    check_circle
                  </span>
                  <span>{t20}</span>
                </li>
              </ul>
            </div>
            <Link
              to="/signup"
              className="w-full rounded-full bg-surface border border-outline-variant text-on-surface py-2.5 text-center text-[14px] font-semibold hover:bg-surface-container transition-colors"
            >
              {t21}
            </Link>
          </article>
        </div>
      </div>
    </section>
  );
}
