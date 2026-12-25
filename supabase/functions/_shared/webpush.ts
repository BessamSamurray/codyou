// Pure TypeScript Web Push helpers shared by edge functions and unit tests.
// Payload encryption follows RFC 8291 (aes128gcm); authorization follows RFC 8292 (VAPID).
// Uses Web Crypto only (available in Deno + Node 18+), no framework-specific code.

export interface VapidConfig {
  /** base64url PKCS#8 P-256 private key */
  privateKey: string;
  /** base64url raw uncompressed P-256 public key (65 bytes) */
  publicKey: string;
  /** mailto: or https: contact URI */
  subject: string;
}

export interface PushSubscriptionRecord {
  endpoint: string;
  p256dh_key: string;
  auth_key: string;
}

export interface PushRequestOptions {
  ttl?: number;
  topic?: string;
  urgency?: "very-low" | "low" | "normal" | "high";
}

const encoder = new TextEncoder();
const RECORD_SIZE = 4096;

function bufferOf(bytes: Uint8Array): ArrayBuffer {
  const out = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(out).set(bytes);
  return out;
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

export function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i] ?? 0);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hkdf(
  ikm: Uint8Array,
  salt: Uint8Array,
  info: Uint8Array,
  lengthBytes: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", bufferOf(ikm), "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: bufferOf(salt), info: bufferOf(info) },
    key,
    lengthBytes * 8,
  );
  return new Uint8Array(bits);
}

/** Encrypt a push payload into the aes128gcm HTTP body described by RFC 8291 / RFC 8188. */
export async function encryptPayload(
  payload: string | Uint8Array,
  subscription: Pick<PushSubscriptionRecord, "p256dh_key" | "auth_key">,
): Promise<Uint8Array> {
  const uaPublic = base64UrlToBytes(subscription.p256dh_key);
  const authSecret = base64UrlToBytes(subscription.auth_key);
  if (uaPublic.byteLength !== 65) throw new Error("Invalid subscription p256dh key");
  if (authSecret.byteLength !== 16) throw new Error("Invalid subscription auth key");

  const ephemeral = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
    "deriveBits",
  ]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", ephemeral.publicKey));

  const uaKey = await crypto.subtle.importKey(
    "raw",
    bufferOf(uaPublic),
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, ephemeral.privateKey, 256),
  );

  const keyInfo = concatBytes(encoder.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hkdf(sharedSecret, authSecret, keyInfo, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(ikm, salt, encoder.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(ikm, salt, encoder.encode("Content-Encoding: nonce\0"), 12);

  const aesKey = await crypto.subtle.importKey("raw", bufferOf(cek), "AES-GCM", false, ["encrypt"]);
  const plaintext = typeof payload === "string" ? encoder.encode(payload) : payload;
  // 0x02 marks the final (and here only) record per RFC 8188.
  const padded = concatBytes(plaintext, new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: bufferOf(nonce) }, aesKey, bufferOf(padded)),
  );

  const header = new Uint8Array(16 + 4 + 1 + asPublic.byteLength);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE, false);
  header[20] = asPublic.byteLength;
  header.set(asPublic, 21);

  return concatBytes(header, ciphertext);
}

/** Sign an RFC 8292 VAPID JWT for the origin of the given push endpoint. */
export async function createVapidJwt(
  endpoint: string,
  config: VapidConfig,
  ttlSeconds = 12 * 60 * 60,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<string> {
  const audience = new URL(endpoint).origin;
  const header = bytesToBase64Url(encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = bytesToBase64Url(
    encoder.encode(
      JSON.stringify({
        aud: audience,
        exp: nowSeconds + ttlSeconds,
        iat: nowSeconds,
        sub: config.subject,
      }),
    ),
  );
  const signingInput = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    bufferOf(base64UrlToBytes(config.privateKey)),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      bufferOf(encoder.encode(signingInput)),
    ),
  );
  return `${signingInput}.${bytesToBase64Url(signature)}`;
}

export async function buildPushRequest(
  payload: unknown,
  subscription: PushSubscriptionRecord,
  config: VapidConfig,
  options: PushRequestOptions = {},
): Promise<{ headers: Record<string, string>; body: Uint8Array }> {
  const jwt = await createVapidJwt(subscription.endpoint, config);
  const body = await encryptPayload(JSON.stringify(payload), subscription);
  const headers: Record<string, string> = {
    Authorization: `vapid t=${jwt}, k=${config.publicKey}`,
    "Content-Encoding": "aes128gcm",
    "Content-Type": "application/octet-stream",
    TTL: String(options.ttl ?? 86400),
  };
  if (options.topic) headers["Topic"] = options.topic;
  if (options.urgency) headers["Urgency"] = options.urgency;
  return { headers, body };
}
