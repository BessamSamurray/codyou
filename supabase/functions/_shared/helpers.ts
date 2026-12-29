// Pure TypeScript helpers shared by edge functions and unit tests.
// No framework/Deno-specific code. Uses Web Crypto (available in Deno + Node 18+).

import { dispatchOrderEvent } from "./app-integrations.ts";
import { sendStorePush } from "./push.ts";

export interface WilayaEntry {
  code: string;
  ar: string;
  latin: string;
}

// Copied from src/lib/coddz.ts (keep in sync)
export const WILAYAS: WilayaEntry[] = [
  { code: "01", ar: "أدرار", latin: "Adrar" },
  { code: "02", ar: "الشلف", latin: "Chlef" },
  { code: "03", ar: "الأغواط", latin: "Laghouat" },
  { code: "04", ar: "أم البواقي", latin: "Oum El Bouaghi" },
  { code: "05", ar: "باتنة", latin: "Batna" },
  { code: "06", ar: "بجاية", latin: "Béjaïa" },
  { code: "07", ar: "بسكرة", latin: "Biskra" },
  { code: "08", ar: "بشار", latin: "Béchar" },
  { code: "09", ar: "البليدة", latin: "Blida" },
  { code: "10", ar: "البويرة", latin: "Bouira" },
  { code: "11", ar: "تمنراست", latin: "Tamanrasset" },
  { code: "12", ar: "تبسة", latin: "Tébessa" },
  { code: "13", ar: "تلمسان", latin: "Tlemcen" },
  { code: "14", ar: "تيارت", latin: "Tiaret" },
  { code: "15", ar: "تيزي وزو", latin: "Tizi Ouzou" },
  { code: "16", ar: "الجزائر", latin: "Alger" },
  { code: "17", ar: "الجلفة", latin: "Djelfa" },
  { code: "18", ar: "جيجل", latin: "Jijel" },
  { code: "19", ar: "سطيف", latin: "Sétif" },
  { code: "20", ar: "سعيدة", latin: "Saïda" },
  { code: "21", ar: "سكيكدة", latin: "Skikda" },
  { code: "22", ar: "سيدي بلعباس", latin: "Sidi Bel Abbès" },
  { code: "23", ar: "عنابة", latin: "Annaba" },
  { code: "24", ar: "قالمة", latin: "Guelma" },
  { code: "25", ar: "قسنطينة", latin: "Constantine" },
  { code: "26", ar: "المدية", latin: "Médéa" },
  { code: "27", ar: "مستغانم", latin: "Mostaganem" },
  { code: "28", ar: "المسيلة", latin: "M'Sila" },
  { code: "29", ar: "معسكر", latin: "Mascara" },
  { code: "30", ar: "ورقلة", latin: "Ouargla" },
  { code: "31", ar: "وهران", latin: "Oran" },
  { code: "32", ar: "البيض", latin: "El Bayadh" },
  { code: "33", ar: "إليزي", latin: "Illizi" },
  { code: "34", ar: "برج بوعريريج", latin: "Bordj Bou Arréridj" },
  { code: "35", ar: "بومرداس", latin: "Boumerdès" },
  { code: "36", ar: "الطارف", latin: "El Tarf" },
  { code: "37", ar: "تندوف", latin: "Tindouf" },
  { code: "38", ar: "تيسمسيلت", latin: "Tissemsilt" },
  { code: "39", ar: "الوادي", latin: "El Oued" },
  { code: "40", ar: "خنشلة", latin: "Khenchela" },
  { code: "41", ar: "سوق أهراس", latin: "Souk Ahras" },
  { code: "42", ar: "تيبازة", latin: "Tipaza" },
  { code: "43", ar: "ميلة", latin: "Mila" },
  { code: "44", ar: "عين الدفلى", latin: "Aïn Defla" },
  { code: "45", ar: "النعامة", latin: "Naâma" },
  { code: "46", ar: "عين تموشنت", latin: "Aïn Témouchent" },
  { code: "47", ar: "غرداية", latin: "Ghardaïa" },
  { code: "48", ar: "غليزان", latin: "Relizane" },
  { code: "49", ar: "تيميمون", latin: "Timimoun" },
  { code: "50", ar: "برج باجي مختار", latin: "Bordj Badji Mokhtar" },
  { code: "51", ar: "أولاد جلال", latin: "Ouled Djellal" },
  { code: "52", ar: "بني عباس", latin: "Béni Abbès" },
  { code: "53", ar: "إن صالح", latin: "In Salah" },
  { code: "54", ar: "إن قزام", latin: "In Guezzam" },
  { code: "55", ar: "تقرت", latin: "Touggourt" },
  { code: "56", ar: "جانت", latin: "Djanet" },
  { code: "57", ar: "المغير", latin: "El M'Ghair" },
  { code: "58", ar: "المنيعة", latin: "El Meniaa" },
];

