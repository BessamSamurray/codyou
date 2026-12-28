// OAuth 2.1 authorization server for the COD YOU MCP edge function.
// Served under /functions/v1/mcp/oauth/* (plus .well-known documents) because
// the Supabase project root cannot host /.well-known routes. The consent screen
// lives in the COD YOU web app (CODYOU_APP_URL/oauth/authorize): GET /oauth/authorize
// validates the request and redirects there, and the app POSTs the user's decision
// back with their Supabase session token.
//
// Flow: dynamic client registration -> /oauth/authorize (redirect to app consent
// page) -> authorization code with PKCE S256 -> /oauth/token (rotating opaque
// tokens, sha256 at rest).

import { sha256Hex } from "../helpers.ts";
import {
  ACCESS_TOKEN_PREFIX,
  ACCESS_TOKEN_TTL_SECONDS,
  AUTH_CODE_PREFIX,
  AUTH_CODE_TTL_SECONDS,
  AUTHORIZATION_SERVER_METADATA_PATHS,
  buildAuthorizationServerMetadata,
  buildProtectedResourceMetadata,
  buildRedirectUrl,
  CLIENT_ID_PREFIX,
  constantTimeEqual,
  isAllowedRedirectUri,
  isValidPkceChallenge,
  isValidPkceVerifier,
  normalizeRequestedScope,
  normalizeResource,
  OAUTH_SCOPE,
  pkceS256,
  PROTECTED_RESOURCE_METADATA_PATHS,
  randomBytesHex,
  randomToken,
  randomUuid,
  REFRESH_TOKEN_PREFIX,
  REFRESH_TOKEN_TTL_SECONDS,
  sanitizeClientName,
  SUPPORTED_GRANT_TYPES,
} from "./oauth.ts";

export interface OAuthDeps {
  admin: any;
  /** Public base URL of the MCP function, e.g. https://<ref>.supabase.co/functions/v1/mcp */
  publicBaseUrl: string;
  /** Origin of the COD YOU web app that hosts the consent page (/oauth/authorize). */
  appUrl?: string;
  now?: () => Date;
}

interface OAuthUser {
  id: string;
  email?: string | null;
}

interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  scope: string;
}

const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  Pragma: "no-cache",
};

/**
 * Returns the OAuth sub-path for a request pathname, or null when the request
 * targets the MCP endpoint itself. Handles `/functions/v1/mcp/...`, `/mcp/...`
 * and already-stripped `/oauth/...` shapes.
 */
export function extractOAuthSubPath(pathname: string): string | null {
  let rest = pathname || "/";
  const marker = "/functions/v1/mcp";
  const markerIndex = rest.indexOf(marker);
  if (markerIndex >= 0) {
    rest = rest.slice(markerIndex + marker.length);
  } else if (rest === "/mcp" || rest.startsWith("/mcp/")) {
    rest = rest.slice("/mcp".length);
  }
  if (rest.length > 1) rest = rest.replace(/\/+$/, "");
  if (!rest || rest === "/") return null;
  return rest.startsWith("/") ? rest : `/${rest}`;
}

export function resourceMetadataUrl(publicBaseUrl: string): string {
  return `${publicBaseUrl.replace(/\/+$/, "")}/.well-known/oauth-protected-resource`;
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

function jsonRes(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...NO_STORE_HEADERS,
      ...extra,
    },
  });
}

function oauthError(
  error: string,
  description: string,
  status = 400,
  extra: Record<string, string> = {},
): Response {
  return jsonRes({ error, error_description: description }, status, extra);
}

function methodNotAllowed(allow: string): Response {
  return jsonRes({ error: "method_not_allowed", error_description: `Use ${allow}.` }, 405, {
    Allow: allow,
  });
}

async function readParams(req: Request): Promise<Record<string, string>> {
  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();
  const raw = await req.text();
  const out: Record<string, string> = {};
  if (contentType.includes("application/json") || raw.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const [key, value] of Object.entries(parsed)) {
          if (typeof value === "string") out[key] = value;
        }
      }
      return out;
    } catch {
      // fall through to form parsing
    }
  }
  for (const [key, value] of new URLSearchParams(raw)) out[key] = value;
  return out;
}

