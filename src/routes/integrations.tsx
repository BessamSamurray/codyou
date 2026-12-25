import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/require-auth";
import { RequireRole } from "@/components/require-role";
import { DashboardShell } from "@/components/dashboard-shell";
import { IntegrationsIllustration } from "@/components/integrations-illustration";
import { IntegrationsAppIcon } from "@/components/integrations-app-icons";
import { AirtableTab } from "@/components/integrations/airtable-tab";
import { ApiTab } from "@/components/integrations/api-tab";
import { LogsTab } from "@/components/integrations/logs-tab";
import { WebhookTab } from "@/components/integrations/webhook-tab";

export const Route = createFileRoute("/integrations")({
  component: () => (
    <RequireAuth>
      <RequireRole permission="integrations.manage">
        <IntegrationsPage />
      </RequireRole>
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Integrations — COD YOU" }] }),
});

const TABS = [
  { key: "api" },
  { key: "shopify" },
  { key: "woocommerce" },
  { key: "airtable" },
  { key: "logs" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function IntegrationsPage() {
  const { t } = useLanguage();
  const { storeId, user } = useAuth();
  const { data: role } = useQuery({
    queryKey: ["user_role", storeId, user?.id],
    enabled: !!storeId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("store_id", storeId!)
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data?.role ?? "agent";
    },
  });

  const isManager = role === "owner" || role === "manager";

  const [tab, setTab] = useState<TabKey>("api");

  const apps = [
    {
      key: "google-sheets",
      icon: "sheets" as const,
      name: t.integrations.appGoogleSheets,
      desc: t.integrations.appGoogleSheetsDesc,
      cta: t.integrations.designCtaGoogleSheets,
      connect: false,
      onSelect: () => {},
    },
    {
      key: "meta-pixel",
      icon: "meta" as const,
      name: t.integrations.appMetaPixel,
      desc: t.integrations.appMetaPixelDesc,
      cta: t.integrations.designCtaMetaPixel,
      connect: false,
      onSelect: () => {},
    },
    {
      key: "airtable",
      icon: "airtable" as const,
      name: t.integrations.appAirtable,
      desc: t.integrations.appAirtableDesc,
      cta: t.integrations.designCtaAirtable,
      onSelect: () => setTab("airtable"),
      connect: true,
    },
    {
      key: "shopify",
      icon: "shopify" as const,
      name: t.integrations.appShopify,
      desc: t.integrations.appShopifyDesc,
      cta: t.integrations.designCtaShopify,
      connect: false,
      onSelect: () => setTab("shopify"),
    },
    {
      key: "tiktok",
      icon: "tiktok" as const,
      name: t.integrations.appTiktok,
      desc: t.integrations.appTiktokDesc,
      cta: t.integrations.designCtaTiktok,
      connect: true,
      onSelect: () => {},
    },
    {
      key: "snapchat",
      icon: "snapchat" as const,
      name: t.integrations.appSnapchat,
      desc: t.integrations.appSnapchatDesc,
      cta: t.integrations.designCtaSnapchat,
      connect: true,
      onSelect: () => {},
    },
    {
      key: "google-ads",
      icon: "google-ads" as const,
      name: t.integrations.appGoogleAds,
      desc: t.integrations.appGoogleAdsDesc,
      cta: t.integrations.designCtaGoogleAds,
      connect: true,
      onSelect: () => {},
    },
    {
      key: "whatsapp",
      icon: "whatsapp" as const,
      name: t.integrations.appWhatsapp,
      desc: t.integrations.appWhatsappDesc,
      cta: t.integrations.designCtaWhatsapp,
      connect: true,
      onSelect: () => {},
    },
    {
      key: "telegram",
      icon: "telegram" as const,
      name: t.integrations.appTelegram,
      desc: t.integrations.appTelegramDesc,
      cta: t.integrations.designCtaTelegram,
      connect: true,
      onSelect: () => {},
    },
    {
      key: "woocommerce",
      icon: "woocommerce" as const,
      name: t.integrations.appWooCommerce,
      desc: t.integrations.appWooCommerceDesc,
      cta: t.integrations.designCtaWooCommerce,
      connect: true,
      onSelect: () => setTab("woocommerce"),
    },
    {
      key: "zapier",
      icon: "zapier" as const,
      name: t.integrations.appZapier,
      desc: t.integrations.appZapierDesc,
      cta: t.integrations.designCtaZapier,
      connect: true,
      onSelect: () => {},
    },
    {
      key: "chargily",
      icon: "chargily" as const,
      name: t.integrations.appChargily,
      desc: t.integrations.appChargilyDesc,
      cta: t.integrations.designCtaChargily,
      connect: true,
      onSelect: () => {},
    },
  ];

  if (!isManager) {
    return (
      <DashboardShell>
        <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
          <span className="rounded-full bg-error-container px-3 py-1 font-body text-label-sm text-on-error-container">
            {t.integrations.notAuthorized}
          </span>
          <h1 className="font-headline text-headline-lg text-on-surface">
            {t.integrations.notAuthorizedSub}
          </h1>
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      renderDesktopHeader={({ liveBadge }) => (
        <div className="flex min-w-0 items-center justify-between gap-gutter-md">
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {t.integrations.designTitle}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {t.integrations.designSubtitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-gutter-md">
            <button
              type="button"
              aria-label={t.dashboard.morning.notifications}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-accent" />
            </button>
            {liveBadge}
          </div>
        </div>
      )}
    >
      <div className="flex flex-col gap-gutter-xl">
        {/* Stitch design — App integrations hero */}
        <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-4 sm:p-6 shadow-sm grid grid-cols-1 gap-6 items-center lg:grid-cols-12">
          <div className="flex flex-col gap-4 min-w-0 lg:col-span-7">
            <div className="inline-flex items-center gap-2 self-start rounded-full bg-accent-container text-on-accent-container px-3 py-1">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                auto_awesome
              </span>
              <span className="font-headline text-label-sm">{t.integrations.designHeroBadge}</span>
            </div>
            <div className="flex flex-col gap-2">
              <h2 className="font-headline text-headline-md text-on-surface">
                {t.integrations.designHeroTitle}
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                {t.integrations.designHeroDesc}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-gutter-md pt-1 sm:grid-cols-3">
              <div className="rounded-xl bg-surface-container-low border border-outline-variant px-3.5 py-2.5 flex flex-col gap-0.5 min-w-0">
                <span className="font-headline text-title-md text-primary tabular-nums">
                  {t.integrations.designStatApps}
                </span>
                <span className="font-body text-label-sm text-on-surface-variant">
                  {t.integrations.designStatAppsDesc}
                </span>
              </div>
              <div className="rounded-xl bg-surface-container-low border border-outline-variant px-3.5 py-2.5 flex flex-col gap-0.5 min-w-0">
                <span className="font-headline text-title-md text-primary tabular-nums">
                  {t.integrations.designStatSync}
                </span>
                <span className="font-body text-label-sm text-on-surface-variant">
                  {t.integrations.designStatSyncDesc}
                </span>
              </div>
              <div className="rounded-xl bg-surface-container-low border border-outline-variant px-3.5 py-2.5 flex flex-col gap-0.5 min-w-0">
                <span className="font-headline text-title-md text-success tabular-nums">
                  {t.integrations.designStatNoCode}
                </span>
                <span className="font-body text-label-sm text-on-surface-variant">
                  {t.integrations.designStatNoCodeDesc}
                </span>
              </div>
            </div>
          </div>

          <div className="hidden items-center justify-center lg:col-span-5 lg:flex">
            <IntegrationsIllustration />
          </div>
        </section>

        {/* Stitch design — 3 step workflow strip */}
        <section className="grid grid-cols-1 gap-gutter-md items-stretch md:grid-cols-3">
          <article className="h-full rounded-xl bg-surface-container-lowest border border-outline-variant p-4 flex items-center gap-3.5 min-w-0">
            <svg
              viewBox="0 0 48 48"
              className="w-12 h-12 shrink-0"
              role="img"
              aria-label={t.integrations.designStep1Title}
            >
              <rect width="48" height="48" rx="12" fill="#ECFDF5" />
              <rect x="11" y="11" width="11" height="11" rx="3" fill="#059669" />
              <rect x="26" y="11" width="11" height="11" rx="3" fill="#A7F3D0" />
              <rect x="11" y="26" width="11" height="11" rx="3" fill="#A7F3D0" />
              <rect x="26" y="26" width="11" height="11" rx="3" fill="#34D399" />
            </svg>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-headline text-title-md text-on-surface">
                {t.integrations.designStep1Title}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {t.integrations.designStep1Desc}
              </span>
            </div>
          </article>

          <article className="h-full rounded-xl bg-surface-container-lowest border border-outline-variant p-4 flex items-center gap-3.5 min-w-0">
            <svg
              viewBox="0 0 48 48"
              className="w-12 h-12 shrink-0"
              role="img"
              aria-label={t.integrations.designStep2Title}
            >
              <rect width="48" height="48" rx="12" fill="#EFF6FF" />
              <circle cx="19" cy="24" r="6" fill="none" stroke="#2563EB" strokeWidth="2.4" />
              <path
                d="M25 24 H37 M33 24 V29 M37 24 V28"
                stroke="#2563EB"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-headline text-title-md text-on-surface">
                {t.integrations.designStep2Title}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {t.integrations.designStep2Desc}
              </span>
            </div>
          </article>

          <article className="h-full rounded-xl bg-surface-container-lowest border border-outline-variant p-4 flex items-center gap-3.5 min-w-0">
            <svg
              viewBox="0 0 48 48"
              className="w-12 h-12 shrink-0"
              role="img"
              aria-label={t.integrations.designStep3Title}
            >
              <rect width="48" height="48" rx="12" fill="#FEF3C7" />
              <path
                d="M32 20 A9 9 0 0 0 16 19 M16 28 A9 9 0 0 0 32 29"
                fill="none"
                stroke="#D97706"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M32 14 V20 H26 M16 34 V28 H22"
                fill="none"
                stroke="#D97706"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-headline text-title-md text-on-surface">
                {t.integrations.designStep3Title}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {t.integrations.designStep3Desc}
              </span>
            </div>
          </article>
        </section>

        {/* Stitch design — apps grid */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-on-surface">
              {t.integrations.designGridTitle}
            </h2>
            <span className="font-body text-label-md text-primary tabular-nums">
              {t.integrations.designGridCount}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-gutter-md items-stretch md:grid-cols-2">
            {apps.map((app) => (
              <article
                key={app.key}
                className="h-full rounded-xl bg-surface-container-lowest border border-outline-variant p-4 sm:p-5 shadow-sm flex flex-col gap-gutter-md sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span className="w-11 h-11 rounded-lg overflow-hidden bg-surface-container-lowest border border-outline-variant flex items-center justify-center shrink-0">
                    <IntegrationsAppIcon id={app.icon} />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-headline text-title-md text-on-surface">{app.name}</span>
                    <span className="font-body text-label-sm text-success">{app.desc}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={app.onSelect}
                  className={`rounded-md px-3.5 py-2 font-headline text-label-md shrink-0 transition-colors duration-state-change self-start sm:self-auto ${
                    app.connect
                      ? "bg-primary text-on-primary hover:bg-success"
                      : "bg-surface-container-low border border-outline-variant text-on-surface hover:border-primary hover:text-primary"
                  }`}
                >
                  {app.cta}
                </button>
              </article>
            ))}
          </div>
        </section>

        {/* Integration tabs (API / webhooks / logs) */}
        <>
          <div className="flex flex-wrap gap-gutter-sm border-b border-outline-variant">
            {TABS.map((tabItem) => (
              <button
                key={tabItem.key}
                type="button"
                onClick={() => setTab(tabItem.key)}
                className={`rounded-t-md px-4 py-2 font-headline text-label-md transition-colors ${
                  tab === tabItem.key
                    ? "bg-accent-container text-on-accent-container"
                    : "text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                {t.integrations[tabItem.key]}
              </button>
            ))}
          </div>

          {tab === "api" && <ApiTab storeId={storeId!} />}
          {tab === "shopify" && <WebhookTab storeId={storeId!} type="shopify" />}
          {tab === "woocommerce" && <WebhookTab storeId={storeId!} type="woocommerce" />}
          {tab === "airtable" && <AirtableTab storeId={storeId!} />}
          {tab === "logs" && <LogsTab storeId={storeId!} />}
        </>
      </div>
    </DashboardShell>
  );
}
