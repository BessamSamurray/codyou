import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { RequireAuth } from "@/components/require-auth";
import { RequireRole } from "@/components/require-role";
import { DashboardShell } from "@/components/dashboard-shell";
import { IntegrationsIllustration } from "@/components/integrations-illustration";
import {
  IntegrationsAppIcon,
  type IntegrationsAppIconId,
} from "@/components/integrations-app-icons";
import { AirtableTab } from "@/components/integrations/airtable-tab";
import { ApiTab } from "@/components/integrations/api-tab";
import { AppIntegrationTab } from "@/components/integrations/app-tab";
import {
  APP_CONFIGS,
  APP_INTEGRATION_TYPES,
  type AppIntegrationType,
} from "@/components/integrations/app-configs";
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

const BASE_TABS = ["api", "shopify", "woocommerce", "airtable"] as const;

type TabKey = (typeof BASE_TABS)[number] | AppIntegrationType | "logs";

const TABS: readonly TabKey[] = [...BASE_TABS, ...APP_INTEGRATION_TYPES, "logs"];

function isAppTab(key: TabKey): key is AppIntegrationType {
  return (APP_INTEGRATION_TYPES as readonly string[]).includes(key);
}

function IntegrationsPage() {
  const { t } = useLanguage();
  const { storeId } = useAuth();
  const [tab, setTab] = useState<TabKey>("api");

  const openTab = (next: TabKey) => {
    setTab(next);
    document.getElementById("integration-tabs")?.scrollIntoView?.({
      behavior: "smooth",
      block: "start",
    });
  };

  const tabLabel = (key: TabKey): string => {
    if (isAppTab(key)) return t.integrations[APP_CONFIGS[key].nameKey];
    switch (key) {
      case "api":
        return t.integrations.api;
      case "shopify":
        return t.integrations.shopify;
      case "woocommerce":
        return t.integrations.woocommerce;
      case "airtable":
        return t.integrations.airtable;
      case "logs":
        return t.integrations.logs;
    }
  };

  const apps: Array<{
    key: string;
    icon: IntegrationsAppIconId;
    name: string;
    desc: string;
    cta: string;
    tab: TabKey;
  }> = [
    {
      key: "airtable",
      icon: "airtable",
      name: t.integrations.appAirtable,
      desc: t.integrations.appAirtableDesc,
      cta: t.integrations.designCtaAirtable,
      tab: "airtable",
    },
    {
      key: "shopify",
      icon: "shopify",
      name: t.integrations.appShopify,
      desc: t.integrations.appShopifyDesc,
      cta: t.integrations.designCtaShopify,
      tab: "shopify",
    },
    {
      key: "woocommerce",
      icon: "woocommerce",
      name: t.integrations.appWooCommerce,
      desc: t.integrations.appWooCommerceDesc,
      cta: t.integrations.designCtaWooCommerce,
      tab: "woocommerce",
    },
    {
      key: "google-sheets",
      icon: "sheets",
      name: t.integrations.appGoogleSheets,
      desc: t.integrations.appGoogleSheetsDesc,
      cta: t.integrations.designCtaGoogleSheets,
      tab: "google_sheets",
    },
    {
      key: "meta-pixel",
      icon: "meta",
      name: t.integrations.appMetaPixel,
      desc: t.integrations.appMetaPixelDesc,
      cta: t.integrations.designCtaMetaPixel,
      tab: "meta_pixel",
    },
    {
      key: "tiktok",
      icon: "tiktok",
      name: t.integrations.appTiktok,
      desc: t.integrations.appTiktokDesc,
      cta: t.integrations.designCtaTiktok,
      tab: "tiktok",
    },
    {
      key: "snapchat",
      icon: "snapchat",
      name: t.integrations.appSnapchat,
      desc: t.integrations.appSnapchatDesc,
      cta: t.integrations.designCtaSnapchat,
      tab: "snapchat",
    },
    {
      key: "google-ads",
      icon: "google-ads",
      name: t.integrations.appGoogleAds,
      desc: t.integrations.appGoogleAdsDesc,
      cta: t.integrations.designCtaGoogleAds,
      tab: "google_ads",
    },
    {
      key: "google-analytics",
      icon: "google-analytics",
      name: t.integrations.appGoogleAnalytics,
      desc: t.integrations.appGoogleAnalyticsDesc,
      cta: t.integrations.designCtaGoogleAds,
      tab: "google_analytics",
    },
    {
      key: "whatsapp",
      icon: "whatsapp",
      name: t.integrations.appWhatsapp,
      desc: t.integrations.appWhatsappDesc,
      cta: t.integrations.designCtaWhatsapp,
      tab: "whatsapp",
    },
    {
      key: "telegram",
      icon: "telegram",
      name: t.integrations.appTelegram,
      desc: t.integrations.appTelegramDesc,
      cta: t.integrations.designCtaTelegram,
      tab: "telegram",
    },
    {
      key: "zapier",
      icon: "zapier",
      name: t.integrations.appZapier,
      desc: t.integrations.appZapierDesc,
      cta: t.integrations.designCtaZapier,
      tab: "zapier",
    },
    {
      key: "chargily",
      icon: "chargily",
      name: t.integrations.appChargily,
      desc: t.integrations.appChargilyDesc,
      cta: t.integrations.designCtaChargily,
      tab: "chargily",
    },
  ];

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
                  onClick={() => openTab(app.tab)}
                  className="rounded-md px-3.5 py-2 font-headline text-label-md shrink-0 transition-colors duration-state-change self-start sm:self-auto bg-primary text-on-primary hover:bg-success"
                >
                  {app.cta}
                </button>
              </article>
            ))}
          </div>
        </section>

        {/* Integration tabs (API / webhooks / logs) */}
        <section id="integration-tabs" className="flex scroll-mt-24 flex-col gap-gutter-xl">
          <div className="flex flex-wrap gap-gutter-sm border-b border-outline-variant">
            {TABS.map((tabKey) => (
              <button
                key={tabKey}
                type="button"
                aria-pressed={tab === tabKey}
                onClick={() => setTab(tabKey)}
                className={`rounded-t-md px-4 py-2 font-headline text-label-md transition-colors ${
                  tab === tabKey
                    ? "bg-accent-container text-on-accent-container"
                    : "text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                {tabLabel(tabKey)}
              </button>
            ))}
          </div>

          {tab === "api" && <ApiTab storeId={storeId!} />}
          {tab === "shopify" && <WebhookTab storeId={storeId!} type="shopify" />}
          {tab === "woocommerce" && <WebhookTab storeId={storeId!} type="woocommerce" />}
          {tab === "airtable" && <AirtableTab storeId={storeId!} />}
          {isAppTab(tab) && (
            <AppIntegrationTab key={tab} storeId={storeId!} config={APP_CONFIGS[tab]} />
          )}
          {tab === "logs" && <LogsTab storeId={storeId!} />}
        </section>
      </div>
    </DashboardShell>
  );
}
