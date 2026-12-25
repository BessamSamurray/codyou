import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { normalizeInviteEmail, type TeamInvite, type TeamInviteRole } from "@/lib/team";

export function useTeamInvites() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["team_invites", storeId],
    enabled: !!storeId,
    queryFn: async (): Promise<TeamInvite[]> => {
      if (!storeId) throw new Error("No store");
      const { data, error } = await supabase
        .from("team_invites")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCreateTeamInvite() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { email: string; role: TeamInviteRole }) => {
      if (!storeId) throw new Error("No store");
      const { error } = await supabase.from("team_invites").insert({
        store_id: storeId,
        email: normalizeInviteEmail(input.email),
        role: input.role,
        status: "pending",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team_invites", storeId] });
    },
  });
}

export function useCancelTeamInvite() {
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inviteId: string) => {
      if (!storeId) throw new Error("No store");
      const { error } = await supabase
        .from("team_invites")
        .delete()
        .eq("id", inviteId)
        .eq("store_id", storeId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team_invites", storeId] });
    },
  });
}
