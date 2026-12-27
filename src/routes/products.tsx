import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useDeferredValue } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import {
  useProducts,
  useProductCategories,
  fetchAllProductsMatching,
  useSaveProduct,
  useDeleteProduct,
  useUserRole,
} from "@/hooks/use-data";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { EmptyState } from "@/components/empty-state";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { getProductImage, PRODUCT_IMAGES } from "@/lib/coddz";
import { downloadCsv } from "@/lib/csv";
import { Money } from "@/components/money";
import type { Product } from "@/lib/domain";

export const Route = createFileRoute("/products")({
  component: () => (
    <RequireAuth>
      <ProductsPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Products — COD YOU" }] }),
});

const fieldClass =
  "w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

const DEFAULT_CATEGORY = "إلكترونيات";
const CATEGORY_OPTIONS = [
  { value: "إلكترونيات", key: "categoryElectronics" },
  { value: "إكسسوارات", key: "categoryAccessories" },
  { value: "أجهزة منزلية", key: "categoryHome" },
  { value: "ملابس وأحذية", key: "categoryClothing" },
] as const;

function productThreshold(product: Product) {
  return product.lowStockThreshold ?? 5;
}

const emptyForm = {
  name: "",
  price: "",
  cost: "",
  stock: "",
  category: DEFAULT_CATEGORY,
  sku: "",
  image: "watch",
  variants: "",
  lowStockThreshold: "",
};

function ProductsPage() {
  const { t } = useLanguage();
  const { storeId } = useAuth();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [category, setCategory] = useState("all");
  const {
    data: productsData,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useProducts({ search: deferredSearch, category });
  const { data: role } = useUserRole();
  const canManageProducts = role !== "agent";
  const products = productsData?.pages.flat() ?? [];
  const saveProduct = useSaveProduct();
  const deleteProduct = useDeleteProduct();

  const [editOpen, setEditOpen] = useState(false);
  const editDialogRef = useModalA11y<HTMLDivElement>(editOpen, () => setEditOpen(false));
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const exportCSV = async () => {
    if (!storeId) return;
    const all = await fetchAllProductsMatching(storeId, { search: deferredSearch, category });
    const rows = [
      [
        t.products.csvName,
        t.products.csvSku,
        t.products.csvCategory,
        t.products.csvPrice,
        t.products.csvCost,
        t.products.csvStock,
      ],
      ...all.map((p) => [
        p.name,
        p.sku,
        p.category,
        String(p.price),
        String(p.cost),
        String(p.stock),
      ]),
    ];
    downloadCsv("products.csv", rows);
  };

  const { data: serverCategories } = useProductCategories();
  const categories =
    serverCategories ??
    Array.from(new Set(products.map((product) => product.category).filter(Boolean)));

  // Categories are stored in Arabic as stable identifiers; only the label is localized.
  const categoryLabel = (value: string) => {
    const option = CATEGORY_OPTIONS.find((item) => item.value === value);
    return option ? t.products[option.key] : value;
  };
  // Search + category are applied server-side by useProducts.
  const filtered = products;

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setImagePreview(null);
    setEditOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditing(product);
    setForm({
      name: product.name,
      price: String(product.price),
      cost: String(product.cost),
      stock: String(product.stock),
      category: product.category,
      sku: product.sku,
      image: product.image ?? "watch",
      variants: product.variants ?? "",
      lowStockThreshold: product.lowStockThreshold != null ? String(product.lowStockThreshold) : "",
    });
    setImagePreview(product.image ? getProductImage(product.image) : null);
    setEditOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error(t.products.name);
      return;
    }
    try {
      await saveProduct.mutateAsync({
        ...(editing ? { id: editing.id } : {}),
        name: form.name.trim(),
        price: Number(form.price) || 0,
        cost: Number(form.cost) || 0,
        stock: Number(form.stock) || 0,
        category: form.category || DEFAULT_CATEGORY,
        sku: form.sku,
        image: form.image,
        variants: form.variants,
        lowStockThreshold: form.lowStockThreshold ? Number(form.lowStockThreshold) : 5,
      });
      setEditOpen(false);
      toast.success(t.products.save);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    }
  };

  const margin = (price: number, cost: number) =>
    price ? Math.round(((price - cost) / price) * 100) : 0;

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-gutter-md">
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {t.products.title}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">{t.products.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={exportCSV}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              {t.products.exportCSV}
            </button>
            {canManageProducts && (
              <button
                type="button"
                onClick={openNew}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 py-2.5 font-headline text-label-md text-on-primary transition-colors duration-state-change hover:bg-success"
              >
                <span className="material-symbols-outlined text-[18px]">add_circle</span>
                {t.products.addProduct}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md">
          <label className="flex w-full flex-col gap-1.5 sm:w-64">
            <span className="sr-only font-body text-label-md">{t.products.searchPlaceholder}</span>
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute right-3.5 flex items-center text-outline">
                <span className="material-symbols-outlined text-[20px]">search</span>
              </span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t.products.searchPlaceholder}
                className={`${fieldClass} pr-10`}
              />
            </div>
          </label>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label={t.products.allCategories}
            className="rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
          >
            <option value="all">{t.products.allCategories}</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {categoryLabel(item)}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-error/20 bg-error-container p-6 text-center">
            <p className="font-body text-body-md text-on-error-container">
              {t.common.errorOccurred}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary"
            >
              {t.common.retry}
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col gap-gutter-md">
            <EmptyState
              title={t.products.emptyTitle}
              subtitle={t.products.emptySub}
              illustration="products-empty"
              actionLabel={t.products.addProduct}
              onAction={openNew}
            />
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
          <div className="grid gap-gutter-lg sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((product) => (
              <article
                key={product.id}
                className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm"
              >
                <div className="aspect-video bg-surface-container-low">
                  <img
                    src={getProductImage(product.image)}
                    alt={product.name}
                    className="h-full w-full object-cover"
                    decoding="async"
                  />
                </div>
                <div className="flex flex-col gap-gutter-md p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate font-headline text-title-md text-on-surface">
                        {product.name}
                      </h2>
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {product.sku} · {categoryLabel(product.category)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-body text-label-sm ${
                        product.stock <= productThreshold(product)
                          ? "bg-error-container text-on-error-container"
                          : "bg-success-container text-on-success-container"
                      }`}
                    >
                      {product.stock <= productThreshold(product)
                        ? t.products.lowStock
                        : t.products.inStock}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {t.products.price}
                      </p>
                      <p className="font-headline text-label-md tabular-nums text-on-surface">
                        <Money value={product.price} />
                      </p>
                    </div>
                    <div>
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {t.products.cost}
                      </p>
                      <p className="font-headline text-label-md tabular-nums text-on-surface">
                        <Money value={product.cost} />
                      </p>
                    </div>
                    <div>
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {t.products.margin}
                      </p>
                      <p className="font-headline text-label-md tabular-nums text-on-surface">
                        {margin(product.price, product.cost)}%
                      </p>
                    </div>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {t.products.stock}: {product.stock}
                  </p>
                  {canManageProducts && (
                    <div className="flex items-center gap-gutter-sm border-t border-outline-variant pt-3">
                      <button
                        type="button"
                        onClick={() => openEdit(product)}
                        className="inline-flex items-center gap-1 rounded-md border border-outline-variant px-3 py-1.5 font-headline text-label-md text-primary transition-colors hover:bg-surface-container-low"
                      >
                        <span className="material-symbols-outlined text-[16px]">edit</span>
                        {t.products.edit}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(t.products.delete)) deleteProduct.mutate(product.id);
                        }}
                        disabled={deleteProduct.isPending}
                        className="inline-flex items-center gap-1 rounded-md bg-error-container px-3 py-1.5 font-headline text-label-md text-on-error-container transition-colors hover:bg-error-container/80 disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                        {t.products.delete}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
            {hasNextPage && (
              <div className="flex justify-center sm:col-span-2 xl:col-span-3">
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
          </div>
        )}
      </div>

      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-edit-title"
        >
          <div
            ref={editDialogRef}
            tabIndex={-1}
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-xl outline-none sm:p-6"
          >
            {/* header */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label={t.common.close}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
              <div className="flex min-w-0 items-center gap-2">
                <div className="min-w-0">
                  <h2
                    id="product-edit-title"
                    className="font-headline text-title-lg text-on-surface"
                  >
                    {editing ? t.products.editProduct : t.products.addProduct}
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {editing ? t.products.subtitle : t.products.addProductSub}
                  </p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent-container text-on-accent-container">
                  <span className="material-symbols-outlined text-[20px]">add_box</span>
                </span>
              </div>
            </div>

            {/* image upload dropzone */}
            <div className="mt-5">
              <div className="flex justify-between items-center mb-2">
                <span className="font-body text-label-md text-on-surface">{t.products.image}</span>
              </div>
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/40 bg-surface-container-low px-6 py-6 text-center">
                <span className="material-symbols-outlined text-[32px] text-primary">
                  cloud_upload
                </span>
                <p className="font-body text-body-md text-on-surface">{t.products.dropImage}</p>
                <p className="font-body text-label-sm text-on-surface-variant">
                  {t.products.imageHint}
                </p>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary transition-colors hover:bg-success">
                  <span className="material-symbols-outlined text-[18px]">upload</span>
                  {t.products.uploadImage}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const localPreview = URL.createObjectURL(f);
                      setImagePreview(localPreview);
                      try {
                        if (storeId) {
                          const ext = f.name.split(".").pop() || "jpg";
                          const path = `${storeId}/products/${Date.now()}.${ext}`;
                          const { error: upErr } = await supabase.storage
                            .from("logos")
                            .upload(path, f, { upsert: true });
                          if (!upErr) {
                            const { data: pub } = supabase.storage.from("logos").getPublicUrl(path);
                            const url = pub.publicUrl;
                            setForm((prev) => ({ ...prev, image: url }));
                            setImagePreview(url);
                            return;
                          }
                        }
                      } catch {
                        // Ignore storage errors (private mode / quota / unavailable).
                      }
                      // Fallback to a resized data URL if storage upload is unavailable.
                      const reader = new FileReader();
                      reader.onload = () => {
                        const src = String(reader.result ?? "");
                        const img = new Image();
                        img.onload = () => {
                          const max = 320;
                          const scale = Math.min(1, max / Math.max(img.width, img.height));
                          const canvas = document.createElement("canvas");
                          canvas.width = Math.max(1, Math.round(img.width * scale));
                          canvas.height = Math.max(1, Math.round(img.height * scale));
                          const ctx = canvas.getContext("2d");
                          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
                          const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
                          setForm((prev) => ({ ...prev, image: dataUrl }));
                          setImagePreview(dataUrl);
                        };
                        img.src = src;
                      };
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
              </div>
              <div className="mt-3 flex gap-gutter-sm">
                <div className="relative aspect-square h-20 w-20 overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt=""
                      className="h-full w-full object-cover"
                      decoding="async"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-on-surface-variant">
                      <span className="material-symbols-outlined text-[24px]">image</span>
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-end justify-start p-1.5">
                    <div className="flex items-center gap-0.5 rounded-full bg-primary-container/20 px-2 py-0.5 font-body text-label-sm text-primary">
                      <span className="material-symbols-outlined text-[12px]">watch</span>
                      {t.products.primary}
                    </div>
                  </div>
                </div>
                <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-dashed border-outline-variant bg-surface-container-low text-on-surface-variant">
                  <span className="material-symbols-outlined text-[24px]">add</span>
                </div>
                <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-dashed border-outline-variant bg-surface-container-low text-on-surface-variant">
                  <span className="material-symbols-outlined text-[24px]">add</span>
                </div>
              </div>
            </div>

            {/* 2-column form grid */}
            <div className="mt-5 grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md text-on-surface-variant">
                  {t.products.name}
                </span>
                <input
                  className={fieldClass}
                  placeholder={t.products.namePlaceholder}
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md text-on-surface-variant">
                  {t.products.sku}
                </span>
                <input
                  className={fieldClass}
                  dir="ltr"
                  placeholder="SKU-1048"
                  value={form.sku}
                  onChange={(event) => setForm({ ...form, sku: event.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md text-on-surface-variant">
                  {t.products.category}
                </span>
                <select
                  className={fieldClass}
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}
                >
                  {CATEGORY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t.products[option.key]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md text-on-surface-variant">
                  {t.products.price}
                </span>
                <input
                  type="number"
                  min="0"
                  className={fieldClass}
                  placeholder={t.products.pricePlaceholder}
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md text-on-surface-variant">
                  {t.products.cost}
                </span>
                <input
                  type="number"
                  min="0"
                  className={fieldClass}
                  placeholder="0"
                  value={form.cost}
                  onChange={(event) => setForm({ ...form, cost: event.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md text-on-surface-variant">
                  {t.products.quantity}
                </span>
                <input
                  type="number"
                  min="0"
                  className={fieldClass}
                  placeholder="50"
                  value={form.stock}
                  onChange={(event) => setForm({ ...form, stock: event.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md text-on-surface-variant">
                  {t.products.lowStockThreshold}
                </span>
                <input
                  type="number"
                  min="0"
                  className={fieldClass}
                  placeholder="5"
                  value={form.lowStockThreshold ?? ""}
                  onChange={(event) => setForm({ ...form, lowStockThreshold: event.target.value })}
                />
              </label>
            </div>

            {/* footer */}
            <div className="mt-5 flex items-center justify-between gap-gutter-md border-t border-outline-variant pt-4">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-md bg-surface-container-low px-4 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saveProduct.isPending}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                {t.products.saveAndAdd}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
