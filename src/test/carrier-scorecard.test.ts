import { describe, expect, it } from "vitest";
import {
  SCORECARD_PERIODS,
  STUCK_DAYS,
  UNKNOWN_KEY,
  WILAYA_TOP,
  aggregateScorecard,
  carrierKey,
  emptyScorecardRow,
  inPeriod,
  indexTransitEvents,
  isStuck,
  periodStart,
  scorecardTotals,
  sortScorecard,
  transitDays,
  wilayaKey,
  type TransitEvent,
} from "@/lib/carrier-scorecard";
import type { Order } from "@/lib/domain";

/** Fixed "now" so period and stuck maths never depend on the wall clock. */
const NOW = new Date("2026-03-10T12:00:00+01:00");
const START_7D = new Date("2026-03-04T00:00:00+01:00");
const START_30D = new Date("2026-02-09T00:00:00+01:00");

function order(overrides: Partial<Order> & { id: string }): Order {
  return {
    store_id: "s1",
    number: overrides.id,
    name: "Ahmed",
    phone: "0551234567",
    wilaya: "Alger",
    product: "Watch",
    amount: 1000,
    status: "new",
    carrier: "Yalidine",
    date: "2026-01-01",
    created_at: "2026-03-01T10:00:00+01:00",
    ...overrides,
  };
}

/**
 * Two carriers across three wilayas, one returned order, one old order outside
 * the 30-day window, and one parcel handed over 18 days ago.
 */
const ORDERS: Order[] = [
  order({
    id: "o1",
    status: "delivered",
    wilaya: "Alger",
    created_at: "2026-03-01T10:00:00+01:00",
  }),
  order({ id: "o2", status: "returned", wilaya: "16", created_at: "2026-03-02T10:00:00+01:00" }),
  order({ id: "o3", status: "shipped", wilaya: "Oran", created_at: "2026-03-09T10:00:00+01:00" }),
  order({
    id: "o4",
    carrier: "Noest",
    status: "new",
    created_at: "2026-03-08T10:00:00+01:00",
  }),
  order({
    id: "o5",
    carrier: "Noest",
    status: "delivered",
    created_at: "2026-02-01T10:00:00+01:00",
  }),
  order({ id: "o6", status: "shipped", created_at: "2026-02-20T10:00:00+01:00" }),
];

const EVENTS: TransitEvent[] = [
  { order_id: "o1", to_status: "shipped", created_at: "2026-03-01T12:00:00+01:00" },
  { order_id: "o1", to_status: "delivered", created_at: "2026-03-04T12:00:00+01:00" },
  { order_id: "o5", to_status: "shipped", created_at: "2026-02-01T12:00:00+01:00" },
  { order_id: "o5", to_status: "delivered", created_at: "2026-02-06T12:00:00+01:00" },
  { order_id: "o6", to_status: "shipped", created_at: "2026-02-20T12:00:00+01:00" },
];

describe("periodStart", () => {
  it("returns null for all time", () => {
    expect(periodStart("all", NOW)).toBeNull();
  });

  it("counts today plus the previous days, at Algeria midnight", () => {
    expect(periodStart("7d", NOW)?.toISOString()).toBe(START_7D.toISOString());
    expect(periodStart("30d", NOW)?.toISOString()).toBe(START_30D.toISOString());
    expect(periodStart("90d", NOW)?.toISOString()).toBe(
      new Date("2025-12-11T00:00:00+01:00").toISOString(),
    );
  });

  it("stays on the Algeria calendar when the device sits in another timezone", () => {
    const lateEvening = new Date("2026-03-10T00:30:00+01:00");
    expect(periodStart("7d", lateEvening)?.toISOString()).toBe(
      new Date("2026-03-04T00:00:00+01:00").toISOString(),
    );
  });

  it("covers every advertised period", () => {
    expect([...SCORECARD_PERIODS]).toEqual(["7d", "30d", "90d", "all"]);
    for (const period of SCORECARD_PERIODS) {
      const start = periodStart(period, NOW);
      if (period === "all") expect(start).toBeNull();
      else expect(start).toBeInstanceOf(Date);
    }
  });
});

