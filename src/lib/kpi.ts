export interface DashboardKpis {
  revenue: number;
  totalOrders: number;
  awaiting: number;
  inDelivery: number;
  deliveredCount: number;
  returnedCount: number;
  deliveryRate: number;
  returnRate: number;
  netProfit: number;
}

function asNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function computeDashboardKpis(stats: unknown): DashboardKpis {
  const record = stats && typeof stats === "object" ? (stats as Record<string, unknown>) : {};
  const rawStatus = record["orders_by_status"];
  const statusCounts: Record<string, unknown> =
    rawStatus && typeof rawStatus === "object" && !Array.isArray(rawStatus)
      ? (rawStatus as Record<string, unknown>)
      : {};
  const statusCount = (key: string) => asNumber(statusCounts[key]);
  const totalOrders = asNumber(record["total_orders"]);
  const revenue = asNumber(record["revenue"]);
  const deliveredCount = statusCount("delivered");
  const returnedCount = statusCount("returned") + statusCount("canceled");
  const awaiting = statusCount("new") + statusCount("confirmed");
  const inDelivery = statusCount("shipped");
  const deliveryRate = totalOrders ? Math.round((deliveredCount / totalOrders) * 100) : 0;
  const returnRate = totalOrders ? Math.round((returnedCount / totalOrders) * 100) : 0;
  const netProfit = asNumber(record["net_profit"]);
  return {
    revenue,
    totalOrders,
    awaiting,
    inDelivery,
    deliveredCount,
    returnedCount,
    deliveryRate,
    returnRate,
    netProfit,
  };
}
