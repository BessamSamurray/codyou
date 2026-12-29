// Pure bulk-sync helpers for the scheduled parcel status sync.
// Extracted from carrier-sync/index.ts so the logic is unit-testable.
import { getCarrier, isKnownCarrier } from "./registry.ts";
import type { CarrierKey } from "./types.ts";
import { safeCarrierError } from "./http.ts";
import {
  applyStatusUpdate,
  checkRateLimit,
  loadCarrierContext,
  writeCarrierLog,
} from "./server.ts";

export const BULK_BATCH_SIZE = 10;
export const BULK_BATCH_DELAY_MS = 200;
export const BULK_EXCLUDED_STATUSES = ["delivered", "returned", "canceled"];

export interface BulkSyncResult {
  stores: number;
  shipments: number;
  synced: number;
  failed: number;
  errors: string[];
}

export interface BulkSyncDeps {
  /** Injectable sleep for tests (default real setTimeout). */
  sleep?: (ms: number) => Promise<void>;
  /** Injectable clock for tests. */
  now?: () => Date;
}

export async function runBulkSync(admin: any, deps: BulkSyncDeps = {}): Promise<BulkSyncResult> {
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  const { data: shipments, error: listError } = await admin
    .from("shipments")
    .select("*")
    .not("status", "in", `('${BULK_EXCLUDED_STATUSES.join("','")}')`)
    .not("provider_id", "is", null);

  if (listError) throw new Error("generic");

  const rows = (shipments ?? []) as Record<string, unknown>[];

  // Group by store_id + carrier_key
  const groups = new Map<string, Record<string, unknown>[]>();
  for (const s of rows) {
    const storeId = String(s["store_id"] ?? "");
    const carrierKey = String(s["carrier_key"] ?? "zrexpress");
    const key = `${storeId}::${carrierKey}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(s);
  }

  let synced = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const [groupKey, groupShipments] of groups) {
    const [storeId, carrierKeyRaw] = groupKey.split("::");
    const carrierKey: CarrierKey = isKnownCarrier(carrierKeyRaw) ? carrierKeyRaw : "zrexpress";

    let context: {
      credentials: Record<string, unknown>;
      settings: Record<string, unknown>;
    } | null = null;
    try {
      context = await loadCarrierContext(admin, storeId, carrierKey);
    } catch (e) {
      failed += groupShipments.length;
      if (errors.length < 10) errors.push(`${storeId}: ${safeCarrierError(e)}`);
      await writeCarrierLog(admin, {
        storeId,
        carrier: carrierKey,
        action: "sync",
        status: "error",
        message: safeCarrierError(e),
      });
      continue;
    }

    const adapter = getCarrier(carrierKey);
    if (!adapter) {
      failed += groupShipments.length;
      if (errors.length < 10) errors.push(`${storeId}: carrier not found`);
      await writeCarrierLog(admin, {
        storeId,
        carrier: carrierKey,
        action: "sync",
        status: "error",
        message: "carrier not found",
      });
      continue;
    }

    // Process in batches
    for (let i = 0; i < groupShipments.length; i += BULK_BATCH_SIZE) {
      const batch = groupShipments.slice(i, i + BULK_BATCH_SIZE);
      for (const shipment of batch) {
        const providerId = shipment["provider_id"];
        if (typeof providerId !== "string" || !providerId) continue;

        try {
          await checkRateLimit(admin, storeId, carrierKey, "sync");
        } catch {
          failed += 1;
          if (errors.length < 10) errors.push(`${storeId}: rate limited`);
          continue;
        }

        try {
          const parcel = await adapter.getParcel(
            { credentials: context.credentials, settings: context.settings },
            providerId,
          );
          const mapping = adapter.mapStatus({
            stateRaw: parcel.stateRaw,
            situationRaw: parcel.situationRaw,
            isReturn: parcel.isReturn,
          });
          await applyStatusUpdate(admin, { storeId, shipment, mapping });
          synced += 1;
        } catch (e) {
          failed += 1;
          if (errors.length < 10) errors.push(`${storeId}: ${safeCarrierError(e)}`);
          await writeCarrierLog(admin, {
            storeId,
            carrier: carrierKey,
            action: "sync",
            status: "error",
            message: safeCarrierError(e),
            orderId: typeof shipment["order_id"] === "string" ? shipment["order_id"] : null,
          });
        }

        await sleep(BULK_BATCH_DELAY_MS);
      }
    }
  }

  return {
    stores: groups.size,
    shipments: rows.length,
    synced,
    failed,
    errors,
  };
}
