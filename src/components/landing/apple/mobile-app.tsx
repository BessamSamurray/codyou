import { BrandMark } from "@/components/brand-logo";
import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";
import mobileScreen from "@/assets/mobile-app-dashboard.png";

// NOTE: store buttons link to "#" until the App Store / Google Play listings
// exist (current distribution is sideload via Codemagic) — replace hrefs then.
export function LandingMobileApp() {
  const { lang } = useLanguage();
  const c = LANDING_COPY[lang].mobileApp;

  const chips = [
    { icon: "bolt", label: c.chip1 },
    { icon: "notifications_active", label: c.chip2 },
    { icon: "payments", label: c.chip3 },
  ];

  return (
    <section className="relative overflow-hidden bg-[#EDF7EC]">
      <div className="mx-auto grid max-w-[1080px] grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:min-h-[540px] lg:grid-cols-2 lg:py-0">
        {/* Copy column */}
        <div className="relative z-10 flex flex-col gap-5">
          <span className="inline-flex items-center gap-2 self-start rounded-full bg-[#D1FAE5] px-3.5 py-1 text-[12px] font-bold text-[#064E3B]">
            {c.eyebrow}
            <span className="h-2 w-2 rounded-full bg-[#047857]" aria-hidden="true" />
          </span>
          <h2 className="font-display text-[32px] leading-[1.18] font-bold tracking-[-0.025em] text-[#1D1D1F] sm:text-[36px]">
            {c.title}
          </h2>
          <p className="text-base leading-[1.625] text-[#6E6E73]">{c.subtitle}</p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {chips.map((chip) => (
              <span
                key={chip.icon}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#064E3B]/10 bg-white/85 px-3 py-1.5 text-[12px] font-semibold text-[#064E3B]"
              >
                <span
                  className="material-symbols-outlined text-[15px] text-[#047857]"
                  aria-hidden="true"
                >
                  {chip.icon}
                </span>
                {chip.label}
              </span>
            ))}
          </div>

          <div dir="ltr" className="flex flex-wrap items-center gap-3.5 pt-2">
            <a
              href="#"
              aria-label={c.appStoreAria}
              className="inline-flex items-center gap-3 rounded-xl bg-[#1D1D1F] px-5 py-3 text-white shadow-[0_4px_10px_-2px_rgba(0,0,0,0.16)] transition duration-200 hover:-translate-y-0.5 hover:bg-black"
            >
              <svg
                width="24"
                height="24"
                fill="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.96 6.32c.67-.81 1.12-1.94 1-3.07-.96.04-2.12.64-2.81 1.45-.61.71-1.15 1.86-1.01 2.97 1.07.08 2.15-.54 2.82-1.35z" />
              </svg>
              <span className="flex flex-col text-left leading-tight">
                <span className="text-[10px] font-medium tracking-[0.04em] text-white/80">
                  {c.appStoreKicker}
                </span>
                <span className="text-base font-bold tracking-[-0.02em]">{c.appStoreName}</span>
              </span>
            </a>

            <a
              href="#"
              aria-label={c.playAria}
              className="inline-flex items-center gap-3 rounded-xl bg-[#1D1D1F] px-5 py-3 text-white shadow-[0_4px_10px_-2px_rgba(0,0,0,0.16)] transition duration-200 hover:-translate-y-0.5 hover:bg-black"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M3.61 1.814L13.793 12 3.61 22.186a1.83 1.83 0 0 1-.46-1.224V3.038c0-.465.17-.906.46-1.224z"
                />
                <path
                  fill="#34A853"
                  d="M17.272 8.52L13.793 12 3.61 1.814c.385-.343.937-.455 1.454-.21l12.208 6.916z"
                />
                <path
                  fill="#FBBC05"
                  d="M21.028 10.648c.77.436.77 1.568 0 2.004l-3.756 2.128L13.793 12l3.479-3.48 3.756 2.128z"
                />
                <path
                  fill="#EA4335"
                  d="M13.793 12l3.479 3.48-12.208 6.916c-.517.245-1.07.133-1.454-.21L13.793 12z"
                />
              </svg>
              <span className="flex flex-col text-left leading-tight">
                <span className="text-[10px] font-medium tracking-[0.04em] text-white/80 uppercase">
                  {c.playKicker}
                </span>
                <span className="text-base font-bold tracking-[-0.02em]">{c.playName}</span>
              </span>
            </a>
          </div>
        </div>

        {/* Visual column: green card + tilted phone (decorative) */}
        <div aria-hidden="true" dir="ltr" className="relative h-[400px] sm:h-[460px] lg:h-[540px]">
          <div className="absolute right-[-18px] bottom-[-36px] h-[760px] w-[760px] origin-bottom-right scale-[0.42] sm:scale-[0.55] lg:scale-[0.76]">
            <div className="absolute top-[156px] left-[84px] z-[5] flex h-64 w-64 flex-col justify-between overflow-visible bg-[#9CEB83] p-[22px_24px]">
              <BrandMark size={56} />
              <div className="flex flex-col leading-[1.04] tracking-[-0.03em] [font-family:'Plus_Jakarta_Sans',sans-serif]">
                <span className="text-[31px] font-extrabold text-[#466E3B]">{c.confirmLine1}</span>
                <span className="text-[31px] font-extrabold text-[#0B190E]">{c.confirmLine2}</span>
              </div>
            </div>

            <div className="absolute top-[172px] left-[415px] z-10 rotate-[-41deg]">
              <div className="relative h-[734px] w-[356px] rounded-[56px] bg-[linear-gradient(135deg,#43484C_0%,#1C1E20_18%,#101214_55%,#2B2F33_88%,#16181A_100%)] p-[13px] shadow-[-6px_4px_0px_#2C3033,-9px_6px_0px_#121416,-28px_34px_56px_rgba(11,46,28,0.24),-10px_14px_24px_rgba(0,0,0,0.18),inset_0_0_0_1.5px_rgba(255,255,255,0.22)]">
                <div className="absolute top-[118px] -left-[11px] h-6 w-1 rounded-[3px_0_0_3px] bg-[linear-gradient(180deg,#54595E_0%,#1C1F21_50%,#44484C_100%)] shadow-[-1px_1px_2px_rgba(0,0,0,0.35)]" />
                <div className="absolute top-[162px] -left-[11px] h-12 w-1 rounded-[3px_0_0_3px] bg-[linear-gradient(180deg,#54595E_0%,#1C1F21_50%,#44484C_100%)] shadow-[-1px_1px_2px_rgba(0,0,0,0.35)]" />
                <div className="absolute top-[222px] -left-[11px] h-12 w-1 rounded-[3px_0_0_3px] bg-[linear-gradient(180deg,#54595E_0%,#1C1F21_50%,#44484C_100%)] shadow-[-1px_1px_2px_rgba(0,0,0,0.35)]" />
                <div className="absolute top-[192px] -right-[3px] h-[76px] w-[3px] rounded-[0_3px_3px_0] bg-[linear-gradient(180deg,#4B5054_0%,#1A1C1E_100%)]" />
                <div className="relative h-full w-full overflow-hidden rounded-[44px] bg-[#0A0B0C] p-1 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]">
                  <div className="relative h-full w-full overflow-hidden rounded-[40px] bg-white">
                    <img
                      src={mobileScreen}
                      alt={c.screenAlt}
                      className="block h-full w-full object-cover object-top"
                    />
                    <div className="pointer-events-none absolute inset-0 rounded-[40px] bg-[linear-gradient(115deg,rgba(255,255,255,0.12),transparent_45%)]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
