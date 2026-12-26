import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { formatDA } from "@/lib/coddz";

function MaterialIcon({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`material-symbols-outlined ${className}`}>
      {name}
    </span>
  );
}

interface SceneCopy {
  newLabel: string;
  confirmedLabel: string;
  product: string;
  imported: string;
  call: string;
  label: string;
  desk: string;
  message: string;
  synced: string;
  price: string;
}

const SYNC_APPS = [
  { name: "Sheets", dot: "cod-ways-dot-sheets" },
  { name: "Airtable", dot: "cod-ways-dot-airtable" },
  { name: "WhatsApp", dot: "cod-ways-dot-whatsapp" },
  { name: "Meta", dot: "cod-ways-dot-meta" },
] as const;

function StoreScene({
  badge,
  question,
  copy,
}: {
  badge: string;
  question: string;
  copy: SceneCopy;
}) {
  return (
    <div className="cod-ways-scene font-body" aria-hidden="true">
      <div className="cod-ways-pill cod-ways-s1-badge">
        <i className="cod-ways-pulse" />
        <span>{badge}</span>
      </div>
      <div className="cod-ways-question cod-ways-s1-question">{question}</div>
      <div className="cod-ways-apps cod-ways-s1-apps">
        <span className="cod-ways-app">
          <i className="cod-ways-dot cod-ways-dot-shopify" />
          Shopify
        </span>
        <span className="cod-ways-app">
          <i className="cod-ways-dot cod-ways-dot-woo" />
          WooCommerce
        </span>
        <MaterialIcon name="south" className="cod-ways-apps-arrow text-[15px]" />
      </div>
      <div className="cod-ways-ticket cod-ways-s1-ticket">
        <i className="cod-ways-thumb" />
        <div className="cod-ways-ticket-body">
          <span className="cod-ways-ticket-name">{copy.product}</span>
          <span className="cod-ways-ticket-meta" dir="ltr">
            #CY-1042
          </span>
        </div>
        <div className="cod-ways-ticket-end">
          <span className="cod-ways-price">{copy.price}</span>
          <span className="cod-ways-chip cod-ways-chip-new cod-ways-s1-chip">{copy.newLabel}</span>
        </div>
      </div>
      <div className="cod-ways-synced cod-ways-s1-imported">
        <MaterialIcon name="cloud_done" className="text-[15px]" />
        <span>{copy.imported}</span>
      </div>
    </div>
  );
}

function ShipScene({ copy }: { copy: SceneCopy }) {
  return (
    <div className="cod-ways-scene font-body" aria-hidden="true">
      <div className="cod-ways-s2-status">
        <span className="cod-ways-chip cod-ways-chip-new cod-ways-s2-old">{copy.newLabel}</span>
        <span className="cod-ways-chip cod-ways-chip-ok cod-ways-s2-new">
          <MaterialIcon name="check" className="text-[13px]" />
          {copy.confirmedLabel}
        </span>
      </div>
      <div className="cod-ways-call cod-ways-s2-call">
        <span className="cod-ways-avatar">
          <span className="cod-ways-ring cod-ways-s2-ring" />
          <MaterialIcon name="support_agent" className="text-[17px]" />
        </span>
        <div className="cod-ways-call-body">
          <b>{copy.call}</b>
          <i className="cod-ways-line" />
        </div>
        <MaterialIcon name="call" className="cod-ways-phone text-[17px]" />
      </div>
      <div className="cod-ways-label cod-ways-s2-label">
        <div className="cod-ways-label-head">
          <span className="cod-ways-label-title">
            <MaterialIcon name="local_shipping" className="text-[14px]" />
            {copy.label}
          </span>
          <span className="cod-ways-carrier cod-ways-s2-carrier">Yalidine</span>
        </div>
        <div className="cod-ways-codewrap">
          <span className="cod-ways-barcode" />
          <span className="cod-ways-scan cod-ways-s2-scan" />
        </div>
        <div className="cod-ways-label-foot">
          <span className="cod-ways-desk">
            <MaterialIcon name="storefront" className="text-[14px]" />
            {copy.desk}
          </span>
          <span className="cod-ways-price cod-ways-price-strong">{copy.price}</span>
        </div>
      </div>
    </div>
  );
}

function SyncScene({ copy }: { copy: SceneCopy }) {
  return (
    <div className="cod-ways-scene font-body" aria-hidden="true">
      <div className="cod-ways-apps">
        {SYNC_APPS.map((app) => (
          <span key={app.name} className="cod-ways-app cod-ways-s3-app">
            <i className={`cod-ways-dot ${app.dot}`} />
            {app.name}
          </span>
        ))}
      </div>
      <div className="cod-ways-sheet cod-ways-s3-sheet">
        <div className="cod-ways-sheet-head">
          <i />
          <i />
          <i />
        </div>
        <div className="cod-ways-sheet-row">
          <span className="cod-ways-s3-cell" dir="ltr">
            #CY-1042
          </span>
          <span className="cod-ways-s3-cell cod-ways-price">{copy.price}</span>
          <span className="cod-ways-s3-cell cod-ways-chip cod-ways-chip-ok">
            {copy.confirmedLabel}
          </span>
        </div>
      </div>
      <div className="cod-ways-bubble cod-ways-s3-bubble">
        <MaterialIcon name="chat" className="text-[15px]" />
        <span>{copy.message}</span>
      </div>
      <div className="cod-ways-synced cod-ways-s3-synced">
        <MaterialIcon name="sync" className="text-[15px]" />
        <span>{copy.synced}</span>
      </div>
    </div>
  );
}

