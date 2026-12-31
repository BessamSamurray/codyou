import bagAsset from "@/assets/bag.asset.json";
import commerceAsset from "@/assets/commerce.asset.json";
import earbudsAsset from "@/assets/earbuds.asset.json";
import shoesAsset from "@/assets/shoes.asset.json";
import watchAsset from "@/assets/watch.asset.json";
import { algeriaDateISO } from "@/lib/utils";

export const BRAND_NAME = "COD YOU";
export const BRAND_NAME_AR = "كود يو";

export type Lang = "ar" | "fr" | "en";

export type OrderStatus = "new" | "confirmed" | "shipped" | "delivered" | "returned" | "canceled";

export const ORDER_STATUSES: readonly OrderStatus[] = [
  "new",
  "confirmed",
  "shipped",
  "delivered",
  "returned",
  "canceled",
] as const;

export const CARRIER_OPTIONS = [
  { key: "yalidine", name: "Yalidine" },
  { key: "zrexpress", name: "ZR Express" },
  { key: "dhd", name: "DHD" },
  { key: "noest", name: "Noest" },
  { key: "maystro", name: "Maystro Delivery" },
  { key: "procolis", name: "Procolis" },
  { key: "ecotrack", name: "Ecotrack" },
  { key: "guepex", name: "Guepex" },
  { key: "ecomdelivery", name: "Ecom Delivery" },
  { key: "osenexpress", name: "OSEN Logistic" },
  { key: "terminaldelivery", name: "Terminal One Delivery" },
  { key: "zimou", name: "Zimou Express" },
] as const;

export const CARRIERS = CARRIER_OPTIONS.map((c) => c.name) as unknown as readonly string[];

/** Carrier logos shipped in public/images/carriers, keyed by carrier key. */
export const CARRIER_LOGOS: Readonly<Record<string, string>> = {
  yalidine: "/images/carriers/yalidine.jpg",
  zrexpress: "/images/carriers/zrexpress.webp",
  dhd: "/images/carriers/dhd.png",
  noest: "/images/carriers/noest.png",
  maystro: "/images/carriers/maystro.png",
  ecotrack: "/images/carriers/ecotrack.png",
  guepex: "/images/carriers/guepex.jpg",
  ecomdelivery: "/images/carriers/ecomdelivery.png",
  osenexpress: "/images/carriers/osenexpress.png",
  terminaldelivery: "/images/carriers/terminaldelivery.jpg",
  zimou: "/images/carriers/zimou.jpg",
};

/** Measured brand background colors for carrier logo tiles. */
export const CARRIER_BRAND: Readonly<Record<string, string>> = {
  yalidine: "#D72E31",
  zrexpress: "#FFCC05",
  dhd: "#EC6608",
  noest: "#003462",
  maystro: "#0099D5",
  ecotrack: "#061C58",
  guepex: "#FFFFFF",
  ecomdelivery: "#B91C1C",
  osenexpress: "#1E40AF",
  terminaldelivery: "#111111",
  zimou: "#D92323",
};

const normalizeCarrier = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

function buildCarrierLookup(values: Readonly<Record<string, string>>): Map<string, string> {
  const lookup = new Map<string, string>();
  for (const [key, value] of Object.entries(values)) {
    lookup.set(normalizeCarrier(key), value);
  }
  for (const option of CARRIER_OPTIONS) {
    const value = values[option.key];
    if (value) lookup.set(normalizeCarrier(option.name), value);
  }
  return lookup;
}

const carrierLogoLookup = buildCarrierLookup(CARRIER_LOGOS);
const carrierBrandLookup = buildCarrierLookup(CARRIER_BRAND);

/** Returns the logo URL for a carrier key or display name, if one exists. */
export function carrierLogoUrl(nameOrKey: string): string | undefined {
  return carrierLogoLookup.get(normalizeCarrier(nameOrKey));
}

/** Returns the brand background color for a carrier key or display name, if one exists. */
export function carrierBrand(nameOrKey: string): string | undefined {
  return carrierBrandLookup.get(normalizeCarrier(nameOrKey));
}

export const PRODUCT_IMAGES = {
  watch: watchAsset.url,
  shoes: shoesAsset.url,
  earbuds: earbudsAsset.url,
  bag: bagAsset.url,
} as const;

