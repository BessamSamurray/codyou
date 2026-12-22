import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { BRAND_NAME, formatDA } from "@/lib/coddz";
import { PLANS } from "@/config/plans";
import { WilayaCoverageMap } from "@/components/wilaya-coverage-map";
import { HeroLottie } from "@/components/hero-lottie";
import { MeshBackground } from "@/components/mesh-background";

const ASSETS = {
  logo: "/images/stitch/logo.svg",
  hero: "/images/stitch/hero-dashboard.png",
  spotlightConfirmation: "/images/stitch/spotlight-confirmation.png",
  spotlightFinance: "/images/stitch/spotlight-finance.png",
  workflowConnect: "/images/stitch/workflow-connect.png",
  workflowConfirm: "/images/stitch/workflow-confirm.png",
  workflowTrack: "/images/stitch/workflow-track.png",
  cta: "/images/stitch/cta-network.png",
} as const;

const CARRIERS = [
  { name: "Yalidine", image: "/images/stitch/carrier-yalidine.png", contain: false },
  { name: "ZR Express", image: "/images/stitch/carrier-zr-express.png", contain: false },
  { name: "DHD", image: "/images/stitch/carrier-dhd.png", contain: false },
  { name: "Noest", image: "/images/stitch/carrier-noest.png", contain: false },
  { name: "Maystro", image: "/images/stitch/carrier-maystro.png", contain: false },
  { name: "Ecotrack", image: "/images/stitch/carrier-ecotrack.png", contain: false },
  { name: "Guepex", image: "/images/stitch/carrier-guepex.png", contain: true },
  { name: "Procolis", image: "/images/stitch/carrier-procolis.png", contain: false },
] as const;

function MaterialIcon({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`material-symbols-outlined ${className}`}>
      {name}
    </span>
  );
}

