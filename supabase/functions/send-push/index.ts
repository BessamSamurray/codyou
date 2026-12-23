import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk, jsonError, corsHeaders } from "../_shared/helpers.ts";

const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@codyou.app";

function base64UrlEncode(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function base64UrlDecode(input: string): Promise<Uint8Array> {
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob(padded);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

async function generateVapidJwt(audience: string, ttl: number): Promise<string> {
  const header = base64UrlEncode(
    new TextEncoder().encode(JSON.stringify({ alg: "ES256", typ: "JWT" })),
  );
  const payload = base64UrlEncode(
    new TextEncoder().encode(
      JSON.stringify({
        aud: audience,
        exp: Math.floor(Date.now() / 1000) + ttl,
        iat: Math.floor(Date.now() / 1000),
        sub: VAPID_SUBJECT,
      }),
    ),
  );
  const signingInput = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    await base64UrlDecode(VAPID_PRIVATE_KEY),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(signingInput),
  );
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

async function encryptPayload(
  payload: string,
  subscription: { endpoint: string; p256dh_key: string; auth_key: string },
): Promise<{ ciphertext: Uint8Array; salt: string; pubkey: string; authSecret: string }> {
  const ikm = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(payload),
    { name: "HKDF", hash: "SHA-256" },
    false,
    ["deriveKey"],
  );
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const context = new Uint8Array([
    0,
    0,
    ...new TextEncoder().encode("aesgcm"),
    0,
    0,
    0,
    16,
    ...salt,
    ...(await base64UrlDecode(subscription.p256dh_key)).slice(0, 65),
  ]);
  const prk = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt,
      info: new TextEncoder().encode("Content-Encoding: aesgcm\0"),
    },
    ikm,
    { name: "AES-GCM", length: 16 },
    false,
    ["encrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: context },
    prk,
    new TextEncoder().encode(payload),
  );

  const authInfo = new TextEncoder().encode("WebPush: info\0");
  const authSecret = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt, info: authInfo },
    ikm,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    false,
    ["sign"],
  );
  const exportedAuth = new Uint8Array(await crypto.subtle.exportKey("raw", authSecret));
  const exportedPub = new Uint8Array(
    await crypto.subtle.exportKey(
      "raw",
      await crypto.subtle.importKey(
        "raw",
        await base64UrlDecode(subscription.p256dh_key),
        { name: "ECDH", namedCurve: "P-256" },
        false,
        [],
      ),
    ),
  );

  return {
    ciphertext: new Uint8Array(ciphertext),
    salt: base64UrlEncode(salt),
    pubkey: base64UrlEncode(exportedPub),
    authSecret: base64UrlEncode(exportedAuth),
  };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? undefined;
  const cors = corsHeaders(origin, { permissive: true });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return jsonError("Method not allowed", 405, cors);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceRoleKey);

  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return jsonError("Missing authorization", 401, cors);
  const { data: userData, error: userError } = await admin.auth.getUser(authHeader.slice(7));
  if (userError || !userData.user) return jsonError("Invalid token", 401, cors);

  const { data: store } = await admin
    .from("stores")
    .select("id")
    .eq("owner_id", userData.user.id)
    .limit(1)
    .maybeSingle();
  if (!store) return jsonError("Store not found", 404, cors);
  const storeId = store.id;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400, cors);
  }
  const { title, body: bodyText, data: pushData } = body;
  if (!title || !bodyText) return jsonError("title and body are required", 400, cors);

  const { data: subs, error: subsError } = await admin
    .from("push_subscriptions")
    .select("endpoint, p256dh_key, auth_key, expiration_time")
    .eq("store_id", storeId);
  if (subsError) return jsonError("Failed to load subscriptions", 500, cors);

  const audience = new URL(subs?.[0]?.endpoint ?? "https://codyou.app").origin;
  const vapidJwt = await generateVapidJwt(audience, 86400);
  const payload = JSON.stringify({ title, body: bodyText, data: pushData ?? {} });
  const ttl = 86400;
  let success = 0;
  let failed = 0;

  for (const sub of subs ?? []) {
    try {
      const { ciphertext, salt, pubkey, authSecret } = await encryptPayload(payload, sub);
      const resp = await fetch(sub.endpoint, {
        method: "POST",
        body: ciphertext,
        headers: {
          Authorization: `WebPush ${vapidJwt}`,
          "Crypto-Key": `p256dh=${pubkey}; auth=${authSecret}`,
          Encryption: `salt=${salt}`,
          "Content-Encoding": "aesgcm",
          "Content-Type": "application/encryption",
          TTL: String(ttl),
          Topic: "codyou",
        },
      });
      if (resp.status === 410 || resp.status === 404) {
        await admin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        failed++;
      } else if (resp.ok) {
        success++;
      } else {
        failed++;
      }
    } catch {
      failed++;
    }
  }

  return jsonOk({ success, failed }, 200, cors);
});