function stripAccents(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normalizeWilayaDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

function normalizeWilayaName(value: string): string {
  return stripAccents(normalizeWilayaDigits(value))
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

// Keep in sync with src/lib/coddz.ts so webhooks/imports accept the same spellings.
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
const WILAYA_BY_CODE = new Map<string, WilayaEntry>(WILAYAS.map((w) => [w.code, w]));

function registerWilayaName(name: string, code: string): void {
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
 * Resolves a wilaya spelling (code, DZ code, Latin/Arabic name, combined label)
 * to the canonical Latin wilaya name used by stored orders. Returns null for
 * unknown values instead of guessing via substring matches.
 */
export function matchWilaya(input: unknown): string | null {
  if (input === null || input === undefined) return null;
  const raw = normalizeWilayaDigits(String(input)).trim();
  if (!raw) return null;
  const code = wilayaCodeFromDigits(raw) ?? wilayaCodeFromName(raw);
  return code ? (WILAYA_BY_CODE.get(code)?.latin ?? null) : null;
}

export function normalizePhone(raw: string): string | null {
  const cleaned = String(raw ?? "").replace(/[\s\-().]/g, "");
  if (/^0[567]\d{8}$/.test(cleaned)) return cleaned;
  if (/^\+213[567]\d{8}$/.test(cleaned)) return `0${cleaned.slice(4)}`;
  if (/^00213[567]\d{8}$/.test(cleaned)) return `0${cleaned.slice(5)}`;
  return null;
}

/** Returns the first value that is not null, undefined, or a blank string. */
export function firstNonEmpty<T>(...values: Array<T | null | undefined>): T | undefined {
  for (const value of values) {
    if (value === null || value === undefined) continue;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) return trimmed as T;
      continue;
    }
    return value;
  }
  return undefined;
}

/** Renders a received value for intake logs, e.g. "DZ-65" or 42. */
export function formatReceivedValue(value: unknown): string {
  if (value === undefined) return "undefined";
  if (typeof value === "string") return JSON.stringify(value);
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

export async function sha256Hex(message: string): Promise<string> {
  const data = new TextEncoder().encode(message);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hmacSha256Base64(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  const bytes = new Uint8Array(sig);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i] ?? 0);
  return btoa(binary);
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyHmacBase64(
  secret: string,
  message: string,
  signatureBase64: string,
): Promise<boolean> {
  const computed = await hmacSha256Base64(secret, message);
  return timingSafeEqual(computed, signatureBase64);
}

// Keep in sync with the headers sent by @supabase/supabase-js, including
// `apikey` and `x-client-info`, otherwise browser preflight requests fail.
const CORS_ALLOWED_HEADERS = [
  "Content-Type",
  "Authorization",
  "X-Client-Info",
  "apikey",
  "x-retry-count",
  "traceparent",
  "tracestate",
  "baggage",
  "x-api-key",
  "X-Shopify-Hmac-Sha256",
  "X-WC-Webhook-Signature",
  "X-WC-Webhook-Topic",
].join(", ");

export const DEFAULT_ALLOWED_ORIGINS = ["https://codyou.lovable.app", "http://localhost:5173"];

function readAllowedOriginsEnv(): string | undefined {
  const g = globalThis as any;
  try {
    return g.Deno?.env?.get?.("ALLOWED_ORIGINS") ?? g.process?.env?.ALLOWED_ORIGINS;
  } catch {
    return undefined;
  }
}

/** Parse an ALLOWED_ORIGINS env value (comma-separated), falling back to defaults. */
export function allowedOriginsFromEnv(value?: string): string[] {
  if (!value) return [...DEFAULT_ALLOWED_ORIGINS];
  const parsed = value
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  return parsed.length ? parsed : [...DEFAULT_ALLOWED_ORIGINS];
}

export interface CorsOptions {
  /** Webhooks/ingest endpoints: reflect any origin (server-to-server). */
  permissive?: boolean | undefined;
  /** Explicit allowlist; defaults to ALLOWED_ORIGINS env or DEFAULT_ALLOWED_ORIGINS. */
  allowedOrigins?: string[];
}

export function corsHeaders(origin?: string, options: CorsOptions = {}): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": CORS_ALLOWED_HEADERS,
    "Access-Control-Max-Age": "86400",
  };
  if (options.permissive) {
    headers["Access-Control-Allow-Origin"] = origin ?? "*";
    return headers;
  }
  const allowed = options.allowedOrigins ?? allowedOriginsFromEnv(readAllowedOriginsEnv());
  const originAllowed =
    !!origin &&
    allowed.some((entry) => {
      if (entry === origin || entry === "*") return true;
      // Wildcard suffix entries like "*.lovable.app" (preview subdomains).
      if (entry.startsWith("*.")) {
        try {
          return new URL(origin).hostname.endsWith(entry.slice(1));
        } catch {
          return false;
        }
      }
      return false;
    });
  if (originAllowed) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Vary"] = "Origin";
  }
  return headers;
}

