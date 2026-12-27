const PROJECT_URL = (
  import.meta.env["VITE_SUPABASE_URL"] || "https://lxfgczdincyjtmfpyecm.supabase.co"
).replace(/\/+$/, "");

export const ENDPOINTS = {
  api: `${PROJECT_URL}/functions/v1/ingest-order`,
  shopify: `${PROJECT_URL}/functions/v1/ingest-shopify`,
  woocommerce: `${PROJECT_URL}/functions/v1/ingest-woocommerce`,
  chargily: `${PROJECT_URL}/functions/v1/ingest-order?provider=chargily`,
  mcp: `${PROJECT_URL}/functions/v1/mcp`,
};