describe("inPeriod", () => {
  it("includes the boundary second and excludes the one before it", () => {
    expect(inPeriod(order({ id: "a", created_at: "2026-03-04T00:00:00+01:00" }), START_7D)).toBe(
      true,
    );
    expect(inPeriod(order({ id: "b", created_at: "2026-03-03T23:59:59+01:00" }), START_7D)).toBe(
      false,
    );
  });

  it("keeps everything when there is no lower bound", () => {
    expect(inPeriod(order({ id: "c", created_at: "2020-01-01T00:00:00+01:00" }), null)).toBe(true);
  });

  it("drops orders whose timestamp cannot be read", () => {
    expect(inPeriod(order({ id: "d", created_at: "", date: "" }), START_7D)).toBe(false);
    expect(inPeriod(order({ id: "e", created_at: "not a date" }), START_7D)).toBe(false);
  });
});

describe("indexTransitEvents", () => {
  it("keeps the earliest hand-off and delivery for each order", () => {
    const map = indexTransitEvents([
      { order_id: "o1", to_status: "delivered", created_at: "2026-01-05T10:00:00+01:00" },
      { order_id: "o1", to_status: "delivered", created_at: "2026-01-04T10:00:00+01:00" },
      { order_id: "o1", to_status: "shipped", created_at: "2026-01-02T10:00:00+01:00" },
    ]);
    expect(map.get("o1")).toEqual({
      shippedAt: new Date("2026-01-02T10:00:00+01:00").getTime(),
      deliveredAt: new Date("2026-01-04T10:00:00+01:00").getTime(),
    });
  });

  it("ignores unusable timestamps instead of poisoning the map", () => {
    const map = indexTransitEvents([
      { order_id: "o2", to_status: "delivered", created_at: "nonsense" },
      { order_id: "o3", to_status: "shipped", created_at: "" },
    ]);
    expect(map.get("o2")).toBeUndefined();
    expect(map.get("o3")).toBeUndefined();
    expect(map.size).toBe(0);
  });

  it("treats other status changes as irrelevant", () => {
    const map = indexTransitEvents([
      { order_id: "o4", to_status: "returned", created_at: "2026-01-02T10:00:00+01:00" },
    ]);
    expect(map.get("o4")).toEqual({ shippedAt: null, deliveredAt: null });
  });
});

describe("transitDays", () => {
  it("measures hand-off to delivery when both are known", () => {
    const times = {
      shippedAt: new Date("2026-03-01T12:00:00+01:00").getTime(),
      deliveredAt: new Date("2026-03-04T12:00:00+01:00").getTime(),
    };
    expect(transitDays(order({ id: "a" }), times)).toBe(3);
  });

  it("falls back to the order's own age when no hand-off was logged", () => {
    const times = {
      shippedAt: null,
      deliveredAt: new Date("2026-03-04T10:00:00+01:00").getTime(),
    };
    expect(transitDays(order({ id: "b", created_at: "2026-03-01T10:00:00+01:00" }), times)).toBe(3);
  });

  it("stays null until delivery, and never reports negative time", () => {
    expect(transitDays(order({ id: "c" }), undefined)).toBeNull();
    expect(
      transitDays(order({ id: "d" }), {
        shippedAt: new Date("2026-03-05T10:00:00+01:00").getTime(),
        deliveredAt: new Date("2026-03-04T10:00:00+01:00").getTime(),
      }),
    ).toBeNull();
    expect(
      transitDays(order({ id: "e", created_at: "", date: "" }), {
        shippedAt: null,
        deliveredAt: Date.now(),
      }),
    ).toBeNull();
  });
});

describe("isStuck", () => {
  const shipped = (id: string, created_at: string) => order({ id, status: "shipped", created_at });

  it("flags a parcel handed over longer ago than the cutoff", () => {
    expect(isStuck(shipped("a", "2026-02-20T10:00:00+01:00"), undefined, NOW)).toBe(true);
    expect(STUCK_DAYS).toBe(5);
  });

  it("leaves recent hand-offs alone", () => {
    expect(isStuck(shipped("b", "2026-03-09T10:00:00+01:00"), undefined, NOW)).toBe(false);
  });

  it("only counts orders that are actually with the carrier", () => {
    expect(isStuck(order({ id: "c", status: "delivered" }), undefined, NOW)).toBe(false);
    expect(isStuck(order({ id: "d", status: "new" }), undefined, NOW)).toBe(false);
    expect(isStuck(order({ id: "e", status: "canceled" }), undefined, NOW)).toBe(false);
    expect(isStuck(order({ id: "f", status: "returned" }), undefined, NOW)).toBe(false);
  });

  it("prefers the logged hand-off over the order's age", () => {
    const recentHandoff = {
      shippedAt: new Date("2026-03-09T10:00:00+01:00").getTime(),
      deliveredAt: null,
    };
    // Old order, handed over yesterday: not stuck.
    expect(isStuck(shipped("g", "2026-02-20T10:00:00+01:00"), recentHandoff, NOW)).toBe(false);

    const oldHandoff = {
      shippedAt: new Date("2026-02-20T10:00:00+01:00").getTime(),
      deliveredAt: null,
    };
    // Fresh order, handed over three weeks ago: stuck.
    expect(isStuck(shipped("h", "2026-03-09T10:00:00+01:00"), oldHandoff, NOW)).toBe(true);
  });
});

