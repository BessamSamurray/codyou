import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/require-auth";
import { RequireRole } from "@/components/require-role";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DashboardShell } from "@/components/dashboard-shell";
import { WILAYAS, formatDA } from "@/lib/coddz";
import { useWhatsAppTemplates } from "@/hooks/use-whatsapp-templates";
import {
  renderWhatsAppTemplate,
  resetWhatsAppTemplate,
  WHATSAPP_TEMPLATE_KINDS,
  WHATSAPP_TEMPLATE_PLACEHOLDERS,
  writeWhatsAppTemplate,
  type WhatsAppTemplateKind,
} from "@/lib/whatsapp-templates";
import {
  PREF_AUTO_CONFIRM,
  PREF_LOW_STOCK_ALERT,
  PREF_SMS_AUTO_STATUS,
  PREF_SMS_ON_DELIVERY,
  readFlag,
  writeFlag,
} from "@/lib/preferences";
import { isSubscribed, requestPermissionAndSubscribe, unsubscribeFromPush } from "@/lib/push";

export const Route = createFileRoute("/settings")({
  component: () => (
    <RequireAuth>
      <RequireRole permission="store.settings">
        <SettingsPage />
      </RequireRole>
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Settings — COD YOU" }] }),
});

const fieldClass =
  "w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

function Toggle({
  checked,
  onChange,
  label,
  hint,
  tooltip,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint: string;
  tooltip?: string;
  disabled?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg bg-surface-container-low p-3.5">
      <div className="flex flex-col gap-0.5">
        <span className="flex items-center gap-1.5 font-headline text-label-lg text-on-surface">
          {label}
          {tooltip && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant cursor-help">
                  help
                </span>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                {tooltip}
              </TooltipContent>
            </Tooltip>
          )}
        </span>
        <span className="font-body text-body-md text-on-surface-variant">{hint}</span>
      </div>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 rounded border-outline-variant text-primary focus:ring-primary"
      />
    </label>
  );
}

