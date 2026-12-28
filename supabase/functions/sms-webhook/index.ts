import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk, jsonError, corsHeaders } from "../_shared/helpers.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function mapTwilioStatus(status: string | null): string {
  switch ((status ?? "").toLowerCase()) {
    case "queued":
    case "accepted":
      return "queued";
    case "sending":
    case "sent":
      return "sent";
    case "delivered":
      return "delivered";
    case "failed":
    case "undelivered":
      return "failed";
    default:
      return status ?? "unknown";
  }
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

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const provider = new URL(req.url).searchParams.get("provider") ?? "twilio";

  if (provider === "twilio") {
    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      return respond(jsonError("Invalid form data", 400));
    }
    const messageSid = formData.get("MessageSid")?.toString() ?? null;
    const status = formData.get("MessageStatus")?.toString() ?? null;
    const errorCode = formData.get("ErrorCode")?.toString() ?? null;
    const errorMessage = formData.get("ErrorMessage")?.toString() ?? null;
    if (!messageSid) return respond(jsonError("Missing MessageSid", 400));

    const mapped = mapTwilioStatus(status);
    const update: Record<string, unknown> = { status: mapped };
    if (mapped === "delivered") update.delivered_at = new Date().toISOString();
    if (errorCode || errorMessage)
      update.error = [errorCode, errorMessage].filter(Boolean).join(": ") || null;

    const { error } = await admin
      .from("sms_notifications")
      .update(update)
      .eq("provider_message_id", messageSid);
    if (error) console.error("sms-webhook twilio update failed:", error.message);
    return respond(jsonOk({ ok: true }, 200));
  }

  // Generic gateway callback
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return respond(jsonError("Invalid JSON body", 400));
  }
  const input = (body ?? {}) as Record<string, unknown>;
  const messageId =
    typeof input.message_id === "string"
      ? input.message_id
      : typeof input.id === "string"
        ? input.id
        : null;
  const status = typeof input.status === "string" ? input.status : null;
  const error = typeof input.error === "string" ? input.error : null;
  if (!messageId) return respond(jsonError("Missing message_id", 400));

  const update: Record<string, unknown> = { status: status ?? "unknown" };
  if (status?.toLowerCase() === "delivered") update.delivered_at = new Date().toISOString();
  if (error) update.error = error;

  const { error: updateError } = await admin
    .from("sms_notifications")
    .update(update)
    .eq("provider_message_id", messageId);
  if (updateError) console.error("sms-webhook generic update failed:", updateError.message);
  return respond(jsonOk({ ok: true }, 200));
});
