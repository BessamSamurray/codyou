import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { supabase } from "@/integrations/supabase/client";
import { ENDPOINTS } from "./endpoints";
import { copy, errorMessage } from "./shared";
import { MarketplaceImportCard } from "./marketplace-import-card";

export function WebhookTab({
  storeId,
  type,
}: {
  storeId: string;
  type: "shopify" | "woocommerce";
}) {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const isShopify = type === "shopify";
  const label = isShopify ? "Shopify" : "WooCommerce";

  const {
    data: integration,
    isError: loadError,
    refetch,
  } = useQuery({
    queryKey: ["integration", storeId, type],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("integrations")
        .select("id, status")
        .eq("store_id", storeId)
        .eq("type", type)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [secret, setSecret] = useState("");
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);

  const webhookUrl = `${ENDPOINTS[isShopify ? "shopify" : "woocommerce"]}?store=${storeId}`;

  const saveSecret = async () => {
    if (!secret.trim()) {
      toast.error(t.integrations.secretRequired);
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.rpc("set_integration_secret", {
        p_store_id: storeId,
        p_type: type,
        p_secret: secret.trim(),
      });
      if (error) throw error;
      // Preserve an already-active integration; a fresh one stays paused until
      // the merchant explicitly activates it from the status toggle.
      const nextStatus = integration?.status === "active" ? "active" : "paused";
      const { error: upsertError } = await supabase
        .from("integrations")
        .upsert({ store_id: storeId, type, status: nextStatus }, { onConflict: "store_id,type" });
      if (upsertError) throw upsertError;
      qc.invalidateQueries({ queryKey: ["integration", storeId, type] });
      toast.success(t.integrations.secretSaved);
      setSecret("");
    } catch (e) {
      toast.error(errorMessage(e, t.integrations.error));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async () => {
    if (!integration) {
      toast.error(t.integrations.secretRequired);
      return;
    }
    setToggling(true);
    try {
      const newStatus = integration.status === "active" ? "paused" : "active";
      const { error: togErr } = await supabase
        .from("integrations")
        .update({ status: newStatus })
        .eq("store_id", storeId)
        .eq("type", type);
      if (togErr) throw togErr;
      qc.invalidateQueries({ queryKey: ["integration", storeId, type] });
    } catch (e) {
      toast.error(errorMessage(e, t.integrations.error));
    } finally {
      setToggling(false);
    }
  };

  const steps = isShopify
    ? [
        t.integrations.step1Shopify,
        t.integrations.step2Shopify,
        t.integrations.step3Shopify,
        t.integrations.step4Shopify,
      ]
    : [
        t.integrations.step1Woo,
        t.integrations.step2Woo,
        t.integrations.step3Woo,
        t.integrations.step4Woo,
      ];

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <h2 className="font-headline text-title-lg text-on-surface">{t.integrations.webhookUrl}</h2>
        <div className="mt-3 flex flex-col gap-gutter-sm sm:flex-row sm:items-center">
          <code
            className="min-w-0 flex-1 overflow-x-auto rounded-md bg-surface-container-low px-3 py-2 font-mono text-mono-md text-on-surface"
            dir="ltr"
          >
            {webhookUrl}
          </code>
          <button
            type="button"
            onClick={() => void copy(webhookUrl, t)}
            className="shrink-0 rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary"
          >
            {t.integrations.copy}
          </button>
        </div>
      </section>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 font-body text-body-md text-error"
        >
          <span>{t.integrations.loadError}</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-md border border-outline-variant px-3 py-1.5 font-headline text-label-sm text-on-surface hover:bg-surface-container-low"
          >
            {t.common.retry}
          </button>
        </div>
      )}

      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-headline text-title-lg text-on-surface">{t.integrations.state}</h2>
          <button
            type="button"
            onClick={toggle}
            disabled={toggling}
            aria-label={`${label} ${t.integrations.state}`}
            className={`rounded-full px-4 py-1.5 font-headline text-label-md ${
              integration?.status === "active"
                ? "bg-accent-container text-on-accent-container"
                : "bg-surface-container-low text-on-surface-variant"
            }`}
          >
            {integration?.status === "active" ? t.integrations.activeStatus : t.integrations.paused}
          </button>
        </div>
        <div className="mt-4 flex flex-col gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-md text-on-surface-variant">
              {t.integrations.signingSecret}
            </span>
            <input
              type="password"
              className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-mono text-mono-md text-on-surface focus:border-primary focus:outline-none"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder={t.integrations.pasteSecret}
            />
          </label>
          <button
            type="button"
            onClick={saveSecret}
            disabled={saving}
            className="rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary disabled:opacity-60"
          >
            {saving ? "..." : t.integrations.saveSecret}
          </button>
        </div>
      </section>

      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <h2 className="font-headline text-title-lg text-on-surface">{t.integrations.setupSteps}</h2>
        <ol className="mt-3 list-decimal space-y-2 ps-5 font-body text-body-md text-on-surface">
          {steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </section>

      <MarketplaceImportCard storeId={storeId} source={type} />
    </div>
  );
}
