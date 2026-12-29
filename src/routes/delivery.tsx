import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import { Money } from "@/components/money";
import { isUuid } from "@/lib/utils";
import { functionErrorMessage } from "@/lib/carrier-errors";
import { carrierLogoUrl } from "@/lib/coddz";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/delivery")({
  component: () => (
    <RequireAuth>
      <DeliveryPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Delivery — COD YOU" }] }),
});

const ZR_CARRIER = "zrexpress";
const ZR_NAME = "ZR Express";

const CARRIERS = [
  { name: "Yalidine" },
  { name: ZR_NAME },
  { name: "Ecom Delivery" },
  { name: "OSEN Logistic" },
  { name: "Terminal One Delivery" },
  { name: "Zimou Express" },
  { name: "DHD" },
  { name: "Noest" },
  { name: "Maystro" },
  { name: "Procolis" },
  { name: "Ecotrack" },
  { name: "Guepex" },
];

/** Carriers the merchant can link with their own API credentials. */
const CONNECTABLE: Record<
  string,
  {
    key: string;
    fields: Array<{ id: string; labelKey: "apiKey" | "tenantId" | "token" | "apiToken" }>;
  }
> = {
  "ZR Express": {
    key: "zrexpress",
    fields: [
      { id: "apiKey", labelKey: "apiKey" },
      { id: "tenantId", labelKey: "tenantId" },
    ],
  },
  "Ecom Delivery": {
    key: "ecomdelivery",
    fields: [
      { id: "apiKey", labelKey: "apiKey" },
      { id: "apiToken", labelKey: "apiToken" },
    ],
  },
  "OSEN Logistic": { key: "osenexpress", fields: [{ id: "token", labelKey: "token" }] },
  "Terminal One Delivery": {
    key: "terminaldelivery",
    fields: [{ id: "token", labelKey: "token" }],
  },
  "Zimou Express": { key: "zimou", fields: [{ id: "token", labelKey: "token" }] },
};

const fieldClass =
  "w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

type CarrierCardStyle = {
  card: string;
  pillReady: string;
  pillConnected: string;
  name: string;
  sub: string;
  button: string;
  iconWrap?: string;
  icon?: string;
};

