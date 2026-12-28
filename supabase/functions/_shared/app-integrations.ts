// Shared server logic for the nine app integrations (Google Sheets, ad
// platforms, WhatsApp, Telegram, Zapier and Chargily). Pure TypeScript so the
// edge functions and unit tests share the same behavior.

export const APP_TYPES = [
  "google_sheets",
  "meta_pixel",
  "tiktok",
  "snapchat",
  "google_ads",
  "google_analytics",
  "whatsapp",
  "telegram",
  "zapier",
  "chargily",
] as const;

export type AppType = (typeof APP_TYPES)[number];

export function isAppType(value: unknown): value is AppType {
  return typeof value === "string" && (APP_TYPES as readonly string[]).includes(value);
}

export const APP_SETTING_KEYS: Record<AppType, readonly string[]> = {
  google_sheets: ["web_app_url", "last_sync_at", "last_sync_count"],
  meta_pixel: ["pixel_id", "test_event_code"],
  tiktok: ["pixel_code", "test_event_code"],
  snapchat: ["pixel_id", "test_event_code"],
  google_ads: ["customer_id", "conversion_action_id", "login_customer_id"],
  google_analytics: ["measurement_id"],
  whatsapp: ["phone_number_id", "template_name", "template_lang", "test_phone"],
  telegram: ["chat_id"],
  zapier: ["outbound_url"],
  chargily: ["success_url", "failure_url"],
};

export const APP_SECRET_KEYS: Record<AppType, readonly string[]> = {
  google_sheets: ["shared_secret"],
  meta_pixel: ["access_token"],
  tiktok: ["access_token"],
  snapchat: ["access_token"],
  google_ads: ["developer_token", "client_id", "client_secret", "refresh_token"],
  google_analytics: ["api_secret"],
  whatsapp: ["access_token"],
  telegram: ["bot_token"],
  zapier: ["signing_secret"],
  chargily: ["secret_key"],
};

export const APP_PRIMARY_SECRET: Record<AppType, string> = {
  google_sheets: "shared_secret",
  meta_pixel: "access_token",
  tiktok: "access_token",
  snapchat: "access_token",
  google_ads: "refresh_token",
  google_analytics: "api_secret",
  whatsapp: "access_token",
  telegram: "bot_token",
  zapier: "signing_secret",
  chargily: "secret_key",
};

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface SendResult {
  ok: boolean;
  skipped?: boolean;
  message?: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseStoredSecrets(raw: unknown): Record<string, string> {
  if (typeof raw !== "string" || !raw.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    const record = asRecord(parsed);
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(record)) {
      if (typeof value === "string" && value.trim()) out[key] = value.trim();
    }
    return out;
  } catch {
    return {};
  }
}

export function pickSettings(app: AppType, raw: unknown): Record<string, string> {
  const record = asRecord(raw);
  const out: Record<string, string> = {};
  for (const key of APP_SETTING_KEYS[app]) {
    const value = text(record[key]);
    if (value) out[key] = value;
  }
  return out;
}

export function pickSecrets(app: AppType, raw: unknown): Record<string, string> {
  const record = asRecord(raw);
  const out: Record<string, string> = {};
  for (const key of APP_SECRET_KEYS[app]) {
    const value = text(record[key]);
    if (value) out[key] = value;
  }
  return out;
}

/** Merges incoming settings (full replace of known keys) and secrets (blank keeps stored). */
export function mergeAppConfig(
  app: AppType,
  existingSettings: Record<string, string>,
  existingSecrets: Record<string, string>,
  incomingSettings: unknown,
  incomingSecrets: unknown,
): { settings: Record<string, string>; secrets: Record<string, string> } {
  const incoming = asRecord(incomingSettings);
  const settings: Record<string, string> = {};
  for (const key of APP_SETTING_KEYS[app]) {
    if (key === "last_sync_at" || key === "last_sync_count") {
      if (existingSettings[key]) settings[key] = existingSettings[key]!;
      continue;
    }
    const value = key in incoming ? text(incoming[key]) : (existingSettings[key] ?? "");
    if (value) settings[key] = value;
  }
  const secrets = pickSecrets(app, incomingSecrets);
  for (const key of APP_SECRET_KEYS[app]) {
    if (!secrets[key] && existingSecrets[key]) secrets[key] = existingSecrets[key]!;
  }
  // Optional secrets (Google Sheets shared secret, Zapier signing secret) may be cleared.
  if (app === "google_sheets" && "shared_secret" in incoming && !text(incoming["shared_secret"])) {
    delete secrets["shared_secret"];
  }
  if (app === "zapier" && "signing_secret" in incoming && !text(incoming["signing_secret"])) {
    delete secrets["signing_secret"];
  }
  return { settings, secrets };
}

export function withSecretFields(
  settings: Record<string, string>,
  secrets: Record<string, string>,
): Record<string, string> {
  return {
    ...settings,
    _secret_fields: Object.keys(secrets)
      .filter((key) => !!secrets[key])
      .sort()
      .join(","),
  };
}

