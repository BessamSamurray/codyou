// COD YOU MCP server (Streamable HTTP transport, stateless JSON responses) with
// an OAuth 2.1 authorization server for clients like ChatGPT.
//
//   POST /functions/v1/mcp                      MCP JSON-RPC (API key or OAuth access token)
//   GET  /functions/v1/mcp/.well-known/oauth-protected-resource
//   GET  /functions/v1/mcp/.well-known/oauth-authorization-server
//   GET  /functions/v1/mcp/oauth/authorize       validates + redirects to the app consent page
//   POST /functions/v1/mcp/oauth/authorize       consent decision from the app (user JWT)
//   POST /functions/v1/mcp/oauth/token          code + refresh token grants (PKCE)
//   POST /functions/v1/mcp/oauth/register       dynamic client registration
//   POST /functions/v1/mcp/oauth/revoke
//
// verify_jwt = false in supabase/config.toml because credentials are API keys
// or OAuth tokens validated inside the function, not Supabase JWTs.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/helpers.ts";
import { authenticateMcpToken, extractApiKey } from "../_shared/mcp/auth.ts";
import {
  extractOAuthSubPath,
  handleOAuthRequest,
  resourceMetadataUrl,
} from "../_shared/mcp/oauth-server.ts";
import { resolvePublicBaseUrl } from "../_shared/mcp/oauth.ts";
import { handleMcpRequest, parseErrorResponse } from "../_shared/mcp/protocol.ts";
import { createMcpHandler } from "../_shared/mcp/server.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLIC_BASE_URL = resolvePublicBaseUrl(SUPABASE_URL, Deno.env.get("MCP_PUBLIC_BASE_URL"));
const APP_URL = (Deno.env.get("CODYOU_APP_URL") ?? "https://coddz-arabic-merchant-hub.lovable.app").replace(
  /\/+$/,
  "",
);

const RATE_LIMIT_PER_MINUTE = 120;
const RATE_WINDOW_MS = 60_000;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(storeId: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_WINDOW_MS;
  const recent = (rateBuckets.get(storeId) ?? []).filter((t) => t > windowStart);
  if (recent.length >= RATE_LIMIT_PER_MINUTE) {
    rateBuckets.set(storeId, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(storeId, recent);
  if (rateBuckets.size > 500) {
    for (const [key, times] of rateBuckets) {
      if (!times.some((t) => t > windowStart)) rateBuckets.delete(key);
    }
  }
  return false;
}

function mcpCors(origin: string | undefined): Record<string, string> {
  const headers = corsHeaders(origin, { permissive: true });
  headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
  headers["Access-Control-Allow-Headers"] =
    `${headers["Access-Control-Allow-Headers"]}, Accept, Mcp-Protocol-Version, Mcp-Session-Id`;
  return headers;
}

function jsonResponse(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });
}

Deno.serve(async (req) => {
  const cors = mcpCors(req.headers.get("origin") ?? undefined);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

  const subPath = extractOAuthSubPath(new URL(req.url).pathname);
  if (subPath) {
    const oauthResponse = await handleOAuthRequest(req, subPath, {
      admin,
      publicBaseUrl: PUBLIC_BASE_URL,
      appUrl: APP_URL,
    });
    const headers = new Headers(oauthResponse.headers);
    for (const [name, value] of Object.entries(cors)) {
      if (!headers.has(name)) headers.set(name, value);
    }
    return new Response(oauthResponse.body, { status: oauthResponse.status, headers });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({
        error: "Method not allowed. MCP is served over POST (Streamable HTTP, JSON responses).",
      }),
      {
        status: 405,
        headers: { "Content-Type": "application/json", Allow: "POST, OPTIONS", ...cors },
      },
    );
  }

  const auth = await authenticateMcpToken(admin, extractApiKey(req.headers));
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.message }), {
      status: auth.status,
      headers: {
        "Content-Type": "application/json",
        "WWW-Authenticate": `Bearer realm="codyou", resource_metadata="${resourceMetadataUrl(PUBLIC_BASE_URL)}"`,
        ...cors,
      },
    });
  }

  if (isRateLimited(auth.storeId)) {
    return new Response(
      JSON.stringify({ error: "Rate limit exceeded (120 requests/minute). Retry shortly." }),
      {
        status: 429,
        headers: { "Content-Type": "application/json", "Retry-After": "60", ...cors },
      },
    );
  }

  let payload: unknown;
  try {
    const raw = await req.text();
    payload = JSON.parse(raw);
  } catch {
    return jsonResponse(parseErrorResponse(), 400, cors);
  }

  const handler = createMcpHandler({
    client: admin,
    ctx: { storeId: auth.storeId, userId: auth.userId },
  });
  const result = await handleMcpRequest(handler, payload);
  if (result.status === 202) {
    return new Response(null, { status: 202, headers: cors });
  }
  return jsonResponse(result.body, result.status, cors);
});