const CARD_STYLES: Record<string, CarrierCardStyle> = {
  yalidine: {
    card: "bg-[#D72E31] border-[#B82225] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(215,46,49,0.45)]",
    pillReady: "bg-white/15 border-white/20 text-white",
    pillConnected: "bg-white/15 border-white/20 text-white",
    name: "text-white",
    sub: "text-red-100",
    button: "bg-white/15 hover:bg-white/25 border-white/25 text-white",
  },
  zrexpress: {
    card: "bg-[#FFCB05] border-[#E2B400] text-[#111827] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_6px_18px_-6px_rgba(255,203,5,0.45)]",
    pillReady: "bg-[#111827]/10 border-[#111827]/15 text-[#111827]",
    pillConnected: "bg-[#111827] border-[#111827] text-[#FFCB05]",
    name: "text-[#111827]",
    sub: "text-[#374151]",
    button: "bg-[#111827] hover:bg-[#1F2937] border-[#111827] text-white",
  },
  dhd: {
    card: "bg-[#EC6708] border-[#C95605] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(236,103,8,0.45)]",
    pillReady: "bg-white/15 border-white/20 text-white",
    pillConnected: "bg-white/15 border-white/20 text-white",
    name: "text-white",
    sub: "text-orange-100",
    button: "bg-white/15 hover:bg-white/25 border-white/25 text-white",
  },
  noest: {
    card: "bg-[#003462] border-[#002649] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_18px_-6px_rgba(0,52,98,0.45)]",
    pillReady: "bg-white/15 border-white/20 text-white",
    pillConnected: "bg-white/15 border-white/20 text-white",
    name: "text-white",
    sub: "text-blue-100",
    button: "bg-white/15 hover:bg-white/25 border-white/25 text-white",
  },
  maystro: {
    card: "bg-[#0099D5] border-[#0082B5] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(0,153,213,0.45)]",
    pillReady: "bg-white/15 border-white/20 text-white",
    pillConnected: "bg-white/15 border-white/20 text-white",
    name: "text-white",
    sub: "text-sky-100",
    button: "bg-white/15 hover:bg-white/25 border-white/25 text-white",
  },
  ecotrack: {
    card: "bg-[#001A5F] border-[#001245] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_18px_-6px_rgba(0,26,95,0.45)]",
    pillReady: "bg-white/15 border-white/20 text-white",
    pillConnected: "bg-white/15 border-white/20 text-white",
    name: "text-white",
    sub: "text-blue-100",
    button: "bg-white/15 hover:bg-white/25 border-white/25 text-white",
  },
  guepex: {
    card: "bg-[#1B365D] border-[#E63946]/45 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_18px_-6px_rgba(27,54,93,0.45)]",
    pillReady: "bg-white/15 border-white/20 text-white",
    pillConnected: "bg-white/15 border-white/20 text-white",
    name: "text-white",
    sub: "text-slate-200",
    button: "bg-white/15 hover:bg-white/25 border-white/25 text-white",
  },
  ecomdelivery: {
    card: "bg-[#251073] border-[#1B0B56] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_18px_-6px_rgba(37,16,115,0.45)]",
    pillReady: "bg-white/15 border-white/20 text-white",
    pillConnected: "bg-white/15 border-white/20 text-white",
    name: "text-white",
    sub: "text-indigo-100",
    button: "bg-white/15 hover:bg-white/25 border-white/25 text-white",
  },
  osenexpress: {
    card: "bg-[#0A1A8C] border-[#07136B] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_18px_-6px_rgba(10,26,140,0.45)]",
    pillReady: "bg-white/15 border-white/20 text-white",
    pillConnected: "bg-white/15 border-white/20 text-white",
    name: "text-white",
    sub: "text-indigo-100",
    button: "bg-white/15 hover:bg-white/25 border-white/25 text-white",
  },
  terminaldelivery: {
    card: "bg-[#111111] border-[#D49B1A]/50 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_18px_-6px_rgba(0,0,0,0.45)]",
    pillReady: "bg-[#F5B81D]/15 border-[#F5B81D]/35 text-[#F5B81D]",
    pillConnected: "bg-[#F5B81D]/15 border-[#F5B81D]/35 text-[#F5B81D]",
    name: "text-white",
    sub: "text-neutral-300",
    button: "bg-[#F5B81D]/15 hover:bg-[#F5B81D]/25 border-[#F5B81D]/35 text-[#F5B81D]",
  },
  zimou: {
    card: "bg-[#C81018] border-[#A60B12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(200,16,24,0.45)]",
    pillReady: "bg-white/15 border-white/20 text-white",
    pillConnected: "bg-white/15 border-white/20 text-white",
    name: "text-white",
    sub: "text-red-100",
    button: "bg-white/15 hover:bg-white/25 border-white/25 text-white",
  },
  procolis: {
    card: "bg-[#ADF2C3] border-[#84DF9F] text-[#002110] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_6px_18px_-6px_rgba(82,183,136,0.3)]",
    pillReady: "bg-[#002110]/10 border-[#002110]/15 text-[#002110]",
    pillConnected: "bg-[#002110]/10 border-[#002110]/15 text-[#002110]",
    name: "text-[#002110]",
    sub: "text-[#14452B]",
    button: "bg-[#002110]/10 hover:bg-[#002110]/15 border-[#002110]/15 text-[#002110]",
    iconWrap: "bg-[#002110]/10",
    icon: "deployed_code",
  },
};

function carrierKeyForName(name: string): string {
  const byConnectable = CONNECTABLE[name]?.key;
  if (byConnectable) return byConnectable;
  const n = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (n.includes("yalidine")) return "yalidine";
  if (n.includes("zrexpress")) return "zrexpress";
  if (n.includes("ecomdelivery")) return "ecomdelivery";
  if (n.includes("osen")) return "osenexpress";
  if (n.includes("terminalone")) return "terminaldelivery";
  if (n.includes("zimou")) return "zimou";
  if (n.includes("dhd")) return "dhd";
  if (n.includes("noest")) return "noest";
  if (n.includes("maystro")) return "maystro";
  if (n.includes("procolis")) return "procolis";
  if (n.includes("ecotrack")) return "ecotrack";
  if (n.includes("guepex")) return "guepex";
  return n;
}

