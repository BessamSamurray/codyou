import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";

export interface TeamMemberRow {
  user_id: string;
  role: string;
  display_name: string | null;
  email: string | null;
  joined_at: string | null;
}

export interface PendingInvite {
  id: string;
  store_id: string;
  store_name: string;
  role: string;
  email: string;
  created_at: string;
}

/** Store members for the active store; falls back to user_roles until the RPC is deployed. */
export function useTeamMembers() {
  const { storeId } = useAuth();
  return useQuery({
    queryKey: ["team_members", storeId],
    enabled: !!storeId,
    queryFn: async (): Promise<TeamMemberRow[]> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any).rpc("store_members", {
        p_store_id: storeId,
      });
      if (!error && Array.isArray(data)) return data as TeamMemberRow[];
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role, created_at")
        .eq("store_id", storeId!)
        .order("created_at", { ascending: true });
      if (rolesError) throw rolesError;
      return (roles ?? []).map((row) => ({
        user_id: row.user_id,
        role: row.role,
        display_name: null,
        email: null,
        joined_at: row.created_at ?? null,
      }));
    },
  });
}

/** Pending invitations addressed to the signed-in user's e-mail. */
export function useMyPendingInvites() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my_pending_invites", user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<PendingInvite[]> => {
      // The invite-acceptance migration may not be applied yet; an unknown RPC means no offers.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any).rpc("my_pending_invites");
      if (error) return [];
      return (data ?? []) as PendingInvite[];
    },
  });
}

export function useAcceptInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inviteId: string): Promise<string> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any).rpc("accept_team_invite", {
        p_invite_id: inviteId,
      });
      if (error) throw error;
      return String(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
    },
  });
}

export function useDeclineInvite() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inviteId: string) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any).rpc("decline_team_invite", {
        p_invite_id: inviteId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my_pending_invites", user?.id] });
    },
  });
}
