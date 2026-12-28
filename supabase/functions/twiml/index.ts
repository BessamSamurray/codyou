import { buildConfirmationTwiML } from "../_shared/twilio.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;

Deno.serve(async (req) => {
  if (req.method !== "GET") {
    return new Response("Method not allowed", { status: 405 });
  }
  const orderId = new URL(req.url).searchParams.get("order_id");
  if (!orderId) return new Response("Missing order_id", { status: 400 });

  const audioUrl = Deno.env.get("TWILIO_CONFIRM_AUDIO_URL");
  if (!audioUrl) return new Response("Missing TWILIO_CONFIRM_AUDIO_URL", { status: 500 });

  const gatherUrl = `${SUPABASE_URL}/functions/v1/twilio-gather?order_id=${encodeURIComponent(orderId)}`;
  const xml = buildConfirmationTwiML({ audioUrl, gatherUrl, language: "ar" });
  return new Response(xml, {
    headers: { "Content-Type": "text/xml; charset=utf-8" },
  });
});
