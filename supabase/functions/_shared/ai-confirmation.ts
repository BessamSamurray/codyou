// AI confirmation agent: reads a customer's reply (WhatsApp text or an IVR
// speech transcript), decides the intent and applies it to the order.
//
// The classifier asks the Lovable AI gateway when a key is configured, and
// always falls back to deterministic Arabic/Darija/French/English keyword rules
// so the feature keeps working without the gateway.

import { aiChat, aiChatJson, isAiConfigured, type EnvLike } from "./ai.ts";

export const CONFIRMATION_INTENTS = [
  "confirm",
  "cancel",
  "reschedule",
  "wrong_number",
  "unclear",
] as const;

export type ConfirmationIntent = (typeof CONFIRMATION_INTENTS)[number];

export interface IntentClassification {
  intent: ConfirmationIntent;
  confidence: number;
  source: "ai" | "rules";
  summary?: string | null;
}

interface IntentMeta {
  status: "confirmed" | "canceled" | null;
  reviewNeeded: boolean;
  eventType: string;
  note: string;
}

const INTENT_META: Record<ConfirmationIntent, IntentMeta> = {
  confirm: {
    status: "confirmed",
    reviewNeeded: false,
    eventType: "ai_confirmation_confirmed",
    note: "أكّد العميل الطلب",
  },
  cancel: {
    status: "canceled",
    reviewNeeded: true,
    eventType: "ai_confirmation_canceled",
    note: "رفض أو ألغى العميل الطلب",
  },
  reschedule: {
    status: null,
    reviewNeeded: true,
    eventType: "ai_confirmation_reschedule",
    note: "طلب العميل التأجيل",
  },
  wrong_number: {
    status: null,
    reviewNeeded: true,
    eventType: "ai_confirmation_wrong_number",
    note: "الرقم غير صحيح / ليس العميل",
  },
  unclear: {
    status: null,
    reviewNeeded: true,
    eventType: "ai_confirmation_unclear",
    note: "رد غير واضح، يحتاج مراجعة",
  },
};

const WRONG_NUMBER_WORDS = [
  "wrong number",
  "mauvais numero",
  "رقم غلط",
  "الرقم غلط",
  "ماشي انت",
  "مانيش انا",
  "غلط الرقم",
  "رقم اخر",
];
const CANCEL_WORDS = [
  "non",
  "no",
  "cancel",
  "annule",
  "annuler",
  "refuse",
  "لا",
  "ماشي",
  "الغاء",
  "الغي",
  "مرفوض",
  "مانبيش",
  "ما نبيش",
  "ما نحتاجش",
  "مانحتاجش",
];
const RESCHEDULE_WORDS = [
  "later",
  "plus tard",
  "demain",
  "غدا",
  "غدوة",
  "بعد",
  "تاجيل",
  "ناجل",
  "معنديش الوقت",
  "بعد شوية",
];
const CONFIRM_WORDS = [
  "oui",
  "yes",
  "ok",
  "okay",
  "confirm",
  "confirme",
  "confirmer",
  "d accord",
  "نعم",
  "اي",
  "اه",
  "اك",
  "مؤكد",
  "موافق",
  "صحيح",
  "اكد",
  "نقبل",
  "وافقت",
];

const RULES: Array<{ intent: ConfirmationIntent; words: string[] }> = [
  { intent: "wrong_number", words: WRONG_NUMBER_WORDS },
  { intent: "cancel", words: CANCEL_WORDS },
  { intent: "reschedule", words: RESCHEDULE_WORDS },
  { intent: "confirm", words: CONFIRM_WORDS },
];

function normalizeText(value: string): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Deterministic keyword classifier. Returns `unclear` when nothing matches. */
export function classifyReplyRules(reply: string): ConfirmationIntent {
  const normalized = normalizeText(reply);
  if (!normalized) return "unclear";
  const tokens = normalized.split(" ");
  if (tokens.length === 1) {
    if (normalized === "1") return "confirm";
    if (normalized === "2") return "cancel";
  }
  for (const rule of RULES) {
    for (const word of rule.words) {
      const hit = word.includes(" ") ? normalized.includes(word) : tokens.includes(word);
      if (hit) return rule.intent;
    }
  }
  return "unclear";
}

