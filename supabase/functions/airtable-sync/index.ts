import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createOrder, jsonOk, validateOrderBody } from "../_shared/helpers.ts";
import {
  isAutosyncRequest,
  mapRecordToOrderBody,
  type AirtableMapping,
} from "../_shared/airtable.ts";
import {
  authenticateStore,
  handleCarrierRequest,
  loadCarrierContext,
  readJsonObject,
  writeCarrierLog,
} from "../_shared/carriers/server.ts";
import { CarrierHttpError, safeCarrierError } from "../_shared/carriers/http.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CARRIER = "airtable";
const SOURCE = "airtable";
const AIRTABLE_BASE = "https://api.airtable.com/v0";
const MAX_RECORDS = 5000;

interface SyncResult {
  created: number;
  duplicates: number;
  failed: number;
  fetched: number;
  errors: string[];
}

/** Imports every record of one store's linked Airtable table as orders. */
async function syncStore(admin: any, storeId: string): Promise<SyncResult> {
  const context = await loadCarrierContext(admin, storeId, CARRIER);
  const token = String(context.credentials["token"] ?? "").trim();
  if (!token) throw new CarrierHttpError(0, "noCredentials");
  const baseId = String(context.settings["baseId"] ?? "");
  const tableId = String(context.settings["tableId"] ?? "");
  const mapping = (context.settings["mapping"] ?? {}) as AirtableMapping;
  if (!baseId || !tableId) throw new CarrierHttpError(0, "invalidInput");

  let created = 0;
  let duplicates = 0;
  let failed = 0;
  const errors: string[] = [];

  try {
    let offset: string | undefined;
    let fetched = 0;
    do {
      const params = new URLSearchParams({ pageSize: "100" });
      if (offset) params.set("offset", offset);
      const res = await fetch(
        `${AIRTABLE_BASE}/${encodeURIComponent(baseId)}/${encodeURIComponent(tableId)}?${params}`,
        { headers: { Authorization: `Bearer ${token}`, accept: "application/json" } },
      );
      if (res.status === 401 || res.status === 403) {
        throw new CarrierHttpError(res.status, "authFailed");
      }
      if (!res.ok) throw new CarrierHttpError(res.status, "generic");
      const data: any = await res.json().catch(() => null);
      const records: any[] = Array.isArray(data?.records) ? data.records : [];
      offset = typeof data?.offset === "string" ? data.offset : undefined;

      for (const record of records) {
        if (fetched >= MAX_RECORDS) break;
        fetched += 1;
        const orderBody = mapRecordToOrderBody(record, mapping);
        const validation = validateOrderBody(orderBody, {
          allowUnverifiedWilaya: true,
        });
        if (!validation.ok) {
          failed += 1;
          if (errors.length < 5) errors.push(`${record.id}: ${validation.message}`);
          continue;
        }
        try {
          const result = await createOrder(
            admin,
            storeId,
            validation.order,
            SOURCE,
            validation.externalId ?? record.id,
            record,
          );
          if (result.duplicate) duplicates += 1;
          else created += 1;
        } catch (e) {
          failed += 1;
          if (errors.length < 5) {
            errors.push(`${record.id}: ${safeCarrierError(e)}`);
          }
        }
      }
    } while (offset && fetched < MAX_RECORDS);

    await writeCarrierLog(admin, {
      storeId,
      carrier: CARRIER,
      action: "sync",
      status: failed === 0 ? "ok" : "error",
      ...(failed === 0
        ? {}
        : {
            message: errors[0] ? `${failed} failed: ${errors[0]}` : `${failed} failed`,
          }),
    });
    return { created, duplicates, failed, fetched, errors };
  } catch (error) {
    await writeCarrierLog(admin, {
      storeId,
      carrier: CARRIER,
      action: "sync",
      status: "error",
      message: safeCarrierError(error),
    });
    throw error;
  }
}

Deno.serve((req) =>
  handleCarrierRequest(req, "POST", async (req, cors) => {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const body = await readJsonObject(req);

    // Internal bulk mode: invoked by the pg_cron schedule with the service
    // role key. Syncs every store that has an active Airtable connection.
    if (isAutosyncRequest(req.headers.get("authorization"), SERVICE_ROLE, body)) {
      const { data: connections, error: listError } = await admin
        .from("carrier_connections")
        .select("store_id")
        .eq("carrier", CARRIER)
        .eq("status", "active");
      if (listError) throw new CarrierHttpError(0, "generic");

      const rows = connections ?? [];
      let created = 0;
      let duplicates = 0;
      let failed = 0;
      let fetched = 0;
      let storesSynced = 0;
      let storesFailed = 0;
      const errors: string[] = [];
      for (const row of rows) {
        try {
          const result = await syncStore(admin, String(row.store_id));
          created += result.created;
          duplicates += result.duplicates;
          failed += result.failed;
          fetched += result.fetched;
          for (const message of result.errors) {
            if (errors.length < 10) errors.push(message);
          }
          storesSynced += 1;
        } catch (e) {
          storesFailed += 1;
          if (errors.length < 10) {
            errors.push(`${String(row.store_id)}: ${safeCarrierError(e)}`);
          }
        }
      }
      return jsonOk(
        {
          all: true,
          stores: rows.length,
          storesSynced,
          storesFailed,
          created,
          duplicates,
          failed,
          fetched,
          errors,
        },
        200,
        cors,
      );
    }

    const auth = await authenticateStore(
      req,
      admin,
      body["store_id"] ?? req.headers.get("x-carrier-store-id"),
      { roles: ["owner", "manager"] },
    );
    const result = await syncStore(admin, auth.storeId);
    return jsonOk(result, 200, cors);
  }),
);