export type ProductImageKey = keyof typeof PRODUCT_IMAGES;

export const HERO_ILLUSTRATION_URL = commerceAsset.url;

export interface Wilaya {
  code: string;
  ar: string;
  latin: string;
  lat: number;
  lng: number;
}

export const WILAYAS: readonly Wilaya[] = [
  { code: "01", ar: "أدرار", latin: "Adrar", lat: 27.8867, lng: -0.2877 },
  { code: "02", ar: "الشلف", latin: "Chlef", lat: 36.2167, lng: 1.3333 },
  { code: "03", ar: "الأغواط", latin: "Laghouat", lat: 33.8, lng: 2.9667 },
  { code: "04", ar: "أم البواقي", latin: "Oum El Bouaghi", lat: 35.8667, lng: 7.1167 },
  { code: "05", ar: "باتنة", latin: "Batna", lat: 35.5667, lng: 6.1833 },
  { code: "06", ar: "بجاية", latin: "Béjaïa", lat: 36.75, lng: 5.0667 },
  { code: "07", ar: "بسكرة", latin: "Biskra", lat: 34.85, lng: 5.7333 },
  { code: "08", ar: "بشار", latin: "Béchar", lat: 31.6167, lng: -2.2167 },
  { code: "09", ar: "البليدة", latin: "Blida", lat: 36.4833, lng: 2.9667 },
  { code: "10", ar: "البويرة", latin: "Bouira", lat: 36.3833, lng: 3.9 },
  { code: "11", ar: "تمنراست", latin: "Tamanrasset", lat: 22.7833, lng: 5.5167 },
  { code: "12", ar: "تبسة", latin: "Tébessa", lat: 35.4, lng: 8.1167 },
  { code: "13", ar: "تلمسان", latin: "Tlemcen", lat: 34.8833, lng: -1.3167 },
  { code: "14", ar: "تيارت", latin: "Tiaret", lat: 35.3667, lng: 1.3167 },
  { code: "15", ar: "تيزي وزو", latin: "Tizi Ouzou", lat: 36.7167, lng: 4.05 },
  { code: "16", ar: "الجزائر", latin: "Alger", lat: 36.7536, lng: 3.0588 },
  { code: "17", ar: "الجلفة", latin: "Djelfa", lat: 34.6667, lng: 3.25 },
  { code: "18", ar: "جيجل", latin: "Jijel", lat: 36.8167, lng: 5.7667 },
  { code: "19", ar: "سطيف", latin: "Sétif", lat: 36.1833, lng: 5.4167 },
  { code: "20", ar: "سعيدة", latin: "Saïda", lat: 34.85, lng: 0.15 },
  { code: "21", ar: "سكيكدة", latin: "Skikda", lat: 36.8833, lng: 6.9 },
  { code: "22", ar: "سيدي بلعباس", latin: "Sidi Bel Abbès", lat: 35.2, lng: -0.6333 },
  { code: "23", ar: "عنابة", latin: "Annaba", lat: 36.9, lng: 7.7667 },
  { code: "24", ar: "قالمة", latin: "Guelma", lat: 36.4667, lng: 7.4333 },
  { code: "25", ar: "قسنطينة", latin: "Constantine", lat: 36.3667, lng: 6.6167 },
  { code: "26", ar: "المدية", latin: "Médéa", lat: 36.2667, lng: 2.75 },
  { code: "27", ar: "مستغانم", latin: "Mostaganem", lat: 35.9333, lng: 0.0833 },
  { code: "28", ar: "المسيلة", latin: "M'Sila", lat: 35.7, lng: 4.5333 },
  { code: "29", ar: "معسكر", latin: "Mascara", lat: 35.4, lng: 0.1333 },
  { code: "30", ar: "ورقلة", latin: "Ouargla", lat: 31.95, lng: 5.3333 },
  { code: "31", ar: "وهران", latin: "Oran", lat: 35.7, lng: -0.65 },
  { code: "32", ar: "البيض", latin: "El Bayadh", lat: 33.85, lng: 1.0167 },
  { code: "33", ar: "إليزي", latin: "Illizi", lat: 26.5, lng: 8.4667 },
  { code: "34", ar: "برج بوعريريج", latin: "Bordj Bou Arréridj", lat: 36.05, lng: 4.75 },
  { code: "35", ar: "بومرداس", latin: "Boumerdès", lat: 36.7667, lng: 3.4833 },
  { code: "36", ar: "الطارف", latin: "El Tarf", lat: 36.7667, lng: 8.3 },
  { code: "37", ar: "تندوف", latin: "Tindouf", lat: 27.6833, lng: -8.15 },
  { code: "38", ar: "تيسمسيلت", latin: "Tissemsilt", lat: 35.0667, lng: 1.8 },
  { code: "39", ar: "الوادي", latin: "El Oued", lat: 33.3667, lng: 6.8667 },
  { code: "40", ar: "خنشلة", latin: "Khenchela", lat: 35.4333, lng: 7.1333 },
  { code: "41", ar: "سوق أهراس", latin: "Souk Ahras", lat: 36.2833, lng: 7.95 },
  { code: "42", ar: "تيبازة", latin: "Tipaza", lat: 36.5833, lng: 2.45 },
  { code: "43", ar: "ميلة", latin: "Mila", lat: 36.45, lng: 6.2667 },
  { code: "44", ar: "عين الدفلى", latin: "Aïn Defla", lat: 36.25, lng: 1.95 },
  { code: "45", ar: "النعامة", latin: "Naâma", lat: 33.2667, lng: -0.3167 },
  { code: "46", ar: "عين تموشنت", latin: "Aïn Témouchent", lat: 35.3, lng: -1.1333 },
  { code: "47", ar: "غرداية", latin: "Ghardaïa", lat: 32.4833, lng: 3.6667 },
  { code: "48", ar: "غليزان", latin: "Relizane", lat: 35.7333, lng: 0.55 },
  { code: "49", ar: "تيميمون", latin: "Timimoun", lat: 29.25, lng: 0.25 },
  { code: "50", ar: "برج باجي مختار", latin: "Bordj Badji Mokhtar", lat: 21.35, lng: -0.9333 },
  { code: "51", ar: "أولاد جلال", latin: "Ouled Djellal", lat: 34.45, lng: 5.0 },
  { code: "52", ar: "بني عباس", latin: "Béni Abbès", lat: 30.15, lng: -2.15 },
  { code: "53", ar: "إن صالح", latin: "In Salah", lat: 27.2, lng: 2.4833 },
  { code: "54", ar: "إن قزام", latin: "In Guezzam", lat: 19.55, lng: 5.75 },
  { code: "55", ar: "تقرت", latin: "Touggourt", lat: 33.1, lng: 6.05 },
  { code: "56", ar: "جانت", latin: "Djanet", lat: 24.55, lng: 9.5 },
  { code: "57", ar: "المغير", latin: "El M'Ghair", lat: 33.7, lng: 5.9 },
  { code: "58", ar: "المنيعة", latin: "El Meniaa", lat: 30.5833, lng: 2.8667 },
  { code: "59", ar: "آفلو", latin: "Aflou", lat: 33.9931, lng: 2.1 },
  { code: "60", ar: "بريكة", latin: "Barika", lat: 35.4022, lng: 5.3669 },
  { code: "61", ar: "القنطرة", latin: "El Kantara", lat: 35.22, lng: 5.72 },
  { code: "62", ar: "بئر العاتر", latin: "Bir El Ater", lat: 34.7481, lng: 8.0497 },
  { code: "63", ar: "العريشة", latin: "El Aricha", lat: 34.9333, lng: -0.9833 },
  { code: "64", ar: "قصر الشلالة", latin: "Ksar Chellala", lat: 35.2, lng: 2.3167 },
  { code: "65", ar: "عين وسارة", latin: "Aïn Oussera", lat: 35.45, lng: 2.9 },
  { code: "66", ar: "مسعد", latin: "Messaad", lat: 33.6833, lng: 3.5 },
  { code: "67", ar: "قصر البخاري", latin: "Ksar El Boukhari", lat: 36.1833, lng: 2.7667 },
  { code: "68", ar: "بوسعادة", latin: "Bousaâda", lat: 35.2139, lng: 4.1833 },
  {
    code: "69",
    ar: "الأبيض سيدي الشيخ",
    latin: "El Abiodh Sidi Cheikh",
    lat: 32.8969,
    lng: -0.5331,
  },
] as const;

