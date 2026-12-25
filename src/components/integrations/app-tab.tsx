import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { supabase } from "@/integrations/supabase/client";
import { asJsonObject } from "@/hooks/data/shared";
import type { AppConfig } from "./app-configs";
import { configuredSecretFields } from "./app-configs";
import { ENDPOINTS } from "./endpoints";
import { SHEETS_APPS_SCRIPT } from "./sheets-script";
import { copy, errorMessage, readInvokeError, relativeWhen } from "./shared";

interface HubResponse {
  ok?: boolean;
  error?: string;
  message?: string;
  skipped?: boolean;
  checkout_url?: string;
}

export function AppIntegrationTab({ storeId, config }: { storeId: string; config: AppConfig }) {
  const { t, lang } = useLanguage();
  const qc = useQueryClient();

  const {
    data: integration,
    isError: loadError,
    refetch,
  } = useQuery({
    queryKey: ["integration", storeId, config.app],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("integrations")
        .select("id, status, settings, updated_at")
        .eq("store_id", storeId)
        .eq("type", config.app)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const settings = asJsonObject(integration?.settings);
  const configuredSecrets = configuredSecretFields(settings);
  const isConnected = integration?.status === "active";

  const [values, setValues] = useState<Record<string, string>>({});
  const hydratedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!integration) {
      if (hydratedRef.current !== "empty") {
        hydratedRef.current = "empty";
        setValues({});
      }
      return;
    }
    const key = `${String(integration.id)}:${String(integration.updated_at ?? "")}`;
    if (hydratedRef.current === key) return;
    hydratedRef.current = key;
    const raw = asJsonObject(integration.settings);
    const next: Record<string, string> = {};
    for (const field of config.fields) {
      if (field.secret) continue;
      const value = raw[field.key];
      next[field.key] = typeof value === "string" ? value : "";
    }
    setValues(next);
  }, [integration, config]);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [result, setResult] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const collect = () => {
    const settingsInput: Record<string, string> = {};
    const secretsInput: Record<string, string> = {};
    for (const field of config.fields) {
      const value = (values[field.key] ?? "").trim();
      if (field.secret) {
        if (value) secretsInput[field.key] = value;
      } else {
        settingsInput[field.key] = value;
      }
    }
    return { settings: settingsInput, secrets: secretsInput };
  };

  const invokeHub = async (payload: Record<string, unknown>): Promise<HubResponse> => {
    const { data, error } = await supabase.functions.invoke("integration-hub", {
      body: { store_id: storeId, app: config.app, ...payload },
    });
    if (error) throw error;
    return (data ?? {}) as HubResponse;
  };

  const describeError = async (error: unknown): Promise<string> => {
    if (error && typeof error === "object" && "context" in error) {
      const message = await readInvokeError(error, "");
      if (message) return message;
    }
    return errorMessage(error, t.integrations.error);
  };

  const showError = async (error: unknown) => {
    const message = await describeError(error);
    setResult({ tone: "error", text: message });
    toast.error(message);
    return message;
  };

  const invalidate = () => qc.invalidateQueries({ queryKey: ["integration", storeId, config.app] });

  const save = async () => {
    setSaving(true);
    setResult(null);
    try {
      const { settings: nextSettings, secrets } = collect();
      const data = await invokeHub({ action: "save", settings: nextSettings, secrets });
      if (data.ok === false) throw new Error(data.error ?? t.integrations.error);
      toast.success(t.integrations.appSaved);
      await invalidate();
    } catch (error) {
      await showError(error);
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    setResult(null);
    try {
      const { settings: nextSettings, secrets } = collect();
      const data = await invokeHub({ action: "test", settings: nextSettings, secrets });
      const message =
        data.message ?? (data.ok ? t.integrations.appTestOk : t.integrations.appTestFailed);
      if (data.ok) {
        setResult({ tone: "ok", text: message });
        toast.success(message);
      } else {
        setResult({ tone: "error", text: message });
        toast.error(message);
      }
    } catch (error) {
      await showError(error);
    } finally {
      setTesting(false);
    }
  };

  const syncNow = async () => {
    setSyncing(true);
    setResult(null);
    try {
      const data = await invokeHub({ action: "sync" });
      const message =
        data.message ?? (data.ok ? t.integrations.appSyncDone : t.integrations.appSyncFailed);
      if (data.ok) {
        setResult({ tone: "ok", text: message });
        toast.success(message);
      } else {
        setResult({ tone: "error", text: message });
        toast.error(message);
      }
      await invalidate();
    } catch (error) {
      await showError(error);
    } finally {
      setSyncing(false);
    }
  };

  const disconnect = async () => {
    setDisconnecting(true);
    try {
      await invokeHub({ action: "disconnect" });
      toast.success(t.integrations.appDisconnected);
      await invalidate();
    } catch (error) {
      await showError(error);
    } finally {
      setDisconnecting(false);
    }
  };

  const [checkoutOrderId, setCheckoutOrderId] = useState("");
  const [creatingCheckout, setCreatingCheckout] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);

  const showCheckout = Boolean(config.showChargilyCheckout);
  const { data: orderOptions = [] } = useQuery({
    queryKey: ["integration_orders", storeId],
    enabled: showCheckout,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, number, customer_name, total, status, flags")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as Array<{
        id: string;
        number: string | null;
        customer_name: string | null;
        total: number | null;
        status: string;
        flags: unknown;
      }>;
    },
  });
  const payableOrders = orderOptions.filter((order) => {
    if (order.status !== "new" && order.status !== "confirmed") return false;
    const flags = asJsonObject(order.flags);
    return flags["paid"] !== true;
  });
  const selectedOrderId = checkoutOrderId || payableOrders[0]?.id || "";

  const createCheckout = async () => {
    if (!selectedOrderId) return;
    setCreatingCheckout(true);
    setResult(null);
    setCheckoutUrl(null);
    try {
      const data = await invokeHub({ action: "create_checkout", order_id: selectedOrderId });
      if (data.ok === false || !data.checkout_url) {
        throw new Error(data.error ?? data.message ?? t.integrations.error);
      }
      setCheckoutUrl(data.checkout_url);
      setResult({ tone: "ok", text: t.integrations.appChargilyReady });
      toast.success(t.integrations.appChargilyReady);
      await qc.invalidateQueries({ queryKey: ["integration_orders", storeId] });
    } catch (error) {
      await showError(error);
    } finally {
      setCreatingCheckout(false);
    }
  };

  const inputClass =
    "w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none";
  const lastSyncAt = typeof settings["last_sync_at"] === "string" ? settings["last_sync_at"] : "";
  const lastSyncCount =
    typeof settings["last_sync_count"] === "string" ? settings["last_sync_count"] : "";
  const chargilyWebhook = `${ENDPOINTS.chargily}&store=${storeId}`;

  return (
    <div className="flex flex-col gap-gutter-lg rounded-b-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-headline text-title-lg text-on-surface">
          {t.integrations[config.nameKey]}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 font-headline text-label-sm ${
              isConnected
                ? "bg-accent-container text-on-accent-container"
                : "bg-surface-container-low border border-outline-variant text-on-surface-variant"
            }`}
          >
            {isConnected ? t.integrations.activeStatus : t.integrations.paused}
          </span>
          {isConnected && (
            <button
              type="button"
              onClick={disconnect}
              disabled={disconnecting}
              className="rounded-md border border-outline-variant px-3 py-1 font-headline text-label-sm text-on-surface-variant transition-colors hover:bg-surface-container-low disabled:opacity-60"
            >
              {t.integrations.appDisconnect}
            </button>
          )}
        </div>
      </div>
      <p className="font-body text-body-md text-on-surface-variant">
        {t.integrations[config.descKey]}
      </p>
      <p className="font-body text-body-sm text-on-surface-variant">
        {t.integrations[config.helpKey]}
      </p>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-error"
        >
          <span>{t.integrations.loadError}</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-md border border-outline-variant px-3 py-1 font-headline text-label-sm text-on-surface hover:bg-surface-container-lowest"
          >
            {t.common.retry}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {config.fields.map((field) => {
          const saved = field.secret && configuredSecrets.includes(field.key);
          return (
            <label key={field.key} className="flex flex-col gap-1.5">
              <span className="font-headline text-label-md text-on-surface">
                {t.integrations[field.labelKey]}
                {field.required ? " *" : ""}
                {saved ? (
                  <span className="ms-2 rounded-full bg-success-container px-2 py-0.5 font-body text-label-sm text-on-success-container">
                    {t.integrations.appSecretSavedHint}
                  </span>
                ) : null}
              </span>
              <input
                type={field.secret ? "password" : field.type === "url" ? "url" : "text"}
                autoComplete="off"
                dir="ltr"
                value={values[field.key] ?? ""}
                onChange={(event) =>
                  setValues((current) => ({ ...current, [field.key]: event.target.value }))
                }
                placeholder={
                  saved ? "••••••••" : (field.placeholder ?? t.integrations[field.labelKey])
                }
                className={inputClass}
              />
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
        >
          {saving ? t.common.loading : t.integrations.appSave}
        </button>
        <button
          type="button"
          onClick={test}
          disabled={testing}
          className="rounded-md border border-outline-variant px-4 py-2 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-60"
        >
          {testing ? t.integrations.appTesting : t.integrations.appTest}
        </button>
        {config.canSync && (
          <button
            type="button"
            onClick={syncNow}
            disabled={syncing || !isConnected}
            className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant px-4 py-2 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              sync
            </span>
            {syncing ? t.common.loading : t.integrations.appSyncNow}
          </button>
        )}
      </div>

      {result && (
        <p
          role={result.tone === "error" ? "alert" : "status"}
          className={`font-body text-body-md ${
            result.tone === "error" ? "text-error" : "text-on-surface"
          }`}
        >
          {result.text}
        </p>
      )}

      {config.app === "google_sheets" && isConnected && lastSyncAt && (
        <p className="font-body text-body-sm text-on-surface-variant">
          {t.integrations.appLastSync
            .replace("{when}", relativeWhen(lastSyncAt, lang))
            .replace("{count}", lastSyncCount || "0")}
        </p>
      )}

      {config.showInboundApi && (
        <div className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-4">
          <h3 className="font-headline text-title-md text-on-surface">
            {t.integrations.appInboundTitle}
          </h3>
          <p className="font-body text-body-sm text-on-surface-variant">
            {t.integrations.appInboundDesc}
          </p>
          <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center">
            <code
              className="min-w-0 flex-1 overflow-x-auto rounded-md bg-surface-container-lowest px-3 py-2 font-mono text-mono-md text-on-surface"
              dir="ltr"
            >
              {ENDPOINTS.api}
            </code>
            <button
              type="button"
              onClick={() => void copy(ENDPOINTS.api, t)}
              className="shrink-0 rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary"
            >
              {t.integrations.copy}
            </button>
          </div>
        </div>
      )}

      {config.showChargilyWebhook && (
        <div className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-4">
          <h3 className="font-headline text-title-md text-on-surface">
            {t.integrations.webhookUrl}
          </h3>
          <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center">
            <code
              className="min-w-0 flex-1 overflow-x-auto rounded-md bg-surface-container-lowest px-3 py-2 font-mono text-mono-md text-on-surface"
              dir="ltr"
            >
              {chargilyWebhook}
            </code>
            <button
              type="button"
              onClick={() => void copy(chargilyWebhook, t)}
              className="shrink-0 rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary"
            >
              {t.integrations.copy}
            </button>
          </div>
        </div>
      )}

      {config.showChargilyCheckout && (
        <div className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
          <div>
            <h3 className="font-headline text-title-md text-on-surface">
              {t.integrations.appChargilyCheckoutTitle}
            </h3>
            <p className="font-body text-body-sm text-on-surface-variant">
              {t.integrations.appChargilyCheckoutDesc}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-[220px] flex-1 flex-col gap-1.5">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.integrations.appChargilyPickOrder}
              </span>
              <select
                value={selectedOrderId}
                onChange={(event) => setCheckoutOrderId(event.target.value)}
                className={inputClass}
              >
                {payableOrders.length === 0 && <option value="">—</option>}
                {payableOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    #{order.number ?? order.id} · {order.customer_name ?? ""} · {order.total ?? 0}{" "}
                    DZD
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={createCheckout}
              disabled={creatingCheckout || !selectedOrderId || !isConnected}
              className="rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
            >
              {creatingCheckout
                ? t.integrations.appChargilyCreating
                : t.integrations.appChargilyCreate}
            </button>
          </div>
          {checkoutUrl && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <a
                href={checkoutUrl}
                target="_blank"
                rel="noreferrer"
                dir="ltr"
                className="min-w-0 flex-1 overflow-x-auto rounded-md bg-surface-container-lowest px-3 py-2 font-mono text-mono-md text-primary underline"
              >
                {checkoutUrl}
              </a>
              <button
                type="button"
                onClick={() => void copy(checkoutUrl, t)}
                className="shrink-0 rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary"
              >
                {t.integrations.copy}
              </button>
            </div>
          )}
        </div>
      )}

      {config.showSheetsScript && (
        <details className="rounded-lg border border-outline-variant bg-surface-container-low p-4">
          <summary className="cursor-pointer font-headline text-title-md text-on-surface">
            {t.integrations.appSheetsScriptTitle}
          </summary>
          <div className="mt-3 flex flex-col gap-2">
            <p className="font-body text-body-sm text-on-surface-variant">
              {t.integrations.appSheetsScriptDesc}
            </p>
            <pre
              dir="ltr"
              className="max-h-72 overflow-auto rounded-md bg-surface-container-lowest p-3 font-mono text-mono-sm text-on-surface"
            >
              {SHEETS_APPS_SCRIPT}
            </pre>
            <button
              type="button"
              onClick={() => void copy(SHEETS_APPS_SCRIPT, t)}
              className="self-start rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary"
            >
              {t.integrations.appCopyScript}
            </button>
          </div>
        </details>
      )}
    </div>
  );
}
