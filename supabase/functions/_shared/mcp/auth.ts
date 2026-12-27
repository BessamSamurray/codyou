// Authenticates MCP requests against COD YOU credentials:
//   - API keys (`api_keys` table stores sha256 hashes; plaintext keys are shown
//     once in the dashboard), and
//   - OAuth 2.1 access tokens issued by this function (`mcp_oauth_tokens`,
//     also stored as sha256 hashes).
// Shared by the edge function; the local stdio runner uses a Supabase user
// session instead because it has no service-role key.

import { sha256Hex } from "../helpers.ts";

export type McpAuthResult =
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

export async function authenticateMcpToken(
  admin: any,
  rawKey: string | null | undefined,
): Promise<McpAuthResult> {
  const key = typeof rawKey === "string" ? rawKey.trim() : "";
  if (!key) {
    return {
      ok: false,
      status: 401,
      message:
        "Missing credentials. Send 'Authorization: Bearer <COD YOU API key or OAuth access token>' or 'x-api-key'.",
    };
  }
  const tokenHash = await sha256Hex(key);

  // API keys first (existing integrations).
  const { data: keyRow, error: keyError } = await admin
    .from("api_keys")
    .select("id, store_id, revoked_at, created_by")
    .eq("key_hash", tokenHash)
    .maybeSingle();
  if (!keyError && keyRow && !keyRow.revoked_at) {
    try {
      await admin
        .from("api_keys")
        .update({ last_used_at: new Date().toISOString() })
        .eq("id", keyRow.id);
    } catch {
      // last_used_at is best effort.
    }
    return {
      ok: true,
      keyId: String(keyRow.id),
      storeId: String(keyRow.store_id),
      userId: keyRow.created_by ? String(keyRow.created_by) : null,
    };
  }

  // OAuth access tokens.
  const { data: tokenRow, error: tokenError } = await admin
    .from("mcp_oauth_tokens")
    .select("id, store_id, user_id, token_type, revoked_at, expires_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (
    !tokenError &&
    tokenRow &&
    tokenRow.token_type === "access" &&
    !tokenRow.revoked_at &&
    new Date(tokenRow.expires_at).getTime() > Date.now()
  ) {
    return {
      ok: true,
      keyId: `oauth:${tokenRow.id}`,
      storeId: String(tokenRow.store_id),
      userId: tokenRow.user_id ? String(tokenRow.user_id) : null,
    };
  }

  return { ok: false, status: 401, message: "Invalid, expired or revoked credentials" };
}
