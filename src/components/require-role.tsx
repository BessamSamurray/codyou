import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { hasPermission, hasAnyPermission, roleLevel, type Role, type Permission } from "@/lib/rbac";
import { Skeleton } from "@/components/ui/skeleton";

type RequireRoleProps = {
  children?: React.ReactNode;
  role?: Role;
  roles?: Role[];
  permission?: Permission;
  permissions?: Permission[];
};

function isAuthorized(
  userRole: Role | null,
  role?: Role,
  roles?: Role[],
  permission?: Permission,
  permissions?: Permission[],
): boolean {
  if (!userRole) return false;

  if (role) return userRole === role;
  if (roles) return roles.includes(userRole);
  if (permission) return hasPermission(userRole, permission);
  if (permissions) return hasAnyPermission(userRole, permissions);
  return true;
}

export function RequireRole({ children, role, roles, permission, permissions }: RequireRoleProps) {
  const { t } = useLanguage();
  const { userRole, loading, storeLoaded } = useAuth();
  const navigate = useNavigate();
  const [authorized, setAuthorized] = useState<boolean | null>(null);

  useEffect(() => {
    if (loading || !storeLoaded) return;
    setAuthorized(isAuthorized(userRole, role, roles, permission, permissions));
  }, [loading, storeLoaded, userRole, role, roles, permission, permissions]);

  useEffect(() => {
    if (authorized === false) {
      navigate({ to: "/dashboard", replace: true });
    }
  }, [authorized, navigate]);

  if (loading || !storeLoaded || authorized === null) {
    return (
      <div className="min-h-screen bg-surface font-body text-on-surface" aria-busy="true">
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 lg:grid-cols-[92px_minmax(0,1fr)]">
          <aside className="sticky top-0 hidden h-screen flex-col justify-between gap-4 border-l border-outline-variant bg-surface-container-lowest px-2.5 py-5 lg:flex">
            <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-5">
              <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
              <div className="flex w-full flex-col gap-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-[52px] w-full rounded-xl" />
                ))}
              </div>
            </div>
            <div className="flex w-full flex-col items-center gap-2 border-t border-outline-variant pt-3">
              <Skeleton className="h-9 w-9 rounded-full" />
              <Skeleton className="h-9 w-9 rounded-lg" />
            </div>
          </aside>
          <div className="flex min-w-0 flex-col">
            <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-gutter-md border-b border-outline-variant bg-surface px-page-margin py-3 lg:hidden">
              <Skeleton className="h-10 w-10 rounded-full" />
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-10 w-10 rounded-full" />
            </header>
            <header className="sticky top-0 z-30 hidden h-[72px] items-center border-b border-outline-variant bg-surface px-6 py-4 lg:flex">
              <Skeleton className="h-8 w-56" />
            </header>
            <main className="flex min-h-[60vh] flex-1 flex-col items-center justify-center gap-gutter-md px-4">
              <span className="h-10 w-10 animate-spin rounded-full border-2 border-outline-variant border-t-primary" />
              <span className="font-body text-body-md text-on-surface-variant">
                {t.common.loading}
              </span>
            </main>
          </div>
        </div>
        <nav
          className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-md grid-cols-5 gap-1 border-t border-outline-variant bg-surface-container-lowest px-2 py-2 lg:hidden"
          aria-hidden="true"
        >
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-md" />
          ))}
        </nav>
      </div>
    );
  }

  if (authorized === false) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-8 text-center shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-error-container text-on-error-container mx-auto mb-4">
              <span className="material-symbols-outlined text-[32px]">error</span>
            </span>
            <h2 className="font-headline text-headline-md text-on-surface">
              {t.common.accessDenied ?? "Access denied"}
            </h2>
            <p className="mt-2 font-body text-body-md text-on-surface-variant">
              {t.common.accessDeniedDesc ?? "You don't have permission to access this page."}
            </p>
            <button
              type="button"
              onClick={() => navigate({ to: "/dashboard", replace: true })}
              className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success"
            >
              {t.common.goHome ?? "Go to dashboard"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