export function configuredSecretFields(settings: unknown): string[] {
  const raw = text(asRecord(settings)["_secret_fields"]);
  return raw ? raw.split(",").filter(Boolean) : [];
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function onlyDigits(value: string): string {
  return value.replace(/[\s-]/g, "");
}

export function validateAppConfig(
  app: AppType,
  settings: Record<string, string>,
  secrets: Record<string, string>,
): string | null {
  const hasSetting = (key: string) => !!text(settings[key]);
  const hasSecret = (key: string) => !!text(secrets[key]);
  switch (app) {
    case "google_sheets":
      if (!hasSetting("web_app_url") || !isHttpUrl(settings["web_app_url"]!)) {
        return "Enter a valid Google Apps Script Web App URL";
      }
      return null;
    case "meta_pixel":
    case "snapchat":
      if (!hasSetting("pixel_id")) return "Pixel ID is required";
      if (!hasSecret("access_token")) return "Access token is required";
      return null;
    case "tiktok":
      if (!hasSetting("pixel_code")) return "Pixel code is required";
      if (!hasSecret("access_token")) return "Access token is required";
      return null;
    case "google_ads":
      if (!hasSetting("customer_id") || !/^\d+$/.test(onlyDigits(settings["customer_id"]!))) {
        return "Customer ID must contain digits only";
      }
      if (
        !hasSetting("conversion_action_id") ||
        !/^\d+$/.test(onlyDigits(settings["conversion_action_id"]!))
      ) {
        return "Conversion action ID must contain digits only";
      }
      if (
        settings["login_customer_id"] &&
        !/^\d+$/.test(onlyDigits(settings["login_customer_id"]))
      ) {
        return "Manager account ID must contain digits only";
      }
      for (const key of APP_SECRET_KEYS.google_ads) {
        if (!hasSecret(key)) return `${key.replace(/_/g, " ")} is required`;
      }
      return null;
    case "google_analytics":
      if (!hasSetting("measurement_id")) return "Measurement ID is required";
      if (!/^[G]-[A-Z0-9]{6,}$/i.test(settings["measurement_id"]!)) {
        return "Measurement ID must look like G-XXXXXXXXXX";
      }
      if (!hasSecret("api_secret")) return "API secret is required";
      return null;
    case "whatsapp":
      if (!hasSetting("phone_number_id")) return "Phone number ID is required";
      if (!hasSecret("access_token")) return "Access token is required";
      return null;
    case "telegram":
      if (!hasSetting("chat_id")) return "Chat ID is required";
      if (!hasSecret("bot_token")) return "Bot token is required";
      return null;
    case "zapier":
      if (hasSetting("outbound_url") && !isHttpUrl(settings["outbound_url"]!)) {
        return "Outbound webhook URL must start with https://";
      }
      return null;
    case "chargily":
      if (!hasSecret("secret_key")) return "Secret key is required";
      for (const key of ["success_url", "failure_url"] as const) {
        if (settings[key] && !isHttpUrl(settings[key]!)) {
          return "Redirect URLs must start with https://";
        }
      }
      return null;
  }
}

export async function sha256HexText(message: string): Promise<string> {
  const data = new TextEncoder().encode(message);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function timingSafeEqualText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyHmacSha256Hex(
  secret: string,
  message: string,
  signatureHex: string,
): Promise<boolean> {
  const normalized = signatureHex
    .trim()
    .toLowerCase()
    .replace(/^sha256=/, "");
  if (!normalized) return false;
  const expected = await hmacSha256Hex(secret, message);
  return timingSafeEqualText(expected, normalized);
}

/** Converts an Algerian local/international phone number to E.164 digits (213...). */
export function toE164Digits(phone: string): string {
  let digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `213${digits.slice(1)}`;
  else if (digits.length === 9 && /^[5-7]/.test(digits)) digits = `213${digits}`;
  return digits;
}

export interface OrderSummary {
  id: string;
  number: string;
  customer_name: string;
  phone: string;
  wilaya: string;
  commune: string;
  address: string;
  product: string;
  quantity: number;
  total: number;
  delivery_price: number;
  status: string;
  source: string;
  notes: string;
  created_at: string;
  updated_at: string;
  payload: Record<string, unknown>;
  flags: Record<string, unknown>;
}

export function buildOrderSummary(order: unknown, items: unknown[]): OrderSummary {
  const row = asRecord(order);
  const itemRecords = (Array.isArray(items) ? items : []).map(asRecord);
  const productFromItems = itemRecords
    .map((item) => {
      const name = text(item["name"]);
      const qty = Number(item["quantity"] ?? 1) || 1;
      return name ? `${name} x${qty}` : "";
    })
    .filter(Boolean)
    .join("، ");
  const payload = asRecord(row["payload"]);
  const quantityFromItems = itemRecords.reduce(
    (sum, item) => sum + (Number(item["quantity"] ?? 1) || 1),
    0,
  );
  const product =
    productFromItems || text(payload["product"]) || text(payload["items_summary"]) || "";
  const quantity = quantityFromItems || Number(row["quantity"] ?? 0) || 1;
  return {
    id: String(row["id"] ?? ""),
    number: text(row["number"]) || String(row["id"] ?? ""),
    customer_name: text(row["customer_name"]) || "—",
    phone: text(row["phone"]),
    wilaya: text(row["wilaya"]),
    commune: text(row["commune"]),
    address: text(row["address"]),
    product: product || "—",
    quantity,
    total: Number(row["total"] ?? payload["amount"] ?? 0) || 0,
    delivery_price: Number(row["delivery_price"] ?? 0) || 0,
    status: text(row["status"]) || "new",
    source: text(row["source"]) || "manual",
    notes: text(row["notes"]),
    created_at: text(row["created_at"]) || new Date().toISOString(),
    updated_at: text(row["updated_at"]) || text(row["created_at"]) || new Date().toISOString(),
    payload,
    flags: asRecord(row["flags"]),
  };
}

export interface HttpResult {
  ok: boolean;
  status: number;
  data: any;
  text: string;
}

async function readResponse(res: Response): Promise<HttpResult> {
  let raw = "";
  try {
    raw = await res.text();
  } catch {
    raw = "";
  }
  let data: any = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }
  return { ok: res.ok, status: res.status, data, text: raw };
}

const REQUEST_TIMEOUT_MS = 12_000;

async function fetchWithTimeout(
  fetchImpl: FetchLike,
  url: string,
  init: RequestInit,
): Promise<HttpResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { ...init, signal: controller.signal });
    return await readResponse(res);
  } catch (error) {
    return {
      ok: false,
      status: 0,
      data: null,
      text:
        error instanceof Error && error.name === "AbortError"
          ? "Request timed out"
          : error instanceof Error
            ? error.message
            : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function postJson(
  fetchImpl: FetchLike,
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<HttpResult> {
  return fetchWithTimeout(fetchImpl, url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

export async function getJson(
  fetchImpl: FetchLike,
  url: string,
  headers: Record<string, string> = {},
): Promise<HttpResult> {
  return fetchWithTimeout(fetchImpl, url, { method: "GET", headers });
}

/** Extracts a short, credential-free error message from a provider response. */
export function apiErrorMessage(result: HttpResult, fallback: string): string {
  const data = result.data;
  const nestedError = data && typeof data === "object" ? (data as any).error : null;
  const candidates = [
    typeof nestedError === "string" ? nestedError : null,
    nestedError && typeof nestedError === "object" && typeof nestedError.message === "string"
      ? nestedError.message
      : null,
    data && typeof data === "object" && typeof (data as any).message === "string"
      ? (data as any).message
      : null,
    data && typeof data === "object" && typeof (data as any).description === "string"
      ? (data as any).description
      : null,
  ];
  const found = candidates.find((value) => typeof value === "string" && value.trim());
  const raw = (found as string | undefined) ?? result.text ?? "";
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, 240);
}

function testSummary(phone = "0550000000"): OrderSummary {
  return {
    id: "test",
    number: "TEST",
    customer_name: "Test Customer",
    phone,
    wilaya: "Alger",
    commune: "",
    address: "",
    product: "Test product",
    quantity: 1,
    total: 1,
    delivery_price: 0,
    status: "delivered",
    source: "test",
    notes: "",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    payload: {},
    flags: {},
  };
}

export async function sendTelegramMessage(
  settings: Record<string, string>,
  secrets: Record<string, string>,
  message: string,
  fetchImpl: FetchLike,
): Promise<SendResult> {
  const token = text(secrets["bot_token"]);
  const chatId = text(settings["chat_id"]);
  if (!token || !chatId) return { ok: false, skipped: true, message: "Telegram is not configured" };
  const result = await postJson(fetchImpl, `https://api.telegram.org/bot${token}/sendMessage`, {
    chat_id: chatId,
    text: message,
    disable_web_page_preview: true,
  });
  if (result.ok && result.data?.ok !== false) return { ok: true, message: "Sent" };
  return { ok: false, message: apiErrorMessage(result, "Telegram request failed") };
}

export function telegramOrderMessage(event: string, summary: OrderSummary, status: string): string {
  if (event === "order.returned") {
    return `↩️ طلب مرتجع #${summary.number}\nالعميل: ${summary.customer_name}\nالهاتف: ${summary.phone}\nالمبلغ: ${summary.total} دج`;
  }
  if (status === "delivered") {
    return `✅ تم توصيل الطلب #${summary.number}\nالعميل: ${summary.customer_name}\nالمبلغ: ${summary.total} دج`;
  }
  return `🛒 طلب جديد #${summary.number}\nالعميل: ${summary.customer_name}\nالهاتف: ${summary.phone}\nالولاية: ${summary.wilaya}\nالمبلغ: ${summary.total} دج\nالمنتج: ${summary.product}`;
}

export function whatsAppTemplateBody(
  kind: "confirmation" | "shipped" | "delivered",
  summary: OrderSummary,
  storeName: string,
): string {
  if (kind === "shipped") {
    return `طلبكم رقم ${summary.number} قيد التوصيل. — ${storeName}`;
  }
  if (kind === "delivered") {
    return `تم توصيل طلبكم رقم ${summary.number}. شكراً لثقتكم! — ${storeName}`;
  }
  return `مرحباً ${summary.customer_name}، تم استلام طلبكم رقم ${summary.number} (${summary.product}) بمبلغ ${summary.total} دج. سنتواصل معكم لتأكيد الطلب. — ${storeName}`;
}

export async function sendWhatsAppMessage(
  settings: Record<string, string>,
  secrets: Record<string, string>,
  params: {
    to: string;
    kind: "confirmation" | "shipped" | "delivered";
    summary: OrderSummary;
    storeName: string;
    /** Replaces the built-in text body when no template is configured. */
    bodyOverride?: string;
  },
  fetchImpl: FetchLike,
): Promise<SendResult> {
  const token = text(secrets["access_token"]);
  const phoneNumberId = text(settings["phone_number_id"]);
  const to = toE164Digits(params.to);
  if (!token || !phoneNumberId) {
    return { ok: false, skipped: true, message: "WhatsApp is not configured" };
  }
  if (!to) return { ok: false, message: "Customer phone number is invalid" };
  const templateName = text(settings["template_name"]);
  const payload: Record<string, unknown> = templateName
    ? {
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: templateName,
          language: { code: text(settings["template_lang"]) || "ar" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: params.summary.customer_name },
                { type: "text", text: params.summary.number },
                { type: "text", text: params.summary.product },
                { type: "text", text: String(params.summary.total) },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: {
          preview_url: false,
          body:
            text(params.bodyOverride) ||
            whatsAppTemplateBody(params.kind, params.summary, params.storeName),
        },
      };
  const result = await postJson(
    fetchImpl,
    `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
    payload,
    { Authorization: `Bearer ${token}` },
  );
  if (result.ok && !result.data?.error) return { ok: true, message: "Sent" };
  return { ok: false, message: apiErrorMessage(result, "WhatsApp request failed") };
}

export async function sendMetaPurchase(
  settings: Record<string, string>,
  secrets: Record<string, string>,
  summary: OrderSummary,
  fetchImpl: FetchLike,
  options: { test?: boolean } = {},
): Promise<SendResult> {
  const pixelId = text(settings["pixel_id"]);
  const token = text(secrets["access_token"]);
  if (!pixelId || !token)
    return { ok: false, skipped: true, message: "Meta CAPI is not configured" };
  const phoneDigits = toE164Digits(summary.phone);
  const event: Record<string, unknown> = {
    event_name: "Purchase",
    event_time: Math.floor(Date.now() / 1000),
    action_source: "website",
    event_id: options.test ? `test-${Date.now()}` : `order-${summary.id}`,
    user_data: phoneDigits ? { ph: [await sha256HexText(phoneDigits)] } : {},
    custom_data: {
      value: Number(summary.total) || 0,
      currency: "DZD",
      order_id: summary.number,
    },
  };
  const body: Record<string, unknown> = { data: [event] };
  const testCode = text(settings["test_event_code"]);
  if (testCode) body["test_event_code"] = testCode;
  const result = await postJson(
    fetchImpl,
    `https://graph.facebook.com/v21.0/${pixelId}/events?access_token=${encodeURIComponent(token)}`,
    body,
  );
  if (result.ok && !result.data?.error) return { ok: true, message: "Event sent" };
  return { ok: false, message: apiErrorMessage(result, "Meta CAPI request failed") };
}

export async function sendTikTokPurchase(
  settings: Record<string, string>,
  secrets: Record<string, string>,
  summary: OrderSummary,
  fetchImpl: FetchLike,
  options: { test?: boolean } = {},
): Promise<SendResult> {
  const pixelCode = text(settings["pixel_code"]);
  const token = text(secrets["access_token"]);
  if (!pixelCode || !token)
    return { ok: false, skipped: true, message: "TikTok Events API is not configured" };
  const phoneDigits = toE164Digits(summary.phone);
  const item: Record<string, unknown> = {
    event: "CompletePayment",
    event_time: Math.floor(Date.now() / 1000),
    event_id: options.test ? `test-${Date.now()}` : `order-${summary.id}`,
    user: phoneDigits ? { phone: await sha256HexText(`+${phoneDigits}`) } : {},
    properties: {
      currency: "DZD",
      value: Number(summary.total) || 0,
      order_id: summary.number,
      content_type: "product",
    },
  };
  const testCode = text(settings["test_event_code"]);
  if (testCode) item["test_event_code"] = testCode;
  const result = await postJson(
    fetchImpl,
    "https://business-api.tiktok.com/open_api/v1.3/event/track/",
    { event_source: "web", event_source_id: pixelCode, data: [item] },
    { "Access-Token": token },
  );
  const code = result.data?.code;
  if (result.ok && (typeof code !== "number" || code === 0)) {
    return { ok: true, message: "Event sent" };
  }
  return { ok: false, message: apiErrorMessage(result, "TikTok Events API request failed") };
}

export async function sendSnapchatPurchase(
  settings: Record<string, string>,
  secrets: Record<string, string>,
  summary: OrderSummary,
  fetchImpl: FetchLike,
  options: { test?: boolean } = {},
): Promise<SendResult> {
  const pixelId = text(settings["pixel_id"]);
  const token = text(secrets["access_token"]);
  if (!pixelId || !token)
    return { ok: false, skipped: true, message: "Snapchat CAPI is not configured" };
  const phoneDigits = toE164Digits(summary.phone);
  const event: Record<string, unknown> = {
    event_name: "PURCHASE",
    event_time: Date.now(),
    event_id: options.test ? `test-${Date.now()}` : `order-${summary.id}`,
    user_data: phoneDigits ? { hashed_phone_number: await sha256HexText(phoneDigits) } : {},
    custom_data: {
      currency: "DZD",
      value: String(Number(summary.total) || 0),
      order_id: summary.number,
    },
  };
  const body: Record<string, unknown> = { data: [event] };
  const testCode = text(settings["test_event_code"]);
  if (testCode) body["test_event_code"] = testCode;
  const result = await postJson(
    fetchImpl,
    `https://tr.snapchat.com/v3/${pixelId}/events?access_token=${encodeURIComponent(token)}`,
    body,
  );
  if (result.ok && !result.data?.error && result.data?.status !== "error") {
    return { ok: true, message: "Event sent" };
  }
  return { ok: false, message: apiErrorMessage(result, "Snapchat CAPI request failed") };
}

export async function getGoogleAdsAccessToken(
  secrets: Record<string, string>,
  fetchImpl: FetchLike,
): Promise<{ ok: boolean; token?: string; message?: string }> {
  const clientId = text(secrets["client_id"]);
  const clientSecret = text(secrets["client_secret"]);
  const refreshToken = text(secrets["refresh_token"]);
  if (!clientId || !clientSecret || !refreshToken || !text(secrets["developer_token"])) {
    return { ok: false, message: "Google Ads credentials are not complete" };
  }
  const form = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  });
  const result = await postJson(fetchImpl, "https://oauth2.googleapis.com/token", form.toString(), {
    "Content-Type": "application/x-www-form-urlencoded",
  });
  const token =
    result.ok && typeof result.data?.access_token === "string" ? result.data.access_token : "";
  if (!token) {
    return { ok: false, message: apiErrorMessage(result, "Google OAuth token request failed") };
  }
  return { ok: true, token };
}

export function extractGclid(summary: OrderSummary): string {
  for (const key of ["gclid", "google_click_id", "click_id"]) {
    const value = text(summary.payload[key]);
    if (value) return value;
  }
  return "";
}

export async function sendGoogleAdsConversion(
  settings: Record<string, string>,
  secrets: Record<string, string>,
  summary: OrderSummary,
  fetchImpl: FetchLike,
  options: { test?: boolean } = {},
): Promise<SendResult> {
  const customerId = onlyDigits(text(settings["customer_id"]));
  const actionId = onlyDigits(text(settings["conversion_action_id"]));
  if (!customerId || !actionId || !text(secrets["developer_token"])) {
    return { ok: false, skipped: true, message: "Google Ads is not configured" };
  }
  const gclid = options.test ? "" : extractGclid(summary);
  if (!options.test && !gclid) {
    return { ok: false, skipped: true, message: "Order has no gclid" };
  }
  const tokenResult = await getGoogleAdsAccessToken(secrets, fetchImpl);
  if (!tokenResult.ok || !tokenResult.token) {
    return { ok: false, message: tokenResult.message ?? "Google OAuth token request failed" };
  }
  if (options.test) return { ok: true, message: "Google Ads credentials valid" };
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const conversionDateTime = `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())} ${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}+00:00`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${tokenResult.token}`,
    "developer-token": text(secrets["developer_token"]),
  };
  const loginCustomerId = onlyDigits(text(settings["login_customer_id"]));
  if (loginCustomerId) headers["login-customer-id"] = loginCustomerId;
  const result = await postJson(
    fetchImpl,
    `https://googleads.googleapis.com/v17/customers/${customerId}/uploadClickConversions`,
    {
      conversions: [
        {
          gclid,
          conversionAction: `customers/${customerId}/conversionActions/${actionId}`,
          conversionDateTime,
          conversionValue: Number(summary.total) || 0,
          currencyCode: "DZD",
        },
      ],
      partialFailure: true,
    },
    headers,
  );
  if (result.ok && !result.data?.error) {
    if (result.data?.partialFailureError) {
      return { ok: false, message: apiErrorMessage(result, "Google Ads rejected the conversion") };
    }
    return { ok: true, message: "Conversion uploaded" };
  }
  return { ok: false, message: apiErrorMessage(result, "Google Ads request failed") };
}

export async function sendGa4Purchase(
  settings: Record<string, string>,
  secrets: Record<string, string>,
  summary: OrderSummary,
  items: unknown[],
  fetchImpl: FetchLike,
  options: { test?: boolean } = {},
): Promise<SendResult> {
  const measurementId = text(settings["measurement_id"]);
  const apiSecret = text(secrets["api_secret"]);
  if (!measurementId || !apiSecret) {
    return { ok: false, skipped: true, message: "Google Analytics 4 is not configured" };
  }
  const ga4Items = (Array.isArray(items) ? items : [])
    .map((item) => {
      const row = asRecord(item);
      const name = text(row["name"]);
      if (!name) return null;
      return {
        item_id: summary.id,
        item_name: name,
        quantity: Number(row["quantity"] ?? 1) || 0,
        price: Number(row["price"] ?? 0) || 0,
      };
    })
    .filter(
      (
        item,
      ): item is {
        item_id: string;
        item_name: string;
        quantity: number;
        price: number;
      } => item !== null,
    )
    .slice(0, 20);
  const body = {
    client_id: summary.id || summary.number,
    timestamp_micros: Date.now() * 1000,
    events: [
      {
        name: options.test ? "test_event" : "purchase",
        params: {
          transaction_id: summary.number || summary.id,
          value: Number(summary.total) || 0,
          currency: "DZD",
          items: ga4Items,
        },
      },
    ],
  };
  const url =
    "https://www.google-analytics.com/mp/collect" +
    `?measurement_id=${encodeURIComponent(measurementId)}` +
    `&api_secret=${encodeURIComponent(apiSecret)}`;
  const result = await postJson(fetchImpl, url, body);
  if (result.ok) {
    return { ok: true, message: options.test ? "GA4 test event sent" : "Purchase sent to GA4" };
  }
  return { ok: false, message: apiErrorMessage(result, "GA4 request failed") };
}

export interface SheetRow {
  order_number: string;
  customer_name: string;
  phone: string;
  wilaya: string;
  commune: string;
  address: string;
  product: string;
  quantity: number;
  total: number;
  delivery_price: number;
  status: string;
  source: string;
  created_at: string;
  event: string;
}

export function sheetRowFromSummary(summary: OrderSummary, event: string): SheetRow {
  return {
    order_number: summary.number,
    customer_name: summary.customer_name,
    phone: summary.phone,
    wilaya: summary.wilaya,
    commune: summary.commune,
    address: summary.address,
    product: summary.product,
    quantity: summary.quantity,
    total: summary.total,
    delivery_price: summary.delivery_price,
    status: summary.status,
    source: summary.source,
    created_at: summary.created_at,
    event,
  };
}

export async function sendSheetsRows(
  settings: Record<string, string>,
  secrets: Record<string, string>,
  rows: SheetRow[],
  fetchImpl: FetchLike,
): Promise<SendResult> {
  const url = text(settings["web_app_url"]);
  if (!url) return { ok: false, skipped: true, message: "Google Sheets is not configured" };
  const result = await postJson(fetchImpl, url, {
    secret: text(secrets["shared_secret"]),
    action: "append",
    rows,
  });
  if (result.ok && result.data?.ok !== false) {
    return { ok: true, message: `Wrote ${rows.length} row(s)` };
  }
  if (result.ok && result.data?.ok === false) {
    return {
      ok: false,
      message: apiErrorMessage(result, "Google Sheets script rejected the request"),
    };
  }
  return { ok: false, message: apiErrorMessage(result, "Google Sheets request failed") };
}

export async function sendZapierWebhook(
  settings: Record<string, string>,
  secrets: Record<string, string>,
  payload: Record<string, unknown>,
  fetchImpl: FetchLike,
): Promise<SendResult> {
  const url = text(settings["outbound_url"]);
  if (!url) return { ok: false, skipped: true, message: "Outbound webhook URL is not set" };
  const body = JSON.stringify({ ...payload, sent_at: new Date().toISOString() });
  const headers: Record<string, string> = { "X-CODYOU-Event": String(payload["event"] ?? "") };
  const signingSecret = text(secrets["signing_secret"]);
  if (signingSecret) {
    headers["X-CODYOU-Signature"] = `sha256=${await hmacSha256Hex(signingSecret, body)}`;
  }
  const result = await postJson(fetchImpl, url, body, headers);
  if (result.ok) return { ok: true, message: "Webhook delivered" };
  return { ok: false, message: apiErrorMessage(result, "Webhook request failed") };
}

export function zapierOrderPayload(
  event: string,
  summary: OrderSummary,
  extra: {
    storeId: string;
    storeName: string;
    fromStatus?: string | undefined;
    toStatus?: string | undefined;
  },
): Record<string, unknown> {
  return {
    event,
    store_id: extra.storeId,
    store_name: extra.storeName,
    from_status: extra.fromStatus ?? null,
    to_status: extra.toStatus ?? summary.status,
    order: {
      id: summary.id,
      number: summary.number,
      customer_name: summary.customer_name,
      phone: summary.phone,
      wilaya: summary.wilaya,
      commune: summary.commune,
      address: summary.address,
      product: summary.product,
      quantity: summary.quantity,
      total: summary.total,
      delivery_price: summary.delivery_price,
      status: summary.status,
      source: summary.source,
      notes: summary.notes,
      paid: summary.flags["paid"] === true,
      created_at: summary.created_at,
      updated_at: summary.updated_at,
    },
  };
}

export function chargilyBaseUrl(secretKey: string): string {
  return secretKey.trim().startsWith("test_")
    ? "https://pay.chargily.net/test/api/v2"
    : "https://pay.chargily.net/api/v2";
}

export async function testChargilyConnection(
  secrets: Record<string, string>,
  fetchImpl: FetchLike,
): Promise<SendResult> {
  const key = text(secrets["secret_key"]);
  if (!key) return { ok: false, skipped: true, message: "Chargily is not configured" };
  const result = await getJson(fetchImpl, `${chargilyBaseUrl(key)}/checkouts?page=1`, {
    Authorization: `Bearer ${key}`,
  });
  if (result.ok) return { ok: true, message: "Chargily key valid" };
  return { ok: false, message: apiErrorMessage(result, "Chargily request failed") };
}

export async function createChargilyCheckout(
  settings: Record<string, string>,
  secrets: Record<string, string>,
  order: { id: string; number: string; total: number },
  webhookUrl: string,
  fetchImpl: FetchLike,
): Promise<SendResult & { checkoutUrl?: string; checkoutId?: string }> {
  const key = text(secrets["secret_key"]);
  if (!key) return { ok: false, skipped: true, message: "Chargily is not configured" };
  const amount = Math.round(Number(order.total) || 0);
  if (!(amount > 0)) return { ok: false, message: "Order total must be greater than zero" };
  const successUrl = text(settings["success_url"]) || "https://codyou.lovable.app";
  const failureUrl = text(settings["failure_url"]);
  const body: Record<string, unknown> = {
    amount,
    currency: "dzd",
    success_url: successUrl,
    failure_url: failureUrl || successUrl,
    description: `Order #${order.number}`,
    locale: "ar",
    webhook_endpoint: webhookUrl,
  };
  const result = await postJson(fetchImpl, `${chargilyBaseUrl(key)}/checkouts`, body, {
    Authorization: `Bearer ${key}`,
  });
  const checkoutUrl =
    result.ok && typeof result.data?.checkout_url === "string" ? result.data.checkout_url : "";
  if (!checkoutUrl) {
    return { ok: false, message: apiErrorMessage(result, "Chargily checkout creation failed") };
  }
  return {
    ok: true,
    message: "Checkout created",
    checkoutUrl,
    checkoutId: typeof result.data?.id === "string" ? result.data.id : "",
  };
}

export async function loadIntegrationConfig(
  admin: any,
  storeId: string,
  app: AppType,
): Promise<{
  integrationId: string | null;
  status: string;
  settings: Record<string, string>;
  secrets: Record<string, string>;
  rawSettings: Record<string, unknown>;
}> {
  const { data: row } = await admin
    .from("integrations")
    .select("id, status, settings")
    .eq("store_id", storeId)
    .eq("type", app)
    .maybeSingle();
  const rawSettings = asRecord(row?.settings);
  const settings = pickSettings(app, rawSettings);
  let secrets: Record<string, string> = {};
  if (row?.id) {
    const { data: secretRow } = await admin
      .from("integration_secrets")
      .select("webhook_secret")
      .eq("integration_id", row.id)
      .maybeSingle();
    secrets = parseStoredSecrets(secretRow?.webhook_secret);
  }
  return {
    integrationId: typeof row?.id === "string" ? row.id : null,
    status: typeof row?.status === "string" ? row.status : "paused",
    settings,
    secrets,
    rawSettings,
  };
}

export async function saveIntegrationConfig(
  admin: any,
  storeId: string,
  app: AppType,
  incomingSettings: unknown,
  incomingSecrets: unknown,
  options: { active?: boolean } = {},
): Promise<
  { ok: true; settings: Record<string, string>; status: string } | { ok: false; error: string }
> {
  const existing = await loadIntegrationConfig(admin, storeId, app);
  const merged = mergeAppConfig(
    app,
    existing.settings,
    existing.secrets,
    incomingSettings,
    incomingSecrets,
  );
  const validationError = validateAppConfig(app, merged.settings, merged.secrets);
  if (validationError) return { ok: false, error: validationError };

  const status = options.active === false ? "paused" : "active";
  const storedSettings = withSecretFields(merged.settings, merged.secrets);
  if (merged.settings["last_sync_at"])
    storedSettings["last_sync_at"] = merged.settings["last_sync_at"];
  if (merged.settings["last_sync_count"]) {
    storedSettings["last_sync_count"] = merged.settings["last_sync_count"];
  }

  const { data: up, error: upErr } = await admin
    .from("integrations")
    .upsert(
      { store_id: storeId, type: app, status, settings: storedSettings },
      { onConflict: "store_id,type" },
    )
    .select("id")
    .single();
  if (upErr) return { ok: false, error: "Could not save integration" };
  const integrationId = typeof up?.id === "string" ? up.id : existing.integrationId;
  if (!integrationId) return { ok: false, error: "Could not save integration" };

  if (Object.keys(merged.secrets).length > 0) {
    const { error: secErr } = await admin
      .from("integration_secrets")
      .upsert(
        { integration_id: integrationId, webhook_secret: JSON.stringify(merged.secrets) },
        { onConflict: "integration_id" },
      );
    if (secErr) return { ok: false, error: "Could not save credentials" };
  }
  return { ok: true, settings: storedSettings, status };
}

export async function testAppConnection(
  app: AppType,
  settings: Record<string, string>,
  secrets: Record<string, string>,
  body: Record<string, unknown>,
  fetchImpl: FetchLike,
): Promise<SendResult> {
  switch (app) {
    case "telegram":
      return sendTelegramMessage(
        settings,
        secrets,
        "✅ COD YOU test message — Telegram alerts are connected.",
        fetchImpl,
      );
    case "whatsapp": {
      const to = text(body["phone"]) || text(settings["test_phone"]);
      if (!to) return { ok: false, message: "Enter a test phone number first" };
      const sample = testSummary(to);
      return sendWhatsAppMessage(
        settings,
        secrets,
        { to, kind: "confirmation", summary: sample, storeName: "COD YOU" },
        fetchImpl,
      );
    }
    case "meta_pixel":
      return sendMetaPurchase(settings, secrets, testSummary(), fetchImpl, { test: true });
    case "tiktok":
      return sendTikTokPurchase(settings, secrets, testSummary(), fetchImpl, { test: true });
    case "snapchat":
      return sendSnapchatPurchase(settings, secrets, testSummary(), fetchImpl, { test: true });
    case "google_ads":
      return sendGoogleAdsConversion(settings, secrets, testSummary(), fetchImpl, { test: true });
    case "google_analytics":
      return sendGa4Purchase(settings, secrets, testSummary(), [], fetchImpl, { test: true });
    case "google_sheets": {
      const result = await sendSheetsRows(
        settings,
        secrets,
        [
          {
            order_number: `TEST-${Date.now()}`,
            customer_name: "COD YOU test",
            phone: "0550000000",
            wilaya: "Alger",
            commune: "",
            address: "",
            product: "Test row",
            quantity: 1,
            total: 1,
            delivery_price: 0,
            status: "test",
            source: "test",
            created_at: new Date().toISOString(),
            event: "test",
          },
        ],
        fetchImpl,
      );
      return result.ok ? { ok: true, message: "Test row sent to Google Sheets" } : result;
    }
    case "zapier":
      if (!text(settings["outbound_url"])) {
        return { ok: false, message: "Enter an outbound webhook URL first" };
      }
      return sendZapierWebhook(
        settings,
        secrets,
        {
          event: "test",
          store_id: text(body["store_id"]),
          message: "COD YOU webhook test",
          order: null,
        },
        fetchImpl,
      );
    case "chargily":
      return testChargilyConnection(secrets, fetchImpl);
  }
}

export interface EventDispatchInput {
  event: string;
  effectiveStatus: string;
  fromStatus?: string;
  summary: OrderSummary;
  items?: unknown[];
  storeId: string;
  storeName: string;
}

export async function dispatchToApp(
  app: AppType,
  settings: Record<string, string>,
  secrets: Record<string, string>,
  input: EventDispatchInput,
  fetchImpl: FetchLike,
): Promise<SendResult | null> {
  const { event, effectiveStatus, summary, items } = input;
  switch (app) {
    case "telegram":
      if (
        event === "order.created" ||
        event === "order.returned" ||
        (event === "order.status_changed" && effectiveStatus === "delivered")
      ) {
        return sendTelegramMessage(
          settings,
          secrets,
          telegramOrderMessage(event, summary, effectiveStatus),
          fetchImpl,
        );
      }
      return null;
    case "whatsapp": {
      if (event === "order.created") {
        return sendWhatsAppMessage(
          settings,
          secrets,
          { to: summary.phone, kind: "confirmation", summary, storeName: input.storeName },
          fetchImpl,
        );
      }
      if (
        event === "order.status_changed" &&
        (effectiveStatus === "shipped" || effectiveStatus === "delivered")
      ) {
        return sendWhatsAppMessage(
          settings,
          secrets,
          {
            to: summary.phone,
            kind: effectiveStatus === "shipped" ? "shipped" : "delivered",
            summary,
            storeName: input.storeName,
          },
          fetchImpl,
        );
      }
      return null;
    }
    case "zapier":
      if (
        event === "order.created" ||
        event === "order.updated" ||
        event === "order.status_changed" ||
        event === "order.returned"
      ) {
        return sendZapierWebhook(
          settings,
          secrets,
          zapierOrderPayload(event, summary, {
            storeId: input.storeId,
            storeName: input.storeName,
            fromStatus: input.fromStatus,
            toStatus: effectiveStatus,
          }),
          fetchImpl,
        );
      }
      return null;
    case "google_sheets":
      if (
        event === "order.created" ||
        event === "order.status_changed" ||
        event === "order.returned"
      ) {
        return sendSheetsRows(
          settings,
          secrets,
          [sheetRowFromSummary({ ...summary, status: effectiveStatus }, event)],
          fetchImpl,
        );
      }
      return null;
    case "meta_pixel":
      if (event === "order.status_changed" && effectiveStatus === "delivered") {
        return sendMetaPurchase(settings, secrets, summary, fetchImpl);
      }
      return null;
    case "tiktok":
      if (event === "order.status_changed" && effectiveStatus === "delivered") {
        return sendTikTokPurchase(settings, secrets, summary, fetchImpl);
      }
      return null;
    case "snapchat":
      if (event === "order.status_changed" && effectiveStatus === "delivered") {
        return sendSnapchatPurchase(settings, secrets, summary, fetchImpl);
      }
      return null;
    case "google_ads":
      if (event === "order.status_changed" && effectiveStatus === "delivered") {
        return sendGoogleAdsConversion(settings, secrets, summary, fetchImpl);
      }
      return null;
    case "google_analytics":
      if (event === "order.status_changed" && effectiveStatus === "delivered") {
        return sendGa4Purchase(
          settings,
          secrets,
          summary,
          Array.isArray(items) ? items : [],
          fetchImpl,
        );
      }
      return null;
    case "chargily":
      return null;
  }
}

export async function dispatchOrderEvent(
  admin: any,
  storeId: string,
  params: { event: string; orderId: string; fromStatus?: string; toStatus?: string },
  fetchImpl: FetchLike = fetch,
): Promise<{
  ok: boolean;
  results: Array<{ app: string; ok: boolean; skipped?: boolean; message?: string }>;
}> {
  const { data: integrationRows } = await admin
    .from("integrations")
    .select("id, type, settings")
    .eq("store_id", storeId)
    .eq("status", "active");
  const rows = (Array.isArray(integrationRows) ? integrationRows : []).filter((row) =>
    isAppType(row?.type),
  );
  if (rows.length === 0) return { ok: true, results: [] };

  const { data: order } = await admin
    .from("orders")
    .select("*")
    .eq("id", params.orderId)
    .eq("store_id", storeId)
    .maybeSingle();
  if (!order) return { ok: false, results: [] };

  const { data: itemRows } = await admin
    .from("order_items")
    .select("name, quantity, price")
    .eq("order_id", params.orderId)
    .eq("store_id", storeId);
  const summary = buildOrderSummary(order, Array.isArray(itemRows) ? itemRows : []);
  const { data: store } = await admin.from("stores").select("name").eq("id", storeId).maybeSingle();
  const storeName = text(store?.name);
  const effectiveStatus =
    params.event === "order.status_changed"
      ? text(params.toStatus) || summary.status
      : summary.status;

  const results: Array<{ app: string; ok: boolean; skipped?: boolean; message?: string }> = [];
  for (const row of rows) {
    const app = row?.type;
    if (!isAppType(app)) continue;
    try {
      const settings = pickSettings(app, row.settings);
      const { data: secretRow } = await admin
        .from("integration_secrets")
        .select("webhook_secret")
        .eq("integration_id", row.id)
        .maybeSingle();
      const secrets = parseStoredSecrets(secretRow?.webhook_secret);
      const result = await dispatchToApp(
        app,
        settings,
        secrets,
        {
          event: params.event,
          effectiveStatus,
          ...(params.fromStatus ? { fromStatus: params.fromStatus } : {}),
          summary,
          items: Array.isArray(itemRows) ? itemRows : [],
          storeId,
          storeName,
        },
        fetchImpl,
      );
      if (result) results.push({ app, ...result });
    } catch {
      results.push({ app, ok: false, message: "Dispatch failed" });
    }
  }
  return { ok: true, results };
}

function hasConversionMarker(order: unknown, app: AppType): boolean {
  const payload = asRecord(asRecord(order)["payload"]);
  const integrations = asRecord(payload["_integrations"]);
  const marker = asRecord(integrations[app]);
  return !!text(marker["sent_at"]);
}

export async function markConversionSent(
  admin: any,
  app: AppType,
  order: { id: string; store_id: string; payload?: unknown },
  eventId: string,
): Promise<void> {
  const payload = asRecord(order.payload);
  const integrations = asRecord(payload["_integrations"]);
  const nextPayload = {
    ...payload,
    _integrations: {
      ...integrations,
      [app]: { sent_at: new Date().toISOString(), event_id: eventId },
    },
  };
  await admin
    .from("orders")
    .update({ payload: nextPayload })
    .eq("id", order.id)
    .eq("store_id", order.store_id);
}

export async function syncApp(
  admin: any,
  storeId: string,
  app: AppType,
  settings: Record<string, string>,
  secrets: Record<string, string>,
  fetchImpl: FetchLike,
): Promise<{ ok: boolean; message: string; count?: number; failed?: number }> {
  if (app === "google_sheets") {
    const { data: orderRows } = await admin
      .from("orders")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false })
      .limit(200);
    const orders = Array.isArray(orderRows) ? orderRows : [];
    if (orders.length === 0) return { ok: true, message: "No orders to sync yet", count: 0 };
    const rows: SheetRow[] = [];
    for (const order of orders) {
      const { data: items } = await admin
        .from("order_items")
        .select("name, quantity, price")
        .eq("order_id", order.id)
        .eq("store_id", storeId);
      rows.push(
        sheetRowFromSummary(buildOrderSummary(order, Array.isArray(items) ? items : []), "sync"),
      );
    }
    const result = await sendSheetsRows(settings, secrets, rows, fetchImpl);
    if (!result.ok) return { ok: false, message: result.message ?? "Google Sheets sync failed" };
    const raw = await loadIntegrationConfig(admin, storeId, "google_sheets");
    const nextSettings = {
      ...raw.rawSettings,
      ...raw.settings,
      last_sync_at: new Date().toISOString(),
      last_sync_count: String(rows.length),
    };
    await admin
      .from("integrations")
      .update({ settings: nextSettings })
      .eq("store_id", storeId)
      .eq("type", "google_sheets");
    return {
      ok: true,
      message: `Synced ${rows.length} order(s) to Google Sheets`,
      count: rows.length,
    };
  }

  const conversionApps: AppType[] = [
    "meta_pixel",
    "tiktok",
    "snapchat",
    "google_ads",
    "google_analytics",
  ];
  if (!conversionApps.includes(app)) {
    return { ok: false, message: "Sync is not supported for this app" };
  }
  const { data: orderRows } = await admin
    .from("orders")
    .select("*")
    .eq("store_id", storeId)
    .eq("status", "delivered")
    .order("created_at", { ascending: false })
    .limit(100);
  const orders = (Array.isArray(orderRows) ? orderRows : []).filter(
    (order) => !hasConversionMarker(order, app),
  );
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  let lastError = "";
  for (const order of orders) {
    const { data: items } = await admin
      .from("order_items")
      .select("name, quantity, price")
      .eq("order_id", order.id)
      .eq("store_id", storeId);
    const summary = buildOrderSummary(order, Array.isArray(items) ? items : []);
    let result: SendResult;
    if (app === "meta_pixel")
      result = await sendMetaPurchase(settings, secrets, summary, fetchImpl);
    else if (app === "tiktok")
      result = await sendTikTokPurchase(settings, secrets, summary, fetchImpl);
    else if (app === "snapchat")
      result = await sendSnapchatPurchase(settings, secrets, summary, fetchImpl);
    else if (app === "google_analytics")
      result = await sendGa4Purchase(
        settings,
        secrets,
        summary,
        Array.isArray(items) ? items : [],
        fetchImpl,
      );
    else result = await sendGoogleAdsConversion(settings, secrets, summary, fetchImpl);
    if (result.ok) {
      sent += 1;
      await markConversionSent(admin, app, order, `order-${order.id}`);
    } else if (result.skipped) {
      skipped += 1;
    } else {
      failed += 1;
      if (!lastError && result.message) lastError = result.message;
    }
  }
  const message = `Sent ${sent} · skipped ${skipped} · failed ${failed}${lastError ? ` (${lastError})` : ""}`;
  return { ok: failed === 0, message, count: sent, failed };
}
