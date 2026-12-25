import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { rowToProduct, productToPayload, type Product } from "@/lib/domain";
import type { Database, Json } from "@/integrations/supabase/types";
import { PAGE_SIZE, sanitizeSearchTerm, type ProductRowInput } from "./shared";

export interface ProductQueryParams {
  search?: string;
  category?: string | "all";
  /** out = stock<=0 (exact server-side); low = stock>0 server-side, exact per-product threshold applied by caller. */
  stock?: "all" | "low" | "out";
}

interface ProductFilterable<Self> {
  eq(column: "category", value: string): Self;
  lte(column: "stock", value: number): Self;
  gt(column: "stock", value: number): Self;
  or(filters: string): Self;
}

function applyProductFilters<T extends ProductFilterable<T>>(
  query: T,
  params: ProductQueryParams,
): T {
  let q = query;
  if (params.category && params.category !== "all") q = q.eq("category", params.category);
  if (params.stock === "out") q = q.lte("stock", 0);
  else if (params.stock === "low") q = q.gt("stock", 0);
  const term = sanitizeSearchTerm(params.search ?? "");
  if (term) {
    const pattern = `%${term}%`;
    q = q.or(`name.ilike.${pattern},sku.ilike.${pattern}`);
  }
  return q;
}

/** Fetch every product matching the filters (all pages) — used by CSV export. */
export async function fetchAllProductsMatching(
  storeId: string,
  params: ProductQueryParams = {},
): Promise<Product[]> {
  const products: Product[] = [];
  let offset = 0;
  for (;;) {
    const query = applyProductFilters(
      supabase
        .from("products")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false }),
      params,
    );
    const { data, error } = await query.range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    const rows: ProductRowInput[] = data ?? [];
    products.push(...rows.map((row) => rowToProduct(row)));
    if (rows.length < PAGE_SIZE) break;
    offset += rows.length;
  }
  return products;
}

/**
 * Exact inventory KPIs over the whole catalogue. Fetches only the light
 * columns needed (id/price/stock/threshold/payload) in 1000-row pages, so
 * totals are correct regardless of the 50-row infinite-query page size.
 */
export function useProductStats() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["products", storeId, "stats"],
    enabled: !!storeId,
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const rows: ProductRowInput[] = [];
      let offset = 0;
      const pageSize = 1000;
      for (;;) {
        const { data, error } = await supabase
          .from("products")
          .select("id, store_id, created_at, price, stock, low_stock_threshold, payload")
          .eq("store_id", storeId)
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        const page = data ?? [];
        rows.push(...page);
        if (page.length < pageSize) break;
        offset += page.length;
      }
      let low = 0;
      let out = 0;
      let stockValue = 0;
      for (const row of rows) {
        const p = rowToProduct(row);
        if (p.stock <= 0) out += 1;
        else if (p.stock <= (p.lowStockThreshold ?? 5)) low += 1;
        stockValue += p.price * p.stock;
      }
      return { total: rows.length, low, out, stockValue };
    },
  });
}

/** Distinct product categories across the whole catalogue (filter dropdown). */
export function useProductCategories() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["products", storeId, "categories"],
    enabled: !!storeId,
    queryFn: async (): Promise<string[]> => {
      if (!storeId) throw new Error("No store");
      const set = new Set<string>();
      let offset = 0;
      const pageSize = 1000;
      for (;;) {
        const { data, error } = await supabase
          .from("products")
          .select("category")
          .eq("store_id", storeId)
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        const page = data ?? [];
        for (const row of page) if (row.category) set.add(row.category);
        if (page.length < pageSize) break;
        offset += page.length;
      }
      return [...set].sort();
    },
  });
}

export function useProducts(params: ProductQueryParams = {}) {
  const { storeId } = useAuth();
  const search = params.search ?? "";
  const category = params.category ?? "all";
  const stock = params.stock ?? "all";
  return useInfiniteQuery({
    queryKey: ["products", storeId, search, category, stock],
    enabled: !!storeId,
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<Product[]> => {
      if (!storeId) throw new Error("No store");
      const query = applyProductFilters(
        supabase
          .from("products")
          .select("*")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false }),
        { search, category, stock },
      );
      const { data, error } = await query.range(
        pageParam as number,
        (pageParam as number) + PAGE_SIZE - 1,
      );
      if (error) throw error;
      return (data ?? []).map((row) => rowToProduct(row));
    },
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) return undefined;
      return allPages.reduce((s, p) => s + p.length, 0);
    },
  });
}

export function useSaveProduct() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (product: Partial<Product> & { id?: string }) => {
      if (!storeId) throw new Error("No store");
      const payload = productToPayload(product) as unknown as NonNullable<Json>;
      // Products keep real columns in sync with the JSON payload so edits
      // survive a reload and dashboard/inventory reads stay accurate.
      const row: Database["public"]["Tables"]["products"]["Update"] = { payload };
      if (product.name !== undefined) row.name = product.name;
      if (product.sku !== undefined) row.sku = product.sku || null;
      if (product.category !== undefined) row.category = product.category || null;
      if (product.price !== undefined) row.price = Number(product.price) || 0;
      if (product.cost !== undefined) row.cost = Number(product.cost) || 0;
      if (product.stock !== undefined) row.stock = Number(product.stock) || 0;
      if (product.lowStockThreshold !== undefined) {
        row.low_stock_threshold = Number(product.lowStockThreshold) || 5;
      }

      if (product.id) {
        const { error } = await supabase
          .from("products")
          .update(row)
          .eq("id", product.id)
          .eq("store_id", storeId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("products").insert({ ...row, store_id: storeId });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products", storeId] });
    },
  });
}

export function useDeleteProduct() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!storeId) throw new Error("No store");
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["products", storeId] }),
  });
}

export function useStockMovements() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["stock_movements", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase
        .from("stock_movements")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAdjustStock() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { productId: string; delta: number; reason: string }) => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase.rpc("adjust_stock", {
        p_product_id: input.productId,
        p_change: input.delta,
        p_reason: input.reason || "adjustment",
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products", storeId] });
      queryClient.invalidateQueries({ queryKey: ["stock_movements", storeId] });
    },
  });
}
