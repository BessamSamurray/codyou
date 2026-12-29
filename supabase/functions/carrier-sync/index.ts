import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk } from "../_shared/helpers.ts";
import { getCarrier, isKnownCarrier } from "../_shared/carriers/registry.ts";
import type { CarrierKey } from "../_shared/carriers/types.ts";
import { CARRIER_MESSAGES } from "../_shared/carriers/messages.ts";
import { safeCarrierError } from "../_shared/carriers/http.ts";
import {
  applyStatusUpdate,
  authenticateStore,
  checkRateLimit,
  handleCarrierRequest,
  loadCarrierContext,
  readJsonObject,
  requireUuid,
  writeCarrierLog,
} from "../_shared/carriers/server.ts";
import { CarrierHttpError } from "../_shared/carriers/http.ts";
import { isAutosyncRequest } from "../_shared/airtable.ts";
import { runBulkSync } from "../_shared/carriers/bulk-sync.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve((req) =>
  handleCarrierRequest(req, "POST", async (req, cors) => {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const body = await readJsonObject(req);

    // ---- Scheduled (bulk) mode: pg_cron posts { all: true } with service role key.
    if (isAutosyncRequest(req.headers.get("authorization"), SERVICE_ROLE, body)) {
      try {
        const result = await runBulkSync(admin);
        return jsonOk({ all: true, ...result }, 200, cors);
      } catch (e) {
        return jsonOk(
          { all: true, error: safeCarrierError(e) },
          500,
          cors,
        );
      }
    }

    // ---- Store mode: the merchant's JWT, single shipment.
    const auth = await authenticateStore(req, admin, body["store_id"] ?? body["storeId"]);
    const shipmentId = requireUuid(body["shipment_id"] ?? body["shipmentId"]);

    const { data: shipment, error: shipmentError } = await admin
      .from("shipments")
      .select("*")
      .eq("id", shipmentId)
      .eq("store_id", auth.storeId)
      .maybeSingle();
    if (shipmentError || !shipment) throw new CarrierHttpError(0, "notFound");
    const carrierKeyRaw: unknown = shipment["carrier_key"];
    const CARRIER: CarrierKey =
      typeof carrierKeyRaw === "string" && isKnownCarrier(carrierKeyRaw)
        ? carrierKeyRaw
        : "zrexpress";
    const providerId = shipment["provider_id"];
    if (typeof providerId !== "string" || !providerId) {
      throw new CarrierHttpError(0, "trackingMissing");
    }

    await checkRateLimit(admin, auth.storeId, CARRIER, "sync");

    const adapter = getCarrier(CARRIER);
    if (!adapter) throw new CarrierHttpError(0, "generic");
    const context = await loadCarrierContext(admin, auth.storeId, CARRIER);

    let mapping;
    try {
      const parcel = await adapter.getParcel(context, providerId);
      mapping = adapter.mapStatus({
        stateRaw: parcel.stateRaw,
        situationRaw: parcel.situationRaw,
        isReturn: parcel.isReturn,
      });
      await applyStatusUpdate(admin, { storeId: auth.storeId, shipment, mapping });
    } catch (error) {
      await writeCarrierLog(admin, {
        storeId: auth.storeId,
        carrier: CARRIER,
        action: "sync",
        status: "error",
        message: safeCarrierError(error),
        orderId: typeof shipment["order_id"] === "string" ? shipment["order_id"] : null,
      });
      throw error;
    }

    const { data: updated } = await admin
      .from("shipments")
      .select("*")
      .eq("id", shipmentId)
      .eq("store_id", auth.storeId)
      .maybeSingle();

    await writeCarrierLog(admin, {
      storeId: auth.storeId,
      carrier: CARRIER,
      action: "sync",
      status: "ok",
      message:
        mapping.raw && mapping.providerStatus === "unknown"
          ? `raw_state=${mapping.raw}`.slice(0, 500)
          : null,
      orderId: typeof shipment["order_id"] === "string" ? shipment["order_id"] : null,
    });

    return jsonOk({ shipment: updated, mapping, message: CARRIER_MESSAGES.syncSuccess }, 200, cors);
  }),
);