function resolveClientId(req: Request, params: Record<string, string>): string | null {
  const fromBody = (params["client_id"] ?? "").trim();
  if (fromBody) return fromBody;
  const authorization = req.headers.get("authorization") ?? "";
  if (authorization.toLowerCase().startsWith("basic ")) {
    try {
      const decoded = atob(authorization.slice(6).trim());
      const separator = decoded.indexOf(":");
      const rawId = separator >= 0 ? decoded.slice(0, separator) : decoded;
      const clientId = decodeURIComponent(rawId).trim();
      if (clientId) return clientId;
    } catch {
      // ignore malformed Basic credentials
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Data access helpers
// ---------------------------------------------------------------------------

async function findClient(admin: any, clientId: string | null | undefined): Promise<any | null> {
  const id = (clientId ?? "").trim();
  if (!id) return null;
  const { data, error } = await admin
    .from("mcp_oauth_clients")
    .select("client_id, client_name, redirect_uris, grant_types, scope")
    .eq("client_id", id)
    .maybeSingle();
  if (error || !data) return null;
  return data;
}

async function touchClient(admin: any, clientId: string, now: Date): Promise<void> {
  try {
    await admin
      .from("mcp_oauth_clients")
      .update({ last_used_at: now.toISOString() })
      .eq("client_id", clientId);
  } catch {
    // last_used_at is best effort
  }
}

async function verifyUserToken(req: Request, deps: OAuthDeps): Promise<OAuthUser | null> {
  const header = req.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const { data, error } = await deps.admin.auth.getUser(token);
    const user = data?.user;
    if (error || !user?.id) return null;
    return { id: String(user.id), email: typeof user.email === "string" ? user.email : null };
  } catch {
    return null;
  }
}

async function userCanAccessStore(admin: any, userId: string, storeId: string): Promise<boolean> {
  const { data: store, error } = await admin
    .from("stores")
    .select("id, owner_id")
    .eq("id", storeId)
    .maybeSingle();
  if (!error && store && String(store.owner_id) === String(userId)) return true;
  const { data: memberships, error: roleError } = await admin
    .from("user_roles")
    .select("store_id, role")
    .eq("user_id", userId)
    .eq("store_id", storeId)
    .limit(1);
  return !roleError && Array.isArray(memberships) && memberships.length > 0;
}

async function issueTokens(
  admin: any,
  input: {
    clientId: string;
    storeId: string;
    userId: string;
    scope: string;
    familyId: string;
    now: Date;
  },
): Promise<{ ok: true; value: IssuedTokens } | { ok: false }> {
  const accessToken = randomToken(ACCESS_TOKEN_PREFIX, 32);
  const refreshToken = randomToken(REFRESH_TOKEN_PREFIX, 32);
  const accessHash = await sha256Hex(accessToken);
  const refreshHash = await sha256Hex(refreshToken);
  const baseRow = {
    client_id: input.clientId,
    store_id: input.storeId,
    user_id: input.userId,
    scope: input.scope,
    family_id: input.familyId,
    revoked_at: null,
  };
  const { error } = await admin.from("mcp_oauth_tokens").insert([
    {
      ...baseRow,
      token_hash: accessHash,
      token_type: "access",
      expires_at: new Date(input.now.getTime() + ACCESS_TOKEN_TTL_SECONDS * 1000).toISOString(),
    },
    {
      ...baseRow,
      token_hash: refreshHash,
      token_type: "refresh",
      expires_at: new Date(input.now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000).toISOString(),
    },
  ]);
  if (error) return { ok: false };
  return {
    ok: true,
    value: {
      accessToken,
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      scope: input.scope,
    },
  };
}

function tokenResponse(tokens: IssuedTokens): Response {
  return jsonRes({
    access_token: tokens.accessToken,
    token_type: "Bearer",
    expires_in: tokens.expiresIn,
    refresh_token: tokens.refreshToken,
    scope: tokens.scope,
  });
}

async function revokeFamily(admin: any, familyId: string, now: Date): Promise<void> {
  if (!familyId) return;
  try {
    await admin
      .from("mcp_oauth_tokens")
      .update({ revoked_at: now.toISOString() })
      .eq("family_id", familyId)
      .is("revoked_at", null);
  } catch {
    // best effort
  }
}

// ---------------------------------------------------------------------------
// Endpoint handlers
// ---------------------------------------------------------------------------

const DEFAULT_APP_URL = "https://coddz-arabic-merchant-hub.lovable.app";

function appConsentUrl(deps: OAuthDeps, query: string): string {
  const base = (deps.appUrl ?? DEFAULT_APP_URL).replace(/\/+$/, "");
  return `${base}/oauth/authorize${query ? `?${query}` : ""}`;
}

function appRedirect(location: string): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: location, ...NO_STORE_HEADERS },
  });
}