export type Lang3 = "ar" | "fr" | "en";

export function formatDA(amount: number, lang: Lang3 = "ar"): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, "\u202F");
  const currency = lang === "ar" ? "دج" : "DA";
  return `${sign}${abs}\u202F${currency}`;
}

export function normalizeAlgerianPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, "");
  if (/^0[567]\d{8}$/.test(cleaned)) return cleaned;
  if (/^\+213[567]\d{8}$/.test(cleaned)) return `0${cleaned.slice(4)}`;
  if (/^00213[567]\d{8}$/.test(cleaned)) return `0${cleaned.slice(5)}`;
  return null;
}

export function isValidAlgerianPhone(raw: string): boolean {
  return normalizeAlgerianPhone(raw) !== null;
}

/**
 * CRM identity key for a phone: the canonical `0XXXXXXXXX` form when the
 * number is a valid Algerian one, otherwise the trimmed raw value. Orders,
 * blacklist rows and customer cards all match through this key, so the same
 * person written as `0550…`, `+213550…` or `213550…` is one customer.
 */
function canonicalAlgerian(value: string): string | null {
  const normalized = normalizeAlgerianPhone(value);
  if (normalized) return normalized;
  // normalizeAlgerianPhone rejects the bare country-code form.
  if (/^213[567]\d{8}$/.test(value)) return `0${value.slice(3)}`;
  return null;
}