export function jsonError(
  message: string,
  status: number,
  extra?: Record<string, unknown>,
): Response {
  return new Response(JSON.stringify({ error: message, ...extra }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function jsonOk(data: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...(headers ?? {}) },
  });
}

// Flags computation
export interface Flags {
  blacklisted: boolean;
  duplicate: boolean;
  previous_returns: number;
  wilaya_unverified: boolean;
}

export async function computeFlags(client: any, storeId: string, phone: string): Promise<Flags> {
  const blacklistedRes = await client
    .from("blacklist")
    .select("id")
    .eq("store_id", storeId)
    .eq("phone", phone)
    .limit(1);
  const blacklisted = Array.isArray(blacklistedRes?.data) && blacklistedRes.data.length > 0;

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const dupRes = await client
    .from("orders")
    .select("id")
    .eq("store_id", storeId)
    .eq("phone", phone)
    .in("status", ["new", "confirmed", "shipped"])
    .gte("created_at", since);
  const duplicate = Array.isArray(dupRes?.data) && dupRes.data.length > 0;

  const retRes = await client
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("store_id", storeId)
    .eq("phone", phone)
    .eq("status", "returned");
  const previous_returns =
    typeof retRes?.count === "number"
      ? retRes.count
      : Array.isArray(retRes?.data)
        ? retRes.data.length
        : 0;

  return { blacklisted, duplicate, previous_returns, wilaya_unverified: false };
}

export interface NormalizedOrder {
  customer_name: string;
  phone: string;
  wilaya: string;
  commune?: string;
  address?: string;
  delivery_type: "home" | "desk";
  delivery_price: number;
  total: number;
  notes?: string;
  items: Array<{
    name: string;
    sku?: string;
    quantity: number;
    price: number;
    product_id?: string | null;
  }>;
}

export interface CreateOrderResult {
  order_id: string;
  order_number: string;
  status: string;
  duplicate: boolean;
}

