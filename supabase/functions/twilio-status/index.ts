import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk, corsHeaders } from "../_shared/helpers.ts";
import { mapTwilioCallStatus, parseFormData, verifyTwilioSignature } from "../_shared/twilio.ts";
import {
  applyCallResult,
  logCallEvent,
  upsertCallRow,
} from "../_shared/twilio-order.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN")!;

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? undefined;
  const cors = corsHeaders(origin, { permissive: true });
  const respond = (res: Response) => {
    for (const [key, value] of Object.entries(cors)) res.headers.set(key, value);
    return res;
  };

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return respond(jsonOk({ ok: false }, 405));

  const signature = req.headers.get("x-twilio-signature");
  if (!signature) return respond(jsonOk({ ok: false, message: "missing_signature" }, 401));

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return respond(jsonOk({ ok: false, message: "invalid_form_data" }, 400));
  }
  const params = parseFormData(formData);
  const valid = await verifyTwilioSignature(
    TWILIO_AUTH_TOKEN,
    req.url,
    params,
    signature,
  );
  if (!valid) return respond(jsonOk({ ok: false, message: "invalid_signature" }, 401));

  const orderId = params["order_id"];
  const callSid = params["CallSid"];
  if (!orderId || !callSid) return respond(jsonOk({ ok: true, ignored: true }, 200));

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const { data: order } = await admin
    .from("orders")
    .select("id, store_id, status")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return respond(jsonOk({ ok: true, ignored: true }, 200));

  const twilioStatus = params["CallStatus"] ?? "";
  const status = mapTwilioCallStatus(twilioStatus);
  let result: "answered" | "refused" | "no_answer" | "failed" | null = null;
  if (status === "answered") result = null;
  else if (status === "no_answer" || status === "failed") result = status;
  else if (status === "completed") result = null;

  const call = await upsertCallRow(admin, {
    providerCallId: callSid,
    orderId: order.id,
    storeId: order.store_id,
    status: status === "answered" ? "answered" : status,
    result,
    timestamp: new Date().toISOString(),
  });
  if (!call) return respond(jsonOk({ ok: false, message: "Could not record call" }, 500));

  if (!result) return respond(jsonOk({ ok: true, call_id: call.id, status: call.status }));

  const applied = await applyCallResult(admin, {
    storeId: order.store_id,
    orderId: order.id,
    call,
    result,
  });
  if (!applied.changed) return respond(jsonOk({ ok: true, duplicate: true }));

  const eventType =
    result === "answered"
      ? "call_answered"
      : result === "refused"
        ? "call_refused"
        : result === "failed"
          ? "call_failed"
          : "call_no_answer";
  await logCallEvent(admin, {
    storeId: order.store_id,
    orderId: order.id,
    userId: null,
    type: eventType,
    note: `Twilio call status: ${twilioStatus || "unknown"}`,
    toStatus: result === "answered" ? "confirmed" : null,
  });

  return respond(jsonOk({ ok: true, call_id: call.id, result }));
});