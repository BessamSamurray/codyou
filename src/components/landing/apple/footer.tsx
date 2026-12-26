import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

export function LandingFooter() {
  const { lang } = useLanguage();
  const { t1, t2 } = LANDING_COPY[lang].footer;
  return (
    <footer className="bg-surface-container-low border-t border-outline-variant/70 py-6 px-6">
      <div className="max-w-[1024px] mx-auto flex items-center justify-between gap-4 text-[12px] text-on-surface-variant">
        <div className="flex items-center gap-2.5">
          <img src="/images/landing/logo.svg" alt="COD YOU" className="w-5 h-5 object-contain" />
          <span className="font-semibold text-on-surface">COD YOU</span>
          <span>•</span>
          <span>{t1}</span>
        </div>
        <p>{t2}</p>
      </div>
    </footer>
  );
}
