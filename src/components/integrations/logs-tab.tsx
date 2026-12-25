import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { supabase } from "@/integrations/supabase/client";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { LocalDate } from "@/components/local-date";
import type { Database } from "@/integrations/supabase/types";
import type { T } from "./shared";

function statusLabel(s: string, t: T) {
  if (s === "accepted") return t.integrations.accepted;
  if (s === "rejected") return t.integrations.rejected;
  if (s === "duplicate") return t.integrations.duplicate;
  return s;
}
function statusClass(s: string) {
  if (s === "accepted") return "bg-accent-container text-on-accent-container";
  if (s === "rejected") return "bg-error-container text-on-error-container";
  if (s === "duplicate") return "bg-warning-container text-on-warning-container";
  return "bg-surface-container-low text-on-surface-variant";
}

export function LogsTab({ storeId }: { storeId: string }) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<
    Database["public"]["Tables"]["intake_logs"]["Row"] | null
  >(null);
  const payloadDialogRef = useModalA11y<HTMLDivElement>(Boolean(selected), () => setSelected(null));
  const {
    data: logs = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["intake_logs", storeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("intake_logs")
        .select("id, source, status, error, payload, created_at")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as unknown as Database["public"]["Tables"]["intake_logs"]["Row"][];
    },
  });

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <h2 className="font-headline text-title-lg text-on-surface">{t.integrations.intakeLogs}</h2>
        {isLoading ? (
          <p className="mt-4 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </p>
        ) : isError ? (
          <div
            role="alert"
            className="mt-4 flex flex-col items-center gap-2 text-center font-body text-body-md text-error"
          >
            <p>{t.integrations.loadError}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-md border border-outline-variant px-3 py-1.5 font-headline text-label-sm text-on-surface hover:bg-surface-container-low"
            >
              {t.common.retry}
            </button>
          </div>
        ) : logs.length === 0 ? (
          <p className="mt-4 text-center font-body text-body-md text-on-surface-variant">
            {t.integrations.noLogs}
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-start">
              <thead className="border-b border-outline-variant bg-surface-container-low">
                <tr>
                  {[
                    t.integrations.source,
                    t.integrations.logStatus,
                    t.integrations.logError,
                    t.integrations.logTime,
                    t.integrations.details,
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 font-body text-label-md text-on-surface-variant"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-body text-body-md text-on-surface">{l.source}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-body text-label-sm ${statusClass(l.status)}`}
                      >
                        {statusLabel(l.status, t)}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-body text-label-sm text-on-surface-variant">
                      {l.error ?? "—"}
                    </td>
                    <td className="px-4 py-3 font-body text-label-sm text-on-surface-variant">
                      <LocalDate value={l.created_at} />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelected(l)}
                        className="rounded-md bg-surface-container-low px-3 py-1.5 font-headline text-label-sm text-on-surface"
                      >
                        {t.common.view}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div
            ref={payloadDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="integration-payload-title"
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl outline-none"
          >
            <div className="flex items-center justify-between">
              <h2
                id="integration-payload-title"
                className="font-headline text-title-lg text-on-surface"
              >
                {t.integrations.payload}
              </h2>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label={t.integrations.close}
                className="text-on-surface-variant hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <pre
              className="mt-3 max-h-96 overflow-auto rounded-md bg-surface-container-low p-3 font-mono text-mono-md text-on-surface"
              dir="ltr"
            >
              {JSON.stringify(selected.payload, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
