import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk, jsonError, corsHeaders } from "../_shared/helpers.ts";

type SmsProvider = "test" | "twilio" | "generic";

function readSmsConfig(): { provider: SmsProvider; from?: string; url?: string; key?: string } {
  const provider = (Deno.env.get("SMS_PROVIDER") ?? "test") as SmsProvider;
  return {
    provider,
    from: Deno.env.get("SMS_FROM") ?? undefined,
    url: Deno.env.get("SMS_GATEWAY_URL") ?? undefined,
    key: Deno.env.get("SMS_API_KEY") ?? undefined,
  };
}

function resolveStoreId(admin: any, userId: string): Promise<string | null> {
  return (async () => {
    const { data: ownedStore } = await admin
      .from("stores")
      .select("id")
      .eq("owner_id", userId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (ownedStore) return ownedStore.id;
    const { data: membership } = await admin
      .from("user_roles")
      .select("store_id")
      .eq("user_id", userId)
      .in("role", ["owner", "manager"])
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    return membership?.store_id ?? null;
  })();
}

async function sendSmsMessage(
  config: { provider: SmsProvider; from?: string; url?: string; key?: string },
  to: string,
  message: string,
): Promise<{
  ok: boolean;
  provider: string;
  error?: string;
  providerMessageId?: string;
  initialStatus?: string;
}> {
  if (config.provider === "test") {
    // Simulation mode: works without real credentials so the feature is
    // end-to-end testable in development. Flip SMS_PROVIDER to "twilio" or
    // "generic" (with SMS_GATEWAY_URL/SMS_API_KEY) to send real SMS.
    return { ok: true, provider: "test", initialStatus: "delivered" };
  }

  if (config.provider === "twilio") {
    const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
    const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
    const from = config.from ?? Deno.env.get("TWILIO_FROM");
    if (!accountSid || !authToken || !from) {
      return { ok: false, provider: "twilio", error: "Twilio is not fully configured" };
    }
    const callbackUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/sms-webhook?provider=twilio`;
    try {
      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${btoa(`${accountSid}:${authToken}`)}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            From: from,
            To: to,
            Body: message,
            StatusCallback: callbackUrl,
            StatusCallbackMethod: "POST",
          }).toString(),
        },
      );
      if (resp.ok) {
        const data = await resp.json().catch(() => ({}));
        return {
          ok: true,
          provider: "twilio",
          providerMessageId: data?.sid,
          initialStatus: "queued",
        };
      }
      const text = await resp.text();
      return { ok: false, provider: "twilio", error: `Twilio ${resp.status}: ${text}` };
    } catch (err) {
      return {
        ok: false,
        provider: "twilio",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  if (config.provider === "generic") {
    if (!config.url || !config.key) {
      return {
        ok: false,
        provider: "generic",
        error: "Generic SMS gateway is not fully configured",
      };
    }
    const callbackUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/sms-webhook?provider=generic`;
    try {
      const resp = await fetch(config.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.key}`,
        },
        body: JSON.stringify({
          to,
          from: config.from,
          body: message,
          callback_url: callbackUrl,
        }),
      });
      if (resp.ok) {
        const data = await resp.json().catch(() => ({}));
        return {
          ok: true,
          provider: "generic",
          providerMessageId: data?.id ?? data?.message_id ?? data?.sid,
          initialStatus: "sent",
        };
      }
      const text = await resp.text();
      return { ok: false, provider: "generic", error: `Gateway ${resp.status}: ${text}` };
    } catch (err) {
      return {
        ok: false,
        provider: "generic",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return { ok: false, provider: config.provider, error: "Unknown SMS provider" };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? undefined;
  const cors = corsHeaders(origin, { permissive: true });
  const respond = (res: Response) => {
    for (const [key, value] of Object.entries(cors)) res.headers.set(key, value);
    return res;
  };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return respond(jsonError("Method not allowed", 405));

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceRoleKey);

  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return respond(jsonError("Missing authorization", 401));
  const { data: userData, error: userError } = await admin.auth.getUser(authHeader.slice(7));
  if (userError || !userData.user) return respond(jsonError("Invalid token", 401));
  const userId = userData.user.id;

  const storeId = await resolveStoreId(admin, userId);
  if (!storeId) return respond(jsonError("Store not found", 404));

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return respond(jsonError("Invalid JSON body", 400));
  }
  const input = (body ?? {}) as Record<string, unknown>;
  const orderId =
    typeof input.order_id === "string" && input.order_id.trim() ? input.order_id.trim() : null;
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";
  const statusKind = typeof input.status_kind === "string" ? input.status_kind : "manual";
  if (!phone || !message) return respond(jsonError("phone and message are required", 400));

  const config = readSmsConfig();
  const result = await sendSmsMessage(config, phone, message);

  const { error: logError } = await admin.from("sms_notifications").insert({
    store_id: storeId,
    order_id: orderId ?? null,
    phone,
    status: result.initialStatus ?? (result.ok ? "sent" : "failed"),
    provider: result.provider,
    message,
    error: result.error ?? null,
    provider_message_id: result.providerMessageId ?? null,
    delivered_at: result.initialStatus === "delivered" ? new Date().toISOString() : null,
  });
  if (logError) console.error("Failed to log SMS notification:", logError.message);

  if (!result.ok) {
    return respond(jsonError(result.error ?? "Failed to send SMS", 502));
  }

  return respond(
    jsonOk(
      { success: true, provider: result.provider, providerMessageId: result.providerMessageId },
      200,
    ),
  );
});
