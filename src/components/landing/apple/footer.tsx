import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

export function LandingFooter() {
  const { lang } = useLanguage();
  const { t1, t2, privacy, terms } = LANDING_COPY[lang].footer;
  return (
    <footer className="bg-surface-container-low border-t border-outline-variant/70 py-6 px-6">
      <div className="max-w-[1024px] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-center sm:text-start text-[12px] text-on-surface-variant">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1">
          <img
            src="/images/landing/logo.svg"
            alt="COD YOU"
            width={20}
            height={20}
            loading="lazy"
            decoding="async"
            className="w-5 h-5 object-contain"
          />
          <span className="font-semibold text-on-surface">COD YOU</span>
          <span aria-hidden="true">•</span>
          <span>{t1}</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
          <p>{t2}</p>
          <div className="flex items-center justify-center gap-4">
            <Link to="/privacy" className="hover:text-on-surface transition-colors">
              {privacy}
            </Link>
            <Link to="/terms" className="hover:text-on-surface transition-colors">
              {terms}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