export function ThreeWaysSection() {
  const { lang, t } = useLanguage();
  const l = t.landing;
  const arrow = lang === "ar" ? "arrow_back" : "arrow_forward";
  const copy: SceneCopy = {
    newLabel: t.status.new,
    confirmedLabel: t.status.confirmed,
    product: l.waysSceneProduct,
    imported: l.waysSceneImported,
    call: l.waysSceneCall,
    label: l.waysSceneLabel,
    desk: l.waysSceneDesk,
    message: l.waysSceneMsg,
    synced: l.waysSceneSynced,
    price: formatDA(4500, lang),
  };

  return (
    <section
      id="ways"
      className="mx-auto flex max-w-[1200px] scroll-mt-24 flex-col gap-6 px-6 py-12"
    >
      <div className="flex max-w-2xl flex-col gap-1">
        <span className="font-headline text-label-md text-primary">{l.waysEyebrow}</span>
        <h2 className="text-balance font-headline text-headline-lg text-on-surface">
          {l.waysHeading}
        </h2>
        <p className="text-pretty font-body text-body-md leading-relaxed text-on-surface-variant">
          {l.waysIntro}
        </p>
      </div>

      <ul
        data-testid="ways-cards"
        className="grid grid-cols-1 gap-gutter-lg md:grid-cols-2 lg:grid-cols-3"
      >
        <li className="cod-ways-reveal">
          <article className="cod-ways-card flex h-full flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-2 shadow-sm">
            <div className="cod-ways-preview">
              <StoreScene badge={l.waysCard1Badge} question={l.waysSceneStoreQ} copy={copy} />
            </div>
            <div className="flex flex-1 flex-col gap-1 px-1.5 pb-2 pt-1">
              <span className="font-headline text-label-md text-primary">{l.waysCard1Name}</span>
              <h3 className="font-headline text-title-lg text-on-surface">{l.waysCard1Title}</h3>
              <p className="font-body text-body-md leading-relaxed text-on-surface-variant">
                {l.waysCard1Desc}
              </p>
            </div>
          </article>
        </li>

        <li className="cod-ways-reveal">
          <article className="cod-ways-card flex h-full flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-2 shadow-sm">
            <div className="cod-ways-preview">
              <ShipScene copy={copy} />
            </div>
            <div className="flex flex-1 flex-col gap-1 px-1.5 pb-2 pt-1">
              <span className="font-headline text-label-md text-primary">{l.waysCard2Name}</span>
              <h3 className="font-headline text-title-lg text-on-surface">{l.waysCard2Title}</h3>
              <p className="font-body text-body-md leading-relaxed text-on-surface-variant">
                {l.waysCard2Desc}
              </p>
              <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-2">
                <a
                  href="#carriers"
                  className="inline-flex items-center gap-1 font-headline text-label-md text-primary hover:underline"
                >
                  {l.waysLinkCarriers}
                  <MaterialIcon name={arrow} className="text-[16px]" />
                </a>
                <a
                  href="#workflow"
                  className="inline-flex items-center gap-1 font-headline text-label-md text-primary hover:underline"
                >
                  {l.waysLinkWorkflow}
                  <MaterialIcon name={arrow} className="text-[16px]" />
                </a>
              </div>
            </div>
          </article>
        </li>

        <li className="cod-ways-reveal">
          <article className="cod-ways-card flex h-full flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-2 shadow-sm">
            <div className="cod-ways-preview">
              <SyncScene copy={copy} />
            </div>
            <div className="flex flex-1 flex-col gap-1 px-1.5 pb-2 pt-1">
              <span className="font-headline text-label-md text-primary">{l.waysCard3Name}</span>
              <h3 className="font-headline text-title-lg text-on-surface">{l.waysCard3Title}</h3>
              <p className="font-body text-body-md leading-relaxed text-on-surface-variant">
                {l.waysCard3Desc}
              </p>
              <Link
                to="/signup"
                className="mt-auto inline-flex items-center gap-1 self-start pt-2 font-headline text-label-md text-primary hover:underline"
              >
                {l.waysLinkStart}
                <MaterialIcon name={arrow} className="text-[16px]" />
              </Link>
            </div>
          </article>
        </li>
      </ul>
    </section>
  );
}