export async function createOrder(
  client: any,
  storeId: string,
  order: NormalizedOrder,
  source: string,
  externalId: string | null | undefined,
  rawPayload: unknown,
  extraFlags?: Partial<Flags>,
): Promise<CreateOrderResult> {
  const computedFlags = await computeFlags(client, storeId, order.phone);
  const flags: Flags = { ...computedFlags, ...(extraFlags ?? {}) };

  // idempotency: check existing
  if (externalId) {
    const existingRes = await client
      .from("orders")
      .select("id, number, status")
      .eq("store_id", storeId)
      .eq("source", source)
      .eq("external_order_id", externalId)
      .limit(1)
      .maybeSingle();
    if (existingRes?.data) {
      return {
        order_id: existingRes.data.id,
        order_number: existingRes.data.number,
        status: existingRes.data.status,
        duplicate: true,
      };
    }
  }

  const insertPayload = {
    store_id: storeId,
    customer_name: order.customer_name,
    phone: order.phone,
    wilaya: order.wilaya,
    commune: order.commune ?? null,
    address: order.address ?? null,
    delivery_type: order.delivery_type,
    delivery_price: order.delivery_price,
    total: order.total,
    notes: order.notes ?? null,
    source,
    external_order_id: externalId ?? null,
    flags,
    status: "new",
    confirmation_status: "pending",
    payload: rawPayload ?? {},
  };

  const { data: inserted, error: insErr } = await client
    .from("orders")
    .insert(insertPayload)
    .select("id, number, status")
    .single();

  if (insErr) {
    // unique violation -> fetch existing
    if (insErr.code === "23505" && externalId) {
      const existingRes = await client
        .from("orders")
        .select("id, number, status")
        .eq("store_id", storeId)
        .eq("source", source)
        .eq("external_order_id", externalId)
        .limit(1)
        .maybeSingle();
      if (existingRes?.data) {
        return {
          order_id: existingRes.data.id,
          order_number: existingRes.data.number,
          status: existingRes.data.status,
          duplicate: true,
        };
      }
    }
    throw insErr;
  }

  const orderId = inserted.id;
  const orderNumber = inserted.number;

  // match items to products
  const items = order.items ?? [];
  if (items.length) {
    const { data: products } = await client
      .from("products")
      .select("id, name, sku, cost")
      .eq("store_id", storeId);
    const productList = Array.isArray(products) ? products : [];
    const findProduct = (it: any) => {
      if (it.sku) {
        const bySku = productList.find(
          (p: any) =>
            String(p.sku ?? "")
              .trim()
              .toLowerCase() === String(it.sku).trim().toLowerCase(),
        );
        if (bySku) return bySku;
      }
      const byName = productList.find(
        (p: any) =>
          String(p.name ?? "")
            .trim()
            .toLowerCase() === String(it.name).trim().toLowerCase(),
      );
      return byName ?? null;
    };
    const itemRows = items.map((it) => {
      const prod = findProduct(it);
      return {
        order_id: orderId,
        store_id: storeId,
        product_id: prod ? prod.id : null,
        name: it.name,
        quantity: it.quantity,
        price: it.price,
        cost: prod ? Number(prod.cost ?? 0) : 0,
      };
    });
    const { error: itemsErr } = await client.from("order_items").insert(itemRows);
    if (itemsErr) {
      // delete the order just created
      await client.from("orders").delete().eq("id", orderId);
      await logIntake(
        client,
        storeId,
        source,
        "rejected",
        itemsErr.message ?? String(itemsErr),
        rawPayload,
        null,
      );
      throw itemsErr;
    }
  }

  // order_events
  const note = externalId ? `source: ${source} ${externalId}` : `source: ${source}`;
  const { error: evErr } = await client.from("order_events").insert({
    order_id: orderId,
    store_id: storeId,
    type: "created",
    to_status: inserted.status ?? "new",
    note,
  });
  if (evErr) {
    // log but keep the order
    await logIntake(
      client,
      storeId,
      source,
      "accepted",
      evErr.message ?? String(evErr),
      rawPayload,
      orderId,
    );
  }

  // Notify active Telegram/WhatsApp/Sheets/Zapier integrations about orders
  // created by API, marketplace, Airtable or storefront imports.
  try {
    await dispatchOrderEvent(client, storeId, { event: "order.created", orderId });
  } catch {
    // Notification failures must never fail order intake.
  }

  // Merchant push alert: new order
  void sendStorePush(client, storeId, {
    title: "New order",
    body: `Order #${orderNumber} from ${order.customer_name} — ${order.total} DZD`,
    data: { orderId, orderNumber, type: "new_order" },
  }).catch(() => undefined);

  return {
    order_id: orderId,
    order_number: orderNumber,
    status: inserted.status ?? "new",
    duplicate: false,
  };
}

export async function logIntake(
  client: any,
  storeId: string,
  source: string,
  status: "accepted" | "rejected" | "duplicate",
  error: string | null,
  payload: unknown,
  orderId: string | null,
): Promise<void> {
  await client.from("intake_logs").insert({
    store_id: storeId,
    source,
    status,
    error,
    payload: payload ?? {},
    order_id: orderId,
  });
}

