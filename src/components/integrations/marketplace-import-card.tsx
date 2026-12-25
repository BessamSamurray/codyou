import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { supabase } from "@/integrations/supabase/client";
import { readInvokeError, relativeWhen, type MarketplaceImportResult } from "./shared";
export function MarketplaceImportCard({
  storeId,
  source,
}: {
  storeId: string;
  source: "shopify" | "woocommerce";
}) {
  const { t, lang } = useLanguage();
  const qc = useQueryClient();
  const isShopify = source === "shopify";
  const [shopDomain, setShopDomain] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [storeUrl, setStoreUrl] = useState("");
  const [consumerKey, setConsumerKey] = useState("");
  const [consumerSecret, setConsumerSecret] = useState("");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<MarketplaceImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const {
    data: recent = [],
    isError: recentError,
    refetch: refetchRecent,
  } = useQuery({
    queryKey: ["marketplace_syncs", storeId, source],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("carrier_logs")
        .select("status, message, created_at")
        .eq("store_id", storeId)
        .eq("carrier", source)
        .eq("action", "sync")
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data ?? [];
    },
  });

  const credentials = isShopify
    ? { shop_domain: shopDomain, access_token: accessToken }
    : { store_url: storeUrl, consumer_key: consumerKey, consumer_secret: consumerSecret };

  const credsComplete = isShopify
    ? Boolean(shopDomain.trim() && accessToken.trim())
    : Boolean(storeUrl.trim() && consumerKey.trim() && consumerSecret.trim());

  const readError = (e: unknown): Promise<string> => readInvokeError(e, t.integrations.importError);

  const doImport = async (since?: string | null) => {
    if (!credsComplete) return;
    setImporting(true);
    setError(null);
    setResult(null);
    try {
      const { data, error: fnError } = await supabase.functions.invoke("marketplace-sync", {
        body: {
          source,
          store_id: storeId,
          credentials,
          ...(since ? { since } : {}),
        },
      });
      if (fnError) throw fnError;
      const r = (data ?? {}) as MarketplaceImportResult;
      setResult(r);
      const msg = t.integrations.importDone
        .replace("{created}", String(r?.created ?? 0))
        .replace("{duplicates}", String(r?.duplicates ?? 0))
        .replace("{failed}", String(r?.failed ?? 0))
        .replace("{skipped}", String(r?.skipped ?? 0));
      const allFailed =
        Number(r?.failed ?? 0) > 0 &&
        Number(r?.created ?? 0) === 0 &&
        Number(r?.duplicates ?? 0) === 0;
      if (allFailed) toast.error(msg);
      else toast.success(msg);
      await qc.invalidateQueries({ queryKey: ["orders", storeId] });
      await qc.invalidateQueries({ queryKey: ["marketplace_syncs", storeId, source] });
    } catch (e) {
      const message = await readError(e);
      setError(message);
      toast.error(message);
    } finally {
      setImporting(false);
    }
  };

  const inputClass =
    "w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-mono text-mono-md text-on-surface focus:border-primary focus:outline-none";

  return (
    <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
      <h2 className="font-headline text-title-lg text-on-surface">
        {t.integrations.importApiTitle}
      </h2>
      <p className="mt-1 font-body text-body-md text-on-surface-variant">
        {t.integrations.importApiDesc}
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {isShopify ? (
          <>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.integrations.importShopDomain}
              </span>
              <input
                className={inputClass}
                dir="ltr"
                placeholder="your-store.myshopify.com"
                value={shopDomain}
                onChange={(e) => setShopDomain(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.integrations.importAccessToken}
              </span>
              <input
                className={inputClass}
                type="password"
                dir="ltr"
                placeholder="shpat_..."
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
              />
            </label>
          </>
        ) : (
          <>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.integrations.importStoreUrl}
              </span>
              <input
                className={inputClass}
                dir="ltr"
                placeholder="https://your-store.com"
                value={storeUrl}
                onChange={(e) => setStoreUrl(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.integrations.importConsumerKey}
              </span>
              <input
                className={inputClass}
                dir="ltr"
                value={consumerKey}
                onChange={(e) => setConsumerKey(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="font-body text-label-md text-on-surface-variant">
                {t.integrations.importConsumerSecret}
              </span>
              <input
                className={inputClass}
                type="password"
                dir="ltr"
                value={consumerSecret}
                onChange={(e) => setConsumerSecret(e.target.value)}
              />
            </label>
          </>
        )}
      </div>

      <p className="mt-2 font-body text-label-sm text-on-surface-variant">
        {t.integrations.importCredsHint}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void doImport()}
          disabled={importing || !credsComplete}
          className="rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary disabled:opacity-60"
        >
          {importing ? t.integrations.importing : t.integrations.importButton}
        </button>
        {result && (
          <span className="rounded-full bg-accent-container px-3 py-1 font-headline text-label-sm text-on-accent-container">
            {t.integrations.importDone
              .replace("{created}", String(result.created ?? 0))
              .replace("{duplicates}", String(result.duplicates ?? 0))
              .replace("{failed}", String(result.failed ?? 0))
              .replace("{skipped}", String(result.skipped ?? 0))}
          </span>
        )}
        {result?.truncated && result.nextSince && (
          <button
            type="button"
            onClick={() => void doImport(result.nextSince)}
            disabled={importing}
            className="rounded-md border border-outline-variant px-4 py-2 font-headline text-label-md text-on-surface hover:bg-surface-container-low disabled:opacity-60"
          >
            {importing ? t.integrations.importing : t.integrations.importMore}
          </button>
        )}
      </div>
      {result?.truncated && result.nextSince && (
        <p role="status" className="mt-2 font-body text-body-sm text-warning">
          {t.integrations.importTruncated.replace(
            "{count}",
            String(result.fetched ?? result.created ?? 0),
          )}
        </p>
      )}
      {result && (result.errors?.length ?? 0) > 0 && (
        <div role="alert" className="mt-2 font-body text-body-md text-error">
          <p>{t.integrations.importPartialErrors.replace("{count}", String(result.failed ?? 0))}</p>
          <ul className="mt-1 list-disc space-y-0.5 ps-5 font-body text-body-sm">
            {(result.errors ?? []).slice(0, 5).map((message, i) => (
              <li key={`${i}-${message}`}>{message}</li>
            ))}
          </ul>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 font-body text-body-md text-error">
          {error}
        </p>
      )}

      <div className="mt-5 border-t border-outline-variant pt-4">
        <h3 className="font-headline text-title-md text-on-surface">
          {t.integrations.importRecent}
        </h3>
        {recentError ? (
          <div
            role="alert"
            className="mt-2 flex flex-wrap items-center gap-2 font-body text-body-md text-error"
          >
            <span>{t.integrations.loadError}</span>
            <button
              type="button"
              onClick={() => void refetchRecent()}
              className="rounded-md border border-outline-variant px-3 py-1 font-headline text-label-sm text-on-surface hover:bg-surface-container-low"
            >
              {t.common.retry}
            </button>
          </div>
        ) : recent.length === 0 ? (
          <p className="mt-2 font-body text-body-md text-on-surface-variant">
            {t.integrations.importNone}
          </p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1">
            {recent.map((row, i) => (
              <li
                key={`${row.created_at}-${i}`}
                className="flex items-center justify-between gap-3 font-body text-label-sm text-on-surface-variant"
              >
                <span className="inline-flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${row.status === "ok" ? "bg-success" : "bg-error"}`}
                    aria-hidden="true"
                  />
                  {relativeWhen(row.created_at, lang)}
                </span>
                <span className="truncate font-mono text-mono-md">{row.message ?? ""}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
