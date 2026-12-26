import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import type { Lang } from "@/lib/coddz";
import { LANDING_COPY } from "./copy";

export function LandingHeader() {
  const { lang, setLang, t } = useLanguage();
  const { t1, t2, t3, t4, t5, t6, t7, t8, t9 } = LANDING_COPY[lang].header;
  return (
    <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-black/[0.08]">
      <div className="max-w-[1024px] mx-auto px-6 h-12 flex items-center justify-between gap-6">
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <img src="/images/landing/logo.svg" alt="COD YOU" className="w-6 h-6 object-contain" />
          <span className="font-headline text-[15px] font-bold tracking-tight text-on-surface">
            COD YOU
          </span>
        </Link>
        <nav aria-label={t1} className="hidden md:flex items-center gap-7">
          <a
            href="#features"
            className="text-[12px] font-medium text-on-surface/80 hover:text-on-surface transition-colors"
          >
            {t2}
          </a>
          <a
            href="#workflow"
            className="text-[12px] font-medium text-on-surface/80 hover:text-on-surface transition-colors"
          >
            {t3}
          </a>
          <a
            href="#carriers"
            className="text-[12px] font-medium text-on-surface/80 hover:text-on-surface transition-colors"
          >
            {t4}
          </a>
          <a
            href="#wilaya-map"
            className="text-[12px] font-medium text-on-surface/80 hover:text-on-surface transition-colors"
          >
            {t5}
          </a>
          <a
            href="#calculator"
            className="text-[12px] font-medium text-on-surface/80 hover:text-on-surface transition-colors"
          >
            {t6}
          </a>
          <a
            href="#pricing"
            className="text-[12px] font-medium text-on-surface/80 hover:text-on-surface transition-colors"
          >
            {t7}
          </a>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <select
            value={lang}
            onChange={(event) => setLang(event.target.value as Lang)}
            aria-label={t.common.language}
            className="rounded-full border border-black/10 bg-white text-[11px] font-semibold text-on-surface-variant px-2 py-1 cursor-pointer hover:text-on-surface transition-colors"
          >
            <option value="ar">AR</option>
            <option value="fr">FR</option>
            <option value="en">EN</option>
          </select>
          <Link
            to="/auth"
            className="text-[12px] font-medium text-on-surface-variant hover:text-on-surface transition-colors"
          >
            {t8}
          </Link>
          <Link
            to="/signup"
            className="rounded-full bg-primary text-on-primary px-3.5 py-1 text-[12px] font-semibold hover:bg-success transition-colors"
          >
            {t9}
          </Link>
        </div>
      </div>
    </header>
  );
}