async function handleAuthorizePage(req: Request, deps: OAuthDeps): Promise<Response> {
  const url = new URL(req.url);
  const params = url.searchParams;
  const client = await findClient(deps.admin, params.get("client_id"));
  if (!client) return appRedirect(appConsentUrl(deps, "oauth_error=invalid_client"));

  const redirectUris: string[] = Array.isArray(client.redirect_uris)
    ? client.redirect_uris.map(String)
    : [];
  let redirectUri = params.get("redirect_uri") ?? "";
  if (!redirectUri && redirectUris.length === 1) redirectUri = redirectUris[0] ?? "";
  if (!redirectUri || !redirectUris.includes(redirectUri)) {
    return appRedirect(appConsentUrl(deps, "oauth_error=invalid_redirect_uri"));
  }

  const state = params.get("state");
  const stateParam = state ? { state } : {};
  const redirectError = (error: string, description: string) =>
    appRedirect(
      buildRedirectUrl(redirectUri, {
        error,
        error_description: description,
        ...stateParam,
      }),
    );

  if ((params.get("response_type") ?? "") !== "code") {
    return redirectError("unsupported_response_type", "Only response_type=code is supported.");
  }
  const codeChallenge = params.get("code_challenge") ?? "";
  const codeChallengeMethod = params.get("code_challenge_method") ?? "";
  if (!codeChallenge) {
    return redirectError("invalid_request", "code_challenge is required (PKCE).");
  }
  if (codeChallengeMethod !== "S256") {
    return redirectError("invalid_request", "code_challenge_method must be S256.");
  }
  if (!isValidPkceChallenge(codeChallenge)) {
    return redirectError("invalid_request", "Malformed code_challenge.");
  }
  if (!normalizeRequestedScope(params.get("scope")).ok) {
    return redirectError("invalid_scope", "Only the 'mcp' scope is supported.");
  }
  if (!normalizeResource(params.get("resource"), deps.publicBaseUrl).ok) {
    return redirectError(
      "invalid_target",
      "The requested resource does not match the COD YOU MCP server.",
    );
  }

  const appParams = new URLSearchParams(url.search);
  appParams.set("redirect_uri", redirectUri);
  return appRedirect(appConsentUrl(deps, appParams.toString()));
}

