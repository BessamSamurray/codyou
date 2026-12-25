import { corsHeaders, jsonOk } from "../_shared/helpers.ts";

const MAPBOX_PUBLIC_TOKEN = (Deno.env.get("MAPBOX_PUBLIC_TOKEN") ?? "").trim();

Deno.serve((req) => {
  const cors = corsHeaders(req.headers.get("Origin") ?? undefined);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "GET" && req.method !== "POST") {
    return jsonOk({ error: "Method not allowed" }, 405, cors);
  }
  return jsonOk({ mapboxToken: MAPBOX_PUBLIC_TOKEN }, 200, {
    ...cors,
    "Cache-Control": "public, max-age=300",
  });
});
