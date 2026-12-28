import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk } from "../_shared/helpers.ts";
import { CarrierHttpError } from "../_shared/carriers/http.ts";
import { resolveShipmentLabel } from "../_shared/carriers/label.ts";
import {
  authenticateStore,
  handleCarrierRequest,
  readJsonObject,
  requireUuid,
} from "../_shared/carriers/server.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve((req) =>
  handleCarrierRequest(req, "POST", async (req, cors) => {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const body = await readJsonObject(req);
    const auth = await authenticateStore(req, admin, body["store_id"]);
    const shipmentId = requireUuid(body["shipment_id"] ?? body["shipmentId"]);

    const { data: shipment, error: shipmentError } = await admin
      .from("shipments")
      .select("*")
      .eq("id", shipmentId)
      .eq("store_id", auth.storeId)
      .maybeSingle();
    if (shipmentError || !shipment) throw new CarrierHttpError(0, "notFound");

    const result = await resolveShipmentLabel({ admin, storeId: auth.storeId, shipment });
    return jsonOk({ label_url: result.labelUrl, refreshed: result.refreshed }, 200, cors);
  }),
);