describe("aggregateScorecard", () => {
  const run = (start: Date | null = null) =>
    aggregateScorecard({ orders: ORDERS, events: EVENTS, keyOf: carrierKey, start, now: NOW });

  it("groups by carrier and counts every status bucket", () => {
    const [yalidine, noest] = run();
    expect(yalidine).toMatchObject({
      key: "Yalidine",
      total: 4,
      delivered: 1,
      returned: 1,
      canceled: 0,
      inFlight: 2,
      settled: 2,
      deliveryRate: 50,
      returnRate: 50,
      avgDays: 3,
      stuck: 1,
    });
    expect(noest).toMatchObject({
      key: "Noest",
      total: 2,
      delivered: 1,
      returned: 0,
      inFlight: 1,
      settled: 1,
      deliveryRate: 100,
      returnRate: 0,
      avgDays: 5,
      stuck: 0,
    });
  });

  it("returns the biggest group first", () => {
    expect(run().map((row) => row.key)).toEqual(["Yalidine", "Noest"]);
  });

  it("honours the period bounds", () => {
    const in30Days = run(START_30D);
    expect(in30Days.find((row) => row.key === "Noest")).toMatchObject({
      total: 1,
      delivered: 0,
      settled: 0,
      deliveryRate: 0,
      returnRate: 0,
      avgDays: null,
    });

    const in7Days = aggregateScorecard({
      orders: ORDERS,
      events: EVENTS,
      keyOf: carrierKey,
      start: START_7D,
      now: NOW,
    });
    expect(in7Days.map((row) => row.key)).toEqual(["Noest", "Yalidine"]);
    expect(in7Days.find((row) => row.key === "Yalidine")).toMatchObject({ total: 1, inFlight: 1 });
  });

  it("rounds rates to whole percentages and averages to one decimal", () => {
    const rows = aggregateScorecard({
      orders: [
        order({ id: "r1", status: "delivered" }),
        order({ id: "r2", status: "delivered" }),
        order({ id: "r3", status: "returned" }),
        order({ id: "r4", status: "shipped" }),
      ],
      events: [
        { order_id: "r1", to_status: "shipped", created_at: "2026-03-01T00:00:00+01:00" },
        { order_id: "r1", to_status: "delivered", created_at: "2026-03-02T00:00:00+01:00" },
        { order_id: "r2", to_status: "shipped", created_at: "2026-03-01T00:00:00+01:00" },
        { order_id: "r2", to_status: "delivered", created_at: "2026-03-04T00:00:00+01:00" },
      ],
      keyOf: carrierKey,
      now: NOW,
    });
    expect(rows[0]).toMatchObject({ deliveryRate: 67, returnRate: 33, avgDays: 2 });
  });

  it("groups the wilaya spellings the orders table actually stores", () => {
    const rows = aggregateScorecard({
      orders: ORDERS,
      events: EVENTS,
      keyOf: (o) => wilayaKey(o, "en"),
      now: NOW,
    });
    expect(rows.map((row) => row.key)).toEqual(["Alger", "Oran"]);
    expect(rows[0]!.total).toBe(5);
    expect(rows[1]!.total).toBe(1);
  });

  it("files orders without a wilaya under the unknown key", () => {
    const rows = aggregateScorecard({
      orders: [order({ id: "u1", wilaya: "" }), order({ id: "u2", wilaya: "   " })],
      keyOf: (o) => wilayaKey(o, "en"),
      now: NOW,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.key).toBe(UNKNOWN_KEY);
    expect(rows[0]!.total).toBe(2);
  });

  it("returns nothing when no order matches", () => {
    expect(aggregateScorecard({ orders: [], keyOf: carrierKey, now: NOW })).toEqual([]);
    expect(
      aggregateScorecard({ orders: ORDERS, keyOf: carrierKey, start: START_7D, now: NOW }).filter(
        (row) => row.total === 0,
      ),
    ).toEqual([]);
  });
});

describe("scorecardTotals", () => {
  it("sums every group into one row", () => {
    const totals = scorecardTotals({ orders: ORDERS, events: EVENTS, now: NOW });
    expect(totals).toMatchObject({
      total: 6,
      delivered: 2,
      returned: 1,
      canceled: 0,
      inFlight: 3,
      settled: 3,
      deliveryRate: 67,
      returnRate: 33,
      avgDays: 4,
      stuck: 1,
    });
  });

  it("returns a zeroed row when there is nothing to total", () => {
    expect(scorecardTotals({ orders: [], now: NOW })).toEqual(emptyScorecardRow(""));
  });

  it("respects the period like the tables do", () => {
    const totals = scorecardTotals({ orders: ORDERS, events: EVENTS, start: START_7D, now: NOW });
    expect(totals).toMatchObject({ total: 2, delivered: 0, settled: 0, deliveryRate: 0 });
  });
});

describe("sortScorecard", () => {
  const rows = aggregateScorecard({ orders: ORDERS, events: EVENTS, keyOf: carrierKey, now: NOW });

  it("sorts numbers in both directions", () => {
    expect(sortScorecard(rows, "deliveryRate", "desc").map((r) => r.key)).toEqual([
      "Noest",
      "Yalidine",
    ]);
    expect(sortScorecard(rows, "deliveryRate", "asc").map((r) => r.key)).toEqual([
      "Yalidine",
      "Noest",
    ]);
    expect(sortScorecard(rows, "total", "asc").map((r) => r.key)).toEqual(["Noest", "Yalidine"]);
  });

  it("does not mutate the input rows", () => {
    const before = rows.map((r) => r.key);
    sortScorecard(rows, "deliveryRate", "asc");
    expect(rows.map((r) => r.key)).toEqual(before);
  });

  it("sinks rows with no average to the bottom in either direction", () => {
    const mixed = [
      { ...emptyScorecardRow("with-days"), avgDays: 2, total: 1 },
      { ...emptyScorecardRow("no-days"), avgDays: null, total: 2 },
      { ...emptyScorecardRow("other-days"), avgDays: 9, total: 3 },
    ];
    expect(sortScorecard(mixed, "avgDays", "desc").map((r) => r.key)).toEqual([
      "other-days",
      "with-days",
      "no-days",
    ]);
    expect(sortScorecard(mixed, "avgDays", "asc").map((r) => r.key)).toEqual([
      "with-days",
      "other-days",
      "no-days",
    ]);
  });

  it("breaks ties by name and sorts names in both directions", () => {
    const tied = [
      { ...emptyScorecardRow("b"), total: 1 },
      { ...emptyScorecardRow("a"), total: 1 },
    ];
    expect(sortScorecard(tied, "total", "desc").map((r) => r.key)).toEqual(["a", "b"]);
    expect(sortScorecard(tied, "key", "asc").map((r) => r.key)).toEqual(["a", "b"]);
    expect(sortScorecard(tied, "key", "desc").map((r) => r.key)).toEqual(["b", "a"]);
  });
});

describe("key helpers", () => {
  it("falls back to the unknown key for blank carriers", () => {
    expect(carrierKey(order({ id: "a", carrier: "" }))).toBe(UNKNOWN_KEY);
    expect(carrierKey(order({ id: "b", carrier: "  Noest  " }))).toBe("Noest");
  });

  it("canonicalises wilaya spellings and localises the label", () => {
    const byCode = wilayaKey(order({ id: "a", wilaya: "16" }), "en");
    expect(wilayaKey(order({ id: "b", wilaya: "Alger" }), "en")).toBe(byCode);
    expect(wilayaKey(order({ id: "c", wilaya: "16 - Alger" }), "en")).toBe(byCode);
    expect(wilayaKey(order({ id: "d", wilaya: "" }), "en")).toBe(UNKNOWN_KEY);
    expect(wilayaKey(order({ id: "e", wilaya: "16" }), "ar")).not.toBe(byCode);
  });
});
