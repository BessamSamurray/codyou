import { useLanguage } from "@/hooks/use-language";
import { formatDA } from "@/lib/coddz";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";

export function MonthlySalesChart({
  monthly,
}: {
  monthly: Array<{ label: string; value: number; month: number }>;
}) {
  const { t, lang } = useLanguage();
  return (
    <>
      <article className="flex h-full flex-col justify-between gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-title-lg text-on-surface">
              {t.analytics.monthlySales}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {t.analytics.monthlySalesSub}
            </p>
          </div>
          <span className="rounded-full bg-accent-container px-3 py-1 font-headline text-label-sm text-on-accent-container">
            {t.analytics.last6Months}
          </span>
        </div>

        <div className="pt-4" style={{ height: "16rem" }}>
          <ChartContainer
            config={{
              value: {
                label: t.analytics.salesLabel,
                color: "hsl(var(--primary))",
              },
            }}
            className="h-full w-full"
          >
            <AreaChart data={monthly} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueColor" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="var(--color-outline)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="var(--color-outline)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => `${Math.round(value / 1000)}k`}
              />
              <ChartTooltip
                content={<ChartTooltipContent formatter={(val) => formatDA(Number(val), lang)} />}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="var(--color-primary)"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#revenueColor)"
              />
            </AreaChart>
          </ChartContainer>
        </div>
      </article>
    </>
  );
}

export function TopWilayasChart({
  topWilayas,
}: {
  topWilayas: Array<{ name: string; percent: number; delivery: number; bar: number }>;
}) {
  const { t } = useLanguage();
  return (
    <>
      <article className="flex h-full flex-col justify-between gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
        <div>
          <h2 className="font-headline text-title-lg text-on-surface">{t.analytics.topWilayas}</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            {t.analytics.topWilayasSub}
          </p>
        </div>

        <div className="pt-4" style={{ height: "16rem" }}>
          <ChartContainer
            config={{
              count: {
                label: t.analytics.ordersLabel,
                color: "hsl(var(--primary))",
              },
            }}
            className="h-full w-full"
          >
            <BarChart
              data={topWilayas}
              layout="vertical"
              margin={{ top: 0, right: 20, left: 20, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                stroke="var(--color-outline)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                dataKey="name"
                type="category"
                stroke="var(--color-outline)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="bar" fill="var(--color-accent)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ChartContainer>
        </div>
      </article>
    </>
  );
}
