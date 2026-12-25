// Server-side twin of src/lib/daily-summary.ts: the same metrics, text
// formatting and labels, importable from the daily-summary edge function
// (Deno) and unit-tested from vitest via a relative import.

export type SummaryLang = "ar" | "fr" | "en";

export interface SummaryLabels {
  title: string;
  orders: string;
  confirmed: string;
  delivered: string;
  returned: string;
  revenue: string;
  netProfit: string;
  confirmRate: string;
  footer: string;
}

/** Mirrors `dashboard.dailySummary` in src/lib/i18n-*.ts. */
export const SUMMARY_LABELS: Record<SummaryLang, SummaryLabels> = {
  ar: {
    title: "ملخص اليوم",
    orders: "الطلبات",
    confirmed: "المؤكدة",
    delivered: "المسلّمة",
    returned: "المرتجعة",
    revenue: "المبيعات",
    netProfit: "صافي الربح",
    confirmRate: "نسبة التأكيد",
    footer: "أُرسل من COD YOU",
  },
  fr: {
    title: "Résumé du jour",
    orders: "Commandes",
    confirmed: "Confirmées",
    delivered: "Livrées",
    returned: "Retours",
    revenue: "Ventes",
    netProfit: "Bénéfice net",
    confirmRate: "Taux de confirmation",
    footer: "Envoyé depuis COD YOU",
  },
  en: {
    title: "Daily summary",
    orders: "Orders",
    confirmed: "Confirmed",
    delivered: "Delivered",
    returned: "Returns",
    revenue: "Revenue",
    netProfit: "Net profit",
    confirmRate: "Confirmation rate",
    footer: "Sent from COD YOU",
  },
};

/** Error strings surfaced back to the merchant, in their saved language. */
export const SUMMARY_MESSAGES: Record<
  SummaryLang,
  Record<"notConfigured" | "noPhone" | "sendFailed" | "invalidSettings" | "generic", string>
> = {
  ar: {
    notConfigured: "الإرسال التلقائي عبر واتساب غير مفعّل على هذه المنصة بعد.",
    noPhone: "لم يتم تحديد رقم واتساب لهذا المتجر.",
    sendFailed: "رفض واتساب إرسال الرسالة. تحقق من إعداد واتساب لدى المنصة.",
    invalidSettings: "إعدادات الملخص غير صالحة. تحقق من الوقت والرقم.",
    generic: "تعذّر إرسال الملخص. حاول مرة أخرى.",
  },
  fr: {
    notConfigured: "L'envoi automatique WhatsApp n'est pas encore configuré sur cette plateforme.",
    noPhone: "Aucun numéro WhatsApp n'est défini pour cette boutique.",
    sendFailed:
      "WhatsApp a refusé le message. Vérifiez la configuration WhatsApp de la plateforme.",
    invalidSettings: "Paramètres de résumé invalides. Vérifiez l'heure et le numéro.",
    generic: "Impossible d'envoyer le résumé. Réessayez.",
  },
  en: {
    notConfigured: "Automatic WhatsApp summaries are not configured on this platform yet.",
    noPhone: "No WhatsApp number is set for this store.",
    sendFailed: "WhatsApp rejected the message. Check the platform's WhatsApp setup.",
    invalidSettings: "Invalid summary settings. Check the time and number.",
    generic: "Could not send the summary. Please try again.",
  },
};

export function summaryLang(value: unknown): SummaryLang {
  return value === "fr" || value === "en" ? value : "ar";
}

export interface SummaryMetrics {
  totalOrders: number;
  confirmed: number;
  delivered: number;
  returned: number;
  revenue: number;
  netProfit: number;
  confirmRate: number;
}

function statusCount(source: Record<string, unknown>, key: string): number {
  const value = Number(source[key] ?? 0);
  return Number.isFinite(value) ? value : 0;
}

/** Same derivation as src/lib/daily-summary.ts (confirmed includes shipped). */
export function dailySummaryMetrics(stats: unknown): SummaryMetrics {
  const payload = (stats ?? {}) as Record<string, unknown>;
  const counts = (payload["orders_by_status"] ?? {}) as Record<string, unknown>;
  const totalOrders = Math.max(0, Math.round(Number(payload["total_orders"] ?? 0) || 0));
  const confirmed =
    statusCount(counts, "confirmed") +
    statusCount(counts, "shipped") +
    statusCount(counts, "delivered");
  const delivered = statusCount(counts, "delivered");
  const returned = statusCount(counts, "returned") + statusCount(counts, "canceled");
  const revenue = Number(payload["revenue"] ?? 0) || 0;
  const netProfit = Number(payload["net_profit"] ?? 0) || 0;
  const confirmRate = totalOrders ? Math.round((confirmed / totalOrders) * 1000) / 10 : 0;

  return { totalOrders, confirmed, delivered, returned, revenue, netProfit, confirmRate };
}

