import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/health")({
  component: () => (
    <RequireAuth>
      <HealthPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Health — COD YOU" }] }),
});

type CheckStatus = "pending" | "ok" | "error";

interface CheckResult {
  label: string;
  status: CheckStatus;
  detail: string;
}

function HealthPage() {
  const { storeId } = useAuth();
  const [checks, setChecks] = useState<CheckResult[]>([
    { label: "Supabase session", status: "pending", detail: "Checking..." },
    { label: "Dashboard stats RPC", status: "pending", detail: "Checking..." },
    { label: "Product image storage", status: "pending", detail: "Checking..." },
  ]);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      const results: CheckResult[] = [];

      try {
        const { data, error } = await supabase.auth.getSession();
        results.push({
          label: "Supabase session",
          status: error || !data.session ? "error" : "ok",
          detail: error ? error.message : data.session ? "Session available" : "No active session",
        });
      } catch (error) {
        results.push({
          label: "Supabase session",
          status: "error",
          detail: error instanceof Error ? error.message : "Unknown error",
        });
      }

      if (!storeId) {
        results.push({
          label: "Dashboard stats RPC",
          status: "error",
          detail: "No active store",
        });
      } else {
        try {
          const { error } = await supabase.rpc("get_dashboard_stats", {
            _store_id: storeId,
          });
          results.push({
            label: "Dashboard stats RPC",
            status: error ? "error" : "ok",
            detail: error ? error.message : "RPC responded successfully",
          });
        } catch (error) {
          results.push({
            label: "Dashboard stats RPC",
            status: "error",
            detail: error instanceof Error ? error.message : "Unknown error",
          });
        }
      }

      try {
        const { error } = await supabase.storage
          .from("logos")
          .list(`${storeId}/products`, { limit: 1 });
        results.push({
          label: "Product image storage",
          status: error ? "error" : "ok",
          detail: error ? error.message : "Storage bucket reachable",
        });
      } catch (error) {
        results.push({
          label: "Product image storage",
          status: "error",
          detail: error instanceof Error ? error.message : "Unknown error",
        });
      }

      if (!cancelled) setChecks(results);
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-lg">
        <h1 className="font-headline text-headline-lg text-on-surface">System health</h1>
        <div className="grid gap-gutter-md md:grid-cols-3">
          {checks.map((check) => (
            <article
              key={check.label}
              className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-headline text-title-md text-on-surface">{check.label}</h2>
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 font-body text-label-sm ${
                    check.status === "ok"
                      ? "bg-success-container text-on-success-container"
                      : check.status === "error"
                        ? "bg-error-container text-on-error-container"
                        : "bg-surface-container text-on-surface-variant"
                  }`}
                >
                  {check.status}
                </span>
              </div>
              <p className="mt-3 font-body text-body-md text-on-surface-variant">{check.detail}</p>
            </article>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
