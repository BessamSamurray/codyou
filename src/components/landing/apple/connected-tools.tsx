import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

export function LandingConnectedTools() {
  const { lang } = useLanguage();
  return (
    <section
      id="connected-tools"
      dir="ltr"
      className="bg-[#fafcfa] text-[#191c19] py-20 px-6 border-t border-black/[0.04]"
      style={{ fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" }}
    >
      <div className="w-full max-w-[1160px] mx-auto">
        <div className="max-w-2xl mb-10">
          <p className="text-[13px] font-bold tracking-wide text-[#2c6e49] mb-2.5">
            Connected tools
          </p>
          <h2 className="text-[34px] leading-[1.18] font-bold tracking-[-0.025em] text-[#191c19] mb-3">
            Three ways to put your store to work with COD YOU
          </h2>
          <p className="text-[16px] leading-[1.6] text-[#404942]">
            Same platform, same dashboard. Choose what to connect and skip the manual work.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-6 items-stretch">
          <article className="bg-white rounded-[16px] border border-[#dbe5db] shadow-[0_8px_28px_-8px_rgba(25,28,25,0.06)] p-2 flex flex-col transition-transform duration-200 hover:-translate-y-1">
            <div className="preview-panel aspect-[4/3] rounded-[12px] border border-[#dbe5db]/60 p-4 flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[14px] font-bold text-[#191c19] leading-snug pt-0.5">
                  A new order from your store
                </span>
                <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white border border-[#dbe5db] px-2.5 py-1 text-[12px] font-semibold text-[#191c19] shadow-[0_1px_2px_rgba(25,28,25,0.04)]">
                  <span className="ct-pulse-dot w-2 h-2 rounded-full bg-[#52b788]"></span>
                  Recommended
                </span>
              </div>
              <div className="flex flex-col gap-2.5 my-auto py-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="ct-float inline-flex items-center gap-1.5 rounded-full bg-white border border-[#dbe5db] px-2.5 py-1 text-[12px] font-semibold text-[#191c19] shadow-[0_1px_2px_rgba(25,28,25,0.04)]">
                      <span className="w-2 h-2 rounded-full bg-[#84cc16]"></span>Shopify
                    </span>
                    <span className="ct-float-alt inline-flex items-center gap-1.5 rounded-full bg-white border border-[#dbe5db] px-2.5 py-1 text-[12px] font-semibold text-[#191c19] shadow-[0_1px_2px_rgba(25,28,25,0.04)]">
                      <span className="w-2 h-2 rounded-full bg-[#8b5cf6]"></span>WooCommerce
                    </span>
                  </div>
                  <span
                    className="ct-drop-arrow w-6 h-6 rounded-full bg-white/90 border border-[#dbe5db] flex items-center justify-center text-[#2c6e49]"
                    aria-hidden="true"
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M8 3v10M4 9l4 4 4-4"></path>
                    </svg>
                  </span>
                </div>
                <div className="ct-order-land rounded-[12px] bg-white border border-[#dbe5db] p-3 shadow-[0_4px_12px_-4px_rgba(25,28,25,0.07)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-[10px] bg-[#E8D5BD] border border-[#D8BEA0] flex items-center justify-center shrink-0 text-[#7C5A34]">
                      <svg
                        className="w-5 h-5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M6 8h12l-1 12H7L6 8z"></path>
                        <path d="M9 8V6a3 3 0 0 1 6 0v2"></path>
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold text-[#191c19] leading-tight truncate">
                        Leather bag
                      </div>
                      <div className="font-mono-code text-[12px] font-medium text-[#6b7280] mt-0.5">
                        #CY-1042
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-[14px] font-bold text-[#191c19] leading-tight">
                      4 500 DA
                    </span>
                    <span className="inline-flex items-center rounded-full bg-[#FEF3C7] text-[#92400E] px-2 py-0.5 text-[11px] font-semibold">
                      New
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-start">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#bfffda] text-[#002113] px-3 py-1.5 text-[12px] font-semibold shadow-[0_1px_2px_rgba(0,33,19,0.06)]">
                  <svg
                    className="w-3.5 h-3.5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path>
                    <path d="m9 15 2 2 4-4"></path>
                  </svg>
                  Landed in COD YOU
                </span>
              </div>
            </div>
            <div className="px-4 pt-5 pb-4 flex flex-col flex-1">
              <span className="text-[12px] font-semibold text-[#2c6e49] tracking-wide mb-1.5">
                Shopify · WooCommerce
              </span>
              <h3 className="text-[18px] leading-[1.32] font-bold text-[#191c19] tracking-[-0.015em] mb-2">
                Connect your store, orders land on their own
              </h3>
              <p className="text-[14px] leading-[1.6] text-[#404942]">
                Connect Shopify, WooCommerce or the API, and every new order drops straight into
                your COD YOU order list — no manual entry.
              </p>
            </div>
          </article>
          <article className="bg-white rounded-[16px] border border-[#dbe5db] shadow-[0_8px_28px_-8px_rgba(25,28,25,0.06)] p-2 flex flex-col transition-transform duration-200 hover:-translate-y-1">
            <div className="preview-panel-2 aspect-[4/3] rounded-[12px] border border-[#dbe5db]/60 p-4 flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center justify-end">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] px-2.5 py-1 text-[12px] font-semibold">
                  <svg
                    className="w-3.5 h-3.5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  Confirmed
                </span>
              </div>
              <div className="rounded-[12px] bg-white border border-[#dbe5db] px-3 py-2.5 shadow-[0_4px_12px_-4px_rgba(25,28,25,0.06)] flex items-center gap-3">
                <div className="ct-headset-pulse w-8 h-8 rounded-full bg-[#bfffda] text-[#002113] flex items-center justify-center shrink-0">
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 18v-6a9 9 0 0 1 18 0v6"></path>
                    <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-bold text-[#191c19] leading-tight mb-1.5">
                    Confirmation call
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#eef4ef] overflow-hidden">
                    <div className="ct-progress h-full rounded-full bg-[#52b788]"></div>
                  </div>
                </div>
                <div className="w-7 h-7 rounded-full bg-[#eef4ef] text-[#2c6e49] flex items-center justify-center shrink-0">
                  <svg
                    className="ct-phone-ring w-3.5 h-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"></path>
                  </svg>
                </div>
              </div>
              <div className="rounded-[12px] bg-white border border-[#dbe5db] p-3 shadow-[0_6px_16px_-4px_rgba(25,28,25,0.08)] flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#191c19]">
                    <svg
                      className="w-4 h-4 text-[#2c6e49]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="1" y="3" width="15" height="13" rx="1"></rect>
                      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
                      <circle cx="5.5" cy="18.5" r="2.5"></circle>
                      <circle cx="18.5" cy="18.5" r="2.5"></circle>
                    </svg>
                    <span>Shipping label</span>
                  </div>
                  <span className="rounded-full bg-[#2c6e49] text-white px-2.5 py-0.5 text-[12px] font-semibold">
                    Yalidine
                  </span>
                </div>
                <div
                  className="relative overflow-hidden rounded-[8px] bg-[#f3f5f3] px-3 py-2 flex items-center justify-center gap-[3px]"
                  aria-hidden="true"
                >
                  <span className="ct-barcode-scan absolute inset-y-0 w-3 -translate-x-1/2 bg-linear-to-r from-transparent via-[#10b981] to-transparent shadow-[0_0_14px_3px_rgba(16,185,129,0.55)]"></span>
                  <span className="w-[2px] h-6 bg-[#191c19]"></span>
                  <span className="w-[1px] h-6 bg-[#191c19]"></span>
                  <span className="w-[3px] h-6 bg-[#191c19]"></span>
                  <span className="w-[1px] h-6 bg-[#191c19]"></span>
                  <span className="w-[2px] h-6 bg-[#191c19]"></span>
                  <span className="w-[4px] h-6 bg-[#191c19]"></span>
                  <span className="w-[1px] h-6 bg-[#191c19]"></span>
                  <span className="w-[2px] h-6 bg-[#191c19]"></span>
                  <span className="w-[3px] h-6 bg-[#191c19]"></span>
                  <span className="w-[1px] h-6 bg-[#191c19]"></span>
                  <span className="w-[2px] h-6 bg-[#191c19]"></span>
                  <span className="w-[1px] h-6 bg-[#191c19]"></span>
                  <span className="w-[4px] h-6 bg-[#191c19]"></span>
                  <span className="w-[2px] h-6 bg-[#191c19]"></span>
                  <span className="w-[1px] h-6 bg-[#191c19]"></span>
                  <span className="w-[3px] h-6 bg-[#191c19]"></span>
                  <span className="w-[2px] h-6 bg-[#191c19]"></span>
                  <span className="w-[1px] h-6 bg-[#191c19]"></span>
                  <span className="w-[2px] h-6 bg-[#191c19]"></span>
                  <span className="w-[3px] h-6 bg-[#191c19]"></span>
                  <span className="w-[1px] h-6 bg-[#191c19]"></span>
                  <span className="w-[2px] h-6 bg-[#191c19]"></span>
                  <span className="w-[3px] h-6 bg-[#191c19]"></span>
                  <span className="w-[1px] h-6 bg-[#191c19]"></span>
                  <span className="w-[2px] h-6 bg-[#191c19]"></span>
                </div>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="inline-flex items-center gap-1.5 text-[#404942] font-medium">
                    <svg
                      className="w-3.5 h-3.5 text-[#2c6e49]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 9l1-5h16l1 5"></path>
                      <path d="M4 9v11h16V9"></path>
                      <path d="M9 20v-6h6v6"></path>
                    </svg>
                    Algiers stop desk
                  </span>
                  <span className="text-[13px] font-bold text-[#191c19]">4 500 DA</span>
                </div>
              </div>
            </div>
            <div className="px-4 pt-5 pb-4 flex flex-col flex-1">
              <span className="text-[12px] font-semibold text-[#2c6e49] tracking-wide mb-1.5">
                Yalidine · ZR Express · DHD
              </span>
              <h3 className="text-[18px] leading-[1.32] font-bold text-[#191c19] tracking-[-0.015em] mb-2">
                Confirm the order and hand it to the carrier in one tap
              </h3>
              <p className="text-[14px] leading-[1.6] text-[#404942] mb-4">
                Delivery fees are quoted automatically from your carrier account, pick a stop desk
                or home delivery, and print the label right away.
              </p>
              <div className="mt-auto flex items-center gap-5 text-[13px] font-semibold">
                <a
                  href="#carriers"
                  className="text-[#2c6e49] hover:text-[#191c19] transition-colors"
                >
                  See the carriers →
                </a>
                <a
                  href="#workflow"
                  className="text-[#2c6e49] hover:text-[#191c19] transition-colors"
                >
                  How it works →
                </a>
              </div>
            </div>
          </article>
          <article className="bg-white rounded-[16px] border border-[#dbe5db] shadow-[0_8px_28px_-8px_rgba(25,28,25,0.06)] p-2 flex flex-col transition-transform duration-200 hover:-translate-y-1">
            <div className="preview-panel-3 aspect-[4/3] rounded-[12px] border border-[#dbe5db]/60 p-4 flex flex-col justify-between relative overflow-hidden">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="ct-chip-wave inline-flex items-center gap-1.5 rounded-full bg-white border border-[#dbe5db] px-2.5 py-1 text-[12px] font-semibold text-[#191c19] shadow-[0_1px_2px_rgba(25,28,25,0.04)]"
                  style={{ animationDelay: "0s" }}
                >
                  <span className="w-2 h-2 rounded-full bg-[#22c55e]"></span>Sheets
                </span>
                <span
                  className="ct-chip-wave inline-flex items-center gap-1.5 rounded-full bg-white border border-[#dbe5db] px-2.5 py-1 text-[12px] font-semibold text-[#191c19] shadow-[0_1px_2px_rgba(25,28,25,0.04)]"
                  style={{ animationDelay: "0.35s" }}
                >
                  <span className="w-2 h-2 rounded-full bg-[#06b6d4]"></span>Airtable
                </span>
                <span
                  className="ct-chip-wave inline-flex items-center gap-1.5 rounded-full bg-white border border-[#dbe5db] px-2.5 py-1 text-[12px] font-semibold text-[#191c19] shadow-[0_1px_2px_rgba(25,28,25,0.04)]"
                  style={{ animationDelay: "0.7s" }}
                >
                  <span className="w-2 h-2 rounded-full bg-[#16a34a]"></span>WhatsApp
                </span>
                <span
                  className="ct-chip-wave inline-flex items-center gap-1.5 rounded-full bg-white border border-[#dbe5db] px-2.5 py-1 text-[12px] font-semibold text-[#191c19] shadow-[0_1px_2px_rgba(25,28,25,0.04)]"
                  style={{ animationDelay: "1.05s" }}
                >
                  <span className="w-2 h-2 rounded-full bg-[#2563eb]"></span>Meta
                </span>
              </div>
              <div className="rounded-[12px] bg-white border border-[#dbe5db] overflow-hidden shadow-[0_4px_12px_-4px_rgba(25,28,25,0.07)]">
                <div className="px-3 py-2 border-b border-[#dbe5db]/70 bg-[#fafcfa] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#cbd5e1]"></span>
                  <span className="w-2 h-2 rounded-full bg-[#cbd5e1]"></span>
                  <span className="w-2 h-2 rounded-full bg-[#cbd5e1]"></span>
                </div>
                <div className="ct-row-flash px-3 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono-code text-[12px] font-medium text-[#404942]">
                    #CY-1042
                  </span>
                  <span className="text-[13px] font-bold text-[#191c19]">4 500 DA</span>
                  <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] px-2 py-0.5 text-[11px] font-semibold">
                    Confirmed
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="ct-chat-pop self-end inline-flex items-center gap-2 rounded-2xl rounded-br-sm bg-[#2c6e49] text-white px-3.5 py-2 text-[12px] font-medium shadow-sm">
                  <svg
                    className="w-3.5 h-3.5 text-[#bfffda] shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                  </svg>
                  <span>Your order is confirmed</span>
                </div>
                <div className="flex items-center justify-start">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#bfffda] text-[#002113] px-3 py-1.5 text-[12px] font-semibold shadow-[0_1px_2px_rgba(0,33,19,0.06)]">
                    <svg
                      className="ct-spin-slow w-3.5 h-3.5 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21 2v6h-6"></path>
                      <path d="M3 12a9 9 0 0 1 15-6.7L21 8"></path>
                      <path d="M3 22v-6h6"></path>
                      <path d="M21 12a9 9 0 0 1-15 6.7L3 16"></path>
                    </svg>
                    Synced
                  </span>
                </div>
              </div>
            </div>
            <div className="px-4 pt-5 pb-4 flex flex-col flex-1">
              <span className="text-[12px] font-semibold text-[#2c6e49] tracking-wide mb-1.5">
                Sheets · WhatsApp · Meta Pixel
              </span>
              <h3 className="text-[18px] leading-[1.32] font-bold text-[#191c19] tracking-[-0.015em] mb-2">
                Sync the apps you already use every day
              </h3>
              <p className="text-[14px] leading-[1.6] text-[#404942] mb-4">
                Push orders to Google Sheets or Airtable, send WhatsApp and Telegram confirmations,
                and fire Meta and TikTok Pixel events automatically.
              </p>
              <div className="mt-auto text-[13px] font-semibold">
                <a
                  href="#pricing"
                  className="text-[#2c6e49] hover:text-[#191c19] transition-colors"
                >
                  Try COD YOU free →
                </a>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
