import { createFileRoute, Link } from "@tanstack/react-router";
import { useDeferredValue, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { useProducts, useProductStats, useStockMovements, useAdjustStock } from "@/hooks/use-data";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { Money } from "@/components/money";
import { LocalDate } from "@/components/local-date";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import type { Product } from "@/lib/domain";

export const Route = createFileRoute("/inventory")({
  component: () => (
    <RequireAuth>
      <InventoryPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Inventory — COD YOU" }] }),
});

function lowThreshold(product: Pick<Product, "lowStockThreshold">) {
  const value = Number(product.lowStockThreshold ?? 5);
  return Number.isFinite(value) && value > 0 ? value : 5;
}

function statusFor(
  stock: number,
  threshold: number,
  t: ReturnType<typeof useLanguage>["t"]["inventory"],
) {
  if (stock <= 0)
    return {
      label: t.outOfStock,
      className: "bg-error-container text-on-error-container",
      color: "text-error",
    };
  if (stock <= threshold)
    return {
      label: t.lowStockLabel,
      className: "bg-warning-container text-on-warning-container",
      color: "text-warning",
    };
  return {
    label: t.inStock,
    className: "bg-accent-container text-on-accent-container",
    color: "text-on-surface",
  };
}

function InventoryPage() {
  const { t } = useLanguage();
  const { storeId } = useAuth();
  const [tab, setTab] = useState<"products" | "movements">("products");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [filter, setFilter] = useState<"all" | "low" | "out">("all");
  const {
    data: productsData,
    isLoading: productsLoading,
    isError: productsError,
    refetch: refetchProducts,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useProducts({ search: deferredSearch, stock: filter });
  const products = productsData?.pages.flat() ?? [];
  const { data: productStats } = useProductStats();
  const {
    data: movements = [],
    isLoading: movementsLoading,
    isError: movementsError,
    refetch: refetchMovements,
  } = useStockMovements();
  const adjustStock = useAdjustStock();
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);
  const [adjustDelta, setAdjustDelta] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const adjustDialogRef = useModalA11y<HTMLDivElement>(adjustOpen && Boolean(adjustProduct), () =>
    setAdjustOpen(false),
  );

  const total = productStats?.total ?? products.length;
  const low =
    productStats?.low ?? products.filter((p) => p.stock > 0 && p.stock <= lowThreshold(p)).length;
  const out = productStats?.out ?? products.filter((p) => p.stock <= 0).length;
  const stockValue =
    productStats?.stockValue ?? products.reduce((sum, p) => sum + p.price * p.stock, 0);

  // Search + out-of-stock are server-side; low applies the exact per-product
  // threshold on top of the server-side stock>0 narrowing.
  const filtered = products.filter((p) => {
    if (filter === "low" && !(p.stock > 0 && p.stock <= lowThreshold(p))) return false;
    return true;
  });

  const ICONS = ["watch", "headphones", "blender", "backpack", "lightbulb"];

  const handleAdjust = async () => {
    if (!adjustProduct) return;
    const delta = Number(adjustDelta);
    if (!Number.isFinite(delta) || delta === 0) {
      toast.error(t.inventory.invalidQty);
      return;
    }
    try {
      await adjustStock.mutateAsync({ productId: adjustProduct.id, delta, reason: adjustReason });
      toast.success(t.inventory.stockAdjusted);
      setAdjustOpen(false);
      setAdjustDelta("");
      setAdjustReason("");
      setAdjustProduct(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.inventory.error);
    }
  };

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-gutter-md">
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {t.inventory.title}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">{t.inventory.subtitle}</p>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary transition-colors hover:bg-success"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            {t.inventory.addProduct}
          </Link>
        </div>

        {/* tabs */}
        <div className="flex gap-gutter-sm border-b border-outline-variant">
          <button
            type="button"
            onClick={() => setTab("products")}
            className={`rounded-t-md px-4 py-2 font-headline text-label-md transition-colors ${
              tab === "products"
                ? "bg-accent-container text-on-accent-container"
                : "text-on-surface-variant hover:bg-surface-container-low"
            }`}
          >
            {t.inventory.products}
          </button>
          <button
            type="button"
            onClick={() => setTab("movements")}
            className={`rounded-t-md px-4 py-2 font-headline text-label-md transition-colors ${
              tab === "movements"
                ? "bg-accent-container text-on-accent-container"
                : "text-on-surface-variant hover:bg-surface-container-low"
            }`}
          >
            {t.inventory.movements}
          </button>
        </div>

        {tab === "products" && (
          <>
            <section className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-3 items-stretch">
              <article className="flex h-full items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
                <div className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.inventory.totalProducts}
                  </span>
                  <span className="font-headline text-headline-md tabular-nums text-on-surface">
                    {t.inventory.productsCount.replace("{count}", String(total))}
                  </span>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
                  <span className="material-symbols-outlined text-[20px]">inventory_2</span>
                </span>
              </article>
              <article className="flex h-full items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
                <div className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.inventory.lowStock}
                  </span>
                  <span className="font-headline text-headline-md tabular-nums text-warning">
                    {t.inventory.lowProductsCount.replace("{count}", String(low))}
                  </span>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-warning-container text-on-warning-container">
                  <span className="material-symbols-outlined text-[20px]">warning</span>
                </span>
              </article>
              <article className="flex h-full items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
                <div className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.inventory.stockValue}
                  </span>
                  <span className="font-headline text-headline-md tabular-nums text-primary">
                    <Money value={stockValue} />
                  </span>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-accent-container text-on-accent-container">
                  <span className="material-symbols-outlined text-[20px]">payments</span>
                </span>
              </article>
            </section>

            <section className="flex items-center justify-between gap-gutter-md">
              <div className="relative max-w-md flex-1">
                <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
                  search
                </span>
                <input
                  type="search"
                  aria-label={t.inventory.searchAriaLabel}
                  placeholder={t.inventory.searchPlaceholder}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-md border border-outline-variant bg-surface-container-lowest py-2 pl-3 pr-10 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-primary"
                />
              </div>
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className={`rounded-full px-4 py-2 font-headline text-label-md transition-colors duration-state-change ${
                    filter === "all"
                      ? "bg-primary text-on-primary"
                      : "border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
                  }`}
                >
                  {t.inventory.all} ({total})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter("low")}
                  className={`rounded-full px-4 py-2 font-body text-label-md transition-colors duration-state-change ${
                    filter === "low"
                      ? "bg-primary text-on-primary"
                      : "border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
                  }`}
                >
                  {t.inventory.low} ({low})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter("out")}
                  className={`rounded-full px-4 py-2 font-body text-label-md transition-colors duration-state-change ${
                    filter === "out"
                      ? "bg-primary text-on-primary"
                      : "border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
                  }`}
                >
                  {t.inventory.out} ({out})
                </button>
              </div>
            </section>

            {productsLoading ? (
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
                {t.common.loading}
              </div>
            ) : productsError ? (
              <div className="rounded-xl border border-error/20 bg-error-container p-6 text-center">
                <p className="font-body text-body-md text-on-error-container">
                  {t.common.errorOccurred}
                </p>
                <button
                  type="button"
                  onClick={() => void refetchProducts()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary"
                >
                  {t.common.retry}
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col gap-gutter-md">
                <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
                  {t.inventory.noProducts}
                </div>
                {hasNextPage && (
                  <button
                    type="button"
                    onClick={() => fetchNextPage()}
                    disabled={isFetchingNextPage}
                    className="self-center rounded-md border border-outline-variant bg-surface-container-lowest px-5 py-2.5 font-body text-body-md text-on-surface transition-colors duration-state-change hover:bg-surface-container-low disabled:opacity-50"
                  >
                    {isFetchingNextPage ? t.common.loading : t.common.loadMore}
                  </button>
                )}
              </div>
            ) : (
              <section className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
                <table className="min-w-[720px] w-full table-fixed border-collapse text-start">
                  <thead>
                    <tr className="border-b border-outline-variant bg-surface-container-low">
                      <th className="px-5 py-3.5 font-headline text-label-md text-on-surface-variant">
                        {t.inventory.sku}
                      </th>
                      <th className="px-5 py-3.5 font-headline text-label-md text-on-surface-variant">
                        {t.inventory.product}
                      </th>
                      <th className="px-5 py-3.5 font-headline text-label-md text-on-surface-variant">
                        {t.inventory.category}
                      </th>
                      <th className="px-5 py-3.5 font-headline text-label-md text-on-surface-variant">
                        {t.inventory.available}
                      </th>
                      <th className="px-5 py-3.5 font-headline text-label-md text-on-surface-variant">
                        {t.inventory.price}
                      </th>
                      <th className="px-5 py-3.5 font-headline text-label-md text-on-surface-variant">
                        {t.inventory.status}
                      </th>
                      <th className="px-5 py-3.5 font-headline text-label-md text-on-surface-variant">
                        {t.inventory.actions}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {filtered.map((product, index) => {
                      const threshold = lowThreshold(product);
                      const status = statusFor(product.stock, threshold, t.inventory);
                      return (
                        <tr
                          key={product.id}
                          className="transition-colors duration-state-change hover:bg-surface-container-low"
                        >
                          <td className="px-5 py-4 font-mono text-mono-md text-on-surface-variant">
                            {product.sku || `SKU-${product.id.slice(0, 4)}`}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-gutter-sm">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${product.stock <= 0 ? "bg-surface-container-low text-on-surface-variant" : product.stock <= threshold ? "bg-primary-container text-on-primary-container" : "bg-accent-container text-on-accent-container"}`}
                              >
                                <span className="material-symbols-outlined text-[18px]">
                                  {ICONS[index % ICONS.length]}
                                </span>
                              </span>
                              <span className="font-headline text-title-md text-on-surface">
                                {product.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4 font-body text-body-md text-on-surface-variant">
                            {product.category}
                          </td>
                          <td
                            className={`px-5 py-4 font-headline text-label-lg tabular-nums ${status.color}`}
                          >
                            {product.stock} {t.inventory.pieces}
                          </td>
                          <td className="px-5 py-4 font-headline text-label-lg tabular-nums text-primary">
                            <Money value={product.price} />
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-1 font-body text-label-sm ${status.className}`}
                            >
                              {status.label}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <button
                              type="button"
                              onClick={() => {
                                setAdjustProduct(product);
                                setAdjustOpen(true);
                              }}
                              className="rounded-md bg-surface-container-low px-3 py-1.5 font-headline text-label-sm text-on-surface transition-colors hover:bg-surface-container"
                            >
                              {t.inventory.adjustStock}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {hasNextPage && (
                  <div className="flex justify-center p-4">
                    <button
                      type="button"
                      onClick={() => fetchNextPage()}
                      disabled={isFetchingNextPage}
                      className="rounded-md border border-outline-variant bg-surface-container-lowest px-5 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-60"
                    >
                      {isFetchingNextPage ? t.common.loading : t.common.loadMore}
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        )}

        {tab === "movements" &&
          (movementsLoading ? (
            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
              {t.common.loading}
            </div>
          ) : movementsError ? (
            <div className="rounded-xl border border-error/20 bg-error-container p-6 text-center">
              <p className="font-body text-body-md text-on-error-container">
                {t.common.errorOccurred}
              </p>
              <button
                type="button"
                onClick={() => void refetchMovements()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary"
              >
                {t.common.retry}
              </button>
            </div>
          ) : movements.length === 0 ? (
            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
              {t.inventory.noMovements}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
              <table className="w-full border-collapse text-right">
                <thead className="border-b border-outline-variant bg-surface-container-low">
                  <tr>
                    {[
                      t.inventory.product,
                      t.inventory.change,
                      t.inventory.reason,
                      t.inventory.time,
                    ].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-3.5 font-body text-label-md text-on-surface-variant"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {movements.map((m) => {
                    const prod = products.find((p) => p.id === m.product_id);
                    return (
                      <tr key={m.id}>
                        <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                          {prod?.name ?? m.product_id}
                        </td>
                        <td
                          className={`px-4 py-3.5 font-headline text-label-lg tabular-nums ${m.change >= 0 ? "text-success" : "text-error"}`}
                        >
                          {m.change >= 0 ? `+${m.change}` : m.change}
                        </td>
                        <td className="px-4 py-3.5 font-body text-body-md text-on-surface-variant">
                          {m.reason}
                        </td>
                        <td className="px-4 py-3.5 font-body text-label-sm text-on-surface-variant">
                          <LocalDate value={m.created_at} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {adjustOpen && adjustProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
            <div
              ref={adjustDialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label={t.inventory.adjustTitle}
              className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl outline-none"
            >
              <h2 className="font-headline text-title-lg text-on-surface">
                {t.inventory.adjustTitle} — {adjustProduct.name}
              </h2>
              <div className="mt-4 flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.inventory.signedChange}
                  </span>
                  <input
                    type="number"
                    value={adjustDelta}
                    onChange={(e) => setAdjustDelta(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.inventory.reason}
                  </span>
                  <input
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>
                <div className="flex gap-gutter-md">
                  <button
                    type="button"
                    onClick={handleAdjust}
                    disabled={adjustStock.isPending}
                    className="flex-1 rounded-md bg-primary py-2 font-headline text-label-md text-on-primary disabled:opacity-60"
                  >
                    {adjustStock.isPending ? "..." : t.common.save}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustOpen(false);
                      setAdjustProduct(null);
                    }}
                    className="rounded-md bg-surface-container-low px-4 py-2 font-headline text-label-md text-on-surface"
                  >
                    {t.common.cancel}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
