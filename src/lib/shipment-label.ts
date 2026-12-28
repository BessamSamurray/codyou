import { supabase } from "@/integrations/supabase/client";

// Carrier shipments whose labels can be regenerated through the carrier-label Edge Function.
const REFRESHABLE_CARRIERS = new Set([
  "zrexpress",
  "ecomdelivery",
  "osenexpress",
  "terminaldelivery",
  "zimou",
]);

export interface ShipmentLabelTarget {
  id?: string | null;
  label_url?: string | null;
  carrier_key?: string | null;
}

export function canRefreshShipmentLabel(shipment: ShipmentLabelTarget): boolean {
  const key = typeof shipment.carrier_key === "string" ? shipment.carrier_key.trim() : "";
  return Boolean(shipment.id) && REFRESHABLE_CARRIERS.has(key);
}

function sasIsExpired(url: string): boolean {
  try {
    const se = new URL(url).searchParams.get("se");
    if (!se) return false;
    const expiresAt = Date.parse(se);
    return Number.isFinite(expiresAt) && expiresAt <= Date.now();
  } catch {
    return false;
  }
}

/**
 * Returns a usable label URL. Carrier label links embed a short-lived SAS token,
 * so integrated shipments are refreshed through the carrier-label Edge Function.
 */
export async function resolveShipmentLabelUrl(
  shipment: ShipmentLabelTarget,
  storeId: string | null,
): Promise<string | null> {
  const stored = typeof shipment.label_url === "string" ? shipment.label_url.trim() : "";
  if (!storeId || !canRefreshShipmentLabel(shipment)) return stored || null;

  try {
    const { data, error } = await supabase.functions.invoke("carrier-label", {
      body: { store_id: storeId, shipment_id: shipment.id },
    });
    if (!error) {
      const fresh = (data as { label_url?: unknown } | null)?.label_url;
      if (typeof fresh === "string" && fresh.trim()) return fresh.trim();
    }
  } catch {
    // Fall back to the stored URL below; an expired one is rejected instead of opening a 403 page.
  }
  if (stored && !sasIsExpired(stored)) return stored;
  return null;
}

/** Converts a base64/text data: URL into a Blob URL (top-frame data: navigation is blocked in Chrome). */
export function dataUrlToObjectUrl(url: string): string | null {
  const match = /^data:([^,]*?),(.*)$/s.exec(url);
  if (!match) return null;
  const meta = match[1] ?? "";
  const payload = match[2] ?? "";
  const isBase64 = /;base64$/i.test(meta);
  const mime = meta.replace(/;base64$/i, "") || "application/octet-stream";
  try {
    const bytes = isBase64
      ? Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))
      : new TextEncoder().encode(decodeURIComponent(payload));
    return URL.createObjectURL(new Blob([bytes], { type: mime }));
  } catch {
    return null;
  }
}

/**
 * Opens a shipment label in a new tab. The tab is opened synchronously on click so popup
 * blockers allow it while the label URL is being refreshed.
 */
export async function openShipmentLabel(
  shipment: ShipmentLabelTarget,
  storeId: string | null,
): Promise<void> {
  const popup = typeof window !== "undefined" ? window.open("about:blank", "_blank") : null;
  if (popup) {
    try {
      popup.opener = null;
    } catch {
      // Ignore browsers that refuse to clear opener on about:blank.
    }
  }

  try {
    const url = await resolveShipmentLabelUrl(shipment, storeId);
    if (!url) throw new Error("label unavailable");
    let target = url;
    let revoke = false;
    if (/^data:/i.test(url)) {
      const objectUrl = dataUrlToObjectUrl(url);
      if (objectUrl) {
        target = objectUrl;
        revoke = true;
      }
    }
    if (popup && !popup.closed) {
      popup.location.replace(target);
    } else {
      window.open(target, "_blank", "noopener,noreferrer");
    }
    if (revoke) setTimeout(() => URL.revokeObjectURL(target), 60000);
  } catch (error) {
    try {
      popup?.close();
    } catch {
      // Popup already closed.
    }
    throw error;
  }
}
