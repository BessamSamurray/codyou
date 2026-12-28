import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk, corsHeaders } from "../_shared/helpers.ts";
import { verifyTwilioSignature, parseFormData } from "../_shared/twilio.ts";
import { applyCallResult, logCallEvent, upsertCallRow } from "../_shared/twilio-order.ts";
import { applyConfirmationIntent, classifyReply } from "../_shared/ai-confirmation.ts";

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
  const valid = await verifyTwilioSignature(TWILIO_AUTH_TOKEN, req.url, params, signature);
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

  const choice = params["Digits"] ?? null;
  const speech = (params["SpeechResult"] ?? "").trim();
  let result: "answered" | "refused" | "no_answer" | "failed" = "no_answer";
  if (choice === "1") result = "answered";
  else if (choice === "2") result = "refused";

  const call = await upsertCallRow(admin, {
    providerCallId: callSid,
    orderId: order.id,
    storeId: order.store_id,
    status: "in_progress",
    result: null,
    choice: choice ?? (speech ? speech.slice(0, 200) : null),
    timestamp: new Date().toISOString(),
  });
  if (!call) return respond(jsonOk({ ok: false, message: "Could not record call" }, 500));

  const hangup = () =>
    new Response("<Response><Hangup /></Response>", {
      headers: { "Content-Type": "text/xml; charset=utf-8" },
    });

  // A spoken reply (Gather input="dtmf speech") is classified by the AI
  // confirmation agent so a spoken "cancel" or "call me later" updates the
  // order the same way a WhatsApp reply would.
  if (!choice && speech) {
    const classification = await classifyReply(speech);
    if (classification.intent === "confirm") result = "answered";
    else if (classification.intent === "cancel") result = "refused";
    else result = "no_answer";

    await applyCallResult(admin, {
      storeId: order.store_id,
      orderId: order.id,
      call,
      result,
      choice: speech.slice(0, 200),
    });
    await applyConfirmationIntent(admin, {
      storeId: order.store_id,
      orderId: order.id,
      intent: classification.intent,
      reply: speech,
      source: classification.source,
    });
    await logCallEvent(admin, {
      storeId: order.store_id,
      orderId: order.id,
      userId: null,
      type:
        result === "answered"
          ? "call_answered"
          : result === "refused"
            ? "call_refused"
            : "call_no_answer",
      note: `Speech: ${speech.slice(0, 200)}`,
      toStatus: result === "answered" ? "confirmed" : null,
    });
    return hangup();
  }

  const applied = await applyCallResult(admin, {
    storeId: order.store_id,
    orderId: order.id,
    call,
    result,
    choice,
  });
  if (!applied.changed) return respond(hangup());

  const eventType =
    result === "answered"
      ? "call_answered"
      : result === "refused"
        ? "call_refused"
        : "call_no_answer";
  await logCallEvent(admin, {
    storeId: order.store_id,
    orderId: order.id,
    userId: null,
    type: eventType,
    note: choice ? `Key ${choice}` : "No key received",
    toStatus: result === "answered" ? "confirmed" : null,
  });

  return hangup();
});