const AI_ALIASES: Record<string, ConfirmationIntent> = {
  confirm: "confirm",
  confirmed: "confirm",
  confirmation: "confirm",
  accept: "confirm",
  yes: "confirm",
  cancel: "cancel",
  canceled: "cancel",
  cancelled: "cancel",
  reject: "cancel",
  refuse: "cancel",
  refused: "cancel",
  reschedule: "reschedule",
  later: "reschedule",
  postpone: "reschedule",
  wrong_number: "wrong_number",
  wrongnumber: "wrong_number",
  unclear: "unclear",
  unknown: "unclear",
  other: "unclear",
};

export function normalizeIntent(value: unknown): ConfirmationIntent | null {
  if (typeof value !== "string") return null;
  const key = value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (AI_ALIASES[key]) return AI_ALIASES[key];
  return (CONFIRMATION_INTENTS as readonly string[]).includes(key)
    ? (key as ConfirmationIntent)
    : null;
}

const CLASSIFY_SYSTEM = `أنت مساعد لتأكيد طلبات الدفع عند الاستلام (COD) في الجزائر.
اقرأ رد العميل (بالعربية، الدارجة، الفرنسية أو الإنجليزية) وصنّفه إلى نية واحدة فقط:
- confirm: العميل يوافق على استلام الطلب
- cancel: العميل يرفض أو يلغي الطلب
- reschedule: يطلب التأجيل أو تغيير وقت الاتصال
- wrong_number: ليس الشخص المطلوب أو الرقم خطأ
- unclear: لا يمكن تحديد النية
أعد فقط كائن JSON بالشكل: {"intent":"confirm","confidence":0.0,"summary":"..."}`;

function buildClassifyUser(reply: string): string {
  return `رد العميل: "${reply.slice(0, 500)}"`;
}

export interface ClassifyOptions {
  env?: EnvLike;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  useAi?: boolean;
}

/**
 * Classifies a customer reply into a confirmation intent. Uses the AI gateway
 * when configured, otherwise the deterministic rules.
 */
export async function classifyReply(
  reply: string,
  options: ClassifyOptions = {},
): Promise<IntentClassification> {
  const text = (reply ?? "").trim();
  const rulesIntent = classifyReplyRules(text);
  const useAi = options.useAi ?? isAiConfigured(options.env);
  if (!text || !useAi) {
    return { intent: rulesIntent, confidence: rulesIntent === "unclear" ? 0 : 1, source: "rules" };
  }

  const parsed = await aiChatJson({
    system: CLASSIFY_SYSTEM,
    user: buildClassifyUser(text),
    env: options.env,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs,
  });
  const intent = normalizeIntent(parsed?.["intent"]);
  if (!intent) {
    return { intent: rulesIntent, confidence: 0, source: "rules" };
  }
  const rawConfidence = Number(parsed?.["confidence"]);
  const rawSummary = parsed?.["summary"];
  const confidence = Number.isFinite(rawConfidence) ? Math.min(1, Math.max(0, rawConfidence)) : 0.5;
  return {
    intent,
    confidence,
    source: "ai",
    summary: typeof rawSummary === "string" ? rawSummary : null,
  };
}

export function intentToUpdate(intent: ConfirmationIntent): IntentMeta {
  return INTENT_META[intent];
}

export interface ApplyConfirmationResult {
  changed: boolean;
  reason?: string;
  status?: string;
  reviewNeeded: boolean;
  eventType: string;
}

/**
 * Applies a classified intent to an order: moves a `new` order to
 * confirmed/canceled, records the AI flags and logs an `order_events` row.
 * Other intents keep the status but flag the order for review.
 */