function formatDA(amount: number, lang: SummaryLang): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, "\u202F");
  const currency = lang === "ar" ? "دج" : "DA";
  return `${sign}${abs}\u202F${currency}`;
}

function formatDate(date: Date, lang: SummaryLang): string {
  const locale = lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-DZ" : "en-GB";
  try {
    return new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      numberingSystem: "latn",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function buildDailySummaryText({
  storeName,
  date,
  lang,
  metrics,
}: {
  storeName: string;
  date: Date;
  lang: SummaryLang;
  metrics: SummaryMetrics;
}): string {
  const labels = SUMMARY_LABELS[lang];
  const store = storeName.trim() || "COD YOU";
  const rows = [
    `${labels.orders}: ${metrics.totalOrders}`,
    `${labels.confirmed}: ${metrics.confirmed}`,
    `${labels.delivered}: ${metrics.delivered}`,
    `${labels.returned}: ${metrics.returned}`,
    `${labels.revenue}: ${formatDA(metrics.revenue, lang)}`,
    `${labels.netProfit}: ${formatDA(metrics.netProfit, lang)}`,
  ];

  return [
    `\u{1F4CA} ${labels.title} — ${store}`,
    `\u{1F4C5} ${formatDate(date, lang)}`,
    "",
    ...rows.map((row) => `\u2022 ${row}`),
    "",
    `\u2705 ${labels.confirmRate}: ${metrics.confirmRate.toFixed(1)}%`,
    "",
    labels.footer,
  ].join("\n");
}

/**
 * WhatsApp international format for Algerian numbers: 0XXXXXXXXX or
 * +213XXXXXXXXX → 213XXXXXXXXX. Returns null when the value is not a
 * valid Algerian number.
 */
export function normalizeWaPhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[\s\-().+]/g, "");
  if (/^213[567]\d{8}$/.test(cleaned)) return cleaned;
  if (/^00213[567]\d{8}$/.test(cleaned)) return cleaned.slice(2);
  if (/^0[567]\d{8}$/.test(cleaned)) return `213${cleaned.slice(1)}`;
  return null;
}

function parts(date: Date, timeZone: string, withTime: boolean): Record<string, string> {
  const opts: Intl.DateTimeFormatOptions = {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour12: false,
  };
  if (withTime) {
    opts.hour = "2-digit";
    opts.minute = "2-digit";
  }
  const out: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat("en-GB", opts).formatToParts(date)) {
    out[p.type] = p.value;
  }
  return out;
}

/** Local calendar day (YYYY-MM-DD) in the given IANA time zone. */
export function localDayKey(date: Date, timeZone: string): string {
  const p = parts(date, timeZone, false);
  return `${p["year"]}-${p["month"]}-${p["day"]}`;
}

/** Local24h clock as HH:MM in the given IANA time zone. */
export function localHHMM(date: Date, timeZone: string): string {
  const p = parts(date, timeZone, true);
  return `${p["hour"]}:${p["minute"]}`;
}

/**
 * True when the store's scheduled time has passed today and no summary
 * went out yet for this local day (missed hours are caught up later).
 */
export function shouldSendSummary(
  now: Date,
  time: string,
  lastSentDate: string | null | undefined,
  timeZone: string,
): boolean {
  if (!/^\d{2}:\d{2}$/.test(time)) return false;
  if (lastSentDate && lastSentDate === localDayKey(now, timeZone)) return false;
  return localHHMM(now, timeZone) >= time;
}

export interface WhatsAppMessageInput {
  to: string;
  body: string;
  lang: SummaryLang;
  templateName?: string | null;
  templateLang?: string | null;
}

export type WhatsAppMessagePayload =
  | {
      messaging_product: "whatsapp";
      type: "text";
      to: string;
      text: { preview_url: false; body: string };
    }
  | {
      messaging_product: "whatsapp";
      type: "template";
      to: string;
      template: {
        name: string;
        language: { code: string };
        components: Array<{
          type: "body";
          parameters: Array<{ type: "text"; text: string }>;
        }>;
      };
    };

/**
 * Meta WhatsApp Cloud API payload for the daily summary. When an approved
 * template name is configured the summary is sent as one body parameter
 * ({{1}}), which can be delivered outside the 24-hour session window;
 * otherwise it falls back to a plain-text session message.
 */
export function buildWhatsAppMessagePayload(input: WhatsAppMessageInput): WhatsAppMessagePayload {
  const templateName = String(input.templateName ?? "").trim();
  if (!templateName) {
    return {
      messaging_product: "whatsapp",
      type: "text",
      to: input.to,
      text: { preview_url: false, body: input.body },
    };
  }
  const templateLang = String(input.templateLang ?? "").trim() || input.lang;
  return {
    messaging_product: "whatsapp",
    type: "template",
    to: input.to,
    template: {
      name: templateName,
      language: { code: templateLang },
      components: [{ type: "body", parameters: [{ type: "text", text: input.body }] }],
    },
  };
}
