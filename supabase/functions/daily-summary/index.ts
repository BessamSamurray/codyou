import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk } from "../_shared/helpers.ts";
import {
  authenticateStore,
  handleCarrierRequest,
  readJsonObject,
} from "../_shared/carriers/server.ts";
import {
  buildDailySummaryText,
  buildWhatsAppMessagePayload,
  dailySummaryMetrics,
  localDayKey,
  normalizeWaPhone,
  shouldSendSummary,
  summaryLang,
  SUMMARY_MESSAGES,
} from "../_shared/daily-summary.ts";
import { isAutosyncRequest } from "../_shared/airtable.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WHATSAPP_TOKEN = Deno.env.get("WHATSAPP_TOKEN") ?? "";
const WHATSAPP_PHONE_ID = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") ?? "";
const GRAPH_VERSION = Deno.env.get("WHATSAPP_GRAPH_VERSION") || "v22.0";
const WHATSAPP_TEMPLATE_NAME = (Deno.env.get("WHATSAPP_TEMPLATE_NAME") ?? "").trim();
const WHATSAPP_TEMPLATE_LANG = (Deno.env.get("WHATSAPP_TEMPLATE_LANG") ?? "").trim();
const TIMEZONE = "Africa/Algiers";
const TYPE = "daily-summary";

interface SummarySettings {
  time?: unknown;
  phone?: unknown;
  lang?: unknown;
  lastSentDate?: unknown;
  lastResult?: unknown;
}

function isValidTime(value: unknown): value is string {
  return typeof value === "string" && /^\d{2}:\d{2}$/.test(value);
}

function isConfigured(): boolean {
  return Boolean(WHATSAPP_TOKEN && WHATSAPP_PHONE_ID);
}

/** Sends one message through the Meta WhatsApp Cloud API (template when configured). */
async function sendWhatsApp(to: string, body: string, lang: "ar" | "fr" | "en"): Promise<void> {
  if (!isConfigured()) throw new Error(SUMMARY_MESSAGES[lang].notConfigured);
  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${WHATSAPP_PHONE_ID}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        buildWhatsAppMessagePayload({
          to,
          body,
          lang,
          templateName: WHATSAPP_TEMPLATE_NAME,
          templateLang: WHATSAPP_TEMPLATE_LANG,
        }),
      ),
    },
  );
  if (!res.ok) {
    // Log Meta's error code/message server-side; merchants only see the localized text.
    const detail = await res.json().catch(() => null);
    console.error("whatsapp send failed", res.status, JSON.stringify(detail ?? {}));
    throw new Error(SUMMARY_MESSAGES[lang].sendFailed);
  }
}

async function saveSettings(
  admin: any,
  storeId: string,
  settings: Record<string, unknown>,
  status: "active" | "paused",
): Promise<void> {
  const { error } = await admin
    .from("integrations")
    .upsert({ store_id: storeId, type: TYPE, status, settings }, { onConflict: "store_id,type" });
  if (error) throw new Error(SUMMARY_MESSAGES.en.generic);
}

async function loadRow(
  admin: any,
  storeId: string,
): Promise<{ settings: SummarySettings; status: string } | null> {
  const { data, error } = await admin
    .from("integrations")
    .select("settings, status")
    .eq("store_id", storeId)
    .eq("type", TYPE)
    .maybeSingle();
  if (error) throw new Error(SUMMARY_MESSAGES.en.generic);
  if (!data) return null;
  return {
    settings: (data.settings ?? {}) as SummarySettings,
    status: String(data.status ?? "paused"),
  };
}

/** Builds the store's summary for today and sends it. Shared by cron + test. */
async function buildAndSend(
  admin: any,
  storeId: string,
  settings: SummarySettings,
  now: Date,
  langOverride?: string,
): Promise<string> {
  const lang = summaryLang(langOverride ?? settings.lang);
  const messages = SUMMARY_MESSAGES[lang];

  const phone = normalizeWaPhone(settings.phone);
  const { data: store } = await admin
    .from("stores")
    .select("phone, name")
    .eq("id", storeId)
    .maybeSingle();
  const to = phone ?? normalizeWaPhone(store?.phone);
  if (!to) throw new Error(messages.noPhone);

  const today = localDayKey(now, TIMEZONE);
  const { data: statsRows, error: statsError } = await admin.rpc("get_dashboard_stats", {
    _store_id: storeId,
    _from: today,
    _to: today,
  });
  if (statsError) throw new Error(messages.generic);
  const stats = Array.isArray(statsRows) ? statsRows[0] : statsRows;

  const text = buildDailySummaryText({
    storeName: String(store?.name ?? ""),
    date: now,
    lang,
    metrics: dailySummaryMetrics(stats),
  });
  await sendWhatsApp(to, text, lang);
  return text;
}

