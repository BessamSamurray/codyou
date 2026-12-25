import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/require-auth";
import { RequireRole } from "@/components/require-role";
import { DashboardShell } from "@/components/dashboard-shell";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import {
  useCancelTeamInvite,
  useCreateTeamInvite,
  useTeamInvites,
  useUserRole,
} from "@/hooks/use-data";
import { useTeamMembers } from "@/hooks/use-team";
import {
  filterTeamMembers,
  isInviteDuplicateError,
  isValidInviteEmail,
  normalizeInviteEmail,
  TEAM_INVITE_ROLES,
  type TeamInviteRole,
  type TeamMemberFilter,
} from "@/lib/team";

export const Route = createFileRoute("/team")({
  component: () => (
    <RequireAuth>
      <RequireRole permission="store.team">
        <TeamPage />
      </RequireRole>
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Team — COD YOU" }] }),
});

interface Member {
  id: string;
  name: string;
  role: string;
  roleKey: string;
  phone: string;
  status: "active" | "pending";
  tone: "primary" | "accent" | "warning" | "primary-container";
  metric?: string | undefined;
  inviteId?: string | undefined;
}

const fieldClass =
  "w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

function initials(name: string, fallback: string) {
  return (name.trim()[0] ?? fallback).toUpperCase();
}

export function TeamPage() {
  const { t } = useLanguage();
  const { storeId, user } = useAuth();
  const { data: userRole } = useUserRole();
  const { data: invites = [] } = useTeamInvites();
  const { data: teamMembers = [] } = useTeamMembers();
  const createInvite = useCreateTeamInvite();
  const cancelInvite = useCancelTeamInvite();
  const canManage = userRole === "owner" || userRole === "manager";

  const [filter, setFilter] = useState<TeamMemberFilter>("all");
  const [inviteOpen, setInviteOpen] = useState(false);
  const inviteDialogRef = useModalA11y<HTMLDivElement>(inviteOpen, () => setInviteOpen(false));
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<TeamInviteRole>("agent");
  const [inviteError, setInviteError] = useState("");

  const ROLE_LABEL: Record<string, string> = {
    owner: t.team.storeManager,
    manager: t.team.manager,
    agent: t.team.agent,
    stock_keeper: t.team.stockKeeper,
  };

  const { data: orders = [] } = useQuery({
    queryKey: ["team_orders", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("orders")
        .select("assigned_to, status")
        .eq("store_id", storeId!);
      if (error) throw error;
      return data ?? [];
    },
  });

  const confirmationsByUser = new Map<string, number>();
  for (const o of orders as any[]) {
    if (
      o.assigned_to &&
      (o.status === "confirmed" || o.status === "shipped" || o.status === "delivered")
    ) {
      confirmationsByUser.set(o.assigned_to, (confirmationsByUser.get(o.assigned_to) ?? 0) + 1);
    }
  }

  const members: Member[] = [];
  for (const member of teamMembers) {
    const email = member.email ?? (member.user_id === user?.id ? (user?.email ?? null) : null);
    const name =
      (member.display_name ?? "").trim() || email?.split("@")[0] || t.team.memberFallback;
    const confirmations = confirmationsByUser.get(member.user_id) ?? 0;
    members.push({
      id: member.user_id,
      name,
      role: ROLE_LABEL[member.role] ?? member.role,
      roleKey: member.role,
      phone: email ?? "",
      status: "active",
      tone:
        member.role === "owner"
          ? "primary"
          : member.role === "manager"
            ? "primary-container"
            : "accent",
      metric:
        confirmations > 0
          ? t.team.confirmationsCount.replace("{count}", String(confirmations))
          : undefined,
    });
  }
  for (const invite of invites) {
    if (invite.status !== "pending") continue;
    members.push({
      id: `invite-${invite.id}`,
      inviteId: invite.id,
      name: String(invite.email).split("@")[0] ?? "",
      role: ROLE_LABEL[String(invite.role)] ?? String(invite.role),
      roleKey: String(invite.role),
      phone: String(invite.email),
      status: "pending",
      tone: "warning",
    });
  }

  const total = members.length;
  const activeAgents = members.filter((m) => m.roleKey === "agent" && m.status === "active").length;
  const pending = members.filter((m) => m.status === "pending").length;
  const visibleMembers = filterTeamMembers(members, filter);

  const filters: { key: TeamMemberFilter; label: string }[] = [
    { key: "all", label: t.team.all },
    { key: "agent", label: t.team.phoneConfirm },
    { key: "stock_keeper", label: t.team.shipping },
  ];

  const toneClass = (tone: Member["tone"]) =>
    tone === "primary"
      ? "bg-primary text-on-primary"
      : tone === "accent"
        ? "bg-accent-container text-on-accent-container"
        : tone === "warning"
          ? "bg-warning-container text-on-warning-container"
          : "bg-primary-container text-on-primary-container";

  const statusBadge = (m: Member) => {
    if (m.status === "pending") return "bg-warning-container text-on-warning-container";
    if (m.roleKey === "owner") return "bg-accent-container text-on-accent-container";
    return "bg-accent-container text-on-accent-container";
  };
  const statusLabel = (m: Member) => {
    if (m.status === "pending") return t.team.pending;
    if (m.roleKey === "owner") return t.team.active;
    return t.team.active;
  };

  const openInviteDialog = () => {
    setInviteEmail("");
    setInviteRole("agent");
    setInviteError("");
    setInviteOpen(true);
  };

  const handleInvite = async () => {
    const email = normalizeInviteEmail(inviteEmail);
    if (!isValidInviteEmail(email)) {
      setInviteError(t.team.invalidEmail);
      return;
    }
    try {
      await createInvite.mutateAsync({ email, role: inviteRole });
      setInviteOpen(false);
      toast.success(t.team.inviteCreated, { description: t.team.invitePendingNote });
    } catch (error) {
      if (isInviteDuplicateError(error)) {
        setInviteError(t.team.inviteExists);
        return;
      }
      toast.error(error instanceof Error ? error.message : t.common.genericError);
    }
  };

  const handleCancelInvite = async (inviteId: string) => {
    try {
      await cancelInvite.mutateAsync(inviteId);
      toast.success(t.team.inviteCanceled);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.common.genericError);
    }
  };

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <section className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-3 items-stretch">
          <article className="flex h-full items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.team.totalMembers}
              </span>
              <span className="font-headline text-headline-md tabular-nums text-on-surface">
                {t.team.membersCount.replace("{count}", String(total))}
              </span>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[20px]">group</span>
            </span>
          </article>
          <article className="flex h-full items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.team.activeAgents}
              </span>
              <span className="font-headline text-headline-md tabular-nums text-primary">
                {t.team.activeAgentsCount.replace("{count}", String(activeAgents))}
              </span>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-accent-container text-on-accent-container">
              <span className="material-symbols-outlined text-[20px]">support_agent</span>
            </span>
          </article>
          <article className="flex h-full items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.team.pendingInvites}
              </span>
              <span className="font-headline text-headline-md tabular-nums text-warning">
                {pending === 1
                  ? t.team.oneInvite
                  : t.team.invitesCount.replace("{count}", String(pending))}
              </span>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-warning-container text-on-warning-container">
              <span className="material-symbols-outlined text-[20px]">mail</span>
            </span>
          </article>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {filters.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                aria-pressed={filter === item.key}
                className={
                  filter === item.key
                    ? "rounded-full bg-primary px-4 py-2 font-headline text-label-md text-on-primary"
                    : "rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2 font-body text-label-md text-on-surface-variant hover:bg-surface-container-low"
                }
              >
                {item.label}
              </button>
            ))}
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openInviteDialog}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary transition-colors hover:bg-success"
            >
              <span className="material-symbols-outlined text-[18px]">person_add</span>
              {t.team.invite}
            </button>
          )}
        </section>

        <section className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
          {visibleMembers.length === 0 && (
            <p className="col-span-full rounded-xl border border-dashed border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
              {t.team.noMembers}
            </p>
          )}
          {visibleMembers.map((m) => (
            <article
              key={m.id}
              className="flex h-full items-center justify-between gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm"
            >
              <div className="flex items-center gap-gutter-md">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-headline text-title-md ${toneClass(m.tone)}`}
                >
                  {initials(m.name, t.team.initialFallback)}
                </span>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <h2 className="font-headline text-title-md text-on-surface">{m.name}</h2>
                    <span className="rounded-full bg-surface-container-low px-2.5 py-0.5 font-body text-label-sm text-on-surface-variant">
                      {m.role}
                    </span>
                    {m.roleKey === "owner" && (
                      <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-body text-label-sm text-on-primary-container">
                        {t.team.storeManager}
                      </span>
                    )}
                  </div>
                  <span
                    className="font-mono text-mono-md tabular-nums text-on-surface-variant"
                    dir="ltr"
                  >
                    {m.phone}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {m.metric ? (
                  <span className="font-headline text-label-md tabular-nums text-primary">
                    {m.metric} {t.team.today}
                  </span>
                ) : (
                  <span
                    className={`rounded-full px-3 py-1 font-body text-label-sm ${statusBadge(m)}`}
                  >
                    {statusLabel(m)}
                  </span>
                )}
                {canManage && m.inviteId && m.status === "pending" && (
                  <button
                    type="button"
                    onClick={() => void handleCancelInvite(m.inviteId!)}
                    disabled={cancelInvite.isPending}
                    aria-label={t.team.cancelInvite}
                    title={t.team.cancelInvite}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-outline-variant text-on-surface-variant transition-colors hover:bg-error-container hover:text-on-error-container disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>
      </div>

      {inviteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-invite-title"
        >
          <div
            ref={inviteDialogRef}
            tabIndex={-1}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl outline-none"
          >
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="flex flex-col gap-1">
                <h2 id="team-invite-title" className="font-headline text-title-lg text-on-surface">
                  {t.team.inviteDialogTitle}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {t.team.inviteDialogSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label={t.common.close}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-headline text-label-md text-on-surface">
                  {t.team.inviteEmail}
                </span>
                <input
                  type="email"
                  dir="ltr"
                  value={inviteEmail}
                  onChange={(event) => {
                    setInviteEmail(event.target.value);
                    setInviteError("");
                  }}
                  placeholder={t.team.inviteEmailPlaceholder}
                  className={fieldClass}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-headline text-label-md text-on-surface">
                  {t.team.inviteRole}
                </span>
                <select
                  value={inviteRole}
                  onChange={(event) => setInviteRole(event.target.value as TeamInviteRole)}
                  className={fieldClass}
                >
                  {TEAM_INVITE_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABEL[role]}
                    </option>
                  ))}
                </select>
              </label>

              {inviteError && <p className="font-body text-label-md text-error">{inviteError}</p>}
            </div>

            <div className="mt-5 flex items-center justify-between gap-gutter-md border-t border-outline-variant pt-4">
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="rounded-md bg-surface-container-low px-4 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => void handleInvite()}
                disabled={createInvite.isPending}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">person_add</span>
                {t.team.inviteSubmit}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
