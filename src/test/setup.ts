import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/dom";
import { loadTranslation } from "@/lib/i18n";

// The full suite runs dozens of jsdom environments in parallel; the default
// 1s async-query timeout flakes on slower machines. Give findBy*/waitFor
// assertions more headroom.
configure({ asyncUtilTimeout: 5000 });

// Production loads fr/en bundles on demand; tests assert against them
// synchronously, so preload both here (test environment only).
await Promise.all([loadTranslation("fr"), loadTranslation("en")]);

// Node >= 25 ships an experimental global `localStorage` that is `undefined`
// unless --localstorage-file is passed. Vitest's jsdom population then leaves
// window.localStorage undefined (sessionStorage is unaffected), which broke
// every storage-touching test. Install an in-memory Storage when missing.
class StorageMock implements Storage {
  #data = new Map<string, string>();

  get length(): number {
    return this.#data.size;
  }

  clear(): void {
    this.#data.clear();
  }

  getItem(key: string): string | null {
    return this.#data.get(String(key)) ?? null;
  }

  key(index: number): string | null {
    return [...this.#data.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.#data.delete(String(key));
  }

  setItem(key: string, value: string): void {
    this.#data.set(String(key), String(value));
  }

  [index: number]: string;
}

for (const name of ["localStorage", "sessionStorage"] as const) {
  if (typeof (globalThis as any)[name] === "undefined") {
    Object.defineProperty(globalThis, name, {
      value: new StorageMock(),
      writable: true,
      configurable: true,
    });
  }
}

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperty(globalThis, "ResizeObserver", {
  writable: true,
  value: ResizeObserverMock,
});

class IntersectionObserverMock implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = "";
  readonly thresholds: ReadonlyArray<number> = [];
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

Object.defineProperty(globalThis, "IntersectionObserver", {
  writable: true,
  value: IntersectionObserverMock,
});
