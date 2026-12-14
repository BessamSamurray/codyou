// Payout reconciliation: what carriers collected from customers vs what they
// actually transferred to the merchant. A payout links to the shipments it
// covers (shipments.payout_id), so fees = expected COD - amount received.

export interface PayoutRow {
  id: string;
  store_id: string;
  carrier: string;
  amount: number;
  paid_at: string;
  note: string | null;
  created_by?: string | null;
  created_at?: string;
}

export interface ShipmentPayoutFields {
  id?: string;
  carrier?: string | null;
  cod_amount?: number | null;
  collected?: boolean | null;
  payout_id?: string | null;
}

/** Shipments whose COD was collected but is not part of any payout yet. */
export function awaitingPayoutShipments<T extends ShipmentPayoutFields>(
  shipments: readonly T[],
): T[] {
  return shipments.filter((s) => Boolean(s.collected) && !s.payout_id);
}

export interface PayoutSummary {
  awaitingCount: number;
  awaitingTotal: number;
  receivedTotal: number;
  feesTotal: number;
  historyCount: number;
}

/**
 * Awaiting  = collected COD not yet linked to a payout.
 * Received  = sum of recorded payout amounts.
 * Fees      = expected COD of all payout-linked shipments minus what was
 *             actually received (positive = carrier kept a commission).
 */
export function computePayoutSummary(
  shipments: readonly ShipmentPayoutFields[],
  payouts: readonly PayoutRow[],
): PayoutSummary {
  const awaiting = awaitingPayoutShipments(shipments);
  const awaitingTotal = awaiting.reduce((sum, s) => sum + Number(s.cod_amount ?? 0), 0);
  const receivedTotal = payouts.reduce((sum, p) => sum + Number(p.amount ?? 0), 0);
  let linkedExpected = 0;
  for (const p of payouts) {
    for (const s of shipments) {
      if (s.payout_id === p.id) linkedExpected += Number(s.cod_amount ?? 0);
    }
  }
  return {
    awaitingCount: awaiting.length,
    awaitingTotal,
    receivedTotal,
    feesTotal: linkedExpected - receivedTotal,
    historyCount: payouts.length,
  };
}

/** Expected COD covered by one payout (sum of its linked shipments). */
export function payoutExpected(
  payoutId: string,
  shipments: readonly ShipmentPayoutFields[],
): number {
  return shipments
    .filter((s) => s.payout_id === payoutId)
    .reduce((sum, s) => sum + Number(s.cod_amount ?? 0), 0);
}

/**
 * True when the payouts table has not been created yet (the user still has to
 * run the Lovable setup prompt): Postgres 42P01 or PostgREST PGRST205, with a
 * message fallback for other gateway error shapes.
 */
export function isPayoutsTableMissing(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: unknown; message?: unknown };
  const code = String(e.code ?? "");
  if (code === "42P01" || code === "PGRST205") return true;
  const message = String(e.message ?? "");
  return /payouts/i.test(message) && /(does not exist|schema cache|could not find)/i.test(message);
}