async function handleAuthorizeDecision(
  req: Request,
  deps: OAuthDeps,
  now: Date,
): Promise<Response> {
  const user = await verifyUserToken(req, deps);
  if (!user) return oauthError("invalid_token", "Sign in to COD YOU to continue.", 401);

  const params = await readParams(req);
  const client = await findClient(deps.admin, params["client_id"]);
  if (!client) return oauthError("invalid_client", "Unknown application.", 400);
  const redirectUris: string[] = Array.isArray(client.redirect_uris)
    ? client.redirect_uris.map(String)
    : [];
  const redirectUri = (params["redirect_uri"] ?? "").trim();
  if (!redirectUri || !redirectUris.includes(redirectUri)) {
    return oauthError(
      "invalid_request",
      "redirect_uri is not registered for this application.",
      400,
    );
  }

  const state = (params["state"] ?? "").trim() || null;
  const decision = params["decision"];
  if (decision !== "approve" && decision !== "deny") {
    return oauthError("invalid_request", "decision must be 'approve' or 'deny'.", 400);
  }
  if (decision === "deny") {
    return jsonRes({
      redirect_url: buildRedirectUrl(redirectUri, {
        error: "access_denied",
        error_description: "The user denied the request.",
        state,
      }),
    });
  }

  const codeChallenge = params["code_challenge"] ?? "";
  if (
    !codeChallenge ||
    params["code_challenge_method"] !== "S256" ||
    !isValidPkceChallenge(codeChallenge)
  ) {
    return oauthError("invalid_request", "Missing or invalid PKCE parameters.", 400);
  }
  const scopeResult = normalizeRequestedScope(params["scope"]);
  if (!scopeResult.ok) {
    return oauthError("invalid_scope", "Only the 'mcp' scope is supported.", 400);
  }
  const resourceResult = normalizeResource(params["resource"], deps.publicBaseUrl);
  if (!resourceResult.ok) {
    return oauthError(
      "invalid_target",
      "The requested resource does not match the COD YOU MCP server.",
      400,
    );
  }
  const storeId = (params["store_id"] ?? "").trim();
  if (!storeId) return oauthError("invalid_request", "Select a store to authorize.", 400);
  const allowed = await userCanAccessStore(deps.admin, user.id, storeId);
  if (!allowed) {
    return oauthError("access_denied", "You do not have access to that store.", 403);
  }

  const code = randomToken(AUTH_CODE_PREFIX, 32);
  const { error } = await deps.admin.from("mcp_oauth_codes").insert({
    code_hash: await sha256Hex(code),
    client_id: client.client_id,
    store_id: storeId,
    user_id: user.id,
    redirect_uri: redirectUri,
    scope: scopeResult.scope,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    resource: resourceResult.resource,
    family_id: randomUuid(),
    expires_at: new Date(now.getTime() + AUTH_CODE_TTL_SECONDS * 1000).toISOString(),
    consumed_at: null,
  });
  if (error) {
    return oauthError("server_error", "Could not create the authorization code.", 500);
  }
  await touchClient(deps.admin, client.client_id, now);
  return jsonRes({ redirect_url: buildRedirectUrl(redirectUri, { code, state }) });
}

async function handleClientInfo(req: Request, deps: OAuthDeps): Promise<Response> {
  const clientId = new URL(req.url).searchParams.get("client_id");
  const client = await findClient(deps.admin, clientId);
  if (!client) return oauthError("invalid_client", "Unknown application.", 404);
  return jsonRes({ client_id: client.client_id, client_name: client.client_name });
}

