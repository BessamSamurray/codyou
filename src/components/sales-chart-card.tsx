import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useLanguage } from "@/hooks/use-language";
import { formatDA } from "@/lib/coddz";
import type { DailyPoint, MorningCopy } from "@/lib/dashboard-morning";

export function ChartRangeToggle({
  value,
  onChange,
}: {
  value: 7 | 30;
  onChange: (days: 7 | 30) => void;
}) {
  const { t } = useLanguage();
  const copy = t.dashboard.morning;
  return (
    <div
      role="group"
      aria-label={copy.chartDays}
      className="inline-flex items-center rounded-full border border-black/[0.05] bg-surface-container-low p-1"
      dir="ltr"
    >
      {([7, 30] as const).map((days) => (
        <button
          key={days}
          type="button"
          aria-pressed={value === days}
          onClick={() => onChange(days)}
          className={`rounded-full px-3 py-1 text-[11px] transition-all ${
            value === days
              ? "bg-white font-semibold text-on-surface shadow-2xs"
              : "font-medium text-on-surface-variant hover:text-on-surface"
          }`}
        >
          {days === 7 ? copy.sevenDays : copy.thirtyDays}
        </button>
      ))}
    </div>
  );
}

function SalesTooltip({
  active,
  payload,
  label,
  copy,
  lang,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
  copy: MorningCopy;
  lang: "ar" | "fr" | "en";
}) {
  if (!active || !payload?.length) return null;
  return (
    <div
      dir="ltr"
      className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 shadow-md"
    >
      <p className="font-body text-label-sm text-on-surface-variant">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="font-headline text-label-md text-on-surface tabular-nums">
          <span
            className="me-2 inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          {entry.name}: {formatDA(Number(entry.value ?? 0), lang)}
        </p>
      ))}
    </div>
  );
}

export function SalesChartCard({
  data,
  copy,
  lang,
}: {
  data: DailyPoint[];
  copy: MorningCopy;
  lang: "ar" | "fr" | "en";
}) {
  const [days, setDays] = useState<7 | 30>(30);
  const visible = useMemo(() => data.slice(-days), [data, days]);

  return (
    <article className="flex h-full flex-col gap-4 apple-card rounded-3xl p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-headline text-[16px] font-bold text-on-surface">
            {copy.salesAndProfits}
          </h2>
          <p className="text-[12px] text-on-surface-variant">{copy.vsPrevious}</p>
        </div>
        <ChartRangeToggle value={days} onChange={setDays} />
      </header>
      <div dir="ltr" className="h-[260px] w-full" style={{ direction: "ltr" }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={visible} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="dashboardSalesFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2c6e49" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#2c6e49" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="dashboardProfitFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#52b788" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#52b788" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DBE5DB" />
            <XAxis
              dataKey="label"
              tick={{ fill: "#707971", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              interval={days === 30 ? 4 : 0}
            />
            <YAxis
              tickFormatter={(value: number) => String(value)}
              tick={{ fill: "#707971", fontSize: 10 }}
              width={52}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<SalesTooltip copy={copy} lang={lang} />}
              cursor={{ stroke: "#DBE5DB", strokeWidth: 1 }}
            />
            <Area
              type="monotone"
              dataKey="sales"
              name={copy.salesSeries}
              stroke="#2c6e49"
              strokeWidth={2}
              fill="url(#dashboardSalesFill)"
            />
            <Area
              type="monotone"
              dataKey="profit"
              name={copy.profitSeries}
              stroke="#52b788"
              strokeWidth={2}
              fill="url(#dashboardProfitFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}