export async function rateLimit(client: any, storeId: string): Promise<boolean> {
  const since = new Date(Date.now() - 60 * 1000).toISOString();
  const { data, count } = await client
    .from("intake_logs")
    .select("id", { count: "exact", head: true })
    .eq("store_id", storeId)
    .gte("created_at", since);
  const n = typeof count === "number" ? count : Array.isArray(data) ? data.length : 0;
  return n > 60;
}

export const AUTH_FAILURE_MESSAGE = "Invalid signature: check the signing secret";
const AUTH_FAILURE_WINDOW_MS = 10 * 60 * 1000;
const pendingAuthFailureLogs = new Set<string>();

/**
 * Records a webhook authentication failure, but never more than once per
 * store/source in a 10-minute window. Callers must pass a store id and an
 * existing integration id so unknown stores cannot be used to flood the logs.
 */
export async function logAuthFailureThrottled(
  client: any,
  storeId: string | null | undefined,
  source: string,
  integrationId: string | null | undefined,
  now: number = Date.now(),
): Promise<void> {
  if (!storeId || !integrationId) return;

  const key = `${storeId}:${source}`;
  if (pendingAuthFailureLogs.has(key)) return;
  pendingAuthFailureLogs.add(key);

  try {
    const since = new Date(now - AUTH_FAILURE_WINDOW_MS).toISOString();
    const { data, count } = await client
      .from("intake_logs")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("source", source)
      .eq("status", "rejected")
      .eq("error", AUTH_FAILURE_MESSAGE)
      .gte("created_at", since);
    const recent = typeof count === "number" ? count : Array.isArray(data) ? data.length : 0;
    if (recent > 0) return;

    await logIntake(client, storeId, source, "rejected", AUTH_FAILURE_MESSAGE, {}, null);
  } finally {
    pendingAuthFailureLogs.delete(key);
  }
}

export function validateOrderBody(
  body: any,
  options: { allowUnverifiedWilaya?: boolean } = {},
):
  { ok: true; order: NormalizedOrder; externalId: string | null } | { ok: false; message: string } {
  if (!body || typeof body !== "object") return { ok: false, message: "Invalid JSON body" };
  const customer_name = String(body.customer_name ?? "").trim();
  if (!customer_name) return { ok: false, message: "customer_name is required" };
  const phone = normalizePhone(String(body.phone ?? ""));
  if (!phone)
    return { ok: false, message: `Invalid phone number: ${formatReceivedValue(body.phone)}` };
  const wilaya = matchWilaya(body.wilaya);
  if (!wilaya && !options.allowUnverifiedWilaya) {
    return { ok: false, message: `Invalid wilaya: ${formatReceivedValue(body.wilaya)}` };
  }
  const rawWilaya = firstNonEmpty(body.wilaya);
  const wilayaValue = wilaya ?? (rawWilaya !== undefined ? String(rawWilaya) : "غير محدد");
  const delivery_type = body.delivery_type === "desk" ? "desk" : "home";
  const delivery_price = Number(body.delivery_price ?? 0);
  if (!Number.isFinite(delivery_price) || delivery_price < 0)
    return { ok: false, message: "Invalid delivery_price" };
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) return { ok: false, message: "items is required" };
  const normItems: NormalizedOrder["items"] = [];
  for (const it of items) {
    const name = String(it?.name ?? "").trim();
    if (!name) return { ok: false, message: "item name is required" };
    const quantity = Number(it?.quantity ?? 0);
    if (!Number.isFinite(quantity) || quantity <= 0)
      return { ok: false, message: "Invalid item quantity" };
    const price = Number(it?.price ?? 0);
    if (!Number.isFinite(price) || price < 0) return { ok: false, message: "Invalid item price" };
    const _item: NormalizedOrder["items"][number] = { name, quantity, price };
    if (it?.sku) _item.sku = String(it.sku);
    normItems.push(_item);
  }
  const itemsTotal = normItems.reduce((s, it) => s + it.price * it.quantity, 0);
  const total = itemsTotal + delivery_price;
  const order: NormalizedOrder = {
    customer_name,
    phone,
    wilaya: wilayaValue,
    delivery_type,
    delivery_price,
    total,
    items: normItems,
  };
  if (body.commune) order.commune = String(body.commune);
  if (body.address) order.address = String(body.address);
  if (body.notes) order.notes = String(body.notes);
  const externalId = body.external_id ? String(body.external_id) : null;
  return { ok: true, order, externalId };
}
