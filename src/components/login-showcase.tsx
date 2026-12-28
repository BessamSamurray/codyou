import { useState } from "react";
import {
  AIRTABLE_LOGO,
  CODYOU_LOGO,
  GOOGLE_ADS_LOGO,
  GOOGLE_SHEETS_LOGO,
  META_LOGO,
  SHOPIFY_LOGO,
  SNAPCHAT_LOGO,
  TELEGRAM_LOGO,
  TIKTOK_LOGO,
  WHATSAPP_LOGO,
  WOOCOMMERCE_LOGO,
  YOUCAN_LOGO,
  ZAPIER_LOGO,
} from "./login-showcase-data";

const CARD_SHADOW = "shadow-[0_24px_50px_-12px_rgba(6,78,59,0.35)]";

/**
 * Left half of the login page: white-to-emerald animated showcase with the
 * logo intro, replayable brand badge, and the tilted 4-column metric collage.
 * Ported item-for-item from the Stitch design (loginnn/code.html).
 */
export function LoginShowcase() {
  // Bumping the key remounts the animated layers so the intro replays.
  const [introKey, setIntroKey] = useState(0);

  return (
    <aside className="relative flex min-h-[440px] max-h-[480px] items-center justify-center overflow-hidden bg-white px-6 sm:min-h-[500px] sm:max-h-[540px] sm:px-5 md:min-h-[560px] md:max-h-none md:p-8 lg:col-span-6">
      {/* Emerald backdrop (starts hidden/white, blooms out during logo intro) */}
      <div
        id="emerald-backdrop"
        key={`backdrop-${introKey}`}
        className="animate-emerald-reveal pointer-events-none absolute inset-0 z-0 bg-linear-to-br from-[#064E3B] via-[#047857] to-[#10B981]"
      >
        <div className="pointer-events-none absolute -top-24 -left-24 h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,rgba(167,243,208,0.45)_0%,rgba(16,185,129,0)_70%)] blur-2xl"></div>
        <div className="pointer-events-none absolute -bottom-28 -right-20 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(6,78,59,0.75)_0%,rgba(6,78,59,0)_70%)] blur-2xl"></div>
      </div>

      {/* Logo intro overlay (plays first on white, then turns green) */}
      <div
        id="logo-intro-overlay"
        key={`intro-${introKey}`}
        dir="ltr"
        className="font-en animate-logo-intro pointer-events-none absolute inset-0 z-30 flex select-none flex-col items-center justify-center gap-4"
      >
        <div className="relative flex items-center justify-center">
          <span className="animate-ring-1 absolute h-28 w-28 rounded-[32px] border-2 border-emerald-400/50"></span>
          <span className="animate-ring-2 absolute h-28 w-28 rounded-[32px] border-2 border-emerald-200/50"></span>
          <div className="relative flex h-24 w-24 items-center justify-center rounded-[28px] border border-emerald-100/80 bg-white p-4 shadow-[0_24px_55px_-12px_rgba(6,78,59,0.28)]">
            <img src={CODYOU_LOGO} alt="COD YOU Logo" className="h-full w-full object-contain" />
          </div>
        </div>
        <div className="text-center">
          <div
            id="intro-title"
            className="animate-intro-text text-[26px] font-extrabold tracking-tight drop-shadow-sm"
          >
            COD YOU
          </div>
          <div
            id="intro-subtitle"
            className="animate-intro-sub mt-0.5 text-[12px] font-medium tracking-wide uppercase"
          >
            58 Wilayas · Smart COD Platform
          </div>
        </div>
      </div>

      {/* Top-left brand badge (click to replay intro) */}
      <button
        id="top-brand-badge"
        key={`badge-${introKey}`}
        type="button"
        dir="ltr"
        title="Replay logo intro"
        onClick={() => setIntroKey((k) => k + 1)}
        className="font-en animate-top-badge group absolute top-4 left-4 z-20 flex cursor-pointer items-center gap-2.5 rounded-full border border-white/30 bg-[#064E3B]/80 px-4 py-2 text-white shadow-xl backdrop-blur-md transition-colors hover:bg-[#064E3B] md:top-6 md:left-6"
      >
        <img src={CODYOU_LOGO} alt="COD YOU" className="h-6 w-6 object-contain" />
        <span className="text-[15px] font-bold tracking-tight">COD YOU</span>
        <span
          className="material-symbols-outlined text-[15px] text-emerald-200/80 transition-transform group-hover:rotate-[-45deg]"
          aria-hidden="true"
        >
          replay
        </span>
      </button>

      {/* Full-bleed tilted metric & kit cards collage (4 columns on desktop, 2 compact columns on mobile) */}
      <div
        id="collage-viewport"
        className="absolute inset-x-6 top-0 flex items-start justify-center sm:inset-x-8 md:relative md:inset-auto md:items-center"
      >
        <div
          id="collage-stage"
          key={`collage-${introKey}`}
          dir="ltr"
          className="font-en animate-collage-reveal relative z-10 grid w-full grid-cols-2 gap-2.5 select-none sm:gap-4 md:-my-48 md:w-[1460px] md:-rotate-[12deg] md:grid-cols-4 md:gap-5"
        >
          {/* Column 1 */}
          <div className="space-y-2.5 drift-a sm:space-y-4 md:-mt-6 md:space-y-5">
            {/* Kit 1A: TikTok Events API */}
            <div
              className={`flex items-center gap-3.5 rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}
            >
              <img src={TIKTOK_LOGO} alt="TikTok" className="h-8 w-8 object-contain" />
              <div>
                <div className="text-[13px] font-bold text-ink">TikTok CAPI</div>
                <div className="text-[11px] text-gray-500">Server ROAS synced</div>
              </div>
            </div>

            {/* Kit 1B: 58 Wilayas */}
            <div className={`rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-gray-500">Coverage</span>
                <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]"></span>
              </div>
              <div className="font-mono-num text-[24px] font-bold text-ink">58 Wilayas</div>
              <div className="mt-1 text-[11px] font-semibold text-emerald-brand">
                100% Active Network
              </div>
            </div>

            {/* Kit 1C: Stacked revenue bar chart */}
            <div className={`rounded-[26px] border border-white/80 bg-white p-5 ${CARD_SHADOW}`}>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-gray-500">Monthly COD</span>
                <span className="material-symbols-outlined text-[18px] text-gray-400">
                  more_vert
                </span>
              </div>
              <div className="grid h-36 grid-cols-2 items-end gap-3 pt-2">
                <div className="flex h-full flex-col items-center justify-end gap-1.5">
                  <span className="font-mono-num text-[11px] font-bold text-ink">184,500 DA</span>
                  <div className="bar-breath w-full space-y-1">
                    <div className="h-10 rounded-xl bg-[#10B981]"></div>
                    <div className="h-6 rounded-xl bg-[#FBBF24]"></div>
                    <div className="h-4 rounded-xl bg-[#047857]"></div>
                  </div>
                  <span className="text-[11px] font-medium text-gray-500">Nov</span>
                </div>
                <div className="flex h-full flex-col items-center justify-end gap-1.5">
                  <span className="font-mono-num text-[11px] font-bold text-ink">248,900 DA</span>
                  <div className="bar-breath w-full space-y-1">
                    <div className="h-14 rounded-xl bg-[#10B981]"></div>
                    <div className="h-7 rounded-xl bg-[#FBBF24]"></div>
                    <div className="h-6 rounded-xl bg-[#047857]"></div>
                  </div>
                  <span className="text-[11px] font-medium text-gray-500">Dec</span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-[10px] font-semibold text-gray-600">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-[#10B981]"></span>Yalidine
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-[#FBBF24]"></span>ZR Express
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-[#047857]"></span>Maystro
                </span>
              </div>
            </div>

            {/* Kit 1D: Net Profit */}
            <div className={`rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-brand">
                  <span className="material-symbols-outlined text-[16px]">payments</span>
                </span>
                <span className="text-[12px] font-semibold text-ink">Net Profit</span>
              </div>
              <div className="font-mono-num text-[22px] font-bold text-ink">40,832.32 DA</div>
            </div>

            {/* Kit 1E: WhatsApp Confirm */}
            <div
              className={`flex items-center gap-3.5 rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}
            >
              <img src={WHATSAPP_LOGO} alt="WhatsApp" className="h-8 w-8 object-contain" />
              <div>
                <div className="text-[13px] font-bold text-ink">WhatsApp Confirm</div>
                <div className="text-[11px] text-gray-500">Auto-reply active</div>
              </div>
            </div>

            {/* Kit 1F: Telegram Bot */}
            <div
              className={`flex items-center gap-3.5 rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}
            >
              <img src={TELEGRAM_LOGO} alt="Telegram" className="h-8 w-8 object-contain" />
              <div>
                <div className="text-[13px] font-bold text-ink">Telegram Alerts</div>
                <div className="text-[11px] text-gray-500">Instant order ping</div>
              </div>
            </div>
          </div>

          {/* Column 2 (center-left focal column) */}
          <div className="space-y-2.5 drift-b sm:space-y-4 md:-mt-16 md:space-y-5">
            {/* Kit 2A: WooCommerce */}
            <div
              className={`flex items-center gap-3.5 rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}
            >
              <img src={WOOCOMMERCE_LOGO} alt="WooCommerce" className="h-8 w-8 object-contain" />
              <div>
                <div className="text-[13px] font-bold text-ink">WooCommerce</div>
                <div className="text-[11px] text-gray-500">Two-way order sync</div>
              </div>
            </div>

            {/* Kit 2B: Connected Stores */}
            <div className={`rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}>
              <div className="mb-2 text-[12px] font-semibold text-gray-500">Connected Stores</div>
              <div className="flex items-center gap-4 text-[12px] font-semibold text-ink">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]"></span>Shopify
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#FBBF24]"></span>YouCan
                </span>
              </div>
            </div>

            {/* Kit 2C: New Income with floating Shopify badge */}
            <div className={`relative rounded-[26px] bg-white p-5 ${CARD_SHADOW}`}>
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-brand">
                    <span className="material-symbols-outlined text-[16px]">
                      account_balance_wallet
                    </span>
                  </span>
                  <span className="text-[12px] font-semibold text-ink">New Income</span>
                </div>
                <span className="material-symbols-outlined text-[18px] text-gray-400">
                  more_vert
                </span>
              </div>
              <div className="font-mono-num my-1 text-[24px] font-bold text-ink">248,900 DA</div>
              <div className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-mono-num text-[11px] font-bold text-emerald-brand">
                <span>18.4% ↗</span>
              </div>
              <div className="badge-bob absolute -bottom-7 left-1/2 flex h-20 w-20 -translate-x-1/2 items-center justify-center rounded-2xl border border-gray-100 bg-white p-3.5 shadow-[0_18px_38px_-8px_rgba(0,0,0,0.28)]">
                <img src={SHOPIFY_LOGO} alt="Shopify" className="h-full w-full object-contain" />
              </div>
            </div>

            {/* Kit 2D: Confirmed Orders */}
            <div className={`rounded-[26px] bg-white p-5 pt-7 ${CARD_SHADOW}`}>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-100 text-purple-700">
                  <span className="material-symbols-outlined text-[16px]">verified</span>
                </span>
                <span className="text-[12px] font-semibold text-ink">Confirmed Orders</span>
              </div>
              <div className="font-mono-num text-[26px] font-bold text-ink">3,259</div>
              <div className="mt-1 flex items-center gap-2 text-[11px]">
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono-num font-bold text-emerald-brand">
                  92.4% ↗
                </span>
                <span className="text-gray-500">across 58 wilayas</span>
              </div>
            </div>

            {/* Kit 2E: Live Sheet Sync */}
            <div
              className={`flex items-center gap-3.5 rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}
            >
              <img
                src={GOOGLE_SHEETS_LOGO}
                alt="Google Sheets"
                className="h-8 w-8 object-contain"
              />
              <div>
                <div className="text-[13px] font-bold text-ink">Live Sheet Sync</div>
                <div className="text-[11px] text-gray-500">Auto-imported 218 orders</div>
              </div>
            </div>

            {/* Kit 2F: Smart Dispatch */}
            <div className={`rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}>
              <div className="mb-1.5 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-brand">
                  <span className="material-symbols-outlined text-[16px]">hub</span>
                </span>
                <span className="text-[12px] font-semibold text-ink">Smart Dispatch</span>
              </div>
              <div className="font-mono-num text-[20px] font-bold text-ink">12 Carriers</div>
            </div>
          </div>

          {/* Column 3 (center-right column) */}
          <div className="space-y-2.5 drift-a sm:space-y-4 md:-mt-8 md:space-y-5">
            {/* Kit 3A: Zapier Webhooks */}
            <div
              className={`flex items-center gap-3.5 rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}
            >
              <img src={ZAPIER_LOGO} alt="Zapier" className="h-8 w-8 object-contain" />
              <div>
                <div className="text-[13px] font-bold text-ink">Zapier Webhooks</div>
                <div className="text-[11px] text-gray-500">Automations running</div>
              </div>
            </div>

            {/* Kit 3B: In Transit */}
            <div className={`rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                  <span className="material-symbols-outlined text-[16px]">local_shipping</span>
                </span>
                <span className="text-[12px] font-semibold text-ink">In Transit</span>
              </div>
              <div className="font-mono-num text-[24px] font-bold text-ink">412 Parcels</div>
            </div>

            {/* Kit 3C: Delivery Rate with Meta CAPI badge */}
            <div className={`relative rounded-[26px] bg-white p-5 ${CARD_SHADOW}`}>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-gray-500">Delivery Rate</span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono-num text-[11px] font-bold text-emerald-brand">
                  94.1%
                </span>
              </div>
              <div className="font-mono-num text-[20px] font-bold text-ink">Yalidine Express</div>
              <div className="mt-1 text-[11px] text-gray-500">Fastest 24h dispatch</div>
              <div className="badge-bob absolute -bottom-6 right-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-gray-100 bg-white p-2.5 shadow-[0_14px_30px_-8px_rgba(0,0,0,0.25)]">
                <img src={META_LOGO} alt="Meta" className="h-full w-full object-contain" />
              </div>
            </div>

            {/* Kit 3D: Return Rate */}
            <div className={`rounded-[26px] bg-white p-5 pt-6 ${CARD_SHADOW}`}>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-brand">
                  <span className="material-symbols-outlined text-[16px]">trending_down</span>
                </span>
                <span className="text-[12px] font-semibold text-ink">Return Rate</span>
              </div>
              <div className="font-mono-num text-[24px] font-bold text-ink">4.2%</div>
              <div className="mt-1 text-[11px] font-semibold text-emerald-brand">
                -3.1% vs last month
              </div>
            </div>

            {/* Kit 3E: Ready for Payout */}
            <div className={`rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}>
              <div className="mb-1 text-[12px] font-semibold text-gray-500">Ready for Payout</div>
              <div className="font-mono-num text-[20px] font-bold text-ink">128,400 DA</div>
            </div>

            {/* Kit 3F: Cash Collected */}
            <div className={`rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}>
              <div className="mb-1 text-[12px] font-semibold text-gray-500">Cash Collected</div>
              <div className="font-mono-num text-[20px] font-bold text-ink">1,420,000 DA</div>
            </div>

            {/* Kit 3G: ZR Express */}
            <div className={`rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}>
              <div className="mb-1 text-[12px] font-semibold text-gray-500">ZR Express</div>
              <div className="font-mono-num text-[20px] font-bold text-ink">95.8% On-Time</div>
            </div>
          </div>

          {/* Column 4 (far right edge of emerald panel) */}
          <div className="space-y-2.5 drift-b sm:space-y-4 md:-mt-14 md:space-y-5">
            {/* Kit 4A: Google Ads */}
            <div
              className={`flex items-center gap-3.5 rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}
            >
              <img src={GOOGLE_ADS_LOGO} alt="Google Ads" className="h-8 w-8 object-contain" />
              <div>
                <div className="text-[13px] font-bold text-ink">Google Ads</div>
                <div className="text-[11px] text-gray-500">Conversion synced</div>
              </div>
            </div>

            {/* Kit 4B: Airtable */}
            <div
              className={`flex items-center gap-3.5 rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}
            >
              <img src={AIRTABLE_LOGO} alt="Airtable" className="h-8 w-8 object-contain" />
              <div>
                <div className="text-[13px] font-bold text-ink">Airtable Base</div>
                <div className="text-[11px] text-gray-500">Stock synced live</div>
              </div>
            </div>

            {/* Kit 4C: YouCan Store */}
            <div
              className={`flex items-center gap-3.5 rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}
            >
              <img src={YOUCAN_LOGO} alt="YouCan" className="h-8 w-8 object-contain" />
              <div>
                <div className="text-[13px] font-bold text-ink">YouCan Store</div>
                <div className="text-[11px] text-gray-500">COD checkout active</div>
              </div>
            </div>

            {/* Kit 4D: Call Center */}
            <div className={`rounded-[26px] bg-white p-5 ${CARD_SHADOW}`}>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-brand">
                  <span className="material-symbols-outlined text-[16px]">headset_mic</span>
                </span>
                <span className="text-[12px] font-semibold text-ink">Call Center</span>
              </div>
              <div className="font-mono-num text-[22px] font-bold text-ink">18 Agents</div>
              <div className="mt-1 text-[11px] font-semibold text-emerald-brand">
                Avg 4m response
              </div>
            </div>

            {/* Kit 4E: Snapchat CAPI */}
            <div
              className={`flex items-center gap-3.5 rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}
            >
              <img src={SNAPCHAT_LOGO} alt="Snapchat" className="h-8 w-8 object-contain" />
              <div>
                <div className="text-[13px] font-bold text-ink">Snapchat CAPI</div>
                <div className="text-[11px] text-gray-500">Pixel events live</div>
              </div>
            </div>

            {/* Kit 4F: Auto-Labels */}
            <div className={`rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}>
              <div className="mb-1 text-[12px] font-semibold text-gray-500">Auto-Labels</div>
              <div className="font-mono-num text-[20px] font-bold text-ink">1,240 Printed</div>
            </div>

            {/* Kit 4G: Net Margin */}
            <div className={`rounded-[26px] bg-white/95 p-5 ${CARD_SHADOW}`}>
              <div className="mb-1 text-[12px] font-semibold text-gray-500">Net Margin</div>
              <div className="font-mono-num text-[20px] font-bold text-ink">+34.6% Growth</div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
