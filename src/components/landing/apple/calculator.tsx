import { useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

function formatNumber(value: number) {
  return value.toLocaleString("en-US");
}

export function LandingCalculator() {
  const { lang } = useLanguage();
  const c = LANDING_COPY[lang].calculator;
  const [orders, setOrders] = useState(40);
  const [confirm, setConfirm] = useState(85);
  const [deliver, setDeliver] = useState(78);

  const confirmRate = confirm / 100;
  const deliverRate = deliver / 100;
  const monthlyDelivered = Math.round(orders * 30 * confirmRate * deliverRate);
  const monthlyProfit = monthlyDelivered * 1200;
  const savedReturns = Math.round(orders * 30 * 0.12 * 1200);
  const savePct = monthlyProfit > 0 ? Math.round((savedReturns / monthlyProfit) * 100) : 0;

  const sliders = [
    {
      id: "calcOrders",
      label: c.ordersLabel,
      value: orders,
      display: `${orders} ${c.orderSuffix}`,
      min: 10,
      max: 200,
      step: 5,
      onChange: setOrders,
    },
    {
      id: "calcConfirm",
      label: c.confirmLabel,
      value: confirm,
      display: `${confirm}%`,
      min: 50,
      max: 98,
      step: 1,
      onChange: setConfirm,
    },
    {
      id: "calcDeliver",
      label: c.deliverLabel,
      value: deliver,
      display: `${deliver}%`,
      min: 50,
      max: 95,
      step: 1,
      onChange: setDeliver,
    },
  ];

  return (
    <section id="calculator" className="bg-surface-container-low py-16 px-4 sm:px-6">
      <div className="max-w-[1024px] mx-auto flex flex-col gap-8">
        <div className="text-center flex flex-col items-center gap-2">
          <span className="text-[13px] font-semibold text-primary">{c.eyebrow}</span>
          <h2 className="font-display text-[26px] sm:text-[34px] font-bold tracking-tight text-on-surface">
            {c.title}
          </h2>
        </div>

        <div className="rounded-3xl bg-surface p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center shadow-xs">
          <div className="lg:col-span-6 flex flex-col gap-6">
            {sliders.map((slider) => (
              <div key={slider.id} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={slider.id}
                    className="font-headline text-[15px] font-semibold text-on-surface"
                  >
                    {slider.label}
                  </label>
                  <span className="font-mono text-[15px] font-bold text-primary tabular-nums">
                    {slider.display}
                  </span>
                </div>
                <input
                  id={slider.id}
                  type="range"
                  min={slider.min}
                  max={slider.max}
                  step={slider.step}
                  value={slider.value}
                  onChange={(event) => slider.onChange(Number(event.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />
              </div>
            ))}
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[#064E3B] text-white p-5 sm:p-7 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[14px] text-[#D1FAE5]">{c.profitLabel}</span>
              <span className="rounded-full bg-white/15 text-[#D1FAE5] px-3 py-1 text-[12px] font-semibold">
                +{savePct}% {c.profitBadge}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-display text-[32px] sm:text-[44px] font-bold tabular-nums">
                {formatNumber(monthlyProfit)}
              </span>
              <span className="text-[14px] sm:text-[16px] font-semibold text-[#6EE7B7]">
                {c.currencyPerMonth}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 pt-4 border-t border-white/20">
              <div className="flex flex-col gap-0.5">
                <span className="text-[12px] text-[#D1FAE5]">{c.deliveredLabel}</span>
                <span className="font-headline text-[18px] font-bold tabular-nums">
                  {formatNumber(monthlyDelivered)} {c.parcelSuffix}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[12px] text-[#D1FAE5]">{c.savedLabel}</span>
                <span className="font-headline text-[18px] font-bold text-[#6EE7B7] tabular-nums">
                  {formatNumber(savedReturns)} {c.currency}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