Deno.serve((req) =>
  handleCarrierRequest(req, "POST", async (req, cors) => {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const body = await readJsonObject(req);

    // ---- Cron mode: pg_cron posts { all: true } with the service role key.
    if (isAutosyncRequest(req.headers.get("authorization"), SERVICE_ROLE, body)) {
      const { data: rows, error } = await admin
        .from("integrations")
        .select("store_id, settings")
        .eq("type", TYPE)
        .eq("status", "active");
      if (error) return jsonOk({ error: "generic" }, 500, cors);

      const now = new Date();
      let sent = 0;
      let failed = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (const row of rows ?? []) {
        const storeId = String(row.store_id);
        const settings = (row.settings ?? {}) as SummarySettings;
        const lang = summaryLang(settings.lang);
        const messages = SUMMARY_MESSAGES[lang];
        const time = isValidTime(settings.time) ? settings.time : "20:00";
        const lastSent = typeof settings.lastSentDate === "string" ? settings.lastSentDate : null;

        if (!shouldSendSummary(now, time, lastSent, TIMEZONE)) {
          skipped += 1;
          continue;
        }
        try {
          await buildAndSend(admin, storeId, settings, now);
          await saveSettings(
            admin,
            storeId,
            {
              ...settings,
              lastSentDate: localDayKey(now, TIMEZONE),
              lastResult: { at: now.toISOString(), ok: true },
            },
            "active",
          );
          sent += 1;
        } catch (e) {
          failed += 1;
          const message = e instanceof Error ? e.message : messages.generic;
          if (errors.length < 10) errors.push(`${storeId}: ${message}`);
          try {
            await saveSettings(
              admin,
              storeId,
              { ...settings, lastResult: { at: now.toISOString(), ok: false, message } },
              "active",
            );
          } catch {
            // Best effort: never let bookkeeping hide the send failure.
          }
        }
      }
      return jsonOk(
        { all: true, stores: rows?.length ?? 0, sent, failed, skipped, errors },
        200,
        cors,
      );
    }

    // ---- Store mode: the merchant's JWT, single store.
    const auth = await authenticateStore(
      req,
      admin,
      body["store_id"] ?? req.headers.get("x-carrier-store-id"),
    );
    const storeId = auth.storeId;
    const action = String(body["action"] ?? "status");
    const now = new Date();

    if (action === "status") {
      const row = await loadRow(admin, storeId);
      return jsonOk(
        {
          configured: isConfigured(),
          template: Boolean(WHATSAPP_TEMPLATE_NAME),
          enabled: row?.status === "active",
          settings: row?.settings ?? {},
        },
        200,
        cors,
      );
    }

    if (action === "save_settings") {
      const raw = (body["settings"] ?? {}) as SummarySettings;
      const lang = summaryLang(raw.lang);
      const messages = SUMMARY_MESSAGES[lang];
      if (!isValidTime(raw.time)) return jsonOk({ error: messages.invalidSettings }, 400, cors);
      if (raw.phone !== undefined && raw.phone !== "" && !normalizeWaPhone(raw.phone)) {
        return jsonOk({ error: messages.invalidSettings }, 400, cors);
      }
      const status = body["status"] === "paused" ? "paused" : "active";
      const existing = (await loadRow(admin, storeId))?.settings ?? {};
      await saveSettings(
        admin,
        storeId,
        {
          ...existing,
          time: raw.time,
          phone: typeof raw.phone === "string" ? raw.phone : (existing.phone ?? ""),
          lang,
        },
        status,
      );
      return jsonOk({ ok: true }, 200, cors);
    }

    if (action === "send_test") {
      const raw = (body["settings"] ?? null) as SummarySettings | null;
      const lang = summaryLang(raw?.lang ?? body["lang"]);
      const messages = SUMMARY_MESSAGES[lang];
      if (raw?.phone && !normalizeWaPhone(raw.phone)) {
        return jsonOk({ error: messages.invalidSettings }, 400, cors);
      }
      try {
        const row = await loadRow(admin, storeId);
        const stored = row?.settings ?? {};
        const settings: SummarySettings = raw
          ? { ...stored, phone: raw.phone ?? stored.phone, lang: raw.lang ?? stored.lang }
          : stored;
        const text = await buildAndSend(admin, storeId, settings, now, lang);
        // Only record the result when the merchant already has a row — a test
        // must never create an active schedule on its own.
        if (row) {
          const { error: updErr } = await admin.from("integrations").upsert(
            {
              store_id: storeId,
              type: TYPE,
              status: row.status === "active" ? "active" : "paused",
              settings: { ...settings, lastResult: { at: now.toISOString(), ok: true } },
            },
            { onConflict: "store_id,type" },
          );
          if (updErr) console.error("daily-summary lastResult update failed", updErr.message);
        }
        return jsonOk({ ok: true, preview: text }, 200, cors);
      } catch (e) {
        const message = e instanceof Error ? e.message : messages.generic;
        return jsonOk({ error: message }, 400, cors);
      }
    }

    return jsonOk({ error: "invalidInput" }, 400, cors);
  }),
);
