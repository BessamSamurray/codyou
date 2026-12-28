// Label resolution shared by the carrier-label Edge Function. Pure (no Deno APIs) so it is unit-testable.
import { getCarrier, isKnownCarrier } from "./registry.ts";
import { CarrierHttpError, safeCarrierError } from "./http.ts";
import { CARRIER_MESSAGES } from "./messages.ts";
import { checkRateLimit, loadCarrierContext, writeCarrierLog } from "./server.ts";
import type { CarrierKey, CarrierRequestContext } from "./types.ts";

// Carrier label URLs (e.g. ZR Express Azure blobs) carry a short-lived SAS token (~65 min).
const FRESH_MARGIN_MS = 2 * 60 * 1000;

/**
 * Returns when an http(s) label URL expires, or null when it never expires
 * (data: URLs, URLs without a SAS `se` parameter). Unparseable URLs count as expired.
 */
export function labelUrlExpiresAt(url: string): number | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 0;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  const se = parsed.searchParams.get("se");
  if (!se) return null;
  const expiresAt = Date.parse(se);
  return Number.isFinite(expiresAt) ? expiresAt : 0;
}

export function isFreshLabelUrl(url: string | null | undefined, nowMs = Date.now()): boolean {
  const value = typeof url === "string" ? url.trim() : "";
  if (!value) return false;
  const expiresAt = labelUrlExpiresAt(value);
  if (expiresAt === null) return true;
  return expiresAt - nowMs > FRESH_MARGIN_MS;
}

export interface ShipmentLabelResult {
  labelUrl: string;
  refreshed: boolean;
}

/** Reuses the stored label when it is still valid, otherwise regenerates it from the carrier. */
export async function resolveShipmentLabel(params: {
  admin: any;
  storeId: string;
  shipment: Record<string, unknown>;
  fetchImpl?: typeof fetch;
  now?: () => number;
}): Promise<ShipmentLabelResult> {
  const { admin, storeId, shipment } = params;
  const nowMs = (params.now ?? Date.now)();
  const storedRaw = shipment["label_url"];
  const stored = typeof storedRaw === "string" ? storedRaw.trim() : "";
  const carrierRaw = shipment["carrier_key"];
  const carrier: CarrierKey | null = isKnownCarrier(carrierRaw) ? carrierRaw : null;
  const adapter = carrier ? getCarrier(carrier) : null;

  // Manually created shipments have no carrier account to regenerate from.
  if (!carrier || !adapter) {
    if (stored) return { labelUrl: stored, refreshed: false };
    throw new CarrierHttpError(0, "labelFailed");
  }
  if (stored && isFreshLabelUrl(stored, nowMs)) {
    return { labelUrl: stored, refreshed: false };
  }

  const trackingRaw = shipment["tracking_number"];
  const tracking = typeof trackingRaw === "string" ? trackingRaw.trim() : "";
  if (!tracking) throw new CarrierHttpError(0, "trackingMissing");
  const orderIdRaw = shipment["order_id"];
  const orderId = typeof orderIdRaw === "string" ? orderIdRaw : null;

  await checkRateLimit(admin, storeId, carrier, "label");
  const loaded = await loadCarrierContext(admin, storeId, carrier);
  const context: CarrierRequestContext = {
    credentials: loaded.credentials,
    settings: loaded.settings,
    ...(params.fetchImpl ? { fetchImpl: params.fetchImpl } : {}),
  };

  let fresh: string | null = null;
  try {
    fresh = await adapter.generateLabel(context, tracking);
  } catch (error) {
    await writeCarrierLog(admin, {
      storeId,
      carrier,
      action: "label",
      status: "error",
      message: safeCarrierError(error),
      orderId,
    });
    throw error;
  }
  if (!fresh) {
    await writeCarrierLog(admin, {
      storeId,
      carrier,
      action: "label",
      status: "error",
      message: CARRIER_MESSAGES.labelFailed,
      orderId,
    });
    throw new CarrierHttpError(0, "labelFailed");
  }

  const { error: updateError } = await admin
    .from("shipments")
    .update({ label_url: fresh })
    .eq("id", String(shipment["id"] ?? ""))
    .eq("store_id", storeId);
  if (updateError) throw new CarrierHttpError(0, "generic");

  await writeCarrierLog(admin, { storeId, carrier, action: "label", status: "ok", orderId });
  return { labelUrl: fresh, refreshed: true };
}
