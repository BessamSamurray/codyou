import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { getLoadedTranslation, loadTranslation } from "@/lib/i18n";
import {
  LanguageContext,
  getLanguageServerSnapshot,
  getLanguageSnapshot,
  notify,
  setLang,
  subscribe,
  type LanguageContextValue,
} from "./use-language";

// This file exists so the provider is a standalone React component module:
// react-refresh can fast-refresh it in place. Keeping the provider together
// with the non-component useLanguage/useT exports made hooks/use-language.tsx
// an invalid refresh boundary, so every translation edit invalidated it and
// briefly rendered routes with two different LanguageContext instances —
// which threw "useLanguage must be used within LanguageProvider" and left
// open tabs stuck on the error page until a manual reload.
export function LanguageProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(
    subscribe,
    getLanguageSnapshot,
    getLanguageServerSnapshot,
  );
  const lang = snapshot.slice(0, snapshot.lastIndexOf(":")) as "ar" | "fr" | "en";

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  // Load the active non-Arabic bundle (code-split chunk), then re-render.
  // Until it arrives getLoadedTranslation falls back to Arabic, matching SSR.
  useEffect(() => {
    let cancelled = false;
    loadTranslation(lang).then(() => {
      if (!cancelled) notify();
    });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  const value: LanguageContextValue = {
    lang,
    setLang,
    t: getLoadedTranslation(lang),
    dir: lang === "ar" ? "rtl" : "ltr",
  };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
