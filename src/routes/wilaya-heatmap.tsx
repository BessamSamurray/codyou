import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { useLanguage } from "@/hooks/use-language";
import { useAllOrders } from "@/hooks/use-data";
import { WILAYAS, wilayaLabel, formatDA } from "@/lib/coddz";
import { WilayaCoverageMap } from "@/components/wilaya-coverage-map";

export const Route = createFileRoute("/wilaya-heatmap")({
  component: () => (
    <RequireAuth>
      <WilayaHeatmapPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Wilaya Heatmap — COD YOU" }] }),
});

type Metric = "orders" | "revenue" | "deliveryRate" | "returnRate";

const COPY = {
  ar: {
    title: "خريطة أداء الولايات",
    subtitle: "شاهد أين تتركز الطلبات والإيرادات والتوصيل والإرجاع حسب الولاية.",
    metric: "المؤشر",
    orders: "الطلبات",
    revenue: "الإيراد",
    deliveryRate: "نسبة التوصيل",
    returnRate: "نسبة الإرجاع",
    all: "كل الولايات",
    noData: "لا توجد بيانات كافية بعد.",
    top: "الأعلى",
    risk: "الأكثر خطورة",
    delivered: "مسلّم",
    returned: "مرتجع",
  },
  fr: {
    title: "Carte des wilayas",
    subtitle: "Visualisez les commandes, revenus, livraisons et retours par wilaya.",
    metric: "Indicateur",
    orders: "Commandes",
    revenue: "Revenu",
    deliveryRate: "Taux de livraison",
    returnRate: "Taux de retour",
    all: "Toutes les wilayas",
    noData: "Pas encore assez de données.",
    top: "Meilleures",
    risk: "À risque",
    delivered: "Livrées",
    returned: "Retournées",
  },
  en: {
    title: "Wilaya Heatmap",
    subtitle: "See where orders, revenue, delivery and returns concentrate by wilaya.",
    metric: "Metric",
    orders: "Orders",
    revenue: "Revenue",
    deliveryRate: "Delivery rate",
    returnRate: "Return rate",
    all: "All wilayas",
    noData: "Not enough data yet.",
    top: "Top",
    risk: "Risk",
    delivered: "Delivered",
    returned: "Returned",
  },
} as const;

const MAP_LABELS = {
  ar: {
    ariaLabel: "خريطة الجزائر للطلبات",
    algiers: "الجزائر",
    oran: "وهران",
    constantine: "قسنطينة",
    bechar: "بشار",
    ouargla: "ورقلة",
    tindouf: "تندوف",
    tamanrasset: "تمنراست",
  },
  fr: {
    ariaLabel: "Carte des commandes en Algérie",
    algiers: "Alger",
    oran: "Oran",
    constantine: "Constantine",
    bechar: "Béchar",
    ouargla: "Ouargla",
    tindouf: "Tindouf",
    tamanrasset: "Tamanrasset",
  },
  en: {
    ariaLabel: "Algeria orders map",
    algiers: "Algiers",
    oran: "Oran",
    constantine: "Constantine",
    bechar: "Bechar",
    ouargla: "Ouargla",
    tindouf: "Tindouf",
    tamanrasset: "Tamanrasset",
  },
} as const;

function pct(value: number) {
  return `${value.toFixed(1)}%`;
}

function WilayaHeatmapPage() {
  const { lang, t } = useLanguage();
  const copy = COPY[lang] ?? COPY.ar;
  const { data: orders = [], isLoading } = useAllOrders();
  const [metric, setMetric] = useState<Metric>("orders");

  const rows = useMemo(() => {
    const map = new Map<
      string,
      {
        code: string;
        name: string;
        orders: number;
        revenue: number;
        delivered: number;
        returned: number;
      }
    >();
    for (const w of WILAYAS) {
      map.set(w.code, {
        code: w.code,
        name: wilayaLabel(`${w.code} - ${w.ar}`, lang),
        orders: 0,
        revenue: 0,
        delivered: 0,
        returned: 0,
      });
    }
    for (const order of orders) {
      const raw = String((order as unknown as Record<string, unknown>)["wilaya"] ?? "");
      const code = raw.match(/\b(\d{1,2})\b/)?.[1]?.padStart(2, "0");
      if (!code) continue;
      const row = map.get(code);
      if (!row) continue;
      row.orders += 1;
      row.revenue += Number((order as unknown as Record<string, unknown>)["amount"] ?? 0) || 0;
      const status = String((order as unknown as Record<string, unknown>)["status"] ?? "");
      if (status === "delivered") row.delivered += 1;
      if (status === "returned") row.returned += 1;
    }
    return Array.from(map.values()).map((row) => {
      const deliveryRate = row.orders > 0 ? (row.delivered / row.orders) * 100 : 0;
      const returnRate = row.orders > 0 ? (row.returned / row.orders) * 100 : 0;
      return { ...row, deliveryRate, returnRate };
    });
  }, [orders, lang]);

  const activeRows = rows.filter((r) => r.orders > 0);
  const max = Math.max(1, ...activeRows.map((r) => r[metric] as number));
  const ranked = [...activeRows].sort((a, b) => (b[metric] as number) - (a[metric] as number));
  const risk = [...activeRows]
    .filter((r) => r.orders >= 3)
    .sort((a, b) => b.returnRate - a.returnRate || b.returned - a.returned)
    .slice(0, 5);
  const top = ranked.slice(0, 5);

  const valuesByCode = useMemo(() => {
    const out: Record<string, number | string> = {};
    for (const row of rows) {
      // Map pins show live order counts (the primary "orders map" signal).
      out[row.code] = row.orders;
    }
    return out;
  }, [rows]);

  const metricLabel = (m: Metric) =>
    ({
      orders: copy.orders,
      revenue: copy.revenue,
      deliveryRate: copy.deliveryRate,
      returnRate: copy.returnRate,
    })[m];
  const metricValue = (r: (typeof rows)[number]) => {
    if (metric === "orders") return r.orders.toLocaleString();
    if (metric === "revenue") return formatDA(Math.round(r.revenue), lang);
    return pct(r[metric]);
  };

  const colorFor = (value: number) => {
    const ratio = Math.max(0, Math.min(1, value / max));
    if (metric === "returnRate") {
      if (ratio > 0.66) return "bg-error-container border-error/30 text-on-error-container";
      if (ratio > 0.33) return "bg-warning-container border-warning/30 text-on-warning-container";
      if (ratio > 0) return "bg-success-container/60 border-success/20 text-on-surface";
      return "bg-surface-container-low border-outline-variant text-on-surface-variant";
    }
    if (ratio > 0.66) return "bg-primary text-on-primary border-primary";
    if (ratio > 0.33) return "bg-accent-container border-accent/30 text-on-accent-container";
    if (ratio > 0) return "bg-surface-container-lowest border-outline-variant text-on-surface";
    return "bg-surface-container-low border-outline-variant text-on-surface-variant";
  };

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              {copy.title}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">{copy.subtitle}</p>
          </div>
          <label className="flex flex-col gap-1.5 sm:w-56">
            <span className="font-headline text-label-md text-on-surface">{copy.metric}</span>
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as Metric)}
              className="rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface"
            >
              {(["orders", "revenue", "deliveryRate", "returnRate"] as Metric[]).map((m) => (
                <option key={m} value={m}>
                  {metricLabel(m)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {isLoading ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {t.common.loading}
          </div>
        ) : activeRows.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-body-md text-on-surface-variant">
            {copy.noData}
          </div>
        ) : (
          <>
            <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm lg:p-6">
              <div className="mb-4 flex items-center justify-between gap-gutter-sm">
                <h2 className="font-headline text-title-lg text-on-surface">{copy.title}</h2>
                <span className="rounded-md bg-surface-container-low px-2.5 py-1 font-headline text-label-sm text-on-surface-variant">
                  {copy.orders}
                </span>
              </div>
              <WilayaCoverageMap
                labels={MAP_LABELS[lang] ?? MAP_LABELS.ar}
                valuesByCode={valuesByCode}
                className="mx-auto h-auto w-full max-w-4xl overflow-visible"
              />
            </section>

            <section className="grid grid-cols-2 gap-gutter-md sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {rows.map((row) => (
                <article
                  key={row.code}
                  className={`rounded-xl border p-3 shadow-sm transition-colors ${colorFor(row[metric] as number)}`}
                  title={row.name}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span dir="ltr" className="font-mono text-label-sm opacity-80">
                      {row.code}
                    </span>
                    <span className="font-headline text-label-sm tabular-nums">
                      {metricValue(row)}
                    </span>
                  </div>
                  <p className="mt-2 truncate font-body text-body-sm">{row.name}</p>
                  <p className="mt-1 font-body text-label-sm opacity-80 tabular-nums">
                    {row.orders} {copy.orders.toLowerCase()} • {pct(row.deliveryRate)}
                  </p>
                </article>
              ))}
            </section>

            <section className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
                <h2 className="font-headline text-title-lg text-on-surface">{copy.top}</h2>
                <ul className="mt-4 flex flex-col gap-2">
                  {top.map((row) => (
                    <li
                      key={row.code}
                      className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant/60 pb-2"
                    >
                      <span className="font-body text-body-md text-on-surface">
                        <span dir="ltr" className="font-mono text-label-sm text-on-surface-variant">
                          {row.code}
                        </span>{" "}
                        {row.name}
                      </span>
                      <span className="font-headline text-label-md text-on-surface tabular-nums">
                        {metricValue(row)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
                <h2 className="font-headline text-title-lg text-on-surface">{copy.risk}</h2>
                <ul className="mt-4 flex flex-col gap-2">
                  {risk.map((row) => (
                    <li
                      key={row.code}
                      className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant/60 pb-2"
                    >
                      <span className="font-body text-body-md text-on-surface">
                        <span dir="ltr" className="font-mono text-label-sm text-on-surface-variant">
                          {row.code}
                        </span>{" "}
                        {row.name}
                      </span>
                      <span className="font-headline text-label-md text-error tabular-nums">
                        {pct(row.returnRate)} ({row.returned}/{row.orders})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
