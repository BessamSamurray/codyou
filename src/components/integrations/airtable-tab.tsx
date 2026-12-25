import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { supabase } from "@/integrations/supabase/client";
import { asJsonObject } from "@/hooks/data/shared";
import {
  errorMessage,
  readInvokeError,
  relativeWhen,
  stringRecord,
  type AirtableBaseOption,
  type AirtableInvokeData,
  type AirtableSyncStatus,
  type AirtableTableOption,
  type SyncCounts,
} from "./shared";

const REQUIRED_MAPPING_KEYS = ["customerName", "phone", "wilaya", "product", "amount"] as const;

export function AirtableTab({ storeId }: { storeId: string }) {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [token, setToken] = useState("");
  const [bases, setBases] = useState<AirtableBaseOption[]>([]);
  const [baseId, setBaseId] = useState("");
  const [tables, setTables] = useState<AirtableTableOption[]>([]);
  const [tableId, setTableId] = useState("");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [syncFailed, setSyncFailed] = useState(false);
  const [syncFailedCount, setSyncFailedCount] = useState(0);
  const [syncErrors, setSyncErrors] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const {
    data: connection,
    isError: connectionError,
    refetch: refetchConnection,
  } = useQuery({
    queryKey: ["airtable_connection", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("carrier_connections")
        .select("status, settings")
        .eq("store_id", storeId!)
        .eq("carrier", "airtable")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const settings = asJsonObject(connection?.settings);
  const isConnected = connection?.status === "active";

  // Latest Airtable sync run (manual or the 10-minute auto-sync); airtable-sync
  // writes a carrier_logs row for every attempt. The security-definer RPC
  // exposes only the newest sync row to the store's owner/manager.
  const {
    data: lastSync,
    isError: lastSyncError,
    refetch: refetchLastSync,
  } = useQuery<AirtableSyncStatus | null>({
    queryKey: ["airtable_sync_status", storeId],
    enabled: !!storeId && isConnected,
    refetchInterval: 60_000,
    queryFn: async (): Promise<AirtableSyncStatus | null> => {
      if (!storeId) return null;
      const { data, error } = await supabase
        .rpc("latest_airtable_sync", { p_store_id: storeId })
        .maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
  });

  const readFunctionError = (e: unknown): Promise<string> =>
    readInvokeError(e, t.integrations.error);

  const showFunctionError = async (e: unknown) => {
    const message = await readFunctionError(e);
    toast.error(message);
    return message;
  };

  const invoke = async (body: Record<string, unknown>): Promise<AirtableInvokeData> => {
    const { data, error } = await supabase.functions.invoke("airtable-connect", {
      body: { store_id: storeId, token: token.trim() || undefined, ...body },
    });
    if (error) throw error;
    return (data ?? {}) as AirtableInvokeData;
  };

  const loadBases = async () => {
    setBusy(true);
    setLoadError(null);
    try {
      const data = await invoke({ action: "listBases" });
      setBases(data.bases ?? []);
      const onlyBase = data.bases?.[0];
      if (data.bases?.length === 1 && onlyBase) setBaseId(onlyBase.id);
    } catch (e) {
      setLoadError(await showFunctionError(e));
    } finally {
      setBusy(false);
    }
  };

  const [guessedByTable, setGuessedByTable] = useState<Record<
    string,
    Record<string, string>
  > | null>(null);

  const loadTables = async (forBaseId: string) => {
    setLoadError(null);
    try {
      const data = await invoke({ action: "listTables", baseId: forBaseId });
      const loadedTables = data.tables ?? [];
      const guessed = data.guessedByTable;
      setTables(loadedTables);
      setGuessedByTable(guessed ?? null);
      return { tables: loadedTables, guessedByTable: guessed };
    } catch (e) {
      setLoadError(await showFunctionError(e));
      return undefined;
    }
  };

  useEffect(() => {
    if (settings["baseId"] && bases.length === 0) {
      setBaseId(String(settings["baseId"]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connection?.settings]);

  // Load tables whenever a base is selected — including the single-base
  // auto-select in loadBases, which fires no change event.
  useEffect(() => {
    if (!baseId) {
      setTables([]);
      setTableId("");
      setBusy(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      setBusy(true);
      const res = await loadTables(baseId);
      if (cancelled) return;
      setBusy(false);
      if (!res) return;
      const savedTableId = settings["tableId"] ? String(settings["tableId"]) : "";
      const savedMapping = stringRecord(settings["mapping"]);
      if (savedTableId && res.tables.some((tb) => tb.id === savedTableId)) {
        setTableId(savedTableId);
        setMapping(savedMapping ?? res.guessedByTable?.[savedTableId] ?? {});
      } else if (res.tables.length === 1) {
        const only = res.tables[0]!;
        setTableId(only.id);
        setMapping(res.guessedByTable?.[only.id] ?? {});
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseId]);

  const onBaseChange = (nextBaseId: string) => {
    setBaseId(nextBaseId);
    setTableId("");
    setMapping({});
  };

  const onTableChange = (nextTableId: string) => {
    setTableId(nextTableId);
    const saved = stringRecord(settings["mapping"]);
    if (saved && settings["tableId"] === nextTableId) setMapping(saved);
    else setMapping(guessedByTable?.[nextTableId] ?? {});
  };

  // Manual fallback: re-fetch tables for the selected base without changing it.
  const reloadTables = () => {
    if (!baseId || busy) return;
    setBusy(true);
    void loadTables(baseId).finally(() => setBusy(false));
  };

  const save = async () => {
    if (!baseId || !tableId) {
      toast.error(t.integrations.airtableTable);
      return;
    }
    if (REQUIRED_MAPPING_KEYS.some((key) => !mapping[key]?.trim())) {
      toast.error(t.integrations.airtableMappingRequired);
      return;
    }
    setBusy(true);
    try {
      await invoke({ action: "save", baseId, tableId, mapping });
      toast.success(t.integrations.airtableConnected);
      await queryClient.invalidateQueries({ queryKey: ["airtable_connection", storeId] });
    } catch (e) {
      void showFunctionError(e);
    } finally {
      setBusy(false);
    }
  };

  const syncNow = async () => {
    setSyncing(true);
    setSyncResult(null);
    setSyncFailed(false);
    setSyncFailedCount(0);
    setSyncErrors([]);
    try {
      const { data, error } = await supabase.functions.invoke("airtable-sync", {
        body: { store_id: storeId },
      });
      if (error) throw error;
      const result = (data ?? {}) as SyncCounts;
      const msg = t.integrations.airtableSyncDone
        .replace("{created}", String(result.created ?? 0))
        .replace("{duplicates}", String(result.duplicates ?? 0))
        .replace("{failed}", String(result.failed ?? 0));
      const failedCount = result.failed ?? 0;
      const failed = failedCount > 0;
      setSyncResult(msg);
      setSyncFailed(failed);
      setSyncFailedCount(failedCount);
      setSyncErrors(result.errors ?? []);
      if (failed) toast.error(msg);
      else toast.success(msg);
    } catch (e) {
      void showFunctionError(e);
    } finally {
      await queryClient.invalidateQueries({ queryKey: ["orders", storeId] });
      await queryClient.invalidateQueries({ queryKey: ["airtable_sync_status", storeId] });
      setSyncing(false);
    }
  };

  const disconnect = async () => {
    const { error } = await supabase
      .from("carrier_connections")
      .update({ status: "paused" })
      .eq("store_id", storeId)
      .eq("carrier", "airtable");
    if (error) toast.error(errorMessage(error, t.integrations.error));
    else await queryClient.invalidateQueries({ queryKey: ["airtable_connection", storeId] });
  };

  const selectedTable = tables.find((tb) => tb.id === tableId);
  const fieldOptions = selectedTable?.fields ?? [];
  const destinations: Array<{ key: string; label: string; required?: boolean }> = [
    { key: "customerName", label: t.orders.customer, required: true },
    { key: "phone", label: t.orders.phone, required: true },
    { key: "wilaya", label: t.orders.wilaya, required: true },
    { key: "commune", label: t.integrations.commune },
    { key: "address", label: t.integrations.address },
    { key: "product", label: t.orders.product, required: true },
    { key: "quantity", label: t.products.quantity },
    { key: "amount", label: t.orders.amount, required: true },
    { key: "deliveryPrice", label: t.integrations.deliveryPrice },
    { key: "notes", label: t.orders.notes },
  ];
  const selectClass =
    "w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none";

  return (
    <div className="flex flex-col gap-gutter-lg rounded-b-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-headline text-title-lg text-on-surface">
          {t.integrations.appAirtable}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {isConnected && (
            <span className="rounded-full bg-accent-container px-3 py-1 font-headline text-label-sm text-on-accent-container">
              {t.integrations.airtableConnected}
            </span>
          )}
          {isConnected && lastSync && (
            <span
              data-testid="airtable-sync-status"
              role="status"
              title={lastSync.status === "error" ? (lastSync.message ?? undefined) : undefined}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-headline text-label-sm ${
                lastSync.status === "error"
                  ? "bg-error-container text-on-error-container"
                  : "bg-success-container text-on-success-container"
              }`}
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                {lastSync.status === "error" ? "error" : "check_circle"}
              </span>
              {(lastSync.status === "error"
                ? t.integrations.airtableLastSyncError
                : t.integrations.airtableLastSyncOk
              ).replace("{when}", relativeWhen(lastSync.created_at, lang))}
            </span>
          )}
          {isConnected && lastSync === null && (
            <span
              data-testid="airtable-sync-status"
              className="rounded-full border border-outline-variant bg-surface-container-low px-3 py-1 font-headline text-label-sm text-on-surface-variant"
            >
              {t.integrations.airtableNoSyncRuns}
            </span>
          )}
        </div>
      </div>
      <p className="font-body text-body-md text-on-surface-variant">
        {t.integrations.appAirtableDesc}
      </p>

      {(connectionError || lastSyncError) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-error"
        >
          <span>{t.integrations.loadError}</span>
          <button
            type="button"
            onClick={() => {
              void refetchConnection();
              void refetchLastSync();
            }}
            className="rounded-md border border-outline-variant px-3 py-1 font-headline text-label-sm text-on-surface hover:bg-surface-container-lowest"
          >
            {t.common.retry}
          </button>
        </div>
      )}

      <label className="flex flex-col gap-1.5">
        <span className="font-headline text-label-md text-on-surface">
          {t.integrations.airtableToken}
        </span>
        <input
          type="password"
          autoComplete="off"
          dir="ltr"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="pat..."
          className={selectClass}
        />
      </label>

      <div className="flex flex-wrap items-end gap-gutter-md">
        <button
          type="button"
          onClick={loadBases}
          disabled={busy || (!token.trim() && !isConnected)}
          className="rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
        >
          {t.integrations.airtableLoadBases}
        </button>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="font-headline text-label-md text-on-surface">
          {t.integrations.airtableBase}
        </span>
        <select
          value={baseId}
          onChange={(e) => void onBaseChange(e.target.value)}
          className={selectClass}
          dir="ltr"
        >
          <option value="">—</option>
          {bases.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="font-headline text-label-md text-on-surface">
          {t.integrations.airtableTable}
        </span>
        <select
          value={tableId}
          onChange={(e) => void onTableChange(e.target.value)}
          className={selectClass}
          dir="ltr"
        >
          <option value="">—</option>
          {tables.map((tb) => (
            <option key={tb.id} value={tb.id}>
              {tb.name}
            </option>
          ))}
        </select>
      </label>

      {bases.length > 0 && !baseId && (
        <p className="font-body text-body-sm text-on-surface-variant">
          {t.integrations.airtableChooseBase}
        </p>
      )}
      {baseId && (
        <div className="flex flex-wrap items-center gap-3" data-testid="airtable-table-status">
          {loadError ? (
            <p role="alert" className="font-body text-body-sm text-error">
              {loadError}
            </p>
          ) : busy ? (
            <p className="font-body text-body-sm text-on-surface-variant">
              {t.integrations.airtableLoadingTables}
            </p>
          ) : tables.length === 0 ? (
            <>
              <p className="font-body text-body-sm text-on-surface-variant">
                {t.integrations.airtableNoTables}
              </p>
              <button
                type="button"
                onClick={reloadTables}
                className="rounded-md border border-outline-variant px-3 py-1 font-headline text-label-sm text-on-surface transition-colors hover:bg-surface-container-highest"
              >
                {t.integrations.airtableLoadTables}
              </button>
            </>
          ) : (
            <p className="font-body text-body-sm text-on-surface-variant">
              {t.integrations.airtableTablesLoaded.replace("{count}", String(tables.length))}
            </p>
          )}
        </div>
      )}

      {selectedTable && (
        <div className="flex flex-col gap-3">
          <h3 className="font-headline text-title-md text-on-surface">
            {t.integrations.airtableMapping}
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {destinations.map((d) => (
              <label key={d.key} className="flex flex-col gap-1.5">
                <span className="font-body text-label-md text-on-surface-variant">
                  {d.label} {d.required ? "*" : ""}
                </span>
                <select
                  value={mapping[d.key] ?? ""}
                  onChange={(e) => setMapping((m) => ({ ...m, [d.key]: e.target.value }))}
                  className={selectClass}
                  dir="ltr"
                >
                  <option value="">—</option>
                  {fieldOptions.map((f) => (
                    <option key={f.id} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-gutter-md">
        <button
          type="button"
          onClick={save}
          disabled={busy || !baseId || !tableId}
          className="rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
        >
          {t.integrations.airtableSave}
        </button>
        <button
          type="button"
          onClick={syncNow}
          disabled={syncing || !isConnected}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[18px]">sync</span>
          {syncing ? t.common.loading : t.integrations.airtableSyncNow}
        </button>
        {isConnected && (
          <button
            type="button"
            onClick={disconnect}
            className="rounded-md border border-outline-variant px-4 py-2 font-headline text-label-md text-on-surface-variant transition-colors hover:bg-surface-container-low"
          >
            {t.integrations.airtableDisconnect}
          </button>
        )}
      </div>
      <p className="font-body text-body-sm text-on-surface-variant">
        {t.integrations.airtableAutoSyncNote}
      </p>
      {isConnected && lastSync?.status === "error" && lastSync.message && (
        <p role="alert" className="font-body text-body-sm text-error">
          {lastSync.message}
        </p>
      )}
      {syncResult && (
        <p
          role={syncFailed ? "alert" : "status"}
          className={`font-body text-body-md ${syncFailed ? "text-error" : "text-on-surface"}`}
        >
          {syncResult}
        </p>
      )}
      {syncErrors.length > 0 && (
        <div role="alert" className="font-body text-body-sm text-error">
          <p>{t.integrations.importPartialErrors.replace("{count}", String(syncFailedCount))}</p>
          <ul className="mt-1 list-disc space-y-0.5 ps-5">
            {syncErrors.slice(0, 5).map((message, i) => (
              <li key={`${i}-${message}`}>{message}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
