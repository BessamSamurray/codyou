import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildPushRequest,
  createVapidJwt,
  encryptPayload,
  type PushSubscriptionRecord,
  type VapidConfig,
} from "../../supabase/functions/_shared/webpush";

function makeReceiver() {
  const receiver = crypto.createECDH("prime256v1");
  receiver.generateKeys();
  const uaPublic = receiver.getPublicKey();
  const authSecret = crypto.randomBytes(16);
  const subscription: PushSubscriptionRecord = {
    endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
    p256dh_key: uaPublic.toString("base64url"),
    auth_key: authSecret.toString("base64url"),
  };
  return { receiver, uaPublic, authSecret, subscription };
}

function makeVapid(): { config: VapidConfig; spki: Buffer } {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const spki = publicKey.export({ type: "spki", format: "der" }) as Buffer;
  const rawPublic = spki.subarray(spki.length - 65);
  const pkcs8 = privateKey.export({ type: "pkcs8", format: "der" }) as Buffer;
  return {
    config: {
      privateKey: pkcs8.toString("base64url"),
      publicKey: rawPublic.toString("base64url"),
      subject: "mailto:admin@codyou.app",
    },
    spki,
  };
}

/** Decrypt an RFC 8291 aes128gcm body the way a browser push service/client does. */
function decryptBody(
  body: Uint8Array,
  receiver: crypto.ECDH,
  authSecret: Buffer,
  uaPublic: Buffer,
) {
  const salt = Buffer.from(body.subarray(0, 16));
  const recordSize = new DataView(body.buffer, body.byteOffset, body.byteLength).getUint32(
    16,
    false,
  );
  const idLength = body[20] ?? 0;
  const asPublic = Buffer.from(body.subarray(21, 21 + idLength));
  const ciphertext = Buffer.from(body.subarray(21 + idLength));

  const sharedSecret = receiver.computeSecret(asPublic);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync("sha256", sharedSecret, authSecret, keyInfo, 32));
  const cek = Buffer.from(
    crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16),
  );
  const nonce = Buffer.from(
    crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12),
  );

  const tag = ciphertext.subarray(ciphertext.length - 16);
  const encrypted = ciphertext.subarray(0, ciphertext.length - 16);
  const decipher = crypto.createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(tag);
  const padded = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  expect(padded[padded.length - 1]).toBe(0x02);
  return {
    recordSize,
    idLength,
    asPublic,
    plaintext: padded.subarray(0, padded.length - 1).toString("utf8"),
  };
}

describe("web push encryption (RFC 8291)", () => {
  it("encrypts a payload that the subscriber can decrypt", async () => {
    const { receiver, uaPublic, authSecret, subscription } = makeReceiver();
    const payload = { title: "New order", body: "Order #123 confirmed", data: { url: "/orders" } };

    const body = await encryptPayload(JSON.stringify(payload), subscription);
    const decrypted = decryptBody(body, receiver, authSecret, uaPublic);

    expect(decrypted.recordSize).toBe(4096);
    expect(decrypted.idLength).toBe(65);
    expect(decrypted.asPublic[0]).toBe(0x04);
    expect(JSON.parse(decrypted.plaintext)).toEqual(payload);
  });

  it("uses a fresh ephemeral key and salt for every message", async () => {
    const { subscription } = makeReceiver();
    const first = await encryptPayload("same payload", subscription);
    const second = await encryptPayload("same payload", subscription);
    expect(Buffer.from(first.subarray(0, 16)).equals(Buffer.from(second.subarray(0, 16)))).toBe(
      false,
    );
    expect(Buffer.from(first.subarray(21, 86)).equals(Buffer.from(second.subarray(21, 86)))).toBe(
      false,
    );
    expect(Buffer.from(first).equals(Buffer.from(second))).toBe(false);
  });

  it("rejects malformed subscription keys", async () => {
    const { subscription } = makeReceiver();
    await expect(encryptPayload("x", { ...subscription, p256dh_key: "AAAA" })).rejects.toThrow(
      /p256dh/,
    );
    await expect(encryptPayload("x", { ...subscription, auth_key: "AAAA" })).rejects.toThrow(
      /auth key/,
    );
  });
});

describe("VAPID authorization (RFC 8292)", () => {
  it("signs a JWT for the endpoint origin and embeds the public key", async () => {
    const { config, spki } = makeVapid();
    const { receiver, uaPublic, authSecret, subscription } = makeReceiver();
    const payload = { title: "Hello", body: "World" };

    const { headers, body } = await buildPushRequest(payload, subscription, config, {
      ttl: 3600,
      topic: "codyou",
    });

    expect(headers["Content-Encoding"]).toBe("aes128gcm");
    expect(headers["Content-Type"]).toBe("application/octet-stream");
    expect(headers["TTL"]).toBe("3600");
    expect(headers["Topic"]).toBe("codyou");
    const authorization = headers["Authorization"] ?? "";
    expect(authorization.startsWith("vapid t=")).toBe(true);
    expect(authorization.endsWith(`, k=${config.publicKey}`)).toBe(true);

    const jwt = authorization.slice("vapid t=".length).split(", k=")[0] ?? "";
    const [headerPart = "", payloadPart = "", signaturePart = ""] = jwt.split(".");
    const header = JSON.parse(Buffer.from(headerPart, "base64url").toString("utf8"));
    const claims = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
    expect(header).toEqual({ typ: "JWT", alg: "ES256" });
    expect(claims.aud).toBe("https://fcm.googleapis.com");
    expect(claims.sub).toBe("mailto:admin@codyou.app");
    expect(claims.exp - claims.iat).toBe(12 * 60 * 60);

    const publicKey = crypto.createPublicKey({ key: spki, format: "der", type: "spki" });
    const verified = crypto.verify(
      "sha256",
      Buffer.from(`${headerPart}.${payloadPart}`),
      { key: publicKey, dsaEncoding: "ieee-p1363" },
      Buffer.from(signaturePart, "base64url"),
    );
    expect(verified).toBe(true);

    expect(JSON.parse(decryptBody(body, receiver, authSecret, uaPublic).plaintext)).toEqual(
      payload,
    );
  });

  it("builds a different audience per push service origin", async () => {
    const { config } = makeVapid();
    const first = await createVapidJwt("https://fcm.googleapis.com/fcm/send/a", config, 60, 1000);
    const second = await createVapidJwt(
      "https://updates.push.services.mozilla.com/wpush/v2/b",
      config,
      60,
      1000,
    );
    const audOf = (jwt: string) =>
      JSON.parse(Buffer.from(jwt.split(".")[1] ?? "", "base64url").toString("utf8")).aud;
    expect(audOf(first)).toBe("https://fcm.googleapis.com");
    expect(audOf(second)).toBe("https://updates.push.services.mozilla.com");
  });
});