async function handleStores(req: Request, deps: OAuthDeps): Promise<Response> {
  const user = await verifyUserToken(req, deps);
  if (!user) return oauthError("invalid_token", "Sign in to COD YOU to continue.", 401);

  const stores = new Map<string, string>();
  const { data: owned } = await deps.admin
    .from("stores")
    .select("id, name")
    .eq("owner_id", user.id);
  for (const row of Array.isArray(owned) ? owned : []) {
    if (row?.id) stores.set(String(row.id), String(row.name ?? "Store"));
  }
  const { data: roles } = await deps.admin
    .from("user_roles")
    .select("store_id")
    .eq("user_id", user.id);
  const memberIds = [
    ...new Set(
      (Array.isArray(roles) ? roles : [])
        .map((row) => String(row?.store_id ?? ""))
        .filter((id) => id && !stores.has(id)),
    ),
  ];
  if (memberIds.length > 0) {
    const { data: memberStores } = await deps.admin
      .from("stores")
      .select("id, name")
      .in("id", memberIds);
    for (const row of Array.isArray(memberStores) ? memberStores : []) {
      if (row?.id) stores.set(String(row.id), String(row.name ?? "Store"));
    }
  }
  const list = [...stores.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return jsonRes({ stores: list, user: { email: user.email ?? null } });
}

async function handleRegister(req: Request, deps: OAuthDeps, now: Date): Promise<Response> {
  let raw: any;
  try {
    raw = await req.json();
  } catch {
    return oauthError("invalid_client_metadata", "Request body must be JSON.", 400);
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return oauthError("invalid_client_metadata", "Request body must be a JSON object.", 400);
  }
  const redirectUris: string[] = Array.isArray(raw.redirect_uris)
    ? raw.redirect_uris
        .filter((uri: unknown) => typeof uri === "string")
        .map((uri: string) => uri.trim())
    : [];
  if (redirectUris.length === 0) {
    return oauthError("invalid_redirect_uri", "redirect_uris must contain at least one URI.", 400);
  }
  if (redirectUris.length > 10) {
    return oauthError("invalid_redirect_uri", "Too many redirect_uris (max 10).", 400);
  }
  if (redirectUris.some((uri) => !isAllowedRedirectUri(uri))) {
    return oauthError(
      "invalid_redirect_uri",
      "redirect_uris must be https URLs (or http://localhost for local clients) without fragments.",
      400,
    );
  }
  const requestedGrants: string[] =
    Array.isArray(raw.grant_types) && raw.grant_types.length > 0
      ? raw.grant_types.filter((g: unknown) => typeof g === "string")
      : ["authorization_code", "refresh_token"];
  if (!requestedGrants.includes("authorization_code")) {
    return oauthError(
      "invalid_client_metadata",
      "grant_types must include authorization_code.",
      400,
    );
  }
  const grantTypes = SUPPORTED_GRANT_TYPES.filter((grant) => requestedGrants.includes(grant));
  const responseTypes: string[] =
    Array.isArray(raw.response_types) && raw.response_types.length > 0
      ? raw.response_types
      : ["code"];
  if (!responseTypes.includes("code")) {
    return oauthError("invalid_client_metadata", "response_types must include code.", 400);
  }
  const scopeResult = normalizeRequestedScope(typeof raw.scope === "string" ? raw.scope : "");
  if (!scopeResult.ok) {
    return oauthError("invalid_client_metadata", "Unsupported scope.", 400);
  }

  const clientId = `${CLIENT_ID_PREFIX}${randomBytesHex(16)}`;
  const clientName = sanitizeClientName(raw.client_name);
  const { error } = await deps.admin.from("mcp_oauth_clients").insert({
    client_id: clientId,
    client_name: clientName,
    redirect_uris: redirectUris,
    grant_types: grantTypes,
    token_endpoint_auth_method: "none",
    scope: scopeResult.scope,
    software_id: typeof raw.software_id === "string" ? raw.software_id.slice(0, 120) : null,
    created_at: now.toISOString(),
  });
  if (error) return oauthError("server_error", "Could not register the application.", 500);
  return jsonRes(
    {
      client_id: clientId,
      client_id_issued_at: Math.floor(now.getTime() / 1000),
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: grantTypes,
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: scopeResult.scope,
    },
    201,
  );
}

async function handleToken(req: Request, deps: OAuthDeps, now: Date): Promise<Response> {
  const params = await readParams(req);
  const grantType = params["grant_type"] ?? "";
  const clientId = resolveClientId(req, params);

  if (grantType === "authorization_code") {
    if (!clientId) return oauthError("invalid_request", "client_id is required.", 400);
    const code = (params["code"] ?? "").trim();
    const redirectUri = (params["redirect_uri"] ?? "").trim();
    const verifier = (params["code_verifier"] ?? "").trim();
    if (!code || !redirectUri || !verifier) {
      return oauthError(
        "invalid_request",
        "code, redirect_uri and code_verifier are required.",
        400,
      );
    }
    const resourceResult = normalizeResource(params["resource"], deps.publicBaseUrl);
    if (!resourceResult.ok) {
      return oauthError("invalid_target", "resource does not match this server.", 400);
    }
    const { data: codeRow, error: codeError } = await deps.admin
      .from("mcp_oauth_codes")
      .select(
        "id, client_id, store_id, user_id, redirect_uri, scope, code_challenge, code_challenge_method, resource, family_id, expires_at, consumed_at",
      )
      .eq("code_hash", await sha256Hex(code))
      .maybeSingle();
    if (codeError || !codeRow) {
      return oauthError("invalid_grant", "Invalid authorization code.", 400);
    }
    if (String(codeRow.client_id) !== clientId) {
      return oauthError("invalid_grant", "Authorization code was issued to another client.", 400);
    }
    if (codeRow.consumed_at) {
      // A replayed code means it leaked: burn every token minted from it.
      await revokeFamily(deps.admin, String(codeRow.family_id ?? ""), now);
      return oauthError("invalid_grant", "Authorization code has already been used.", 400);
    }
    if (new Date(codeRow.expires_at).getTime() <= now.getTime()) {
      return oauthError("invalid_grant", "Authorization code has expired.", 400);
    }
    if (String(codeRow.redirect_uri) !== redirectUri) {
      return oauthError(
        "invalid_grant",
        "redirect_uri does not match the authorization request.",
        400,
      );
    }
    if (
      codeRow.resource &&
      resourceResult.resource &&
      String(codeRow.resource) !== resourceResult.resource
    ) {
      return oauthError("invalid_grant", "resource does not match the authorization request.", 400);
    }
    if (codeRow.code_challenge_method !== "S256" || !isValidPkceVerifier(verifier)) {
      return oauthError("invalid_grant", "Invalid code_verifier.", 400);
    }
    const computedChallenge = await pkceS256(verifier);
    if (!constantTimeEqual(computedChallenge, String(codeRow.code_challenge))) {
      return oauthError("invalid_grant", "PKCE verification failed.", 400);
    }
    const consumed = await deps.admin
      .from("mcp_oauth_codes")
      .update({ consumed_at: now.toISOString() })
      .eq("id", codeRow.id)
      .is("consumed_at", null)
      .select("id");
    if (consumed.error || !Array.isArray(consumed.data) || consumed.data.length === 0) {
      return oauthError("invalid_grant", "Authorization code has already been used.", 400);
    }
    const issued = await issueTokens(deps.admin, {
      clientId,
      storeId: String(codeRow.store_id),
      userId: String(codeRow.user_id),
      scope: OAUTH_SCOPE,
      familyId: String(codeRow.family_id || randomUuid()),
      now,
    });
    if (!issued.ok) return oauthError("server_error", "Could not issue tokens.", 500);
    return tokenResponse(issued.value);
  }

  if (grantType === "refresh_token") {
    if (!clientId) return oauthError("invalid_request", "client_id is required.", 400);
    const rawRefresh = (params["refresh_token"] ?? "").trim();
    if (!rawRefresh) return oauthError("invalid_request", "refresh_token is required.", 400);
    const { data: row, error: rowError } = await deps.admin
      .from("mcp_oauth_tokens")
      .select(
        "id, token_type, client_id, store_id, user_id, scope, family_id, expires_at, revoked_at",
      )
      .eq("token_hash", await sha256Hex(rawRefresh))
      .maybeSingle();
    if (rowError || !row || row.token_type !== "refresh") {
      return oauthError("invalid_grant", "Invalid refresh token.", 400);
    }
    if (String(row.client_id) !== clientId) {
      return oauthError("invalid_grant", "Refresh token was issued to another client.", 400);
    }
    if (row.revoked_at) {
      // Reuse of a rotated token: revoke the whole family.
      await revokeFamily(deps.admin, String(row.family_id ?? ""), now);
      return oauthError("invalid_grant", "Refresh token has been revoked.", 400);
    }
    if (new Date(row.expires_at).getTime() <= now.getTime()) {
      return oauthError("invalid_grant", "Refresh token has expired.", 400);
    }
    const scopeResult = normalizeRequestedScope(
      params["scope"] !== undefined ? params["scope"] : String(row.scope ?? ""),
    );
    if (!scopeResult.ok) {
      return oauthError("invalid_scope", "Only the 'mcp' scope is supported.", 400);
    }
    const rotated = await deps.admin
      .from("mcp_oauth_tokens")
      .update({ revoked_at: now.toISOString() })
      .eq("id", row.id)
      .is("revoked_at", null)
      .select("id");
    if (rotated.error || !Array.isArray(rotated.data) || rotated.data.length === 0) {
      return oauthError("invalid_grant", "Refresh token has already been used.", 400);
    }
    const issued = await issueTokens(deps.admin, {
      clientId,
      storeId: String(row.store_id),
      userId: String(row.user_id),
      scope: scopeResult.scope,
      familyId: String(row.family_id || randomUuid()),
      now,
    });
    if (!issued.ok) return oauthError("server_error", "Could not issue tokens.", 500);
    return tokenResponse(issued.value);
  }

  return oauthError(
    "unsupported_grant_type",
    "Supported grant types: authorization_code, refresh_token.",
    400,
  );
}

async function handleRevoke(req: Request, deps: OAuthDeps, now: Date): Promise<Response> {
  const params = await readParams(req);
  const raw = (params["token"] ?? "").trim();
  if (!raw) return jsonRes({});
  const clientId = resolveClientId(req, params);
  const { data: row } = await deps.admin
    .from("mcp_oauth_tokens")
    .select("id, client_id, family_id, token_type")
    .eq("token_hash", await sha256Hex(raw))
    .maybeSingle();
  if (row && (!clientId || String(row.client_id) === clientId)) {
    if (row.token_type === "refresh") {
      await revokeFamily(deps.admin, String(row.family_id ?? ""), now);
    } else {
      await deps.admin
        .from("mcp_oauth_tokens")
        .update({ revoked_at: now.toISOString() })
        .eq("id", row.id);
    }
  }
  return jsonRes({});
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export async function handleOAuthRequest(
  req: Request,
  subPath: string,
  deps: OAuthDeps,
): Promise<Response> {
  const method = req.method.toUpperCase();
  const now = deps.now ? deps.now() : new Date();
  const path = subPath.length > 1 ? subPath.replace(/\/+$/, "") : subPath;

  if (PROTECTED_RESOURCE_METADATA_PATHS.includes(path)) {
    if (method !== "GET") return methodNotAllowed("GET");
    return jsonRes(buildProtectedResourceMetadata(deps.publicBaseUrl));
  }
  if (AUTHORIZATION_SERVER_METADATA_PATHS.includes(path)) {
    if (method !== "GET") return methodNotAllowed("GET");
    return jsonRes(buildAuthorizationServerMetadata(deps.publicBaseUrl));
  }

  switch (path) {
    case "/oauth/authorize":
      if (method === "GET") return handleAuthorizePage(req, deps);
      if (method === "POST") return handleAuthorizeDecision(req, deps, now);
      return methodNotAllowed("GET, POST");
    case "/oauth/client-info":
      if (method !== "GET") return methodNotAllowed("GET");
      return handleClientInfo(req, deps);
    case "/oauth/stores":
      if (method !== "GET") return methodNotAllowed("GET");
      return handleStores(req, deps);
    case "/oauth/token":
      if (method !== "POST") return methodNotAllowed("POST");
      return handleToken(req, deps, now);
    case "/oauth/register":
      if (method !== "POST") return methodNotAllowed("POST");
      return handleRegister(req, deps, now);
    case "/oauth/revoke":
      if (method !== "POST") return methodNotAllowed("POST");
      return handleRevoke(req, deps, now);
    default:
      return oauthError("not_found", `Unknown OAuth endpoint: ${path}`, 404);
  }
}
