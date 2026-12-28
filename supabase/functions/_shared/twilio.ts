export interface TwilioCallConfig {
  accountSid: string;
  authToken: string;
  from: string;
  to: string;
  url: string;
  statusCallback: string;
}

export interface TwilioCreateCallResult {
  ok: boolean;
  callSid?: string;
  status?: string;
  error?: string;
}

function escapeXml(value: string): string {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** Converts an Algerian/local number to E.164 digits (213...). */
export function toE164Digits(phone: string): string {
  let digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `213${digits.slice(1)}`;
  else if (digits.length === 9 && /^[5-7]/.test(digits)) digits = `213${digits}`;
  return digits;
}

export function parseTestNumbers(value: string | undefined): string[] {
  return (value ?? "")
    .split(/[,;]/)
    .map((item) => toE164Digits(item))
    .filter(Boolean);
}

export function isTestNumber(phone: string, testNumbers: string[]): boolean {
  const digits = toE164Digits(phone);
  return testNumbers.some((number) => number === digits);
}

export function buildSignatureUrl(rawUrl: string, params: Record<string, string>): string {
  const url = new URL(rawUrl);
  const search = new URLSearchParams(url.search);
  for (const [key, value] of Object.entries(params)) search.append(key, value);
  const sorted = [...search.entries()].sort(([left], [right]) => left.localeCompare(right));
  const query = sorted.map(([key, value]) => `${key}=${value}`).join("&");
  return `${url.origin}${url.pathname}${query ? `?${query}` : ""}`;
}

export async function verifyTwilioSignature(
  authToken: string,
  rawUrl: string,
  params: Record<string, string>,
  signature: string,
): Promise<boolean> {
  if (!authToken || !signature) return false;
  const signedUrl = buildSignatureUrl(rawUrl, params);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(authToken),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signedUrl));
  const expected = btoa(String.fromCharCode(...new Uint8Array(digest)));
  const actual = signature.trim();
  if (expected.length !== actual.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ actual.charCodeAt(index);
  }
  return difference === 0;
}

export function parseFormData(formData: FormData): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") result[key] = value;
  }
  return result;
}

export function mapTwilioCallStatus(status: string | null): string {
  const value = (status ?? "").toLowerCase();
  if (value === "no-answer" || value === "busy" || value === "canceled") return "no_answer";
  if (value === "failed") return "failed";
  if (value === "answered") return "answered";
  if (value === "completed") return "completed";
  if (value === "ringing" || value === "in-progress") return "ringing";
  return value || "unknown";
}

export function buildConfirmationTwiML({
  audioUrl,
  gatherUrl,
  language = "ar",
  prompt = "Press 1 to confirm, 2 to refuse.",
}: {
  audioUrl: string;
  gatherUrl: string;
  language?: string;
  prompt?: string;
}): string {
  const audio = escapeXml(audioUrl);
  const action = escapeXml(gatherUrl);
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Play>${audio}</Play>
  <Gather numDigits="1" input="dtmf speech" speechTimeout="auto" timeout="10" action="${action}" method="POST">
    <Say language="${escapeXml(language)}">${escapeXml(prompt)}</Say>
  </Gather>
  <Say language="${escapeXml(language)}">We did not receive your selection.</Say>
  <Hangup />
</Response>`;
}

export function buildCreateCallRequest(config: TwilioCallConfig): {
  url: string;
  headers: Record<string, string>;
  body: string;
} {
  return {
    url: `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Calls.json`,
    headers: {
      Authorization: `Basic ${btoa(`${config.accountSid}:${config.authToken}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      To: config.to,
      From: config.from,
      Url: config.url,
      StatusCallback: config.statusCallback,
      StatusCallbackMethod: "POST",
    }).toString(),
  };
}

export async function createTwilioCall(
  config: TwilioCallConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<TwilioCreateCallResult> {
  const request = buildCreateCallRequest(config);
  try {
    const response = await fetchImpl(request.url, {
      method: "POST",
      headers: request.headers,
      body: request.body,
    });
    const data = (await response.json().catch(() => null)) as {
      sid?: string;
      status?: string;
    } | null;
    if (!response.ok) {
      return {
        ok: false,
        error: `Twilio ${response.status}: ${JSON.stringify(data ?? {}).slice(0, 300)}`,
      };
    }
    return {
      ok: true,
      callSid: data?.sid ?? "",
      status: data?.status ?? "queued",
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
