import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import type { Lang } from "@/lib/coddz";
import { ConnectAiPill } from "./connect-ai-trigger";
import { LANDING_COPY } from "./copy";

export function LandingHeader() {
  const { lang, setLang, t } = useLanguage();
  const { t1, t2, t3, t4, t5, t6, t7, t8, t9 } = LANDING_COPY[lang].header;
  const [menuOpen, setMenuOpen] = useState(false);
  const links = [
    ["#features", t2],
    ["#workflow", t3],
    ["#carriers", t4],
    ["#wilaya-map", t5],
    ["#calculator", t6],
    ["#pricing", t7],
  ] as const;

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-black/[0.08]">
      <div className="max-w-[1024px] mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-2 sm:gap-6">
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <img
            src="/images/landing/logo.svg"
            alt="COD YOU"
            width={24}
            height={24}
            className="w-6 h-6 object-contain"
          />
          <span className="font-headline text-[15px] font-bold tracking-tight text-on-surface whitespace-nowrap">
            COD YOU
          </span>
        </Link>
        <nav aria-label={t1} className="hidden lg:flex items-center gap-7">
          {links.map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="text-[12px] font-medium text-on-surface/80 hover:text-on-surface transition-colors whitespace-nowrap"
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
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
          <span className="hidden sm:inline-flex">
            <ConnectAiPill />
          </span>
          <Link
            to="/auth"
            className="hidden sm:inline text-[12px] font-medium text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap"
          >
            {t8}
          </Link>
          <Link
            to="/signup"
            className="rounded-full bg-primary text-on-primary px-3.5 py-1 text-[12px] font-semibold hover:bg-success transition-colors whitespace-nowrap"
          >
            {t9}
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="landingMobileNav"
            aria-label={t1}
            className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/10 text-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {menuOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
      </div>
      <div
        id="landingMobileNav"
        className={`${menuOpen ? "flex" : "hidden"} lg:hidden flex-col border-t border-black/[0.06] bg-white/95 backdrop-blur-xl px-4 py-2`}
      >
        {links.map(([href, label]) => (
          <a
            key={href}
            href={href}
            onClick={() => setMenuOpen(false)}
            className="py-2.5 text-[13px] font-medium text-on-surface border-b border-black/[0.05] last:border-b-0"
          >
            {label}
          </a>
        ))}
        <div className="py-2.5 border-b border-black/[0.05]">
          <ConnectAiPill />
        </div>{" "}
        <Link
          to="/auth"
          onClick={() => setMenuOpen(false)}
          className="py-2.5 text-[13px] font-semibold text-primary"
        >
          {t8}
        </Link>
      </div>
    </header>
  );
}
