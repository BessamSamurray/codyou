import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/require-auth";
import { RequireRole } from "@/components/require-role";
import { DashboardShell } from "@/components/dashboard-shell";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { LocalDate } from "@/components/local-date";
import { IntegrationsIllustration } from "@/components/integrations-illustration";
import { IntegrationsAppIcon } from "@/components/integrations-app-icons";
import type { Database, Json } from "@/integrations/supabase/types";
import { messageFromJson } from "@/lib/carrier-errors";
import { asJsonObject } from "@/hooks/data/shared";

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

const PROJECT_URL = "https://lxfgczdincyjtmfpyecm.supabase.co";
const ENDPOINTS = {
  api: `${PROJECT_URL}/functions/v1/ingest-order`,
  shopify: `${PROJECT_URL}/functions/v1/ingest-shopify`,
  woocommerce: `${PROJECT_URL}/functions/v1/ingest-woocommerce`,
};

const TABS = [
  { key: "api" },
  { key: "shopify" },
  { key: "woocommerce" },
  { key: "airtable" },
  { key: "logs" },
] as const;

type TabKey = (typeof TABS)[number]["key"];
type T = ReturnType<typeof useLanguage>["t"];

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

function copy(text: string, t: T) {
  navigator.clipboard?.writeText(text);
  toast.success(t.integrations.copied);
}

async function readInvokeError(error: unknown, fallback: string): Promise<string> {
  const ctx =
    error && typeof error === "object" && "context" in error
      ? (error as { context?: { clone?: () => Response } }).context
      : undefined;
  if (ctx?.clone) {
    try {
      const message = messageFromJson(await ctx.clone().json());
      if (message) return message;
    } catch {
      // fall through to the generic message
    }
  }
  return fallback;
}

function stringRecord(value: Json | undefined): Record<string, string> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === "string") out[key] = item;
  }
  return out;
}

function pickString(value: unknown, ...keys: string[]): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  for (const key of keys) {
    const item = record[key];
    if (typeof item === "string") return item;
  }
  return null;
}

/** Compact "4 minutes ago" style label for sync-status pills. */
function relativeWhen(iso: string, lang: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const mins = Math.round((Date.now() - then) / 60_000);
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  if (mins < 1) return rtf.format(0, "minute");
  if (mins < 60) return rtf.format(-mins, "minute");
  const hours = Math.round(mins / 60);
  if (hours < 24) return rtf.format(-hours, "hour");
  return rtf.format(-Math.round(hours / 24), "day");
}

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

// ---------- API TAB ----------
interface AirtableBaseOption {
  id: string;
  name: string;
}
interface AirtableTableOption {
  id: string;
  name: string;
  fields?: Array<{ id: string; name: string; type?: string }>;
}

interface AirtableInvokeData {
  bases?: AirtableBaseOption[];
  tables?: AirtableTableOption[];
  guessedByTable?: Record<string, Record<string, string>>;
}

interface SyncCounts {
  created?: number;
  duplicates?: number;
  failed?: number;
}

interface MarketplaceImportResult extends SyncCounts {
  skipped?: number;
}

function AirtableTab({ storeId }: { storeId: string }) {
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
  const [loadError, setLoadError] = useState<string | null>(null);

  const { data: connection } = useQuery({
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
  // writes a carrier_logs row for every attempt.
  const { data: lastSync } = useQuery({
    queryKey: ["airtable_sync_status", storeId],
    enabled: !!storeId && isConnected,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("carrier_logs")
        .select("status, message, created_at")
        .eq("store_id", storeId!)
        .eq("carrier", "airtable")
        .eq("action", "sync")
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0] ?? null;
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
      setSyncResult(msg);
      toast.success(msg);
      await queryClient.invalidateQueries({ queryKey: ["orders", storeId] });
      await queryClient.invalidateQueries({ queryKey: ["airtable_sync_status", storeId] });
    } catch (e) {
      void showFunctionError(e);
    } finally {
      setSyncing(false);
    }
  };

  const disconnect = async () => {
    const { error } = await supabase
      .from("carrier_connections")
      .update({ status: "paused" })
      .eq("store_id", storeId)
      .eq("carrier", "airtable");
    if (error) toast.error(t.integrations.error);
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
        <p role="status" className="font-body text-body-md text-on-surface">
          {syncResult}
        </p>
      )}
    </div>
  );
}

