import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

export function LandingCarriers() {
  const { lang } = useLanguage();
  const { t1, t2, t3 } = LANDING_COPY[lang].carriers;
  return (
    <section id="carriers" className="bg-[#064E3B] text-white py-16 overflow-hidden">
      <div className="max-w-[1024px] mx-auto px-6 flex flex-col items-center text-center gap-3 mb-10">
        <span className="text-[13px] font-semibold text-[#6EE7B7]">{t1}</span>
        <h2 className="font-display text-[36px] font-bold tracking-tight">{t2}</h2>
        <button
          type="button"
          data-open-carriers
          className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 px-4 py-1.5 text-[12px] font-semibold text-[#D1FAE5] transition-colors cursor-pointer"
        >
          <span>{t3}</span>
          <span className="material-symbols-outlined text-[16px]">open_in_new</span>
        </button>
      </div>
      <div className="carrier-marquee relative overflow-hidden mb-16" dir="ltr">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-linear-to-r from-[#064E3B] to-transparent z-10"></div>
        <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-linear-to-l from-[#064E3B] to-transparent z-10"></div>
        <div className="carrier-marquee-track flex items-center">
          <div className="flex items-center gap-4 pr-4 shrink-0">
            <button
              type="button"
              data-open-carriers
              data-carrier-id="yalidine"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-yalidine.webp"
                loading="lazy"
                decoding="async"
                alt="Yalidine"
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">YALIDINE</span>
            </button>
            <button
              type="button"
              data-open-carriers
              data-carrier-id="zrexpress"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-zr-express.webp"
                loading="lazy"
                decoding="async"
                alt="ZR Express"
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">ZR Express</span>
            </button>
            <button
              type="button"
              data-open-carriers
              data-carrier-id="dhd"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-dhd.webp"
                loading="lazy"
                decoding="async"
                alt="DHD"
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">DHD</span>
            </button>
            <button
              type="button"
              data-open-carriers
              data-carrier-id="noest"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-noest.webp"
                loading="lazy"
                decoding="async"
                alt="Noest"
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">NOEST</span>
            </button>
            <button
              type="button"
              data-open-carriers
              data-carrier-id="maystro"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-maystro.webp"
                loading="lazy"
                decoding="async"
                alt="Maystro"
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">Maystro</span>
            </button>
            <button
              type="button"
              data-open-carriers
              data-carrier-id="ecotrack"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-ecotrack.webp"
                loading="lazy"
                decoding="async"
                alt="Ecotrack"
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">ECOTRACK</span>
            </button>
            <button
              type="button"
              data-open-carriers
              data-carrier-id="guepex"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-guepex.webp"
                loading="lazy"
                decoding="async"
                alt="Guepex"
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">GuepEX</span>
            </button>
            <button
              type="button"
              data-open-carriers
              data-carrier-id="procolis"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-procolis.webp"
                loading="lazy"
                decoding="async"
                alt="Procolis"
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">PROCOLIS</span>
            </button>
            <button
              type="button"
              data-open-carriers
              data-carrier-id="zimou"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-zimou.webp"
                loading="lazy"
                decoding="async"
                alt="Zimou Express"
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">Zimou Express</span>
            </button>
            <button
              type="button"
              data-open-carriers
              data-carrier-id="osen"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-osen.webp"
                loading="lazy"
                decoding="async"
                alt="OSEN Logistic"
                className="w-10 h-10 rounded-lg bg-white p-1 object-contain"
              />
              <span className="font-headline font-bold text-[16px] text-white">OSEN Logistic</span>
            </button>
            <button
              type="button"
              data-open-carriers
              data-carrier-id="ecom"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-ecom.webp"
                loading="lazy"
                decoding="async"
                alt="Ecom Delivery"
                className="w-10 h-10 rounded-lg bg-white p-1 object-contain"
              />
              <span className="font-headline font-bold text-[16px] text-white">Ecom Delivery</span>
            </button>
            <button
              type="button"
              data-open-carriers
              data-carrier-id="terminal"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-terminal-one.webp"
                loading="lazy"
                decoding="async"
                alt="Terminal One"
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">Terminal One</span>
            </button>
          </div>
          <div className="flex items-center gap-4 pr-4 shrink-0" aria-hidden="true">
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="yalidine"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-yalidine.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">YALIDINE</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="zrexpress"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-zr-express.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">ZR Express</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="dhd"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-dhd.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">DHD</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="noest"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-noest.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">NOEST</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="maystro"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-maystro.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">Maystro</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="ecotrack"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-ecotrack.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">ECOTRACK</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="guepex"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-guepex.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">GuepEX</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="procolis"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-procolis.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">PROCOLIS</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="zimou"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-zimou.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">Zimou Express</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="osen"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-osen.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg bg-white p-1 object-contain"
              />
              <span className="font-headline font-bold text-[16px] text-white">OSEN Logistic</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="ecom"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-ecom.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg bg-white p-1 object-contain"
              />
              <span className="font-headline font-bold text-[16px] text-white">Ecom Delivery</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-open-carriers
              data-carrier-id="terminal"
              className="cursor-pointer rounded-2xl bg-[#065F46] hover:bg-[#047857] border border-white/15 hover:border-[#6EE7B7]/60 px-5 py-3 flex items-center gap-3.5 transition-colors"
            >
              <img
                src="/images/landing/carrier-terminal-one.webp"
                loading="lazy"
                decoding="async"
                alt=""
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="font-headline font-bold text-[16px] text-white">Terminal One</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
