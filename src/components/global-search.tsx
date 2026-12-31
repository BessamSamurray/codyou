import { useState, useMemo, useRef, useEffect, useDeferredValue } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { useOrders, useProducts, useCustomers } from "@/hooks/use-data";
import { Money } from "@/components/money";

export function GlobalSearch({ compact = false }: { compact?: boolean } = {}) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const deferredQuery = useDeferredValue(query.trim());
  const { data: ordersData } = useOrders({ search: deferredQuery });
  const orders = useMemo(() => ordersData?.pages.flat() ?? [], [ordersData]);
  const { data: productsData } = useProducts({ search: deferredQuery });
  const products = useMemo(() => productsData?.pages.flat() ?? [], [productsData]);
  const { data: customers = [] } = useCustomers({ enabled: query.trim().length >= 1 });

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Cmd/Ctrl+K focuses the desktop search (the ⌘K chip in the design).
  useEffect(() => {
    if (compact) return;
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [compact]);

  const q = query.trim().toLowerCase();

  // Orders/products are filtered server-side by useOrders/useProducts.
  const orderResults = useMemo(() => (q ? orders.slice(0, 5) : []), [orders, q]);

  const productResults = useMemo(() => (q ? products.slice(0, 5) : []), [products, q]);

  const customerResults = useMemo(() => {
    if (!q) return [];
    return customers
      .filter((c) => `${c.name} ${c.phone} ${c.wilaya}`.toLowerCase().includes(q))
      .slice(0, 5);
  }, [customers, q]);

  const hasResults = orderResults.length || productResults.length || customerResults.length;

  return (
    <div
      ref={ref}
      className={`relative w-full ${compact ? "max-w-full" : "max-w-md"}`}
      data-global-search={compact ? "compact" : "full"}
    >
      <div className="relative">
        <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
          search
        </span>
        {!compact && (
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 rounded-md border border-black/[0.08] bg-white px-1.5 py-0.5 font-mono text-[10px] text-on-surface-variant"
            aria-hidden="true"
          >
            ⌘K
          </span>
        )}
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          data-mobile-search={compact ? "" : undefined}
          placeholder={compact ? t.search.compactPlaceholder : t.search.placeholder}
          className={`w-full border border-black/[0.06] bg-surface-container-low text-on-surface placeholder:text-on-surface-variant focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/25 ${
            compact
              ? "rounded-full py-2 pl-3 pr-9 text-[13px]"
              : "rounded-full py-2 pl-11 pr-10 text-[13px]"
          }`}
        />
      </div>
      {open && q && (
        <div className="apple-card absolute z-50 mt-1.5 w-full rounded-2xl shadow-xl">
          {!hasResults && (
            <p className="p-4 text-center font-body text-body-md text-on-surface-variant">
              {t.search.noResults}
            </p>
          )}
          {orderResults.length > 0 && (
            <div className="p-2">
              <p className="px-2 py-1 font-body text-label-sm text-on-surface-variant">
                {t.search.orders}
              </p>
              {orderResults.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                    navigate({ to: "/orders" });
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-start hover:bg-surface-container-low"
                >
                  <span className="font-body text-body-md text-on-surface" data-clarity-mask="true">
                    #{o.number} — {o.name}
                  </span>
                  <span className="font-mono text-mono-md tabular-nums text-on-surface-variant">
                    <Money value={o.amount} />
                  </span>
                </button>
              ))}
            </div>
          )}
          {productResults.length > 0 && (
            <div className="p-2">
              <p className="px-2 py-1 font-body text-label-sm text-on-surface-variant">
                {t.search.products}
              </p>
              {productResults.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                    navigate({ to: "/products" });
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-start hover:bg-surface-container-low"
                >
                  <span className="font-body text-body-md text-on-surface">{p.name}</span>
                  <span className="font-mono text-mono-md tabular-nums text-on-surface-variant">
                    {p.sku}
                  </span>
                </button>
              ))}
            </div>
          )}
          {customerResults.length > 0 && (
            <div className="p-2">
              <p className="px-2 py-1 font-body text-label-sm text-on-surface-variant">
                {t.search.customers}
              </p>
              {customerResults.map((c) => (
                <button
                  key={c.phone}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                    navigate({ to: "/customers" });
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-start hover:bg-surface-container-low"
                >
                  <span className="font-body text-body-md text-on-surface" data-clarity-mask="true">
                    {c.name || c.phone}
                  </span>
                  <span
                    className="font-mono text-mono-md tabular-nums text-on-surface-variant"
                    dir="ltr"
                  >
                    {c.phone}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