function SettingsPage() {
  const { t, lang, setLang } = useLanguage();
  const { storeId, storeName, storeWilaya, storePhone, refreshStore } = useAuth();
  const queryClient = useQueryClient();

  const [name, setName] = useState(storeName ?? "");
  const [wilaya, setWilaya] = useState(storeWilaya ?? "");
  const [phone, setPhone] = useState(storePhone ?? "");
  const [autoConfirm, setAutoConfirm] = useState(() => readFlag(PREF_AUTO_CONFIRM, true));
  const [smsOnDelivery, setSmsOnDelivery] = useState(() => readFlag(PREF_SMS_ON_DELIVERY, true));
  const [smsAutoStatus, setSmsAutoStatus] = useState(() => readFlag(PREF_SMS_AUTO_STATUS, true));
  const [lowStockAlert, setLowStockAlert] = useState(() => readFlag(PREF_LOW_STOCK_ALERT, true));
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const { templates, refresh: refreshTemplates } = useWhatsAppTemplates(storeId);
  const [templateKind, setTemplateKind] = useState<WhatsAppTemplateKind>("confirmation");
  const [templateDraft, setTemplateDraft] = useState("");

  const templateDefaults: Record<WhatsAppTemplateKind, string> = useMemo(
    () => ({
      confirmation: t.orders.whatsappTemplate,
      shipped: t.orders.whatsappShippedTemplate,
      delivered: t.orders.whatsappDeliveredTemplate,
    }),
    [
      t.orders.whatsappTemplate,
      t.orders.whatsappShippedTemplate,
      t.orders.whatsappDeliveredTemplate,
    ],
  );
  const templateLabels: Record<WhatsAppTemplateKind, string> = {
    confirmation: t.settings.whatsappConfirmation,
    shipped: t.settings.whatsappShipped,
    delivered: t.settings.whatsappDelivered,
  };

  // The store loads asynchronously after auth; sync the form once it arrives.
  useEffect(() => {
    setName(storeName ?? "");
    setWilaya(storeWilaya ?? "");
    setPhone(storePhone ?? "");
  }, [storeName, storeWilaya, storePhone]);

  // Keep push subscription state in sync on mount.
  useEffect(() => {
    let mounted = true;
    isSubscribed().then((subscribed) => {
      if (mounted) setPushEnabled(subscribed);
    });
    return () => {
      mounted = false;
    };
  }, [storeId]);

  // Keep the editor aligned with the selected template and any saved overrides.
  useEffect(() => {
    setTemplateDraft(templates[templateKind] ?? templateDefaults[templateKind]);
  }, [templateKind, templates, templateDefaults]);

  const updateAutoConfirm = (value: boolean) => {
    setAutoConfirm(value);
    writeFlag(PREF_AUTO_CONFIRM, value);
  };
  const updateSmsOnDelivery = (value: boolean) => {
    setSmsOnDelivery(value);
    writeFlag(PREF_SMS_ON_DELIVERY, value);
  };
  const updateSmsAutoStatus = (value: boolean) => {
    setSmsAutoStatus(value);
    writeFlag(PREF_SMS_AUTO_STATUS, value);
  };
  const updateLowStockAlert = (value: boolean) => {
    setLowStockAlert(value);
    writeFlag(PREF_LOW_STOCK_ALERT, value);
  };

  const togglePush = async () => {
    if (!storeId) return;
    setPushLoading(true);
    try {
      if (pushEnabled) {
        await unsubscribeFromPush(storeId);
        setPushEnabled(false);
      } else {
        const { subscribed } = await requestPermissionAndSubscribe(storeId);
        setPushEnabled(subscribed);
      }
    } catch {
      // ignore errors, state stays as-is
    } finally {
      setPushLoading(false);
    }
  };

  const selectTemplateKind = (kind: WhatsAppTemplateKind) => {
    setTemplateKind(kind);
    setTemplateDraft(templates[kind] ?? templateDefaults[kind]);
  };

  const insertPlaceholder = (placeholder: string) => {
    setTemplateDraft((current) => `${current}${placeholder}`);
  };

  const saveTemplate = () => {
    const trimmed = templateDraft.trim();
    const hasContent = trimmed.length > 0;
    if (hasContent && !trimmed.includes("{name}")) {
      toast.error(t.settings.templateMissingName);
      return;
    }
    writeWhatsAppTemplate(storeId, templateKind, templateDraft);
    refreshTemplates();
    toast.success(hasContent ? t.settings.templateSaved : t.settings.templateResetDone);
  };

  // ---- Automatic daily WhatsApp summary ----
  const [dailyEnabled, setDailyEnabled] = useState(false);
  const [dailyTime, setDailyTime] = useState("20:00");
  const [dailyPhone, setDailyPhone] = useState("");
  const [dailyTesting, setDailyTesting] = useState(false);
  const [dailySaving, setDailySaving] = useState(false);

  const { data: dailyStatus, refetch: refetchDailyStatus } = useQuery({
    queryKey: ["daily_summary_status", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("daily-summary", {
        body: { action: "status", store_id: storeId },
      });
      if (error) throw error;
      return data as {
        configured: boolean;
        enabled: boolean;
        settings: {
          time?: string;
          phone?: string;
          lastResult?: { at: string; ok: boolean; message?: string };
        };
      };
    },
  });

  // Adopt saved values once the status query resolves.
  useEffect(() => {
    if (!dailyStatus) return;
    setDailyEnabled(Boolean(dailyStatus.enabled));
    if (dailyStatus.settings.time) setDailyTime(dailyStatus.settings.time);
    if (typeof dailyStatus.settings.phone === "string") setDailyPhone(dailyStatus.settings.phone);
  }, [dailyStatus]);

  const saveDailySummary = async () => {
    setDailySaving(true);
    try {
      const { data, error } = await supabase.functions.invoke("daily-summary", {
        body: {
          action: "save_settings",
          store_id: storeId,
          status: dailyEnabled ? "active" : "paused",
          settings: { time: dailyTime, phone: dailyPhone, lang },
        },
      });
      if (error || data?.error) throw new Error(data?.error ?? error?.message);
      toast.success(t.settings.dailyAutoSaved);
      await refetchDailyStatus();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.settings.dailyAutoSaved);
    } finally {
      setDailySaving(false);
    }
  };

  const sendDailyTest = async () => {
    setDailyTesting(true);
    try {
      const { data, error } = await supabase.functions.invoke("daily-summary", {
        body: {
          action: "send_test",
          store_id: storeId,
          settings: { phone: dailyPhone, lang },
        },
      });
      if (error || data?.error) throw new Error(data?.error ?? error?.message);
      toast.success(t.settings.dailyAutoTestSent);
      await refetchDailyStatus();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.settings.dailyAutoTestSent);
    } finally {
      setDailyTesting(false);
    }
  };

  const resetTemplate = () => {
    resetWhatsAppTemplate(storeId, templateKind);
    refreshTemplates();
    setTemplateDraft(templateDefaults[templateKind]);
    toast.success(t.settings.templateResetDone);
  };

  const preview = renderWhatsAppTemplate(templateDraft.trim() || templateDefaults[templateKind], {
    name: lang === "ar" ? "أمين" : "Amine",
    number: "1042",
    product: t.settings.templateSampleProduct,
    amount: formatDA(4500, lang),
    wilaya: lang === "ar" ? "الجزائر" : "Alger",
    store: storeName || t.nav.yourStore,
  });

  const displayName = name || storeName || t.nav.yourStore;
  const displayPhone = phone || storePhone || "—";
  const wilayaLabel = wilaya
    ? WILAYAS.find((item) => item.latin === wilaya || item.ar === wilaya)?.code
      ? `${WILAYAS.find((item) => item.latin === wilaya || item.ar === wilaya)?.code} - ${lang === "ar" ? WILAYAS.find((item) => item.latin === wilaya || item.ar === wilaya)?.ar : wilaya}`
      : wilaya
    : t.settings.defaultWilayaValue;

  const handleSave = async () => {
    if (!storeId) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("stores")
        .update({
          name: name.trim() || storeName || "",
          wilaya: wilaya || storeWilaya || null,
          phone: phone.trim() || null,
        })
        .eq("id", storeId);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["store", storeId] });
      await refreshStore();
      toast.success(t.orders.save);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell>
      <TooltipProvider>
        <div className="flex flex-col gap-gutter-xl">
          <header className="flex items-center justify-between gap-gutter-md">
            <div>
              <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
                {t.settings.title}
              </h1>
              <p className="font-body text-body-md text-on-surface-variant">
                {t.settings.subtitleWithStore.replace("{store}", displayName)}
              </p>
            </div>
          </header>

          <section className="flex items-center justify-between gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:p-6">
            <div className="flex min-w-0 items-center gap-gutter-md">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
                <span className="material-symbols-outlined text-[28px]">store</span>
              </span>
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="min-w-0 break-words font-headline text-headline-md text-on-surface">
                    {displayName}
                  </h2>
                  <span className="rounded-full bg-accent-container px-2.5 py-0.5 font-body text-label-sm text-on-accent-container">
                    {t.settings.verified}
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface-variant">
                  {wilayaLabel} • {displayPhone}
                </p>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-gutter-lg items-stretch lg:grid-cols-2">
            <article className="flex h-full flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
              <h3 className="font-headline text-title-lg text-on-surface">
                {t.settings.basicData}
              </h3>

              <label className="flex flex-col gap-1.5">
                <span className="font-headline text-label-md text-on-surface">
                  {t.settings.storeName}
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={fieldClass}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-headline text-label-md text-on-surface">
                  {t.settings.defaultWilaya}
                </span>
                <select
                  value={wilaya}
                  onChange={(event) => setWilaya(event.target.value)}
                  className={fieldClass}
                >
                  <option value="">{t.settings.defaultWilayaValue}</option>
                  {WILAYAS.map((item) => (
                    <option key={item.code} value={item.latin}>
                      {item.code} - {lang === "ar" ? item.ar : item.latin}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-headline text-label-md text-on-surface">
                  {t.settings.supportPhone}
                </span>
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="0551 23 45 67"
                  className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-mono text-mono-md tabular-nums text-on-surface focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none"
                />
              </label>

              <div className="mt-auto flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[18px]">save</span>
                  {t.settings.saveChanges}
                </button>
              </div>
            </article>

            <article className="flex h-full flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
              <h3 className="font-headline text-title-lg text-on-surface">
                {t.settings.preferences}
              </h3>

              <div className="flex items-center justify-between gap-4 rounded-lg bg-surface-container-low p-3.5">
                <span className="font-headline text-label-lg text-on-surface">
                  {t.common.language}
                </span>
                <select
                  value={lang}
                  onChange={(event) => setLang(event.target.value as "ar" | "fr" | "en")}
                  aria-label={t.common.language}
                  className="rounded-md border border-outline-variant bg-surface px-3 py-1.5 font-body text-label-md text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="ar">{t.common.languageArabic}</option>
                  <option value="fr">{t.common.languageFrench}</option>
                  <option value="en">{t.common.languageEnglish}</option>
                </select>
              </div>

              <Toggle
                checked={autoConfirm}
                onChange={updateAutoConfirm}
                label={t.settings.autoConfirm}
                hint={t.settings.autoConfirmHint}
                tooltip="When enabled, orders from customers with 100% delivery rate are automatically confirmed without a phone call."
              />
              <Toggle
                checked={smsOnDelivery}
                onChange={updateSmsOnDelivery}
                label={t.settings.smsOnDelivery}
                hint={t.settings.smsOnDeliveryHint}
                tooltip="Sends an SMS with the tracking number to the customer when a shipment is created with a carrier."
              />
              <Toggle
                checked={smsAutoStatus}
                onChange={updateSmsAutoStatus}
                label={t.settings.smsAutoStatus}
                hint={t.settings.smsAutoStatusHint}
                tooltip="Automatically sends an SMS to the customer when an order's status changes to shipped or delivered."
              />
              <Toggle
                checked={lowStockAlert}
                onChange={updateLowStockAlert}
                label={t.settings.lowStockAlert}
                hint={t.settings.lowStockAlertHint}
                tooltip="Triggers an in-app alert when a product's stock drops to 10 units or fewer."
              />
              <Toggle
                checked={pushEnabled}
                onChange={togglePush}
                label={t.settings.pushNotifications}
                hint={t.settings.pushNotificationsHint}
                tooltip="Receive browser push notifications for new orders and delivery status updates."
                disabled={pushLoading}
              />
            </article>
          </section>

          <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-title-lg text-on-surface">
                {t.settings.whatsappTemplates}
              </h3>
              <p className="font-body text-body-md text-on-surface-variant">
                {t.settings.whatsappTemplatesHint}
              </p>
              <p className="font-body text-label-sm text-on-surface-variant">
                {t.settings.templateStorageHint}
              </p>
            </div>

            <div
              className="mt-4 flex flex-wrap items-center gap-gutter-sm"
              role="tablist"
              aria-label={t.settings.whatsappTemplates}
            >
              {WHATSAPP_TEMPLATE_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  role="tab"
                  aria-selected={templateKind === kind}
                  onClick={() => selectTemplateKind(kind)}
                  className={
                    templateKind === kind
                      ? "rounded-full bg-primary px-4 py-2 font-headline text-label-md text-on-primary"
                      : "rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2 font-body text-label-md text-on-surface-variant hover:bg-surface-container-low"
                  }
                >
                  {templateLabels[kind]}
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
              <div className="flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-headline text-label-md text-on-surface">
                    {templateLabels[templateKind]}
                  </span>
                  <textarea
                    rows={6}
                    value={templateDraft}
                    onChange={(event) => setTemplateDraft(event.target.value)}
                    dir={lang === "ar" ? "rtl" : "ltr"}
                    className={`${fieldClass} resize-y`}
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <span className="font-headline text-label-md text-on-surface">
                    {t.settings.templatePlaceholders}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {WHATSAPP_TEMPLATE_PLACEHOLDERS.map((placeholder) => (
                      <button
                        key={placeholder}
                        type="button"
                        dir="ltr"
                        onClick={() => insertPlaceholder(placeholder)}
                        className="rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-1 font-mono text-mono-md text-on-surface-variant transition-colors hover:bg-surface-container"
                      >
                        {placeholder}
                      </button>
                    ))}
                  </div>
                  <p className="font-body text-label-sm text-on-surface-variant">
                    {t.settings.templateDefaultHint}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="font-headline text-label-md text-on-surface">
                  {t.settings.templatePreview}
                </span>
                <div
                  dir={lang === "ar" ? "rtl" : "ltr"}
                  className="min-h-32 whitespace-pre-line rounded-lg border border-dashed border-outline-variant bg-surface-container-low p-3 font-body text-body-md text-on-surface"
                >
                  {preview}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-gutter-md border-t border-outline-variant pt-4">
              <button
                type="button"
                onClick={resetTemplate}
                className="rounded-md bg-surface-container-low px-4 py-2.5 font-headline text-label-md text-on-surface transition-colors hover:bg-surface-container"
              >
                {t.settings.templateReset}
              </button>
              <button
                type="button"
                onClick={saveTemplate}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success"
              >
                <span className="material-symbols-outlined text-[18px]">save</span>
                {t.settings.templateSave}
              </button>
            </div>
          </section>

          {dailyStatus && !dailyStatus.configured && (
            <div
              role="status"
              className="rounded-md border border-outline-variant bg-surface-container-low px-4 py-3 font-body text-body-md text-on-surface-variant"
            >
              {t.settings.dailyAutoNotConfigured}
            </div>
          )}
          <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-title-lg text-on-surface">
                {t.settings.dailyAutoTitle}
              </h3>
              <p className="font-body text-body-md text-on-surface-variant">
                {t.settings.dailyAutoHint}
              </p>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              <Toggle
                checked={dailyEnabled}
                onChange={setDailyEnabled}
                label={t.settings.dailyAutoEnable}
                hint={t.settings.dailyAutoEnableHint}
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="font-headline text-label-lg text-on-surface">
                    {t.settings.dailyAutoTime}
                  </span>
                  <input
                    type="time"
                    value={dailyTime}
                    onChange={(event) => setDailyTime(event.target.value)}
                    className="rounded-md border border-outline-variant bg-surface px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-headline text-label-lg text-on-surface">
                    {t.settings.dailyAutoPhone}
                  </span>
                  <input
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    value={dailyPhone}
                    placeholder={storePhone ?? ""}
                    onChange={(event) => setDailyPhone(event.target.value)}
                    className="rounded-md border border-outline-variant bg-surface px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.settings.dailyAutoPhoneHint}
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={saveDailySummary}
                  disabled={dailySaving}
                  className="rounded-md bg-primary px-4 py-2 font-headline text-label-md text-on-primary transition-colors duration-state-change hover:bg-success disabled:opacity-60"
                >
                  {t.settings.dailyAutoSave}
                </button>
                <button
                  type="button"
                  onClick={sendDailyTest}
                  disabled={dailyTesting || !dailyStatus?.configured}
                  className="rounded-md border border-outline-variant bg-surface-container-low px-4 py-2 font-headline text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-container disabled:opacity-60"
                >
                  {dailyTesting ? t.settings.dailyAutoTesting : t.settings.dailyAutoTest}
                </button>
              </div>

              {dailyStatus?.settings.lastResult && (
                <p
                  className={`font-body text-body-md ${
                    dailyStatus.settings.lastResult.ok ? "text-on-surface-variant" : "text-error"
                  }`}
                >
                  {(dailyStatus.settings.lastResult.ok
                    ? t.settings.dailyAutoLastResult
                    : t.settings.dailyAutoLastFailed
                  ).replace(
                    "{when}",
                    new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(
                      -Math.max(
                        0,
                        Math.round(
                          (Date.now() - new Date(dailyStatus.settings.lastResult.at).getTime()) /
                            60_000,
                        ),
                      ),
                      "minute",
                    ),
                  )}
                </p>
              )}
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-gutter-md">
            <div className="flex min-w-0 flex-col gap-0.5">
              <h3 className="font-headline text-title-md text-error">{t.settings.accountMgmt}</h3>
              <p className="font-body text-body-md text-on-surface-variant">
                {t.settings.accountMgmtSub}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                toast(t.settings.pauseStore, { description: t.settings.pauseStoreDescription })
              }
              className="shrink-0 rounded-md bg-error-container px-4 py-2.5 font-headline text-label-md text-on-error-container transition-colors duration-state-change hover:bg-error hover:text-on-error sm:py-2"
            >
              {t.settings.pauseStore}
            </button>
          </section>
        </div>
      </TooltipProvider>
    </DashboardShell>
  );
}