export function LandingPage() {
  const { lang, setLang, t } = useLanguage();
  const arrow = lang === "ar" ? "arrow_back" : "arrow_forward";
  const mapLabels = {
    ariaLabel: t.landing.mapAriaLabel,
    algiers: t.landing.cityAlgiers,
    oran: t.landing.cityOran,
    constantine: t.landing.cityConstantine,
    bechar: t.landing.cityBechar,
    ouargla: t.landing.cityOuargla,
    tindouf: t.landing.cityTindouf,
    tamanrasset: t.landing.cityTamanrasset,
  };

  const stats = [
    { label: t.landing.statTracking, icon: "radar" },
    { label: t.landing.statProfit, icon: "calculate" },
    { label: t.landing.statWilayasPriced, icon: "map" },
  ];

  const spotlights = [
    {
      badge: t.landing.spotlightConfirmationBadge,
      title: t.landing.spotlightConfirmationTitle,
      desc: t.landing.spotlightConfirmationDesc,
      image: ASSETS.spotlightConfirmation,
      tone: "bg-primary-container text-on-primary-container",
    },
    {
      badge: t.landing.spotlightFinanceBadge,
      title: t.landing.spotlightFinanceTitle,
      desc: t.landing.spotlightFinanceDesc,
      image: ASSETS.spotlightFinance,
      tone: "bg-accent-container text-on-accent-container",
    },
  ];

  const features = [
    {
      title: t.landing.featureOrdersTitle,
      desc: t.landing.featureOrdersDesc,
      icon: "receipt_long",
      tone: "bg-accent-container text-on-accent-container",
    },
    {
      title: t.landing.featureCallCenterTitle,
      desc: t.landing.featureCallCenterDesc,
      icon: "support_agent",
      tone: "bg-primary-container text-on-primary-container",
    },
    {
      title: t.landing.featureFakeOrdersTitle,
      desc: t.landing.featureFakeOrdersDesc,
      icon: "verified_user",
      tone: "bg-success-container text-on-success-container",
    },
    {
      title: t.landing.featureDeliveryTitle,
      desc: t.landing.featureDeliveryDesc,
      icon: "local_shipping",
      tone: "bg-accent-container text-on-accent-container",
    },
    {
      title: t.nav.inventory,
      desc: t.landing.featureInventoryDesc,
      icon: "inventory_2",
      tone: "bg-primary-container text-on-primary-container",
    },
    {
      title: t.landing.featureAnalyticsTitle,
      desc: t.landing.featureAnalyticsDesc,
      icon: "bar_chart",
      tone: "bg-success-container text-on-success-container",
    },
    {
      title: t.landing.featureStoreIntegrationTitle,
      desc: t.landing.featureStoreIntegrationDesc,
      icon: "hub",
      tone: "bg-accent-container text-on-accent-container",
    },
    {
      title: t.landing.featureSmsWhatsappTitle,
      desc: t.landing.featureSmsWhatsappDesc,
      icon: "chat",
      tone: "bg-primary-container text-on-primary-container",
    },
    {
      title: t.landing.featureTeamTitle,
      desc: t.landing.featureTeamDesc,
      icon: "group",
      tone: "bg-success-container text-on-success-container",
    },
  ];

  const steps = [
    {
      title: t.landing.stepConnect,
      desc: t.landing.stepConnectDesc,
      image: ASSETS.workflowConnect,
    },
    {
      title: t.landing.stepConfirm,
      desc: t.landing.stepConfirmDesc,
      image: ASSETS.workflowConfirm,
    },
    {
      title: t.landing.stepTrack,
      desc: t.landing.stepTrackDesc,
      image: ASSETS.workflowTrack,
    },
  ];

  const planCopy = {
    starter: {
      bullets: t.landing.planStarterBullets,
      badge: t.landing.planStarterBadge,
      cta: t.landing.planStarterCta,
    },
    pro: {
      bullets: t.landing.planProBullets,
      badge: t.landing.planProBadge,
      cta: t.landing.planProCta,
    },
    business: {
      bullets: t.landing.planBusinessBullets,
      badge: t.landing.planBusinessBadge,
      cta: t.landing.planBusinessCta,
    },
  };

  return (
    <div className="landing-design flex min-h-screen flex-col bg-surface font-body text-on-surface">
      <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-3 py-3.5 sm:gap-gutter-lg sm:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <img
              src={ASSETS.logo}
              alt={`${BRAND_NAME} logo`}
              className="h-10 w-10 shrink-0 object-contain"
              decoding="async"
              loading="lazy"
            />
            <div className="flex flex-col">
              <span className="font-headline text-title-lg leading-tight text-on-surface">
                {BRAND_NAME}
              </span>
              <span className="font-body text-label-sm leading-tight text-primary">
                {t.landing.brandTagline}
              </span>
            </div>
          </Link>

          <nav aria-label={t.nav.landing} className="hidden items-center gap-7 lg:flex">
            <a
              href="#features"
              className="font-body text-body-md text-on-surface-variant transition-colors duration-state-change hover:text-primary"
            >
              {t.nav.features}
            </a>
            <a
              href="#carriers"
              className="font-body text-body-md text-on-surface-variant transition-colors duration-state-change hover:text-primary"
            >
              {t.landing.navCarriers}
            </a>
            <a
              href="#workflow"
              className="font-body text-body-md text-on-surface-variant transition-colors duration-state-change hover:text-primary"
            >
              {t.landing.navWorkflow}
            </a>
            <a
              href="#pricing"
              className="font-body text-body-md text-on-surface-variant transition-colors duration-state-change hover:text-primary"
            >
              {t.nav.pricing}
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-gutter-md">
            <select
              value={lang}
              onChange={(event) => setLang(event.target.value as "ar" | "fr" | "en")}
              aria-label={t.common.language}
              className="rounded-md border border-outline-variant bg-surface px-1.5 py-1 font-body text-label-sm text-on-surface-variant sm:px-2"
            >
              <option value="ar">AR</option>
              <option value="fr">FR</option>
              <option value="en">EN</option>
            </select>
            <Link
              to="/auth"
              className="hidden rounded-md px-3.5 py-2 font-headline text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-container-low lg:inline-flex"
            >
              {t.landing.merchantSignIn}
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-3 py-2.5 font-headline text-label-md text-on-primary shadow-sm transition-colors duration-state-change hover:bg-success sm:px-5"
            >
              <span className="hidden min-[360px]:inline">{t.landing.ctaStartFree}</span>
              <MaterialIcon name={arrow} className="text-[16px]" />
            </Link>
          </div>
        </div>

        <nav
          aria-label={t.nav.landing}
          className="flex items-center gap-5 overflow-x-auto border-t border-outline-variant/70 px-4 py-2 lg:hidden"
        >
          <a
            href="#features"
            className="whitespace-nowrap font-body text-label-md text-on-surface-variant"
          >
            {t.nav.features}
          </a>
          <a
            href="#carriers"
            className="whitespace-nowrap font-body text-label-md text-on-surface-variant"
          >
            {t.landing.navCarriers}
          </a>
          <a
            href="#workflow"
            className="whitespace-nowrap font-body text-label-md text-on-surface-variant"
          >
            {t.landing.navWorkflow}
          </a>
          <a
            href="#pricing"
            className="whitespace-nowrap font-body text-label-md text-on-surface-variant"
          >
            {t.nav.pricing}
          </a>
          <Link to="/auth" className="whitespace-nowrap font-body text-label-md text-primary">
            {t.landing.merchantSignIn}
          </Link>
        </nav>
      </header>

      <main className="w-full flex-1">
        <MeshBackground />
        <section className="relative overflow-hidden border-b border-outline-variant bg-linear-to-b from-primary-container/25 via-surface to-surface">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-6 py-14 lg:grid-cols-12">
            <div className="flex flex-col gap-5 lg:col-span-6">
              <div className="inline-flex items-center gap-2 self-start rounded-full border cod-glass px-3.5 py-1.5">
                <span className="h-2 w-2 rounded-full bg-accent" />
                <span className="font-headline text-label-sm text-primary">
                  {t.landing.heroEyebrow}
                </span>
              </div>

              <h1 className="text-balance font-display text-display-lg text-on-surface">
                {t.landing.heroTitlePrefix}{" "}
                <span className="text-primary">{t.landing.heroTitleAccent}</span>{" "}
                {t.landing.heroTitleSuffix}
              </h1>

              <p className="max-w-prose text-pretty font-body text-body-lg leading-relaxed text-on-surface-variant">
                {t.landing.heroSub}
              </p>

              <div className="flex flex-wrap items-center gap-gutter-md pt-1">
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3.5 font-headline text-label-lg text-on-primary shadow-sm transition-colors duration-state-change hover:bg-success"
                >
                  <MaterialIcon name="rocket_launch" className="text-[20px]" />
                  <span>{t.landing.ctaStartFree}</span>
                </Link>
                <a
                  href="#workflow"
                  className="inline-flex items-center justify-center gap-2 rounded-md border cod-glass px-5 py-3.5 font-headline text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container-low"
                >
                  <MaterialIcon name="play_circle" className="text-[18px] text-primary" />
                  <span>{t.landing.heroHowItWorks}</span>
                </a>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-outline-variant/70 pt-3 sm:grid-cols-3">
                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="flex items-center gap-2 rounded-lg border cod-glass px-3 py-2.5"
                  >
                    <MaterialIcon name={stat.icon} className="shrink-0 text-[18px] text-primary" />
                    <span className="font-headline text-label-sm text-on-surface">
                      {stat.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative py-4 lg:col-span-6">
              <HeroLottie />
              <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface shadow-lg">
                <img
                  src={ASSETS.hero}
                  alt={t.landing.heroImageAlt}
                  className="h-[400px] w-full object-cover"
                  decoding="async"
                  loading="lazy"
                />
              </div>

              <div className="mt-3 flex w-full items-center gap-3 rounded-lg border cod-glass p-3.5 lg:absolute lg:-start-4 lg:top-8 lg:mt-0 lg:w-64">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent-container text-on-accent-container">
                  <MaterialIcon name="check_circle" className="text-[20px]" />
                </span>
                <div className="flex min-w-0 flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-label-md text-on-surface">
                      {t.landing.heroConfirmedOrder}
                    </span>
                    <span className="font-mono text-label-sm text-primary tabular-nums" dir="ltr">
                      #CY-8492
                    </span>
                  </div>
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.landing.heroOrderSent}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex w-full items-center justify-between gap-5 rounded-xl border cod-glass p-4 lg:absolute lg:end-4 lg:-bottom-2 lg:mt-0 lg:w-72">
                <div className="flex flex-col gap-0.5">
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.landing.heroNetProfit}
                  </span>
                  <span
                    className="font-headline text-headline-md text-on-surface tabular-nums"
                    dir="ltr"
                  >
                    {t.landing.heroProfitValue}
                  </span>
                  <span className="font-headline text-label-sm text-primary tabular-nums">
                    {t.landing.heroProfitNote}
                  </span>
                </div>
                <div className="flex h-10 shrink-0 items-end gap-1" aria-hidden="true">
                  <span className="h-4 w-2 rounded-sm bg-primary-container" />
                  <span className="h-6 w-2 rounded-sm bg-primary-container" />
                  <span className="h-5 w-2 rounded-sm bg-accent" />
                  <span className="h-8 w-2 rounded-sm bg-accent" />
                  <span className="h-10 w-2 rounded-sm bg-primary" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="trust"
          className="mx-auto flex max-w-[1200px] scroll-mt-24 flex-col gap-6 px-6 py-12"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="font-headline text-label-md text-primary">
                {t.landing.trustEyebrow}
              </span>
              <h2 className="font-headline text-headline-lg text-on-surface">
                {t.landing.trustHeading}
              </h2>
            </div>
          </div>
          <div
            data-testid="trust-badges"
            className="grid grid-cols-2 gap-gutter-lg md:grid-cols-4 lg:grid-cols-6"
          >
            {[
              {
                label: t.landing.trustSecureLabel,
                desc: t.landing.trustSecureDesc,
                icon: "lock",
              },
              {
                label: t.landing.trustWilayasLabel,
                desc: t.landing.trustWilayasDesc,
                icon: "map",
              },
              {
                label: t.landing.trustCarriersLabel,
                desc: t.landing.trustCarriersDesc,
                icon: "local_shipping",
              },
              {
                label: t.landing.trustSupportLabel,
                desc: t.landing.trustSupportDesc,
                icon: "support_agent",
              },
            ].map((badge) => (
              <article
                key={badge.label}
                className="flex items-center gap-3 rounded-xl border cod-glass p-4"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-on-primary-container">
                  <MaterialIcon name={badge.icon} className="text-[20px]" />
                </span>
                <div className="flex min-w-0 flex-col">
                  <span className="font-headline text-title-md text-on-surface">{badge.label}</span>
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {badge.desc}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section
          id="features"
          className="mx-auto flex max-w-[1200px] scroll-mt-24 flex-col gap-6 px-6 py-12"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="font-headline text-label-md text-primary">
                {t.landing.platformEyebrow}
              </span>
              <h2 className="font-headline text-headline-lg text-on-surface">
                {t.landing.featuresHeading}
              </h2>
            </div>
            <a
              href="#workflow"
              className="font-headline text-label-md text-primary hover:underline"
            >
              {t.landing.previewDashboard}
            </a>
          </div>

          <div
            data-testid="feature-spotlights"
            className="grid grid-cols-1 items-stretch gap-gutter-lg lg:grid-cols-2"
          >
            {spotlights.map((spotlight) => (
              <article
                key={spotlight.title}
                className="grid grid-cols-1 items-center gap-5 rounded-2xl border cod-glass p-6 sm:grid-cols-12"
              >
                <div className="flex flex-col gap-2 sm:col-span-7">
                  <span
                    className={`inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 font-headline text-label-sm ${spotlight.tone}`}
                  >
                    {spotlight.badge}
                  </span>
                  <h3 className="font-headline text-title-lg text-on-surface">{spotlight.title}</h3>
                  <p className="font-body text-body-md leading-relaxed text-on-surface-variant">
                    {spotlight.desc}
                  </p>
                </div>
                <div className="h-44 overflow-hidden rounded-xl border border-outline-variant/60 bg-surface sm:col-span-5">
                  <img
                    src={spotlight.image}
                    alt={spotlight.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
              </article>
            ))}
          </div>

          <div
            data-testid="feature-cards"
            className="grid grid-cols-1 items-stretch gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3"
          >
            {features.map((feature) => (
              <article
                key={feature.title}
                className="flex h-full items-start justify-between gap-3 rounded-xl border cod-glass p-5"
              >
                <div className="flex flex-col gap-1">
                  <h3 className="font-headline text-title-md text-on-surface">{feature.title}</h3>
                  <p className="font-body text-body-md text-on-surface-variant">{feature.desc}</p>
                </div>
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${feature.tone}`}
                >
                  <MaterialIcon name={feature.icon} className="text-[20px]" />
                </span>
              </article>
            ))}
          </div>
        </section>

        <section
          id="workflow"
          className="scroll-mt-24 border-y border-outline-variant bg-surface-container-lowest"
        >
          <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 py-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="font-headline text-label-md text-primary">
                  {t.landing.stepsEyebrow}
                </span>
                <h2 className="font-headline text-headline-lg text-on-surface">
                  {t.landing.stepsHeading}
                </h2>
              </div>
            </div>

            <div
              data-testid="workflow-steps"
              className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-3"
            >
              {steps.map((step, index) => (
                <article
                  key={step.title}
                  className="flex h-full flex-col gap-4 rounded-xl border border-outline-variant bg-surface p-5"
                >
                  <div className="h-40 overflow-hidden rounded-lg border border-outline-variant/60 bg-surface-container-lowest">
                    <img
                      src={step.image}
                      alt={step.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-headline text-label-lg text-on-primary">
                      {index + 1}
                    </span>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-headline text-title-md text-on-surface">{step.title}</h3>
                      <p className="font-body text-body-md text-on-surface-variant">{step.desc}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          id="carriers"
          className="mx-auto flex max-w-[1200px] scroll-mt-24 flex-col gap-5 px-6 py-10"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-headline text-headline-md text-on-surface">
              {t.landing.carriersStripTitle}
            </h2>
            <a
              href="#features"
              className="font-headline text-label-md text-primary hover:underline"
            >
              {t.landing.integrationSettings}
            </a>
          </div>
          <div data-testid="carrier-grid" className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {CARRIERS.map((carrier) => (
              <div
                key={carrier.name}
                className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 shadow-sm"
              >
                <img
                  src={carrier.image}
                  alt={carrier.name}
                  loading="lazy"
                  decoding="async"
                  className={`h-10 w-10 shrink-0 rounded-md ${
                    carrier.contain
                      ? "border border-outline-variant/60 bg-white object-contain p-0.5"
                      : "object-cover"
                  }`}
                />
                <span className="font-headline text-title-md text-on-surface">{carrier.name}</span>
              </div>
            ))}
          </div>
        </section>

        <section
          id="wilaya-map"
          className="mx-auto flex max-w-[1200px] flex-col items-center gap-6 px-6 py-12"
        >
          <div className="flex max-w-2xl flex-col items-center gap-3 text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary-container px-4 py-1.5 font-headline text-label-sm text-on-primary-container">
              <span className="h-2 w-2 rounded-full bg-primary" />
              <span>{t.landing.mapEyebrow}</span>
            </div>
            <h2 className="text-balance font-headline text-headline-lg text-on-surface">
              {t.landing.mapHeading}
            </h2>
            <p className="font-body text-body-lg leading-relaxed text-on-surface-variant">
              {t.landing.mapSub}
            </p>
          </div>

          <div className="relative mx-auto flex w-full max-w-[1040px] flex-col items-center justify-center">
            <WilayaCoverageMap labels={mapLabels} />

            <div className="mt-4 flex w-full flex-col gap-3 lg:mt-0 lg:block">
              <div className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest/95 px-4 py-3 shadow-md lg:absolute lg:top-12 lg:start-2 lg:w-auto">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-container text-on-primary-container">
                  <MaterialIcon name="map" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-display text-title-lg leading-tight text-primary tabular-nums">
                    {t.landing.mapCalloutWilayas}
                  </span>
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.landing.mapCalloutWilayasSub}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest/95 px-4 py-3 shadow-md lg:absolute lg:top-16 lg:end-2 lg:w-auto">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-container text-on-accent-container">
                  <MaterialIcon name="calculate" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-display text-title-lg leading-tight text-on-surface tabular-nums">
                    {t.landing.mapCalloutMunicipalities}
                  </span>
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.landing.mapCalloutMunicipalitiesSub}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest/95 px-4 py-3 shadow-md lg:absolute lg:bottom-8 lg:end-4 lg:w-auto">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success-container text-on-success-container">
                  <MaterialIcon name="location_on" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-headline text-label-lg text-on-surface">
                    {t.landing.mapCalloutDelivery}
                  </span>
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.landing.mapCalloutDeliverySub}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="pricing"
          className="mx-auto flex max-w-[1200px] scroll-mt-24 flex-col gap-6 px-6 pb-14"
        >
          <div className="flex flex-col gap-1">
            <span className="font-headline text-label-md text-primary">
              {t.landing.pricingEyebrow}
            </span>
            <h2 className="font-headline text-headline-lg text-on-surface">
              {t.landing.pricingHeading}
            </h2>
          </div>

          <div
            data-testid="pricing-plans"
            className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-3"
          >
            {PLANS.map((plan) => {
              const copy = planCopy[plan.copyKey];
              const highlighted = Boolean(plan.highlighted);
              return (
                <article
                  key={plan.name}
                  className={`flex h-full flex-col justify-between gap-6 rounded-xl p-6 ${
                    highlighted
                      ? "bg-primary text-on-primary shadow-md"
                      : "border border-outline-variant bg-surface-container-lowest shadow-sm"
                  }`}
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-headline text-title-lg">{plan.name}</span>
                      <span
                        className={`rounded-full px-3 py-1 font-headline text-label-sm ${
                          highlighted
                            ? "bg-accent text-on-accent"
                            : plan.copyKey === "business"
                              ? "bg-primary-container text-on-primary-container"
                              : "bg-surface-container-low text-on-surface-variant"
                        }`}
                      >
                        {copy.badge}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                      <span className="whitespace-nowrap font-display text-headline-lg tabular-nums">
                        {formatDA(plan.priceDzd, lang)}
                      </span>
                      <span
                        className={`font-body text-body-md ${
                          highlighted ? "text-primary-container" : "text-on-surface-variant"
                        }`}
                      >
                        {t.landing.perMonth}
                      </span>
                    </div>

                    <ul
                      className={`flex flex-col gap-2.5 border-t pt-3 font-body text-body-md ${
                        highlighted
                          ? "border-on-primary/15"
                          : "border-outline-variant text-on-surface-variant"
                      }`}
                    >
                      {copy.bullets.map((feature) => (
                        <li key={feature} className="flex items-center gap-2">
                          <MaterialIcon
                            name="check_circle"
                            className={`text-[18px] ${highlighted ? "text-accent" : "text-primary"}`}
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to="/signup"
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-3 font-headline text-label-lg transition-colors duration-state-change ${
                      highlighted
                        ? "bg-accent text-on-accent hover:bg-accent-container"
                        : "border border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container"
                    }`}
                  >
                    <span>{copy.cta}</span>
                    {highlighted && <MaterialIcon name={arrow} className="text-[18px]" />}
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        <section className="mx-auto max-w-[1200px] px-6 pb-14">
          <div className="grid grid-cols-1 items-center gap-8 rounded-2xl border border-outline-variant bg-surface-container-lowest p-8 shadow-sm lg:grid-cols-12">
            <div className="flex flex-col gap-4 lg:col-span-6">
              <div className="inline-flex items-center gap-2 self-start rounded-full bg-primary-container px-3.5 py-1 font-headline text-label-sm text-on-primary-container">
                <span>{t.landing.ctaBadge}</span>
              </div>
              <h2 className="font-headline text-headline-md text-on-surface">
                {t.landing.ctaHeading}
              </h2>
              <p className="font-body text-body-lg leading-relaxed text-on-surface-variant">
                {t.landing.ctaBody}
              </p>
              <div className="flex items-center gap-3 pt-1">
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3.5 font-headline text-label-lg text-on-primary shadow-sm transition-colors duration-state-change hover:bg-success"
                >
                  <span>{t.landing.ctaButton}</span>
                  <MaterialIcon name={arrow} className="text-[18px]" />
                </Link>
              </div>
            </div>
            <div className="h-64 overflow-hidden rounded-xl border border-outline-variant bg-surface lg:col-span-6">
              <img
                src={ASSETS.cta}
                alt={t.landing.ctaImageAlt}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-outline-variant bg-surface-container-low">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-6">
          <div className="flex items-center gap-3">
            <img
              src={ASSETS.logo}
              alt={BRAND_NAME}
              className="h-7 w-7 object-contain"
              decoding="async"
              loading="lazy"
            />
            <span className="font-headline text-title-md text-on-surface">{BRAND_NAME}</span>
            <span className="text-on-surface-variant">•</span>
            <span className="font-body text-body-md text-on-surface-variant">
              {t.landing.footerLocation}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-md">
            <Link
              to="/privacy"
              className="font-body text-label-sm text-on-surface-variant hover:text-on-surface hover:underline"
            >
              {t.legal.privacyTitle}
            </Link>
            <Link
              to="/terms"
              className="font-body text-label-sm text-on-surface-variant hover:text-on-surface hover:underline"
            >
              {t.legal.termsTitle}
            </Link>
            <span className="font-body text-label-sm text-on-surface-variant">
              {t.landing.footerCopyright}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
