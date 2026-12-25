import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { asActiveStore } from "@/lib/store-access";
import {
  useAcceptInvite,
  useDeclineInvite,
  useMyPendingInvites,
  type PendingInvite,
} from "@/hooks/use-team";

/** Offer card for invitations addressed to the signed-in user's e-mail. */
export function PendingInvites() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { refreshStore } = useAuth();
  const { data: invites = [] } = useMyPendingInvites();
  const acceptInvite = useAcceptInvite();
  const declineInvite = useDeclineInvite();
  const [busyId, setBusyId] = useState<string | null>(null);

  if (invites.length === 0) return null;

  const roleLabel = (role: string) =>
    role === "owner"
      ? t.team.storeManager
      : role === "manager"
        ? t.team.manager
        : role === "stock_keeper"
          ? t.team.stockKeeper
          : t.team.agent;

  const handleAccept = async (invite: PendingInvite) => {
    setBusyId(invite.id);
    try {
      const joinedStoreId = await acceptInvite.mutateAsync(invite.id);
      const active = asActiveStore(await refreshStore());
      toast.success(t.team.inviteAccepted);
      if (!active || !active.storeId || active.storeId === joinedStoreId) {
        navigate({ to: "/dashboard", replace: true });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.team.inviteAcceptFailed);
    } finally {
      setBusyId(null);
    }
  };

  const handleDecline = async (invite: PendingInvite) => {
    setBusyId(invite.id);
    try {
      await declineInvite.mutateAsync(invite.id);
      toast.success(t.team.inviteDeclined);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.common.genericError);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex flex-col items-end gap-3 px-4">
      {invites.map((invite) => (
        <div
          key={invite.id}
          role="status"
          aria-live="polite"
          className="pointer-events-auto w-full max-w-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-xl"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[20px]">mail</span>
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="font-headline text-title-md text-on-surface">
                {t.team.inviteOfferTitle}
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                {t.team.inviteOfferBody
                  .replace("{store}", invite.store_name)
                  .replace("{role}", roleLabel(invite.role))}
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void handleDecline(invite)}
              disabled={busyId === invite.id}
              className="rounded-md bg-surface-container-low px-4 py-2 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
            >
              {t.team.declineInvite}
            </button>
            <button
              type="button"
              onClick={() => void handleAccept(invite)}
              disabled={busyId === invite.id}
              className="rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
            >
              {t.team.acceptInvite}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