function ApiTab({ storeId }: { storeId: string }) {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const { data: keys = [], isLoading } = useQuery({
    queryKey: ["api_keys", storeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("api_keys")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const [showCreate, setShowCreate] = useState(false);
  const createKeyDialogRef = useModalA11y<HTMLDivElement>(showCreate, () => setShowCreate(false));
  const [keyName, setKeyName] = useState("");
  const [creating, setCreating] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);

  const createKey = async () => {
    if (!keyName.trim()) {
      toast.error(t.integrations.keyNameRequired);
      return;
    }
    setCreating(true);
    try {
      const { data, error } = await supabase.rpc("create_api_key", {
        p_store_id: storeId,
        p_name: keyName.trim(),
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      setNewKey(pickString(row, "api_key", "key"));
      qc.invalidateQueries({ queryKey: ["api_keys", storeId] });
      toast.success(t.integrations.keyCreated);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.integrations.error);
    } finally {
      setCreating(false);
    }
  };

  const revoke = async (id: string) => {
    try {
      const { error } = await supabase
        .from("api_keys")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["api_keys", storeId] });
      toast.success(t.integrations.keyRevoked);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.integrations.error);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* endpoint + docs */}
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <h2 className="font-headline text-title-lg text-on-surface">{t.integrations.endpoint}</h2>
        <div className="mt-3 flex flex-col gap-gutter-sm sm:flex-row sm:items-center">
          <code
            className="min-w-0 flex-1 overflow-x-auto rounded-md bg-surface-container-low px-3 py-2 font-mono text-mono-md text-on-surface"
            dir="ltr"
          >
            {ENDPOINTS.api}
          </code>
          <button
            type="button"
            onClick={() => copy(ENDPOINTS.api, t)}
            className="shrink-0 rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary"
          >
            {t.integrations.copy}
          </button>
        </div>
      </section>

      {/* keys list */}
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-headline text-title-lg text-on-surface">{t.integrations.apiKeys}</h2>
          <button
            type="button"
            onClick={() => {
              setNewKey(null);
              setKeyName("");
              setShowCreate(true);
            }}
            className="self-start rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary"
          >
            {`+ ${t.integrations.createKey}`}
          </button>
        </div>

        {isLoading ? (
          <p className="mt-4 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </p>
        ) : keys.length === 0 ? (
          <p className="mt-4 text-center font-body text-body-md text-on-surface-variant">
            {t.integrations.noKeys}
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-start">
              <thead className="border-b border-outline-variant bg-surface-container-low">
                <tr>
                  {[
                    t.integrations.name,
                    t.integrations.prefix,
                    t.integrations.created,
                    t.integrations.lastUsed,
                    t.integrations.status,
                    t.integrations.actions,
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
                {keys.map((k) => (
                  <tr key={k.id}>
                    <td className="px-4 py-3 font-body text-body-md text-on-surface">{k.name}</td>
                    <td
                      className="px-4 py-3 font-mono text-mono-md text-on-surface-variant"
                      dir="ltr"
                    >
                      {k.key_prefix}...
                    </td>
                    <td className="px-4 py-3 font-body text-label-sm text-on-surface-variant">
                      <LocalDate value={k.created_at} />
                    </td>
                    <td className="px-4 py-3 font-body text-label-sm text-on-surface-variant">
                      {k.last_used_at ? <LocalDate value={k.last_used_at} /> : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-body text-label-sm ${
                          k.revoked_at
                            ? "bg-error-container text-on-error-container"
                            : "bg-accent-container text-on-accent-container"
                        }`}
                      >
                        {k.revoked_at ? t.integrations.revoked : t.integrations.active}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {!k.revoked_at && (
                        <button
                          type="button"
                          onClick={() => revoke(k.id)}
                          className="rounded-md bg-error-container px-3 py-1.5 font-headline text-label-sm text-on-error-container"
                        >
                          {t.integrations.revoke}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* docs */}
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <h2 className="font-headline text-title-lg text-on-surface">{t.integrations.docs}</h2>
        <p className="mt-2 font-body text-body-md text-on-surface-variant">
          {t.integrations.docsIntro}
        </p>
        <pre
          className="mt-3 overflow-x-auto rounded-md bg-surface-container-low p-3 font-mono text-mono-md text-on-surface"
          dir="ltr"
        >
          {`curl -X POST ${ENDPOINTS.api} \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: YOUR_API_KEY" \\
  -d '{"customer_name":"أحمد","phone":"0551234567","wilaya":"Alger","items":[{"name":"ساعة","quantity":1,"price":4500}]}'`}
        </pre>
        <pre
          className="mt-3 overflow-x-auto rounded-md bg-surface-container-low p-3 font-mono text-mono-md text-on-surface"
          dir="ltr"
        >
          {`fetch("${ENDPOINTS.api}", {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-api-key": "YOUR_API_KEY" },
  body: JSON.stringify({ customer_name: "أحمد", phone: "0551234567", wilaya: "Alger", items: [{ name: "ساعة", quantity: 1, price: 4500 }] })
});`}
        </pre>
        <h3 className="mt-4 font-headline text-title-md text-on-surface">
          {t.integrations.fields}
        </h3>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-start">
            <thead className="border-b border-outline-variant bg-surface-container-low">
              <tr>
                {[
                  t.integrations.field,
                  t.integrations.type,
                  t.integrations.required,
                  t.integrations.description,
                ].map((h) => (
                  <th key={h} className="px-4 py-2 font-body text-label-md text-on-surface-variant">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {[
                ["customer_name", "string", t.integrations.yes, t.integrations.customerName],
                ["phone", "string", t.integrations.yes, t.integrations.phoneDesc],
                ["wilaya", "string", t.integrations.yes, t.integrations.wilayaDesc],
                ["commune", "string", t.integrations.no, t.integrations.commune],
                ["address", "string", t.integrations.no, t.integrations.address],
                ["delivery_type", "home|desk", t.integrations.no, t.integrations.deliveryType],
                ["delivery_price", "number", t.integrations.no, t.integrations.deliveryPrice],
                ["notes", "string", t.integrations.no, t.integrations.notes],
                ["items", "array", t.integrations.yes, t.integrations.items],
                ["external_id", "string", t.integrations.no, t.integrations.externalId],
              ].map((row) => (
                <tr key={row[0]}>
                  {row.map((c, i) => (
                    <td key={i} className="px-4 py-2 font-body text-body-md text-on-surface">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div
            ref={createKeyDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="integration-create-title"
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-xl outline-none"
          >
            <h2
              id="integration-create-title"
              className="font-headline text-title-lg text-on-surface"
            >
              {t.integrations.createKeyTitle}
            </h2>
            {newKey ? (
              <div className="mt-4 space-y-3">
                <div className="rounded-md bg-warning-container p-3 text-on-warning-container">
                  <p className="font-body text-body-md">{t.integrations.keyWarning}</p>
                </div>
                <code
                  className="block break-all rounded-md bg-surface-container-low p-3 font-mono text-mono-md text-on-surface"
                  dir="ltr"
                >
                  {newKey}
                </code>
                <button
                  type="button"
                  onClick={() => copy(newKey, t)}
                  className="w-full rounded-md bg-primary py-2 font-headline text-label-md text-on-primary"
                >
                  {t.integrations.copy}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="w-full rounded-md bg-surface-container-low py-2 font-headline text-label-md text-on-surface"
                >
                  {t.integrations.close}
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-md text-on-surface-variant">
                    {t.integrations.keyName}
                  </span>
                  <input
                    className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                    value={keyName}
                    onChange={(e) => setKeyName(e.target.value)}
                  />
                </label>
                <div className="flex gap-gutter-md">
                  <button
                    type="button"
                    onClick={createKey}
                    disabled={creating}
                    className="flex-1 rounded-md bg-primary py-2 font-headline text-label-md text-on-primary disabled:opacity-60"
                  >
                    {creating ? "..." : t.integrations.create}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="rounded-md bg-surface-container-low px-4 py-2 font-headline text-label-md text-on-surface"
                  >
                    {t.integrations.cancel}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- WEBHOOK TAB ----------
function WebhookTab({ storeId, type }: { storeId: string; type: "shopify" | "woocommerce" }) {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const isShopify = type === "shopify";
  const label = isShopify ? "Shopify" : "WooCommerce";

  const { data: integration } = useQuery({
    queryKey: ["integration", storeId, type],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("integrations")
        .select("*")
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
      // ensure integration row exists & active
      await supabase
        .from("integrations")
        .upsert({ store_id: storeId, type, status: "active" }, { onConflict: "store_id,type" });
      qc.invalidateQueries({ queryKey: ["integration", storeId, type] });
      toast.success(t.integrations.secretSaved);
      setSecret("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.integrations.error);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async () => {
    setToggling(true);
    try {
      const newStatus = integration?.status === "active" ? "paused" : "active";
      const { error: togErr } = await supabase
        .from("integrations")
        .upsert({ store_id: storeId, type, status: newStatus }, { onConflict: "store_id,type" });
      if (togErr) throw togErr;
      qc.invalidateQueries({ queryKey: ["integration", storeId, type] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.integrations.error);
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
            onClick={() => copy(webhookUrl, t)}
            className="shrink-0 rounded-md bg-primary px-3 py-2 font-headline text-label-md text-on-primary"
          >
            {t.integrations.copy}
          </button>
        </div>
      </section>

      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-headline text-title-lg text-on-surface">{t.integrations.state}</h2>
          <button
            type="button"
            onClick={toggle}
            disabled={toggling}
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

function MarketplaceImportCard({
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

  const { data: recent = [] } = useQuery({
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

  const doImport = async () => {
    if (!credsComplete) return;
    setImporting(true);
    setError(null);
    setResult(null);
    try {
      const { data, error: fnError } = await supabase.functions.invoke("marketplace-sync", {
        body: { source, store_id: storeId, credentials },
      });
      if (fnError) throw fnError;
      const r = (data ?? {}) as MarketplaceImportResult;
      setResult(r);
      const msg = t.integrations.importDone
        .replace("{created}", String(r?.created ?? 0))
        .replace("{duplicates}", String(r?.duplicates ?? 0))
        .replace("{failed}", String(r?.failed ?? 0))
        .replace("{skipped}", String(r?.skipped ?? 0));
      toast.success(msg);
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
          onClick={doImport}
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
      </div>
      {error && <p className="mt-2 font-body text-body-md text-error">{error}</p>}

      <div className="mt-5 border-t border-outline-variant pt-4">
        <h3 className="font-headline text-title-md text-on-surface">
          {t.integrations.importRecent}
        </h3>
        {recent.length === 0 ? (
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

// ---------- LOGS TAB ----------
function LogsTab({ storeId }: { storeId: string }) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<
    Database["public"]["Tables"]["intake_logs"]["Row"] | null
  >(null);
  const payloadDialogRef = useModalA11y<HTMLDivElement>(Boolean(selected), () => setSelected(null));
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["intake_logs", storeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("intake_logs")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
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