export function phoneKey(raw: string | null | undefined): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  return canonicalAlgerian(value) ?? value;
}

/**
 * Every format an Algerian number may be stored in, for `.in()` lookups
 * against `orders.phone` / `blacklist.phone` where rows are not normalized.
 */
export function phoneVariants(raw: string | null | undefined): string[] {
  const value = String(raw ?? "").trim();
  if (!value) return [];
  const normalized = canonicalAlgerian(value);
  if (!normalized) return [value];
  const cc = `213${normalized.slice(1)}`;
  return [normalized, `+${cc}`, cc, `00${cc}`];
}

function stripAccentsWilaya(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normalizeWilayaDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

function normalizeWilayaName(value: string): string {
  return stripAccentsWilaya(normalizeWilayaDigits(value))
    .toLowerCase()
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىئ]/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ة/g, "ه")
    .replace(/[\u2018\u2019`´]/g, "'")
    .replace(
      /\b(?:wilaya|province|state|region|daira|commune|city|centre|center|ville|capital|capitale)\b/g,
      " ",
    )
    .replace(/(?:ولايه|دايره|بلديه|مدينه|العاصمه)/g, " ")
    .trim()
    .replace(/^(?:d['’]\s*|de\s+|du\s+|des\s+|of\s+|la\s+|le\s+|les\s+)/, "")
    .trim()
    .replace(/^(?:el|al|ech)\s+/, "")
    .replace(/^ال/, "")
    .trim();
}

function compactWilayaName(value: string): string {
  return normalizeWilayaName(value).replace(/[^a-z0-9\u0621-\u064a]+/g, "");
}

const WILAYA_EXTRA_NAMES: Readonly<Record<string, readonly string[]>> = {
  "02": ["Chelef", "Cheliff", "Chélif", "Ech Cheliff"],
  "06": ["Bgayet", "Vgayet", "Bougie"],
  "11": ["Tamanghasset"],
  "16": [
    "Algiers",
    "Algeria",
    "Algerie",
    "Al Jazair",
    "El Djazair",
    "Alger Centre",
    "Alger Capitale",
    "الجزائر العاصمة",
    "مدينة الجزائر",
  ],
  "21": ["Philippeville"],
  "22": ["Sidi Belabbes", "Sidi Bel Abbes", "SBA"],
  "23": ["Bone"],
  "25": ["Qacentina", "Ksantina"],
  "28": ["Msila"],
  "29": ["Mouaskar"],
  "30": ["Wargla"],
  "31": ["Wahran", "Oran Ville"],
  "32": ["Bayadh"],
  "33": ["Ilizi"],
  "34": ["BBA", "Borj Bou Arreridj", "Bordj Bou Ariridj"],
  "35": ["Boumerdas"],
  "39": ["Oued", "Oued Souf", "El Oued Souf"],
  "42": ["Tipasa"],
  "45": ["Naama"],
  "47": ["Ghardaia"],
  "48": ["Ghilizane", "Ighil Izane"],
  "52": ["Beni Abbas"],
  "53": ["Ain Salah"],
  "54": ["Ain Guezzam"],
  "55": ["Tougourt"],
  "57": ["El Meghair", "Meghair"],
  "58": ["El Menia", "Menia", "Meniaa"],
};

const WILAYA_CODE_BY_NAME = new Map<string, string>();
const WILAYA_CODE_LOOKUP = new Map(WILAYAS.map((w) => [w.code, w]));

function registerWilayaName(name: string, code: string) {
  const key = compactWilayaName(name);
  if (key && !WILAYA_CODE_BY_NAME.has(key)) WILAYA_CODE_BY_NAME.set(key, code);
}

for (const w of WILAYAS) {
  registerWilayaName(w.latin, w.code);
  registerWilayaName(w.ar, w.code);
}
for (const [code, names] of Object.entries(WILAYA_EXTRA_NAMES)) {
  for (const name of names) registerWilayaName(name, code);
}

function wilayaCodeFromDigits(raw: string): string | null {
  const trimmed = normalizeWilayaDigits(raw).trim();
  const stripped = trimmed.replace(
    /^(?:wilaya|province|state|region|daira|commune|ولاية|دائرة|بلدية)\s*/i,
    "",
  );
  const match =
    stripped.match(/^(?:dz[\s\-:]*)?0?(\d{1,2})$/i) ??
    stripped.match(/(?:^|[^\d])(?:dz[\s\-:]*)?0?(\d{1,2})(?!\d)/i);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isInteger(value) || value < 1 || value > WILAYAS.length) return null;
  return String(value).padStart(2, "0");
}

function wilayaCodeFromName(raw: string): string | null {
  const candidates = [raw, ...raw.split(/[/|,;–—-]+/).map((part) => part.trim())];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const code = WILAYA_CODE_BY_NAME.get(compactWilayaName(candidate));
    if (code) return code;
  }
  return null;
}

/**
 * Resolves any wilaya spelling the app stores — code ("16", "DZ-16"),
 * combined label ("16 - Alger", "Algiers / الجزائر"), Latin or Arabic name,
 * with or without accents/article — to the canonical wilaya.
 */
export function resolveWilaya(value: string | null | undefined): Wilaya | null {
  const raw = normalizeWilayaDigits(String(value ?? "")).trim();
  if (!raw) return null;
  const code = wilayaCodeFromDigits(raw) ?? wilayaCodeFromName(raw);
  return code ? (WILAYA_CODE_LOOKUP.get(code) ?? null) : null;
}

export function wilayaCode(value: string | null | undefined): string | null {
  return resolveWilaya(value)?.code ?? null;
}

export function wilayaLabel(value: string | null | undefined, lang: Lang3 = "ar"): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const wilaya = resolveWilaya(raw);
  if (!wilaya) return raw;
  return lang === "ar" ? wilaya.ar : wilaya.latin;
}

export function formatDate(value: string | Date | null | undefined, lang: Lang3 = "ar"): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return String(value);
  const locale = lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-DZ" : "en-GB";
  try {
    return new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      numberingSystem: "latn",
    })
      .format(d)
      .replace(/[\u200E\u200F\u061C]/g, "")
      .trim();
  } catch {
    return algeriaDateISO(d);
  }
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const normalized = normalizeAlgerianPhone(phone);
  const intl = normalized ? `213${normalized.slice(1)}` : phone.replace(/\D/g, "");
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}

export function getProductImage(image?: string): string {
  if (!image) return PRODUCT_IMAGES.watch;
  if (image in PRODUCT_IMAGES) {
    return PRODUCT_IMAGES[image as ProductImageKey];
  }
  return image;
}

export const STATUS_BADGE_CLASS: Record<OrderStatus, string> = {
  new: "bg-status-new-bg text-status-new border-status-new/25",
  confirmed: "bg-status-confirmed-bg text-status-confirmed border-status-confirmed/25",
  shipped: "bg-status-shipped-bg text-status-shipped border-status-shipped/25",
  delivered: "bg-status-delivered-bg text-status-delivered border-status-delivered/25",
  returned: "bg-status-returned-bg text-status-returned border-status-returned/25",
  canceled: "bg-status-canceled-bg text-status-canceled border-status-canceled/25",
};
