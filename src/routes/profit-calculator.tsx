import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { RequireAuth } from "@/components/require-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { useLanguage } from "@/hooks/use-language";
import { Money } from "@/components/money";

export const Route = createFileRoute("/profit-calculator")({
  component: () => (
    <RequireAuth>
      <ProfitCalculatorPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Profit Calculator — COD YOU" }] }),
});

function num(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

const COPY = {
  ar: {
    title: "حاسبة ربح الدفع عند الاستلام",
    subtitle: "احسب الربح الصافي، نقطة التعادل، وتأثير التأكيد والتوصيل على هامشك.",
    inputs: "المدخلات",
    breakdown: "التفاصيل",
    sellingPrice: "سعر البيع (دج)",
    productCost: "تكلفة المنتج (دج)",
    deliveryCost: "تكلفة التوصيل (دج)",
    returnCost: "تكلفة الإرجاع (دج)",
    adCost: "تكلفة الإعلان لكل طلب (دج)",
    ordersCount: "عدد الطلبات",
    confirmationRate: "نسبة التأكيد (%)",
    deliveryRate: "نسبة التوصيل (%)",
    netProfit: "الربح الصافي",
    perDelivered: "الربح لكل طلب مُسلَّم",
    perOrder: "الربح لكل طلب",
    margin: "هامش الربح",
    confirmedOrders: "الطلبات المؤكدة",
    deliveredOrders: "الطلبات المُسلَّمة",
    returnedOrders: "الطلبات المرتجعة",
    breakEvenDelivery: "نسبة توصيل التعادل",
    revenue: "الإيراد",
    productCosts: "تكلفة المنتجات",
    deliveryCosts: "تكاليف التوصيل",
    returnCosts: "تكاليف الإرجاع",
    adCosts: "تكاليف الإعلانات",
  },
  fr: {
    title: "Calculateur de profit COD",
    subtitle:
      "Calculez le profit net, le seuil de rentabilité et l'impact de la confirmation/livraison.",
    inputs: "Entrées",
    breakdown: "Détails",
    sellingPrice: "Prix de vente (DA)",
    productCost: "Coût produit (DA)",
    deliveryCost: "Coût livraison (DA)",
    returnCost: "Coût retour (DA)",
    adCost: "Coût pub par commande (DA)",
    ordersCount: "Nombre de commandes",
    confirmationRate: "Taux de confirmation (%)",
    deliveryRate: "Taux de livraison (%)",
    netProfit: "Profit net",
    perDelivered: "Profit par commande livrée",
    perOrder: "Profit par commande",
    margin: "Marge",
    confirmedOrders: "Commandes confirmées",
    deliveredOrders: "Commandes livrées",
    returnedOrders: "Commandes retournées",
    breakEvenDelivery: "Livraison au seuil",
    revenue: "Revenu",
    productCosts: "Coût produits",
    deliveryCosts: "Coûts livraison",
    returnCosts: "Coûts retours",
    adCosts: "Coûts pub",
  },
  en: {
    title: "COD Profit Calculator",
    subtitle: "Estimate net profit, break-even, and how confirmation/delivery affect your margin.",
    inputs: "Inputs",
    breakdown: "Breakdown",
    sellingPrice: "Selling price (DZD)",
    productCost: "Product cost (DZD)",
    deliveryCost: "Delivery cost (DZD)",
    returnCost: "Return cost (DZD)",
    adCost: "Ad cost per order (DZD)",
    ordersCount: "Orders count",
    confirmationRate: "Confirmation rate (%)",
    deliveryRate: "Delivery rate (%)",
    netProfit: "Net profit",
    perDelivered: "Profit per delivered order",
    perOrder: "Profit per order",
    margin: "Margin",
    confirmedOrders: "Confirmed orders",
    deliveredOrders: "Delivered orders",
    returnedOrders: "Returned orders",
    breakEvenDelivery: "Break-even delivery rate",
    revenue: "Revenue",
    productCosts: "Product costs",
    deliveryCosts: "Delivery costs",
    returnCosts: "Return costs",
    adCosts: "Ad costs",
  },
} as const;

function ProfitCalculatorPage() {
  const { lang } = useLanguage();
  const copy = COPY[lang] ?? COPY.ar;
  const [sellingPrice, setSellingPrice] = useState("3500");
  const [productCost, setProductCost] = useState("1200");
  const [deliveryCost, setDeliveryCost] = useState("600");
  const [returnCost, setReturnCost] = useState("300");
  const [adCost, setAdCost] = useState("400");
  const [confirmationRate, setConfirmationRate] = useState("70");
  const [deliveryRate, setDeliveryRate] = useState("60");
  const [orders, setOrders] = useState("100");

  const result = useMemo(() => {
    const price = Math.max(0, num(sellingPrice));
    const cost = Math.max(0, num(productCost));
    const delivery = Math.max(0, num(deliveryCost));
    const ret = Math.max(0, num(returnCost));
    const ad = Math.max(0, num(adCost));
    const confirm = Math.min(100, Math.max(0, num(confirmationRate))) / 100;
    const deliver = Math.min(100, Math.max(0, num(deliveryRate))) / 100;
    const count = Math.max(0, Math.floor(num(orders)));

    const confirmed = count * confirm;
    const delivered = confirmed * deliver;
    const returned = Math.max(0, confirmed - delivered);
    const revenue = delivered * price;
    const productCosts = delivered * cost;
    const deliveryCosts = confirmed * delivery;
    const returnCosts = returned * ret;
    const adCosts = count * ad;
    const netProfit = revenue - productCosts - deliveryCosts - returnCosts - adCosts;
    const perOrder = count > 0 ? netProfit / count : 0;
    const perDelivered = delivered > 0 ? netProfit / delivered : 0;
    const margin = revenue > 0 ? (netProfit / revenue) * 100 : 0;
    const breakEvenDeliveryRate =
      confirmed > 0 && price - cost + ret > 0
        ? Math.min(
            100,
            Math.max(
              0,
              ((count * ad + confirmed * delivery + confirmed * ret) /
                (confirmed * (price - cost + ret))) *
                100,
            ),
          )
        : 0;

    return {
      confirmed,
      delivered,
      returned,
      revenue,
      productCosts,
      deliveryCosts,
      returnCosts,
      adCosts,
      netProfit,
      perOrder,
      perDelivered,
      margin,
      breakEvenDeliveryRate,
    };
  }, [
    sellingPrice,
    productCost,
    deliveryCost,
    returnCost,
    adCost,
    confirmationRate,
    deliveryRate,
    orders,
  ]);

  const field =
    "w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

  const cards = [
    {
      label: copy.netProfit,
      value: <Money value={Math.round(result.netProfit)} />,
      tone: result.netProfit >= 0 ? "text-primary" : "text-error",
    },
    {
      label: copy.perDelivered,
      value: <Money value={Math.round(result.perDelivered)} />,
      tone: "text-on-surface",
    },
    {
      label: copy.perOrder,
      value: <Money value={Math.round(result.perOrder)} />,
      tone: "text-on-surface",
    },
    {
      label: copy.margin,
      value: `${result.margin.toFixed(1)}%`,
      tone: result.margin >= 0 ? "text-success" : "text-error",
    },
  ];

  return (
    <DashboardShell>
      <div className="flex flex-col gap-gutter-xl">
        <div>
          <h1 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            {copy.title}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">{copy.subtitle}</p>
        </div>

        <section className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
            <h2 className="font-headline text-title-lg text-on-surface">{copy.inputs}</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                [copy.sellingPrice, sellingPrice, setSellingPrice],
                [copy.productCost, productCost, setProductCost],
                [copy.deliveryCost, deliveryCost, setDeliveryCost],
                [copy.returnCost, returnCost, setReturnCost],
                [copy.adCost, adCost, setAdCost],
                [copy.ordersCount, orders, setOrders],
                [copy.confirmationRate, confirmationRate, setConfirmationRate],
                [copy.deliveryRate, deliveryRate, setDeliveryRate],
              ].map(([label, value, setter]) => (
                <label key={String(label)} className="flex flex-col gap-1.5">
                  <span className="font-headline text-label-md text-on-surface">
                    {String(label)}
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={String(value)}
                    onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                    className={field}
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-lg">
            <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
              {cards.map((card) => (
                <article
                  key={card.label}
                  className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm"
                >
                  <p className="font-body text-label-md text-on-surface-variant">{card.label}</p>
                  <p className={`mt-2 font-headline text-headline-md tabular-nums ${card.tone}`}>
                    {card.value}
                  </p>
                </article>
              ))}
            </div>

            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
              <h2 className="font-headline text-title-lg text-on-surface">{copy.breakdown}</h2>
              <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  [copy.confirmedOrders, Math.round(result.confirmed).toLocaleString()],
                  [copy.deliveredOrders, Math.round(result.delivered).toLocaleString()],
                  [copy.returnedOrders, Math.round(result.returned).toLocaleString()],
                  [copy.breakEvenDelivery, `${result.breakEvenDeliveryRate.toFixed(1)}%`],
                  [copy.revenue, <Money value={Math.round(result.revenue)} />],
                  [copy.productCosts, <Money value={Math.round(result.productCosts)} />],
                  [copy.deliveryCosts, <Money value={Math.round(result.deliveryCosts)} />],
                  [copy.returnCosts, <Money value={Math.round(result.returnCosts)} />],
                  [copy.adCosts, <Money value={Math.round(result.adCosts)} />],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant/60 pb-2"
                  >
                    <dt className="font-body text-body-md text-on-surface-variant">
                      {String(label)}
                    </dt>
                    <dd className="font-headline text-label-md text-on-surface tabular-nums">
                      {value as ReactNode}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
