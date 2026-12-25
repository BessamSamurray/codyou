import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonOk } from "../_shared/helpers.ts";
import {
  authenticateStore,
  handleCarrierRequest,
  quoteCarrierDelivery,
  readJsonObject,
  requireNonEmptyString,
} from "../_shared/carriers/server.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve((req) =>
  handleCarrierRequest(req, "POST", async (req, cors) => {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const body = await readJsonObject(req);
    const auth = await authenticateStore(req, admin, body["store_id"]);
    const wilaya = requireNonEmptyString(body["wilaya"]);
    const communeRaw = body["commune"];
    const commune = typeof communeRaw === "string" && communeRaw.trim() ? communeRaw.trim() : null;
    const typeRaw = body["delivery_type"];
    const deliveryType: "home" | "desk" =
      typeRaw === "desk" || typeRaw === "stopdesk" ? "desk" : "home";

    const quote = await quoteCarrierDelivery(admin, auth.storeId, body["carrier"], {
      wilaya,
      commune,
      deliveryType,
    });
    return jsonOk({ ok: true, ...quote, currency: "DZD" }, 200, cors);
  }),
);
