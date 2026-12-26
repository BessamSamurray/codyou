import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

export function LandingRibbon() {
  const { lang } = useLanguage();
  const { t1, t2 } = LANDING_COPY[lang].ribbon;
  return (
    <div className="bg-[#F5F5F7] border-b border-black/[0.05] py-2 px-6 text-center text-[12px] text-on-surface">
      <span>{t1}</span>
      <a
        href="#carriers"
        className="text-primary font-semibold hover:underline mr-1.5 inline-flex items-center gap-0.5"
      >
        <span>{t2}</span>
        <span className="material-symbols-outlined text-[14px] dir-flip">chevron_left</span>
      </a>
    </div>
  );
}
