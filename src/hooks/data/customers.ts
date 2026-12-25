import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { phoneKey } from "@/lib/coddz";
import type { Database } from "@/integrations/supabase/types";

export type CustomerNote = Database["public"]["Tables"]["customer_notes"]["Row"];

type CustomerOrderRow = Pick<
  Database["public"]["Tables"]["orders"]["Row"],
  "phone" | "customer_name" | "wilaya" | "total" | "status" | "created_at"
>;

export interface CustomerBlacklistEntry {
  id: string;
  phone: string;
  reason: string | null;
  createdAt: string;
}

export interface CustomerAgg {
  /** Stable identity: canonical phone, or `name:…` when no phone exists. */
  key: string;
  name: string;
  phone: string;
  wilaya: string;
  orders: number;
  total: number;
  delivered: number;
  returned: number;
  confirmed: number;
  firstDate: string;
  lastDate: string;
  blacklisted: boolean;
  blacklist: CustomerBlacklistEntry | null;
}

function isConfirmedStatus(status: unknown): boolean {
  return status === "confirmed" || status === "shipped" || status === "delivered";
}

export function useCustomers(options: { enabled?: boolean } = {}) {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["customers", storeId],
    enabled: !!storeId && (options.enabled ?? true),
    queryFn: async (): Promise<CustomerAgg[]> => {
      if (!storeId) throw new Error("No store");
      // read all orders in pages of 1000, cap 20000
      const all: CustomerOrderRow[] = [];
      let offset = 0;
      const pageSize = 1000;
      const cap = 20000;
      while (offset < cap) {
        const { data, error } = await supabase
          .from("orders")
          .select("phone, customer_name, wilaya, total, status, created_at")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        const rows = data ?? [];
        all.push(...rows);
        if (rows.length < pageSize) break;
        offset += pageSize;
      }
      // blacklist (kept with id/reason/date so the profile can show and undo it)
      const { data: bl } = await supabase
        .from("blacklist")
        .select("id, phone, reason, created_at")
        .eq("store_id", storeId);
      const blacklistByPhone = new Map<string, CustomerBlacklistEntry>();
      for (const r of bl ?? []) {
        const entry: CustomerBlacklistEntry = {
          id: r.id,
          phone: r.phone,
          reason: r.reason,
          createdAt: r.created_at,
        };
        const k = phoneKey(entry.phone);
        if (k && !blacklistByPhone.has(k)) blacklistByPhone.set(k, entry);
      }

      const map = new Map<string, CustomerAgg>();
      let anon = 0;
      for (const o of all) {
        const phone = phoneKey(o.phone);
        const name = String(o.customer_name ?? "").trim();
        // One identity per phone (any format); phoneless orders group by name
        // instead of becoming a separate card each.
        const key = phone || (name ? `name:${name.toLowerCase()}` : `order:${anon++}`);
        const created = String(o.created_at ?? "");
        const cur = map.get(key);
        if (!cur) {
          map.set(key, {
            key,
            name,
            phone,
            wilaya: o.wilaya ?? "",
            orders: 1,
            total: Number(o.total ?? 0),
            delivered: o.status === "delivered" ? 1 : 0,
            returned: o.status === "returned" ? 1 : 0,
            confirmed: isConfirmedStatus(o.status) ? 1 : 0,
            firstDate: created,
            lastDate: created,
            blacklisted: blacklistByPhone.has(key),
            blacklist: blacklistByPhone.get(key) ?? null,
          });
        } else {
          cur.orders += 1;
          cur.total += Number(o.total ?? 0);
          if (o.status === "delivered") cur.delivered += 1;
          if (o.status === "returned") cur.returned += 1;
          if (isConfirmedStatus(o.status)) cur.confirmed += 1;
          if (created) {
            if (!cur.firstDate || created < cur.firstDate) cur.firstDate = created;
            if (created > cur.lastDate) cur.lastDate = created;
          }
          if (!cur.name && name) cur.name = name;
          if (!cur.wilaya && o.wilaya) cur.wilaya = o.wilaya;
          if (blacklistByPhone.has(key)) {
            cur.blacklisted = true;
            cur.blacklist = blacklistByPhone.get(key) ?? null;
          }
        }
      }
      return [...map.values()].sort((a, b) => b.total - a.total);
    },
  });
}

export function useCustomerNotes(phone: string | null) {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["customer_notes", storeId, phone],
    enabled: !!storeId && !!phone,
    queryFn: async (): Promise<CustomerNote[]> => {
      if (!storeId || !phone) throw new Error("No store");
      const { data, error } = await supabase
        .from("customer_notes")
        .select("*")
        .eq("store_id", storeId)
        .eq("customer_phone", phone)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAddCustomerNote() {
  const { storeId, user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { phone: string; body: string }) => {
      if (!storeId || !user) throw new Error("No store");
      const { error } = await supabase.from("customer_notes").insert({
        store_id: storeId,
        customer_phone: input.phone,
        author_id: user.id,
        body: input.body,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer_notes", storeId] });
    },
  });
}

export function useUpdateCustomerNote() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; body: string }) => {
      if (!storeId) throw new Error("No store");
      const { error } = await supabase
        .from("customer_notes")
        .update({ body: input.body, updated_at: new Date().toISOString() })
        .eq("id", input.id)
        .eq("store_id", storeId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer_notes", storeId] });
    },
  });
}

export function useDeleteCustomerNote() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!storeId) throw new Error("No store");
      const { error } = await supabase
        .from("customer_notes")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer_notes", storeId] });
    },
  });
}
