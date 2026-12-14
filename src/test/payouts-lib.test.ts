import { describe, expect, it } from "vitest";
import {
  awaitingPayoutShipments,
  computePayoutSummary,
  isPayoutsTableMissing,
  payoutExpected,
  type PayoutRow,
} from "@/lib/payouts";

const shipment = (
  id: string,
  cod: number,
  opts: { collected?: boolean; payout_id?: string | null } = {},
) => ({
  id,
  carrier: "Yalidine",
  cod_amount: cod,
  collected: opts.collected ?? true,
  payout_id: opts.payout_id ?? null,
});

const payout = (id: string, amount: number): PayoutRow => ({
  id,
  store_id: "s1",
  carrier: "Yalidine",
  amount,
  paid_at: "2026-03-01",
  note: null,
});

describe("awaitingPayoutShipments", () => {
  it("keeps collected shipments that no payout covers", () => {
    const rows = [
      shipment("a", 1000),
      shipment("b", 2000, { payout_id: "p1" }),
      shipment("c", 3000, { collected: false }),
      shipment("d", 4000, { collected: false, payout_id: null }),
    ];
    expect(awaitingPayoutShipments(rows).map((s) => s.id)).toEqual(["a"]);
  });

  it("returns an empty list for no shipments", () => {
    expect(awaitingPayoutShipments([])).toEqual([]);
  });
});

describe("computePayoutSummary", () => {
  it("splits awaiting, received and fees", () => {
    const shipments = [
      shipment("a", 5000), // awaiting
      shipment("b", 3000), // awaiting
      shipment("c", 4000, { payout_id: "p1" }), // covered, expected 4000
    ];
    const payouts = [payout("p1", 3500)]; // received 3500 → fees 500

    expect(computePayoutSummary(shipments, payouts)).toEqual({
      awaitingCount: 2,
      awaitingTotal: 8000,
      receivedTotal: 3500,
      feesTotal: 500,
      historyCount: 1,
    });
  });

  it("reports zero fees when the carrier transfers the exact amount", () => {
    const shipments = [shipment("a", 4000, { payout_id: "p1" })];
    const summary = computePayoutSummary(shipments, [payout("p1", 4000)]);
    expect(summary.feesTotal).toBe(0);
    expect(summary.awaitingTotal).toBe(0);
    expect(summary.receivedTotal).toBe(4000);
  });

  it("returns zeros for an empty store", () => {
    expect(computePayoutSummary([], [])).toEqual({
      awaitingCount: 0,
      awaitingTotal: 0,
      receivedTotal: 0,
      feesTotal: 0,
      historyCount: 0,
    });
  });

  it("sums fees across multiple payouts", () => {
    const shipments = [
      shipment("a", 2000, { payout_id: "p1" }),
      shipment("b", 1500, { payout_id: "p2" }),
    ];
    const payouts = [payout("p1", 1800), payout("p2", 1500)];
    // fees = (2000 + 1500) - (1800 + 1500) = 200
    expect(computePayoutSummary(shipments, payouts).feesTotal).toBe(200);
  });
});

describe("payoutExpected", () => {
  it("sums only the shipments linked to that payout", () => {
    const shipments = [
      shipment("a", 1000, { payout_id: "p1" }),
      shipment("b", 2500, { payout_id: "p1" }),
      shipment("c", 9999, { payout_id: "p2" }),
      shipment("d", 500),
    ];
    expect(payoutExpected("p1", shipments)).toBe(3500);
    expect(payoutExpected("p9", shipments)).toBe(0);
  });
});

describe("isPayoutsTableMissing", () => {
  it("detects the Postgres undefined-table code", () => {
    expect(isPayoutsTableMissing({ code: "42P01" })).toBe(true);
  });

  it("detects the PostgREST schema-cache code", () => {
    expect(isPayoutsTableMissing({ code: "PGRST205" })).toBe(true);
  });

  it("detects a descriptive message without a code", () => {
    expect(
      isPayoutsTableMissing({
        message: 'relation "public.payouts" does not exist',
      }),
    ).toBe(true);
  });

  it("ignores unrelated errors", () => {
    expect(isPayoutsTableMissing({ code: "PGRST204", message: "no rows" })).toBe(false);
    expect(isPayoutsTableMissing(null)).toBe(false);
    expect(isPayoutsTableMissing(undefined)).toBe(false);
  });
});
