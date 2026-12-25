import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk } from "../_shared/helpers.ts";
import {
  authenticateStore,
  handleCarrierRequest,
  loadCarrierContext,
  readJsonObject,
  requireNonEmptyString,
  writeCarrierLog,
} from "../_shared/carriers/server.ts";
import { CarrierHttpError } from "../_shared/carriers/http.ts";
import { safeCarrierError } from "../_shared/carriers/http.ts";
import { guessAirtableMapping, type AirtableMapping } from "../_shared/airtable.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CARRIER = "airtable";
const AIRTABLE_BASE = "https://api.airtable.com/v0";

async function airtableFetch(token: string, path: string): Promise<{ status: number; data: any }> {
  const res = await fetch(`${AIRTABLE_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}`, accept: "application/json" },
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (res.status === 401 || res.status === 403) {
    throw new CarrierHttpError(res.status, "invalidApiKey");
  }
  if (!res.ok) throw new CarrierHttpError(res.status, "generic");
  return { status: res.status, data };
}

async function resolveToken(
  admin: any,
  storeId: string,
  body: Record<string, unknown>,
): Promise<string> {
  const supplied = body["token"];
  if (typeof supplied === "string" && supplied.trim()) return supplied.trim();
  const ctx = await loadCarrierContext(admin, storeId, CARRIER);
  const token = ctx.credentials["token"];
  if (typeof token !== "string" || !token.trim()) {
    throw new CarrierHttpError(0, "noCredentials");
  }
  return token.trim();
}

Deno.serve((req) =>
  handleCarrierRequest(req, "POST", async (req, cors) => {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const body = await readJsonObject(req);
    const auth = await authenticateStore(
      req,
      admin,
      body["store_id"] ?? req.headers.get("x-carrier-store-id"),
      { roles: ["owner", "manager"] },
    );
    const action = String(body["action"] ?? "listBases");

    try {
      if (action === "listBases") {
        const token = await resolveToken(admin, auth.storeId, body);
        const { data } = await airtableFetch(token, "/meta/bases");
        const bases = ((data?.bases ?? []) as any[]).map((b) => ({
          id: String(b.id),
          name: String(b.name ?? b.id),
          permissionLevel: b.permissionLevel ?? null,
        }));
        return jsonOk({ bases }, 200, cors);
      }

      if (action === "listTables") {
        const token = await resolveToken(admin, auth.storeId, body);
        const baseId = requireNonEmptyString(body["baseId"] ?? body["base_id"]);
        const { data } = await airtableFetch(
          token,
          `/meta/bases/${encodeURIComponent(baseId)}/tables`,
        );
        const tables = ((data?.tables ?? []) as any[]).map((t) => ({
          id: String(t.id),
          name: String(t.name ?? t.id),
          primaryFieldId: t.primaryFieldId ?? null,
          fields: ((t.fields ?? []) as any[]).map((f) => ({
            id: String(f.id),
            name: String(f.name),
            type: String(f.type ?? ""),
          })),
        }));
        const guessedByTable: Record<string, ReturnType<typeof guessAirtableMapping>> = {};
        for (const table of tables) {
          guessedByTable[table.id] = guessAirtableMapping(table.fields ?? []);
        }
        return jsonOk({ tables, guessedByTable }, 200, cors);
      }

      if (action === "save") {
        const token = await resolveToken(admin, auth.storeId, body);
        const baseId = requireNonEmptyString(body["baseId"] ?? body["base_id"]);
        const tableId = requireNonEmptyString(body["tableId"] ?? body["table_id"]);
        const mapping = (body["mapping"] ?? {}) as AirtableMapping;
        // Verify the token can read this base before storing anything.
        await airtableFetch(token, `/meta/bases/${encodeURIComponent(baseId)}/tables`);

        const caller = createClient(SUPABASE_URL, SERVICE_ROLE, {
          global: { headers: { Authorization: `Bearer ${auth.accessToken}` } },
        });
        const { error: rpcError } = await caller.rpc("set_carrier_credentials", {
          p_store_id: auth.storeId,
          p_carrier: CARRIER,
          p_credentials: { token },
          p_settings: { baseId, tableId, mapping },
        });
        if (rpcError) {
          // Log the real DB error server-side (visible in carrier_logs) so an
          // RPC allowlist/constraint rejection is diagnosable, then surface a
          // clear Airtable-specific message to the merchant.
          await writeCarrierLog(admin, {
            storeId: auth.storeId,
            carrier: CARRIER,
            action: "connect",
            status: "error",
            message: `rpc:${String(rpcError.code ?? "")}:${String(rpcError.message ?? "").slice(0, 400)}`,
          });
          throw new CarrierHttpError(0, "airtableSaveFailed");
        }

        const { error: updateError } = await admin
          .from("carrier_connections")
          .update({
            status: "active",
            last_checked_at: new Date().toISOString(),
            last_error: null,
          })
          .eq("store_id", auth.storeId)
          .eq("carrier", CARRIER);
        if (updateError) {
          await writeCarrierLog(admin, {
            storeId: auth.storeId,
            carrier: CARRIER,
            action: "connect",
            status: "error",
            message: `update:${String((updateError as any).code ?? "")}:${String((updateError as any).message ?? "").slice(0, 400)}`,
          });
          throw new CarrierHttpError(0, "airtableSaveFailed");
        }

        const { data: savedRow } = await admin
          .from("carrier_connections")
          .select("id, status")
          .eq("store_id", auth.storeId)
          .eq("carrier", CARRIER)
          .maybeSingle();
        if (!savedRow) {
          await writeCarrierLog(admin, {
            storeId: auth.storeId,
            carrier: CARRIER,
            action: "connect",
            status: "error",
            message: "connection row missing after set_carrier_credentials rpc",
          });
          throw new CarrierHttpError(0, "airtableSaveFailed");
        }

        await writeCarrierLog(admin, {
          storeId: auth.storeId,
          carrier: CARRIER,
          action: "connect",
          status: "ok",
        });
        return jsonOk({ ok: true }, 200, cors);
      }

      throw new CarrierHttpError(0, "invalidInput");
    } catch (error) {
      await writeCarrierLog(admin, {
        storeId: auth.storeId,
        carrier: CARRIER,
        action: "connect",
        status: "error",
        message: safeCarrierError(error),
      });
      throw error;
    }
  }),
);
