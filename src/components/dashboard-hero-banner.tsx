import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { CARRIER_OPTIONS, WILAYAS, formatDA } from "@/lib/coddz";
import { percentChange } from "@/lib/dashboard-morning";
import type { DashboardKpis } from "@/lib/kpi";

const SLIDE_COUNT = 4;
const AUTOPLAY_MS = 3500;

interface HeroCta {
  label: string;
  to: string;
}

interface HeroStat {
  icon: string;
  delta: string;
  label: string;
  value: string;
  sub: string;
}

interface HeroSlide {
  image: string;
  alt: string;
  label: string;
  badge: string;
  title: string;
  desc: string;
  cta: HeroCta;
  secondary?: HeroCta;
  stat: HeroStat;
}

interface DashboardHeroBannerProps {
  merchantName: string;
  storeLabel: string;
  periodLabel: string;
  pendingCount: number;
  currentKpis: DashboardKpis;
  previousKpis: DashboardKpis;
  currentConfirmRate: number;
  previousConfirmRate: number;
  collected: number;
  carrierNames: string;
  carrierCount: number;
  hasOrders: boolean;
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = values[key];
    return value === undefined ? match : String(value);
  });
}

function signedPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe > 0 ? "+" : ""}${safe.toFixed(1)}%`;
}

function rate(value: number): string {
  return `${(Number.isFinite(value) ? value : 0).toFixed(1)}%`;
}

/**
 * Dashboard hero from the supplied Stitch design. Every figure is derived from
 * the signed-in merchant's dashboard data; the slides keep the original four
 * artwork panels, dots, CTAs and compact live stat card.
 */
export function DashboardHeroBanner({
  merchantName,
  storeLabel,
  periodLabel,
  pendingCount,
  currentKpis,
  previousKpis,
  currentConfirmRate,
  previousConfirmRate,
  collected,
  carrierNames,
  carrierCount,
  hasOrders,
}: DashboardHeroBannerProps) {
  const { t, lang } = useLanguage();
  const hero = t.dashboard.hero;
  const morning = t.dashboard.morning;
  const [active, setActive] = useState(0);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % SLIDE_COUNT);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [cycle]);

  const goToSlide = (index: number) => {
    setActive(index);
    setCycle((current) => current + 1);
  };

  const revenue = hasOrders ? currentKpis.revenue : 0;
  const previousRevenue = hasOrders ? previousKpis.revenue : 0;
  const netProfit = hasOrders ? currentKpis.netProfit : 0;
  const previousNetProfit = hasOrders ? previousKpis.netProfit : 0;
  const totalOrders = hasOrders ? currentKpis.totalOrders : 0;
  const deliveryRate = hasOrders ? currentKpis.deliveryRate : 0;
  const previousDeliveryRate = hasOrders ? previousKpis.deliveryRate : 0;
  const confirmRate = hasOrders ? currentConfirmRate : 0;
  const previousConfirm = hasOrders ? previousConfirmRate : 0;
  const collectedAmount = hasOrders ? collected : 0;

  const carriers =
    carrierNames.trim() ||
    CARRIER_OPTIONS.slice(0, 2)
      .map((c) => c.name)
      .join(" • ");
  const carrierTotal = carrierCount > 0 ? carrierCount : CARRIER_OPTIONS.length;
  const wilayaTotal = WILAYAS.length;

  const slides: HeroSlide[] = [
    {
      image: "/images/stitch/dashboard-hero-delivery.png",
      alt: hero.slideAltDelivery,
      label: hero.slideDelivery,
      badge: fill(hero.deliveryBadge, { wilayas: wilayaTotal }),
      title: fill(hero.deliveryTitle, { carriers }),
      desc: fill(hero.deliveryDesc, {
        orders: totalOrders,
        period: periodLabel,
        carrierCount: carrierTotal,
        carrierUnit: hero.carrierUnit,
      }),
      cta: { label: hero.carriersCta, to: "/delivery" },
      secondary: {
        label: pendingCount > 0 ? fill(hero.confirmCta, { count: pendingCount }) : hero.noPending,
        to: "/confirmation",
      },
      stat: {
        icon: "local_shipping",
        delta: signedPercent(percentChange(deliveryRate, previousDeliveryRate)),
        label: t.dashboard.deliveryRate,
        value: `${wilayaTotal} ${hero.wilayaUnit}`,
        sub: fill(hero.statCarriers, { count: carrierTotal, unit: hero.carrierUnit }),
      },
    },
    {
      image: "/images/stitch/dashboard-hero-growth.png",
      alt: hero.slideAltGrowth,
      label: hero.slideGrowth,
      badge: fill(hero.growthBadge, { store: storeLabel || t.nav.yourStore }),
      title: fill(hero.growthTitle, { name: merchantName }),
      desc: fill(hero.growthDesc, {
        orders: totalOrders,
        period: periodLabel,
        pending: pendingCount,
      }),
      cta: { label: hero.analyticsCta, to: "/analytics" },
      stat: {
        icon: "trending_up",
        delta: signedPercent(percentChange(revenue, previousRevenue)),
        label: morning.sales,
        value: formatDA(revenue, lang),
        sub: fill(hero.statPeriod, { period: periodLabel }),
      },
    },
    {
      image: "/images/stitch/dashboard-hero-integration.png",
      alt: hero.slideAltIntegration,
      label: hero.slideIntegration,
      badge: hero.integrationBadge,
      title: hero.integrationTitle,
      desc: fill(hero.integrationDesc, { confirmRate: confirmRate.toFixed(1) }),
      cta: { label: hero.integrationsCta, to: "/integrations" },
      stat: {
        icon: "hub",
        delta: signedPercent(percentChange(confirmRate, previousConfirm)),
        label: t.dashboard.confirmRate,
        value: rate(confirmRate),
        sub: hero.statTracking,
      },
    },
    {
      image: "/images/stitch/dashboard-hero-finance.png",
      alt: hero.slideAltFinance,
      label: hero.slideFinance,
      badge: hero.financeBadge,
      title: hero.financeTitle,
      desc: fill(hero.financeDesc, {
        collected: formatDA(collectedAmount, lang),
        profit: formatDA(netProfit, lang),
        period: periodLabel,
      }),
      cta: { label: hero.payoutsCta, to: "/payouts" },
      stat: {
        icon: "payments",
        delta: signedPercent(percentChange(netProfit, previousNetProfit)),
        label: morning.netProfit,
        value: formatDA(netProfit, lang),
        sub: hero.statProfitSub,
      },
    },
  ];

  const slide = slides[active] ?? slides[0]!;

  return (
    <section
      aria-label={hero.ariaLabel}
      data-dashboard-hero
      data-hero-fixed-size
      className="relative flex h-[500px] w-full overflow-hidden rounded-2xl border border-[#B8DFCA] bg-[linear-gradient(120deg,#EAF7EE_0%,#DFF2E7_52%,#EAF6EF_100%)] px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_30px_-14px_rgba(14,90,62,0.18)] dark:border-[#1F513E] dark:bg-[linear-gradient(120deg,#0D291F_0%,#11392B_52%,#0B251C_100%)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_16px_36px_-12px_rgba(0,0,0,0.55)] lg:h-[252px] lg:px-6 lg:py-6"
    >
      {/* Ambient geometric accents from the design */}
      <div className="pointer-events-none absolute -top-16 -start-12 h-72 w-72 rounded-full bg-white/50 blur-2xl dark:bg-emerald-400/10" />
      <div className="pointer-events-none absolute -bottom-24 end-1/4 h-64 w-64 rounded-full bg-emerald-200/45 blur-2xl dark:bg-emerald-500/10" />
      <div className="pointer-events-none absolute top-4 start-1/3 h-44 w-44 rounded-full border border-emerald-900/5 dark:border-white/5" />
      <div className="pointer-events-none absolute -bottom-10 start-1/4 h-64 w-64 rounded-full border border-emerald-900/5 dark:border-white/5" />

      <div className="relative z-10 grid h-full w-full grid-cols-1 items-center gap-3 lg:grid-cols-12 lg:gap-4">
        {/* Right: rotating promo copy and CTAs */}
        <div
          data-hero-copy
          className="flex min-w-0 flex-col items-start gap-1.5 lg:col-span-5 lg:h-full lg:gap-2"
        >
          <div className="inline-flex h-6 shrink-0 items-center gap-2 rounded-full border border-emerald-900/10 bg-white/80 px-3 py-1 shadow-sm dark:border-white/15 dark:bg-white/10">
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary motion-reduce:animate-none dark:bg-emerald-300" />
            <span
              data-hero-promo-badge
              className="font-body text-label-sm text-[#1E5640] dark:text-emerald-100"
            >
              {slide.badge}
            </span>
          </div>

          <h2
            data-hero-promo-title
            data-hero-title-slot
            className="flex h-14 shrink-0 items-center overflow-hidden font-headline text-headline-lg-mobile leading-snug text-[#0B3B2B] dark:text-white lg:h-[68px] lg:text-headline-lg"
          >
            {slide.title}
          </h2>

          <p
            data-hero-promo-desc
            data-hero-desc-slot
            className="h-10 shrink-0 overflow-hidden font-body text-body-md leading-relaxed text-[#356250] dark:text-emerald-100/80 lg:h-[44px]"
          >
            {slide.desc}
          </p>

          <div
            data-hero-cta-row
            className="flex h-10 w-full shrink-0 flex-nowrap items-center gap-2 overflow-hidden lg:h-[42px] lg:gap-2.5"
          >
            <Link
              to={slide.cta.to}
              data-hero-promo-cta
              className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#0E5A3E] px-3 py-2 font-headline text-label-sm text-white shadow-sm transition-colors duration-state-change hover:bg-[#09432E] lg:px-5 lg:py-2.5 lg:text-label-md"
            >
              <span data-hero-promo-cta-text>{slide.cta.label}</span>
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                arrow_back
              </span>
            </Link>
            {slide.secondary && (
              <Link
                to={slide.secondary.to}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#0E5A3E]/15 bg-white/85 px-3 py-2 font-headline text-label-sm text-[#0B3B2B] transition-colors duration-state-change hover:bg-white dark:border-white/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/15 lg:px-4 lg:py-2.5"
              >
                <span
                  className="material-symbols-outlined text-[16px] text-primary dark:text-emerald-300"
                  aria-hidden="true"
                >
                  support_agent
                </span>
                <span>{slide.secondary.label}</span>
              </Link>
            )}
          </div>
        </div>

        {/* Center: four transparent showcase images and their indicators */}
        <div
          data-hero-art
          className="flex flex-col items-center justify-center gap-2 lg:col-span-5"
        >
          <div className="relative h-[150px] w-full max-w-[340px] shrink-0 overflow-visible lg:h-[188px]">
            {slides.map((item, index) => {
              const isActive = index === active;
              return (
                <img
                  key={item.image}
                  id={`dashboard-hero-slide-${index}`}
                  src={item.image}
                  alt={item.alt}
                  aria-hidden={!isActive}
                  data-hero-slide={index}
                  className={`absolute inset-0 h-full w-full object-contain drop-shadow-sm transition-all duration-700 ease-out motion-reduce:transition-none ${
                    isActive
                      ? "translate-x-0 scale-100 opacity-100"
                      : "pointer-events-none -translate-x-4 scale-95 opacity-0"
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-1.5" role="tablist" aria-label={hero.slidesLabel}>
            {slides.map((item, index) => {
              const isActive = index === active;
              return (
                <button
                  key={item.label}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`dashboard-hero-slide-${index}`}
                  aria-label={item.label}
                  data-hero-dot={index}
                  onClick={() => goToSlide(index)}
                  className={`h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                    isActive
                      ? "w-6 bg-[#0E5A3E] dark:bg-emerald-400"
                      : "w-2 bg-[#0E5A3E]/25 hover:bg-[#0E5A3E]/50 dark:bg-white/25"
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Left: frosted live stat card */}
        <div
          data-hero-stat
          className="flex h-[92px] flex-col items-stretch gap-2 lg:col-span-2 lg:h-full lg:items-end"
        >
          <div
            data-hero-stat-card
            className="flex h-[92px] w-full flex-col gap-1 overflow-hidden rounded-xl border border-emerald-900/10 bg-white/80 p-2.5 shadow-sm backdrop-blur-sm dark:border-white/15 dark:bg-white/10 lg:h-[104px] lg:p-3"
          >
            <div className="flex items-center justify-between gap-1">
              <span
                data-hero-stat-icon
                className="material-symbols-outlined text-[16px] text-primary dark:text-emerald-300"
              >
                {slide.stat.icon}
              </span>
              <span
                data-hero-stat-delta
                dir="ltr"
                className="font-mono text-label-sm font-semibold text-primary dark:text-emerald-300"
              >
                {slide.stat.delta}
              </span>
            </div>
            <span
              data-hero-stat-label
              className="font-body text-label-sm text-[#356250] dark:text-emerald-100/80"
            >
              {slide.stat.label}
            </span>
            <span
              data-hero-stat-value
              className="font-headline text-title-md tabular-nums text-[#0B3B2B] dark:text-white"
            >
              {slide.stat.value}
            </span>
            <span
              data-hero-stat-sub
              className="font-body text-[11px] text-[#4C7A68] dark:text-emerald-200/70"
            >
              {slide.stat.sub}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