const normalizeCarrier = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/**
 * Shipments store the carrier as a key ("zrexpress") or a display name
 * ("ZR Express"), so match both against each carrier's key and name.
 */
function shipmentsForCarrier<T extends { carrier: string | null }>(rows: T[], name: string): T[] {
  const aliases = [name, carrierKeyForName(name)].map(normalizeCarrier).filter(Boolean);
  return rows.filter((s) => {
    const carrier = normalizeCarrier(String(s.carrier ?? ""));
    return (
      !!carrier &&
      aliases.some((a) => carrier === a || carrier.startsWith(a) || a.startsWith(carrier))
    );
  });
}

function DeliveryPage() {
  const { t } = useLanguage();
  const { storeId } = useAuth();
  const queryClient = useQueryClient();
  const { data: shipments = [] } = useQuery({
    queryKey: ["shipments", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const all: Database["public"]["Tables"]["shipments"]["Row"][] = [];
      let offset = 0;
      const pageSize = 500;
      for (;;) {
        const { data, error } = await supabase
          .from("shipments")
          .select("*")
          .eq("store_id", storeId!)
          .order("created_at", { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        const rows = data ?? [];
        all.push(...rows);
        if (rows.length < pageSize) break;
        offset += rows.length;
      }
      return all;
    },
  });
  const { data: connected = [] } = useQuery({
    queryKey: ["store_carriers", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("store_delivery_companies")
        .select("company")
        .eq("store_id", storeId!);
      if (error) throw error;
      return (data ?? []).map((r) => String(r.company).toLowerCase());
    },
  });
  const { data: zrConnection } = useQuery({
    queryKey: ["zr_connection", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("carrier_connections")
        .select("status")
        .eq("store_id", storeId!)
        .eq("carrier", ZR_CARRIER)
        .maybeSingle();
      if (error) throw error;
      return data as { status: string } | null;
    },
  });

  const { data: connectionKeys = [] } = useQuery({
    queryKey: ["carrier_connections_keys", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("carrier_connections")
        .select("carrier")
        .eq("store_id", storeId!)
        .eq("status", "active");
      if (error) throw error;
      return (data ?? []).map((r) => String(r.carrier));
    },
  });

  const [connectOpen, setConnectOpen] = useState(false);
  const [connectCarrierName, setConnectCarrierName] = useState<string | null>(null);
  const [credValues, setCredValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const connect = useMutation({
    mutationFn: async (input: { carrier: string; values: Record<string, string> }) => {
      const { data, error } = await supabase.functions.invoke("carrier-connect", {
        body: {
          store_id: storeId,
          carrier: input.carrier,
          ...input.values,
          credentials: input.values,
        },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["zr_connection", storeId] }),
        queryClient.invalidateQueries({ queryKey: ["store_carriers", storeId] }),
        queryClient.invalidateQueries({ queryKey: ["carrier_connections_keys", storeId] }),
      ]);
      setCredValues({});
      setConnectCarrierName(null);
      setFormError(null);
      setConnectOpen(false);
      toast.success(t.delivery.connectSuccess);
    },
    onError: async (error) => {
      setFormError(
        await functionErrorMessage(error, {
          fallback: t.delivery.connectFailed,
          unauthorized: t.delivery.connectUnauthorized,
          network: t.delivery.connectNetwork,
        }),
      );
    },
  });

  const isConnected = (name: string) => connected.includes(name.toLowerCase());
  const isLive = (name: string) => {
    const cfg = CONNECTABLE[name];
    if (cfg && connectionKeys.includes(cfg.key)) return true;
    if (name === ZR_NAME) return zrConnected;
    return isConnected(name);
  };

  const closeConnect = () => {
    if (connect.isPending) return;
    setConnectOpen(false);
    setConnectCarrierName(null);
    setCredValues({});
    setFormError(null);
  };
  const connectDialogRef = useModalA11y<HTMLFormElement>(connectOpen, closeConnect);

  const submitConnect = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!storeId) return;
    const cfg = connectCarrierName ? CONNECTABLE[connectCarrierName] : undefined;
    if (!cfg) return;
    const values: Record<string, string> = {};
    for (const field of cfg.fields) {
      const v = (credValues[field.id] ?? "").trim();
      if (!v) {
        setFormError(t.delivery.apiKeyRequired);
        return;
      }
      values[field.id] = v;
    }
    if (values["tenantId"] && !isUuid(values["tenantId"])) {
      setFormError(t.delivery.invalidTenant);
      return;
    }
    setFormError(null);
    connect.mutate({ carrier: cfg.key, values });
  };

  const statsFor = (name: string) => {
    const rows = shipmentsForCarrier(shipments, name);
    const total = rows.length;
    const delivered = rows.filter((s) => s.status === "delivered" || s.collected === true).length;
    const rate = total ? Math.round((delivered / total) * 100) : 0;
    const collectedAmount = rows
      .filter((s) => s.collected === true)
      .reduce((sum, s) => sum + Number(s.cod_amount ?? 0), 0);
    const pendingAmount = rows
      .filter((s) => s.collected !== true && s.status !== "returned" && s.status !== "canceled")
      .reduce((sum, s) => sum + Number(s.cod_amount ?? 0), 0);
    const returned = rows.filter((s) => s.status === "returned").length;
    return { total, delivered, rate, collectedAmount, pendingAmount, returned };
  };

  const reconciliation = CARRIERS.map((c) => ({ name: c.name, ...statsFor(c.name) })).filter(
    (r) => r.total > 0,
  );
  const reconTotals = reconciliation.reduce(
    (acc, r) => ({
      collectedAmount: acc.collectedAmount + r.collectedAmount,
      pendingAmount: acc.pendingAmount + r.pendingAmount,
      returned: acc.returned + r.returned,
    }),
    { collectedAmount: 0, pendingAmount: 0, returned: 0 },
  );

  const rates = CARRIERS.map((c) => ({ ...c, ...statsFor(c.name) }));
  const activeRates = rates.filter((r) => r.total > 0);
  const avgRate = activeRates.length
    ? (activeRates.reduce((s, r) => s + r.rate, 0) / activeRates.length).toFixed(1)
    : "0.0";

  const [carrierFilter, setCarrierFilter] = useState<"all" | "active">("all");
  // Active carriers lead the grid, like the design; the sort is stable for the rest.
  const visibleRates = (carrierFilter === "active" ? activeRates : rates)
    .slice()
    .sort((a, b) => Number(b.total > 0) - Number(a.total > 0));

  const hasData = shipments.length > 0;
  const zrConnected = zrConnection?.status === "active";

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <section className="flex flex-col gap-5 rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-container/50 text-primary">
                <span
                  className="material-symbols-outlined text-[22px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  local_shipping
                </span>
              </div>
              <div className="flex flex-col">
                <h2 className="font-headline text-headline-md text-on-surface">
                  {t.delivery.subtitle}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {t.delivery.successRate}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="tablist"
                aria-label={t.delivery.filterCarriers}
                className="inline-flex items-center rounded-full border border-outline-variant bg-surface-container-low p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={carrierFilter === "all"}
                  onClick={() => setCarrierFilter("all")}
                  className={`rounded-full px-3.5 py-1.5 font-headline text-label-md transition-colors ${
                    carrierFilter === "all"
                      ? "bg-surface-container-lowest text-on-surface shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {t.delivery.allCarriers} ({rates.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={carrierFilter === "active"}
                  onClick={() => setCarrierFilter("active")}
                  className={`rounded-full px-3.5 py-1.5 font-headline text-label-md transition-colors ${
                    carrierFilter === "active"
                      ? "bg-surface-container-lowest text-on-surface shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {t.delivery.activeCarriers} ({activeRates.length})
                </button>
              </div>

              <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-container px-3.5 py-1.5">
                <span className="h-2 w-2 rounded-full bg-primary" />
                <span className="font-headline text-label-md tabular-nums text-on-accent-container">
                  {t.delivery.avg} <bdi dir="ltr">{avgRate}%</bdi>
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visibleRates.map((r) => {
              const active = r.total > 0;
              const logo = carrierLogoUrl(r.name);
              return (
                <article
                  key={r.name}
                  data-status={active ? "active" : "inactive"}
                  className={`flex h-full flex-col justify-between gap-3 rounded-lg p-3.5 ${
                    active
                      ? "border border-primary/40 bg-surface"
                      : "border border-outline-variant bg-surface-container-lowest"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {logo ? (
                        <img
                          src={logo}
                          alt={r.name}
                          className="h-9 w-9 shrink-0 rounded-md border border-outline-variant object-cover"
                          decoding="async"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-outline-variant bg-surface-container-low text-on-surface-variant">
                          <span className="material-symbols-outlined text-[20px]">
                            local_shipping
                          </span>
                        </div>
                      )}
                      <div className="flex min-w-0 flex-col">
                        <span
                          className="truncate font-headline text-label-lg leading-tight text-on-surface"
                          dir="ltr"
                        >
                          {r.name}
                        </span>
                        <span
                          className={`font-body text-label-sm ${
                            active ? "text-primary" : "text-on-surface-variant"
                          }`}
                        >
                          {active ? t.delivery.activeNow : t.delivery.noShipments}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-label-md tabular-nums ${
                        active
                          ? "bg-primary text-on-primary"
                          : "bg-surface-container-low text-on-surface-variant"
                      }`}
                    >
                      {active ? <bdi dir="ltr">{r.rate}%</bdi> : "—"}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <div
                      className={`h-2 w-full overflow-hidden rounded-full ${
                        active ? "bg-surface-container" : "bg-surface-container-low"
                      }`}
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${active ? Math.min(r.rate, 100) : 0}%` }}
                      />
                    </div>
                    {active && (
                      <div className="flex items-center justify-between font-body text-label-sm text-on-surface-variant">
                        <span>{t.delivery.deliveryRate}</span>
                        <span className="font-mono tabular-nums" dir="ltr">
                          {r.delivered} / {r.total}
                        </span>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {carrierFilter === "active" && activeRates.length === 0 && (
            <p className="text-center font-body text-body-md text-on-surface-variant">
              {t.delivery.noData}
            </p>
          )}
        </section>

        {hasData && (
          <section className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <h2 className="font-headline text-title-lg text-on-surface">{t.shipments.cod}</h2>
            <table className="mt-4 w-full min-w-[560px] border-collapse text-start">
              <thead>
                <tr className="border-b border-outline-variant text-on-surface-variant">
                  <th className="px-3 py-2 text-start font-body text-label-md">
                    {t.shipments.carrier}
                  </th>
                  <th className="px-3 py-2 text-start font-body text-label-md">
                    {t.shipments.codCollected}
                  </th>
                  <th className="px-3 py-2 text-start font-body text-label-md">
                    {t.shipments.pending}
                  </th>
                  <th className="px-3 py-2 text-start font-body text-label-md">
                    {t.shipments.returned}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {reconciliation.map((r) => (
                  <tr key={r.name}>
                    <td className="px-3 py-2.5 font-headline text-label-md text-on-surface">
                      {r.name}
                    </td>
                    <td className="px-3 py-2.5 font-body text-label-md text-on-surface">
                      <Money value={r.collectedAmount} />
                    </td>
                    <td className="px-3 py-2.5 font-body text-label-md text-on-surface">
                      <Money value={r.pendingAmount} />
                    </td>
                    <td className="px-3 py-2.5 font-body text-label-md tabular-nums text-on-surface">
                      {r.returned}
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-outline-variant font-headline">
                  <td className="px-3 py-2.5 text-label-md text-on-surface">{t.orders.total}</td>
                  <td className="px-3 py-2.5 text-label-md text-on-surface">
                    <Money value={reconTotals.collectedAmount} />
                  </td>
                  <td className="px-3 py-2.5 text-label-md text-on-surface">
                    <Money value={reconTotals.pendingAmount} />
                  </td>
                  <td className="px-3 py-2.5 text-label-md tabular-nums text-on-surface">
                    {reconTotals.returned}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>
        )}

        <section className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3 items-stretch">
          {CARRIERS.map((c) => {
            const { total, rate } = statsFor(c.name);
            const live = isLive(c.name);
            const connectable = CONNECTABLE[c.name];
            const key = carrierKeyForName(c.name);
            const style = CARD_STYLES[key];
            const logo = `/images/carriers/${key}.png`;
            const isProcolis = key === "procolis";
            return (
              <article
                key={c.name}
                className={`flex h-full min-h-[156px] flex-col justify-between gap-4 rounded-2xl border p-5 transition-transform duration-150 hover:-translate-y-0.5 ${style?.card ?? "bg-surface-container-lowest border-outline-variant text-on-surface shadow-sm"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  {isProcolis ? (
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${style?.iconWrap ?? "bg-white/10"}`}
                    >
                      <span
                        className={`material-symbols-outlined text-[26px] ${style?.name ?? "text-on-surface"}`}
                      >
                        {style?.icon ?? "local_shipping"}
                      </span>
                    </div>
                  ) : (
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white/10">
                      <img
                        src={logo}
                        alt={c.name}
                        className="h-full w-full object-cover"

                        decoding="async"
                      />
                    </div>
                  )}
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-body text-[11px] font-medium ${live ? (style?.pillConnected ?? "bg-white/15 border-white/20 text-white") : (style?.pillReady ?? "bg-white/15 border-white/20 text-white")}`}
                  >
                    {live ? t.delivery.connected : t.delivery.ready}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  <h3
                    className={`font-headline text-[16px] font-bold leading-tight ${style?.name ?? "text-on-surface"}`}
                  >
                    {c.name}
                  </h3>
                  <div className="flex items-end justify-between gap-2">
                    <p
                      className={`font-body text-[12.5px] tabular-nums ${style?.sub ?? "text-on-surface-variant"}`}
                    >
                      {total > 0
                        ? t.delivery.shipmentRate
                            .replace("{count}", String(total))
                            .replace("{rate}", String(rate))
                        : t.delivery.noShipments}
                    </p>
                    {connectable && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormError(null);
                          setCredValues({});
                          setConnectCarrierName(c.name);
                          setConnectOpen(true);
                        }}
                        className={`shrink-0 rounded-full border px-3 py-1.5 font-headline text-[11.5px] font-semibold transition-colors whitespace-nowrap ${style?.button ?? "bg-primary text-on-primary border-primary hover:bg-success"}`}
                      >
                        {live ? t.delivery.reconnect : t.delivery.connect}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </div>

      {connectOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeConnect();
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="connect-title"
            onSubmit={submitConnect}
            ref={connectDialogRef}
            tabIndex={-1}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-lg outline-none"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="connect-title" className="font-headline text-title-lg text-on-surface">
                  {t.delivery.connect} — {connectCarrierName}
                </h2>
                <p className="mt-1 font-body text-body-md text-on-surface-variant">
                  {t.delivery.connectHint.replace("ZR Express", connectCarrierName ?? "")}
                </p>
              </div>
              <button
                type="button"
                aria-label={t.delivery.close}
                onClick={closeConnect}
                disabled={connect.isPending}
                className="text-2xl leading-none text-on-surface-variant hover:text-on-surface disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-4">
              {(connectCarrierName ? (CONNECTABLE[connectCarrierName]?.fields ?? []) : []).map(
                (field) => (
                  <label key={field.id} className="flex flex-col gap-1.5" data-clarity-mask="true">
                    <span className="font-headline text-label-md text-on-surface">
                      {t.delivery[field.labelKey]}
                    </span>
                    <input
                      type={field.id === "tenantId" ? "text" : "password"}
                      autoComplete="off"
                      dir="ltr"
                      placeholder={
                        field.id === "tenantId" ? "00000000-0000-4000-8000-000000000000" : undefined
                      }
                      value={credValues[field.id] ?? ""}
                      onChange={(event) =>
                        setCredValues((prev) => ({ ...prev, [field.id]: event.target.value }))
                      }
                      className={
                        field.id === "tenantId"
                          ? `${fieldClass} font-mono text-mono-md`
                          : fieldClass
                      }
                    />
                  </label>
                ),
              )}
              {formError && (
                <p role="alert" className="font-body text-body-md text-error">
                  {formError}
                </p>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={closeConnect}
                disabled={connect.isPending}
                className="rounded-md border border-outline-variant px-4 py-2 font-headline text-label-md text-on-surface-variant hover:bg-surface-container-low disabled:opacity-60"
              >
                {t.delivery.close}
              </button>
              <button
                type="submit"
                disabled={connect.isPending}
                className="rounded-md bg-primary px-5 py-2 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
              >
                {connect.isPending ? t.delivery.connecting : t.delivery.connectSave}
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
