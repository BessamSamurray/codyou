import { describe, expect, it, vi } from "vitest";
import {
  buildConfirmationTwiML,
  buildCreateCallRequest,
  createTwilioCall,
  mapTwilioCallStatus,
  parseTestNumbers,
  verifyTwilioSignature,
} from "../../supabase/functions/_shared/twilio.ts";

const TOKEN = "test-auth-token";
const GATHER_URL =
  "https://project.supabase.co/functions/v1/twilio-gather?order_id=order-1";

describe("Twilio IVR helpers", () => {
  it("builds TwiML with the recorded audio and gather action", () => {
    const xml = buildConfirmationTwiML({
      audioUrl: "https://cdn.example.com/confirm.mp3",
      gatherUrl: GATHER_URL,
      language: "ar",
    });
    expect(xml).toContain("<Play>https://cdn.example.com/confirm.mp3</Play>");
    expect(xml).toContain("<Gather");
    expect(xml).toContain('action="https://project.supabase.co/functions/v1/twilio-gather?order_id=order-1"');
    expect(xml).toContain('language="ar"');
  });

  it("maps busy, no-answer and canceled calls to no_answer", () => {
    expect(mapTwilioCallStatus("busy")).toBe("no_answer");
    expect(mapTwilioCallStatus("no-answer")).toBe("no_answer");
    expect(mapTwilioCallStatus("canceled")).toBe("no_answer");
    expect(mapTwilioCallStatus("failed")).toBe("failed");
    expect(mapTwilioCallStatus("answered")).toBe("answered");
  });

  it("builds the Twilio Calls API request", () => {
    const request = buildCreateCallRequest({
      accountSid: "AC123",
      authToken: "token",
      from: "+15550000001",
      to: "+213550000000",
      url: "https://example.com/twiml",
      statusCallback: "https://example.com/status",
    });
    expect(request.url).toBe(
      "https://api.twilio.com/2010-04-01/Accounts/AC123/Calls.json",
    );
    expect(request.body).toContain("To=%2B213550000000");
    expect(request.body).toContain("From=%2B15550000001");
    expect(request.body).toContain("Url=https%3A%2F%2Fexample.com%2Ftwiml");
  });

  it("creates a call with mocked Twilio response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ sid: "CA123", status: "queued" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const result = await createTwilioCall(
      {
        accountSid: "AC123",
        authToken: "token",
        from: "+15550000001",
        to: "+213550000000",
        url: "https://example.com/twiml",
        statusCallback: "https://example.com/status",
      },
      fetchMock,
    );
    expect(result.ok).toBe(true);
    expect(result.callSid).toBe("CA123");
    expect(result.status).toBe("queued");
  });

  it("parses test numbers", () => {
    expect(parseTestNumbers("+213550000000, 05511111111")).toEqual([
      "213550000000",
      "2135511111111",
    ]);
  });

  it("verifies a Twilio signature and rejects tampering", async () => {
    const params = { CallSid: "CA123", CallStatus: "answered" };
    const signedUrl = buildSignatureUrlForTest("https://example.com/twilio-status", params);
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(TOKEN),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const digest = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(signedUrl),
    );
    const signature = btoa(String.fromCharCode(...new Uint8Array(digest)));

    expect(
      await verifyTwilioSignature(TOKEN, "https://example.com/twilio-status", params, signature),
    ).toBe(true);
    expect(
      await verifyTwilioSignature(
        TOKEN,
        "https://example.com/twilio-status",
        { ...params, CallStatus: "completed" },
        signature,
      ),
    ).toBe(false);
  });
});

function buildSignatureUrlForTest(rawUrl: string, params: Record<string, string>) {
  const url = new URL(rawUrl);
  const search = new URLSearchParams(url.search);
  for (const [key, value] of Object.entries(params)) search.append(key, value);
  const sorted = [...search.entries()].sort(([left], [right]) =>
    left.localeCompare(right),
  );
  const query = sorted.map(([key, value]) => `${key}=${value}`).join("&");
  return `${url.origin}${url.pathname}${query ? `?${query}` : ""}`;
}