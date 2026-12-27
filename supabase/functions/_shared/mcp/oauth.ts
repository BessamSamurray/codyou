// OAuth 2.1 helpers for the COD YOU MCP server (PKCE, opaque hashed tokens,
// metadata documents). Pure Web APIs only so Node tests and Deno both run it.

export const OAUTH_SCOPE = "mcp";

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
export const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;
export const AUTH_CODE_TTL_SECONDS = 10 * 60;

export const ACCESS_TOKEN_PREFIX = "cody_oa_";
export const REFRESH_TOKEN_PREFIX = "cody_or_";
export const AUTH_CODE_PREFIX = "cody_oc_";
export const CLIENT_ID_PREFIX = "cody_client_";

export const SUPPORTED_GRANT_TYPES = ["authorization_code", "refresh_token"] as const;

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function randomBytesHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function randomToken(prefix: string, byteCount = 32): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return `${prefix}${base64UrlEncode(bytes)}`;
}

export function randomUuid(): string {
  const g = globalThis as any;
  if (typeof g.crypto?.randomUUID === "function") return g.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function pkceS256(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64UrlEncode(new Uint8Array(digest));
}

export function isValidPkceVerifier(value: string): boolean {
  return /^[A-Za-z0-9\-._~]{43,128}$/.test(value);
}

export function isValidPkceChallenge(value: string): boolean {
  // S256 challenges are base64url(sha256) without padding: exactly 43 chars.
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function isAllowedRedirectUri(uri: string): boolean {
  if (typeof uri !== "string") return false;
  const value = uri.trim();
  if (!value || value.length > 2048 || value.includes("#")) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol === "https:") return true;
  if (url.protocol === "http:") {
    return url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  }
  return false;
}

export function normalizeRequestedScope(
  value: string | null | undefined,
): { ok: true; scope: string } | { ok: false } {
  const parts = String(value ?? "")
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return { ok: true, scope: OAUTH_SCOPE };
  if (parts.some((part) => part !== OAUTH_SCOPE)) return { ok: false };
  return { ok: true, scope: OAUTH_SCOPE };
}

export function normalizeResource(
  value: string | null | undefined,
  resourceUrl: string,
): { ok: true; resource: string | null } | { ok: false } {
  if (!value || !value.trim()) return { ok: true, resource: null };
  const trimmed = value.trim().replace(/\/+$/, "");
  const expected = resourceUrl.trim().replace(/\/+$/, "");
  if (trimmed !== expected) return { ok: false };
  return { ok: true, resource: expected };
}

export function buildRedirectUrl(
  redirectUri: string,
  params: Record<string, string | null | undefined>,
): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "") url.searchParams.set(key, value);
  }
  return url.toString();
}

export function sanitizeClientName(value: unknown): string {
  const raw = typeof value === "string" ? value : "";
  let cleaned = "";
  for (const char of raw) {
    const code = char.codePointAt(0) ?? 0;
    cleaned += code < 32 || code === 127 ? " " : char;
  }
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  return (cleaned || "MCP client").slice(0, 80);
}

export function resolvePublicBaseUrl(supabaseUrl: string, envOverride?: string | null): string {
  const override = (envOverride ?? "").trim();
  const base = override || `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/mcp`;
  return base.replace(/\/+$/, "");
}

export function buildProtectedResourceMetadata(publicBaseUrl: string): Record<string, unknown> {
  const base = publicBaseUrl.replace(/\/+$/, "");
  return {
    resource: base,
    authorization_servers: [`${base}/oauth`],
    bearer_methods_supported: ["header"],
    scopes_supported: [OAUTH_SCOPE],
    resource_name: "COD YOU MCP",
  };
}

export function buildAuthorizationServerMetadata(publicBaseUrl: string): Record<string, unknown> {
  const base = publicBaseUrl.replace(/\/+$/, "");
  return {
    issuer: `${base}/oauth`,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/oauth/token`,
    registration_endpoint: `${base}/oauth/register`,
    revocation_endpoint: `${base}/oauth/revoke`,
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: [...SUPPORTED_GRANT_TYPES],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    scopes_supported: [OAUTH_SCOPE],
    client_id_metadata_document_supported: false,
  };
}

export const AUTHORIZATION_SERVER_METADATA_PATHS: readonly string[] = [
  "/.well-known/oauth-authorization-server",
  "/.well-known/openid-configuration",
  "/oauth/.well-known/oauth-authorization-server",
  "/oauth/.well-known/openid-configuration",
  "/oauth",
];

export const PROTECTED_RESOURCE_METADATA_PATHS: readonly string[] = [
  "/.well-known/oauth-protected-resource",
  "/.well-known/oauth-protected-resource/mcp",
  "/oauth/.well-known/oauth-protected-resource",
];
