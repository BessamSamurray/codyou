// Authenticates MCP requests against the existing COD YOU API keys
// (`api_keys` table stores sha256 hashes; plaintext keys are shown once in
// the dashboard). Shared by the edge function; the local stdio runner uses a
// Supabase user session instead because it has no service-role key.

import { sha256Hex } from "../helpers.ts";

export type ApiKeyAuthResult =
  | { ok: true; keyId: string; storeId: string; userId: string | null }
  | { ok: false; status: number; message: string };

export function extractApiKey(headers: { get(name: string): string | null }): string | null {
  const direct = headers.get("x-api-key");
  if (direct && direct.trim()) return direct.trim();
  const auth = headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  return null;
}

export async function authenticateApiKey(
  admin: any,
  rawKey: string | null | undefined,
): Promise<ApiKeyAuthResult> {
  const key = typeof rawKey === "string" ? rawKey.trim() : "";
  if (!key) {
    return {
      ok: false,
      status: 401,
      message: "Missing API key. Send 'Authorization: Bearer <COD YOU API key>' or 'x-api-key'.",
    };
  }
  const keyHash = await sha256Hex(key);
  const { data, error } = await admin
    .from("api_keys")
    .select("id, store_id, revoked_at, created_by")
    .eq("key_hash", keyHash)
    .maybeSingle();
  if (error || !data || data.revoked_at) {
    return { ok: false, status: 401, message: "Invalid or revoked API key" };
  }
  try {
    await admin
      .from("api_keys")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", data.id);
  } catch {
    // last_used_at is best effort.
  }
  return {
    ok: true,
    keyId: String(data.id),
    storeId: String(data.store_id),
    userId: data.created_by ? String(data.created_by) : null,
  };
}