export async function applyConfirmationIntent(
  admin: any,
  input: {
    storeId: string;
    orderId: string;
    intent: ConfirmationIntent;
    reply?: string | null;
    source?: string | null;
    userId?: string | null;
    now?: string;
  },
): Promise<ApplyConfirmationResult> {
  const meta = INTENT_META[input.intent];
  const { data: order, error } = await admin
    .from("orders")
    .select("id, status, payload")
    .eq("id", input.orderId)
    .eq("store_id", input.storeId)
    .maybeSingle();
  if (error)
    return {
      changed: false,
      reason: "load_failed",
      reviewNeeded: meta.reviewNeeded,
      eventType: meta.eventType,
    };
  if (!order)
    return {
      changed: false,
      reason: "order_not_found",
      reviewNeeded: meta.reviewNeeded,
      eventType: meta.eventType,
    };

  const payload = (order.payload ?? {}) as Record<string, unknown>;
  const flags = (payload["flags"] ?? {}) as Record<string, unknown>;
  const now = input.now ?? new Date().toISOString();
  const nextFlags: Record<string, unknown> = {
    ...flags,
    last_ai_intent: input.intent,
    last_ai_source: input.source ?? "rules",
    last_ai_reply:
      typeof input.reply === "string"
        ? input.reply.slice(0, 500)
        : (flags["last_ai_reply"] ?? null),
    last_ai_at: now,
    review_needed: meta.reviewNeeded ? true : (flags["review_needed"] ?? false),
  };

  let status = order.status as string;
  if (meta.status === "confirmed" && status === "new") status = "confirmed";
  else if (meta.status === "canceled" && status === "new") status = "canceled";

  const { error: updateError } = await admin
    .from("orders")
    .update({ status, payload: { ...payload, flags: nextFlags } })
    .eq("id", input.orderId)
    .eq("store_id", input.storeId);
  if (updateError)
    return {
      changed: false,
      reason: "update_failed",
      reviewNeeded: meta.reviewNeeded,
      eventType: meta.eventType,
    };

  const { error: eventError } = await admin.from("order_events").insert({
    order_id: input.orderId,
    store_id: input.storeId,
    type: meta.eventType,
    note: input.reply ? `${meta.note}: ${input.reply.slice(0, 200)}` : meta.note,
    to_status: status !== order.status ? status : null,
    user_id: input.userId ?? null,
  });
  if (eventError) console.error("Failed to log AI confirmation event:", eventError.message);

  return {
    changed: true,
    status,
    reviewNeeded: meta.reviewNeeded,
    eventType: meta.eventType,
  };
}

export interface ConfirmationDraftInput {
  customerName?: string | null;
  orderNumber?: string | null;
  product?: string | null;
  total?: number | string | null;
  storeName?: string | null;
}

/** Deterministic Arabic confirmation message used when the gateway is absent. */
export function confirmationTemplate(input: ConfirmationDraftInput): string {
  const name = (input.customerName ?? "").trim() || "عميلنا";
  const number = (input.orderNumber ?? "").trim();
  const product = (input.product ?? "").trim();
  const hasTotal = input.total !== null && input.total !== undefined && input.total !== "";
  const store = (input.storeName ?? "").trim();
  const orderPart = `طلبكم${number ? ` رقم ${number}` : ""}${product ? ` (${product})` : ""}${
    hasTotal ? ` بمبلغ ${input.total} دج` : ""
  }`;
  const parts = [`مرحباً ${name}،`, `${orderPart}.`, 'للتفعيل أرسلوا "1" للتأكيد أو "2" للإلغاء.'];
  if (store) parts.push(`— ${store}`);
  return parts.join(" ");
}

const DRAFT_SYSTEM = `اكتب رسالة واتساب قصيرة بالدارجة الجزائرية/العربية لتأكيد طلب دفع عند الاستلام.
اطلب من العميل الرد بـ "1" للتأكيد أو "2" للإلغاء. اجعلها في جملتين كحد أقصى، بدون إيموجي مبالغ فيه.`;

function buildDraftUser(input: ConfirmationDraftInput): string {
  return [
    `العميل: ${(input.customerName ?? "").trim() || "غير معروف"}`,
    `رقم الطلب: ${(input.orderNumber ?? "").trim() || "غير معروف"}`,
    `المنتج: ${(input.product ?? "").trim() || "غير معروف"}`,
    `المبلغ: ${input.total ?? ""} دج`,
    `المتجر: ${(input.storeName ?? "").trim() || "المتجر"}`,
    "اكتب نص الرسالة فقط.",
  ].join("\n");
}

export interface DraftOptions {
  env?: EnvLike;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  useAi?: boolean;
}

/** Drafts the outbound confirmation message (AI when configured, else template). */
export async function draftConfirmationMessage(
  input: ConfirmationDraftInput,
  options: DraftOptions = {},
): Promise<{ message: string; source: "ai" | "template" }> {
  const fallback = confirmationTemplate(input);
  const useAi = options.useAi ?? isAiConfigured(options.env);
  if (!useAi) return { message: fallback, source: "template" };
  const result = await aiChat({
    system: DRAFT_SYSTEM,
    user: buildDraftUser(input),
    env: options.env,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs,
    temperature: 0.4,
    maxTokens: 220,
  });
  if (result.ok && result.content) return { message: result.content, source: "ai" };
  return { message: fallback, source: "template" };
}
