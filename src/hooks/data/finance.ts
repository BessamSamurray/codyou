import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { algeriaDateISO } from "@/lib/utils";

export function usePayouts() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["payouts", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase
        .from("payouts")
        .select("*")
        .eq("store_id", storeId)
        .order("paid_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

/**
 * Records a payout and links it to the shipments it covers (payout_id), so the
 * covered COD moves out of "awaiting" and fees become computable.
 */
export function useRecordPayout() {
  const { storeId, user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      carrier: string;
      amount: number;
      paidAt: string;
      note?: string;
      shipmentIds: string[];
    }) => {
      if (!storeId) throw new Error("No store");
      if (!input.shipmentIds.length) throw new Error("No shipments selected");
      const { data, error } = await supabase
        .from("payouts")
        .insert({
          store_id: storeId,
          carrier: input.carrier,
          amount: input.amount,
          paid_at: input.paidAt,
          note: input.note?.trim() || null,
          created_by: user?.id ?? null,
        })
        .select("*")
        .single();
      if (error) throw error;
      if (!data) throw new Error("Payout was not created");
      const payout = data;
      const { error: linkError } = await supabase
        .from("shipments")
        .update({ payout_id: payout.id })
        .in("id", input.shipmentIds)
        .eq("store_id", storeId);
      if (linkError) throw linkError;
      return payout;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payouts", storeId] });
      queryClient.invalidateQueries({ queryKey: ["shipments", storeId] });
    },
  });
}

/** Deletes a payout and unlinks its shipments (payout_id back to null). */
export function useDeletePayout() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!storeId) throw new Error("No store");
      // Unlink first so the delete works whether the FK is SET NULL or RESTRICT.
      await supabase
        .from("shipments")
        .update({ payout_id: null })
        .eq("payout_id", id)
        .eq("store_id", storeId);
      const { error } = await supabase
        .from("payouts")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payouts", storeId] });
      queryClient.invalidateQueries({ queryKey: ["shipments", storeId] });
    },
  });
}

export function useExpenses() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["expenses", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAdSpend() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["ad_spend", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase
        .from("ad_spend")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAddExpense() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { amount: number; category: string; note?: string }) => {
      if (!storeId) throw new Error("No store");
      const { error } = await supabase.from("expenses").insert({
        store_id: storeId,
        amount: input.amount,
        category: input.category,
        note: input.note ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expenses", storeId] });
    },
  });
}

export function useAddAdSpend() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { amount: number; platform: string; date?: string }) => {
      if (!storeId) throw new Error("No store");
      const { error } = await supabase.from("ad_spend").insert({
        store_id: storeId,
        amount: input.amount,
        platform: input.platform,
        date: input.date ?? algeriaDateISO(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ad_spend", storeId] });
    },
  });
}
