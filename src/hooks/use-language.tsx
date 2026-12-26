import { createContext, useContext } from "react";
import type { Lang } from "@/lib/coddz";
import {
  LANGUAGE_STORAGE_KEY,
  getStoredLang,
  type TranslationBundle,
} from "@/lib/i18n";

export interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: TranslationBundle;
  dir: "rtl" | "ltr";
}

export const LanguageContext = createContext<LanguageContextValue | null>(null);

const listeners = new Set<() => void>();
const storageListeners = new WeakMap<() => void, (event: StorageEvent) => void>();
let revision = 0;

export function subscribe(listener: () => void) {
  listeners.add(listener);

  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent) => {
      if (event.key === LANGUAGE_STORAGE_KEY) notify();
    };
    storageListeners.set(listener, onStorage);
    window.addEventListener("storage", onStorage);
  }

  return () => {
    listeners.delete(listener);
    const onStorage = storageListeners.get(listener);
    if (onStorage) {
      window.removeEventListener("storage", onStorage);
      storageListeners.delete(listener);
    }
  };
}

export function notify() {
  revision += 1;
  listeners.forEach((listener) => listener());
}

/**
 * Snapshot includes a revision so notifying does not depend on the stored
 * language string changing. Otherwise a reload of the translation bundle for
 * the same language would not re-render the provider.
 */
export function getLanguageSnapshot(): string {
  return `${getStoredLang()}:${revision}`;
}

export function getLanguageServerSnapshot(): string {
  return "ar:0";
}

// The server cannot read localStorage, so every SSR render starts in Arabic.
// useSyncExternalStore keeps that server snapshot for hydration and then swaps
// in the stored language on the client without a hydration mismatch.
export function getServerSnapshot(): Lang {
  return "ar";
}

export function setLang(next: Lang) {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable in private or sandboxed contexts.
    }
  }
  notify();
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}

export function useT() {
  return useLanguage().t;
}
