import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import type { Database } from "@/integrations/supabase/types";

export function useShipments() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["shipments", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase
        .from("shipments")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCreateShipment() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      orderId: string;
      carrier: string;
      trackingNumber?: string;
      codAmount?: number;
    }) => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase
        .from("shipments")
        .insert({
          store_id: storeId,
          order_id: input.orderId,
          carrier: input.carrier,
          tracking_number: input.trackingNumber || null,
          cod_amount: input.codAmount ?? 0,
          status: "pending",
        })
        .select("*")
        .single();
      if (error) throw error;
      if (!data) throw new Error("Shipment was not created");
      // update order carrier/status to shipped? keep status change separate
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shipments", storeId] });
    },
  });
}

export function useUpdateShipment() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      status?: string;
      tracking_number?: string;
      collected?: boolean;
      attempt_count?: number;
      failure_reason?: string | null;
    }) => {
      if (!storeId) throw new Error("No store");
      const patch: Record<string, unknown> = {};
      if (input.status) patch["status"] = input.status;
      if (input.tracking_number !== undefined) patch["tracking_number"] = input.tracking_number;
      if (input.collected !== undefined) {
        patch["collected"] = input.collected;
        if (input.collected) patch["collected_at"] = new Date().toISOString();
      }
      if (input.attempt_count !== undefined) patch["attempt_count"] = input.attempt_count;
      if (input.failure_reason !== undefined) patch["failure_reason"] = input.failure_reason;
      if (input.attempt_count !== undefined || input.failure_reason !== undefined) {
        patch["last_attempt_at"] = new Date().toISOString();
      }
      const { error } = await supabase
        .from("shipments")
        .update(patch as never)
        .eq("id", input.id)
        .eq("store_id", storeId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shipments", storeId] });
    },
  });
}
