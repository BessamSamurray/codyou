import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

interface IntegrationsModalProps {
  open: boolean;
  onClose: () => void;
}

export function IntegrationsModal({ open, onClose }: IntegrationsModalProps) {
  const { lang } = useLanguage();
  const {
    t1,
    t2,
    t3,
    t4,
    t5,
    t6,
    t7,
    t8,
    t9,
    t10,
    t11,
    t12,
    t13,
    t14,
    t15,
    t16,
    t17,
    t18,
    t19,
    t20,
    t21,
    t22,
    t23,
    t24,
    t25,
    t26,
    t27,
    t28,
    t29,
    t30,
  } = LANDING_COPY[lang].integrationsModal;
  return (
    <div
      id="integrationsModal"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`${open ? "flex" : "hidden"} fixed inset-0 z-50 items-center justify-center bg-black/50 backdrop-blur-md p-4`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="integrationsModalTitle"
    >
      <div
        id="integrationsDialog"
        className="w-full max-w-4xl rounded-3xl bg-[#F5F5F7] border border-white/60 shadow-2xl overflow-hidden flex flex-col max-h-[921px]"
      >
        <div className="px-7 py-5 border-b border-black/[0.07] flex items-center justify-between gap-4 bg-white/95 backdrop-blur-xl">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-linear-to-br from-[#064E3B] to-[#047857] text-[#6EE7B7] flex items-center justify-center shadow-sm shrink-0">
              <span className="material-symbols-outlined text-[24px]">hub</span>
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3
                  id="integrationsModalTitle"
                  className="font-display text-[21px] font-bold text-on-surface"
                >
                  {t1}
                </h3>
                <span className="rounded-full bg-[#ECFDF5] border border-[#10B981]/35 text-[#047857] px-3 py-0.5 text-[11px] font-bold">
                  {t2}
                </span>
              </div>
              <p className="text-[13px] text-on-surface-variant mt-0.5">{t3}</p>
            </div>
          </div>
          <button
            id="closeIntegrationsModal"
            type="button"
            onClick={onClose}
            aria-label={t4}
            className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-on-surface flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div className="p-6 overflow-y-auto grid grid-cols-3 gap-3.5">
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#95BF47]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#F4F9EC] border border-[#95BF47]/30 flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/shopify.svg"
                    alt="Shopify"
                    className="w-6 h-6 object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">Shopify</div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t6}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t8}</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#E1116F]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#E1116F]/25 flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/youcan.svg"
                    alt="YouCan"
                    className="w-11 h-11 object-cover"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">YouCan</div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t9}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">{t10}</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#7F54B3]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#F3EDF9] border border-[#7F54B3]/25 flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/woocommerce.svg"
                    alt="WooCommerce"
                    className="w-7 h-7 object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  WooCommerce
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t11}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t7}</span>
                <span className="text-on-surface-variant">REST API</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#0F9D58]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#E8F5EE] border border-[#0F9D58]/25 flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/google-sheets.svg"
                    alt="Google Sheets"
                    className="w-6 h-6 object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  Google Sheets
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t12}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t13}</span>
                <span className="text-on-surface-variant">{t14}</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#18BFFF]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#E8F8FF] border border-[#18BFFF]/30 flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/airtable.svg"
                    alt="Airtable"
                    className="w-6 h-6 object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">Airtable</div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t15}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t13}</span>
                <span className="text-on-surface-variant">{t16}</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#0866FF]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#EBF3FF] border border-[#0866FF]/25 flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/meta.svg"
                    alt="Meta"
                    className="w-6 h-6 object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  Meta Pixel & CAPI
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t17}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t18}</span>
                <span className="text-on-surface-variant">Server CAPI</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#111827]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl overflow-hidden bg-black flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/tiktok.svg"
                    alt="TikTok"
                    className="w-11 h-11 object-cover"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  TikTok Events API
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t19}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t18}</span>
                <span className="text-on-surface-variant">Events API</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#FACC15]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#FFFC00] border border-black/10 flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/snapchat.svg"
                    alt="Snapchat"
                    className="w-7 h-7 object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  Snapchat CAPI
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t20}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t18}</span>
                <span className="text-on-surface-variant">Server CAPI</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#4285F4]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#EDF4FF] border border-[#4285F4]/25 flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/google-ads.svg"
                    alt="Google Ads"
                    className="w-6 h-6 object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  Google Ads
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t21}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t18}</span>
                <span className="text-on-surface-variant">Enhanced Conv.</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#25D366]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#E9FBF0] border border-[#25D366]/30 flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/whatsapp.svg"
                    alt="WhatsApp Business"
                    className="w-7 h-7 object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  WhatsApp Business
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t22}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t23}</span>
                <span className="text-on-surface-variant">{t24}</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#26A5E4]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#EAF6FD] border border-[#26A5E4]/30 flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/telegram.svg"
                    alt="Telegram"
                    className="w-7 h-7 object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  Telegram Bot
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t25}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t23}</span>
                <span className="text-on-surface-variant">{t26}</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.07] shadow-xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden flex flex-col justify-between transition-all">
            <div className="h-1 w-full bg-[#FF4A00]"></div>
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#FFF1EB] border border-[#FF4A00]/25 flex items-center justify-center shrink-0">
                  <img
                    src="/images/landing/zapier.svg"
                    alt="Zapier"
                    className="w-6 h-6 object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2.5 py-0.5 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                  {t5}
                </span>
              </div>
              <div>
                <div className="font-headline text-[15px] font-bold text-on-surface">
                  Zapier & Webhooks
                </div>
                <div className="text-[12px] text-on-surface-variant mt-0.5">{t27}</div>
              </div>
              <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#047857]">{t28}</span>
                <span className="text-on-surface-variant">API & Hooks</span>
              </div>
            </div>
          </div>
        </div>
        <div className="px-7 py-4 bg-white/95 border-t border-black/[0.07] flex items-center justify-between gap-4">
          <span className="text-[12px] text-on-surface-variant">{t29}</span>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              id="closeIntegrationsModalFooter"
              type="button"
              onClick={onClose}
              className="rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-on-surface px-4 py-2 text-[12px] font-semibold transition-colors cursor-pointer"
            >
              {t4}
            </button>
            <Link
              to="/signup"
              className="rounded-full bg-[#047857] text-white px-5 py-2 text-[12px] font-bold hover:bg-[#065F46] transition-colors"
            >
              {t30}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
