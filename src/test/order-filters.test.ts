import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_ORDER_FILTERS,
  activeFilterCount,
  clearStoredOrderFilters,
  hasActiveFilters,
  loadOrderFilterViews,
  loadOrderFilters,
  normalizeDateRange,
  normalizeOrderFilters,
  orderFilterKey,
  orderFilterOps,
  removeOrderFilterView,
  saveOrderFilterViews,
  saveOrderFilters,
  upsertOrderFilterView,
  wilayaVariants,
  type OrderFilterView,
  type OrderFilters,
} from "@/lib/order-filters";

describe("normalizeOrderFilters", () => {
  it("falls back to defaults for missing or corrupt input", () => {
    expect(normalizeOrderFilters(null)).toEqual(DEFAULT_ORDER_FILTERS);
    expect(normalizeOrderFilters(undefined)).toEqual(DEFAULT_ORDER_FILTERS);
    expect(normalizeOrderFilters("nope")).toEqual(DEFAULT_ORDER_FILTERS);
    expect(normalizeOrderFilters(7)).toEqual(DEFAULT_ORDER_FILTERS);
  });

  it("keeps a well-formed filter set", () => {
    const filters = {
      status: "shipped",
      carrier: "Yalidine",
      wilaya: "16",
      from: "2026-01-01",
      to: "2026-01-31",
    };
    expect(normalizeOrderFilters(filters)).toEqual(filters);
  });

  it("drops a status that is no longer a real order status", () => {
    expect(normalizeOrderFilters({ ...DEFAULT_ORDER_FILTERS, status: "archived" })).toEqual(
      DEFAULT_ORDER_FILTERS,
    );
  });

  it("drops malformed dates and non-string carrier/wilaya values", () => {
    expect(
      normalizeOrderFilters({
        carrier: 42,
        wilaya: { code: "16" },
        from: "yesterday",
        to: "2026/01/31",
      }),
    ).toEqual(DEFAULT_ORDER_FILTERS);
  });
});

describe("normalizeDateRange", () => {
  it("drags `to` forward when it precedes `from`", () => {
    const range = normalizeDateRange({
      ...DEFAULT_ORDER_FILTERS,
      from: "2026-02-01",
      to: "2026-01-01",
    });
    expect(range.to).toBe("2026-02-01");
  });

  it("leaves a valid or open-ended range untouched", () => {
    const open = { ...DEFAULT_ORDER_FILTERS, from: "2026-02-01" };
    expect(normalizeDateRange(open)).toEqual(open);
    const valid = { ...DEFAULT_ORDER_FILTERS, from: "2026-01-01", to: "2026-02-01" };
    expect(normalizeDateRange(valid)).toEqual(valid);
  });
});

describe("active filter counting", () => {
  it("counts only the entries that differ from the defaults", () => {
    expect(activeFilterCount(DEFAULT_ORDER_FILTERS)).toBe(0);
    expect(hasActiveFilters(DEFAULT_ORDER_FILTERS)).toBe(false);
    expect(activeFilterCount({ ...DEFAULT_ORDER_FILTERS, status: "new" })).toBe(1);
    expect(activeFilterCount({ ...DEFAULT_ORDER_FILTERS, carrier: "Yalidine", wilaya: "16" })).toBe(
      2,
    );
    expect(
      activeFilterCount({ ...DEFAULT_ORDER_FILTERS, from: "2026-01-01", to: "2026-01-31" }),
    ).toBe(2);
    expect(
      activeFilterCount({
        status: "new",
        carrier: "Yalidine",
        wilaya: "16",
        from: "2026-01-01",
        to: "2026-01-31",
      }),
    ).toBe(5);
    expect(hasActiveFilters({ ...DEFAULT_ORDER_FILTERS, wilaya: "16" })).toBe(true);
  });
});

describe("wilayaVariants", () => {
  it("returns every spelling the orders table may hold for a known wilaya", () => {
    const byCode = wilayaVariants("16");
    expect(byCode).toEqual(expect.arrayContaining(["16", "Alger", "الجزائر"]));
    expect(wilayaVariants("Alger")).toEqual(byCode);
    expect(wilayaVariants("الجزائر")).toEqual(byCode);
    expect(wilayaVariants("16 - Alger")).toEqual(byCode);
  });

  it("keeps unknown values verbatim and ignores blanks", () => {
    expect(wilayaVariants("Bab El Oued")).toEqual(["Bab El Oued"]);
    expect(wilayaVariants("")).toEqual([]);
    expect(wilayaVariants("   ")).toEqual([]);
  });
});

describe("orderFilterOps", () => {
  it("emits nothing for the default filters", () => {
    expect(orderFilterOps({})).toEqual([]);
    expect(orderFilterOps({ status: "all", carrier: "", wilaya: "" })).toEqual([]);
  });

  it("maps status and carrier to equality checks", () => {
    expect(orderFilterOps({ status: "shipped", carrier: "Yalidine" })).toEqual([
      { kind: "eq", column: "status", value: "shipped" },
      { kind: "eq", column: "carrier", value: "Yalidine" },
    ]);
  });

  it("matches a wilaya against all of its stored spellings at once", () => {
    expect(orderFilterOps({ wilaya: "16" })).toEqual([
      {
        kind: "in",
        column: "wilaya",
        value: expect.arrayContaining(["16", "Alger", "الجزائر"]),
      },
    ]);
  });

  it("converts a date range into inclusive Algeria-day bounds", () => {
    expect(orderFilterOps({ from: "2026-01-01", to: "2026-01-31" })).toEqual([
      { kind: "gte", column: "created_at", value: "2026-01-01T00:00:00+01:00" },
      { kind: "lte", column: "created_at", value: "2026-01-31T23:59:59.999999+01:00" },
    ]);
  });

  it("supports a single open-ended bound", () => {
    expect(orderFilterOps({ from: "2026-01-01" })).toEqual([
      { kind: "gte", column: "created_at", value: "2026-01-01T00:00:00+01:00" },
    ]);
    expect(orderFilterOps({ to: "2026-01-31" })).toEqual([
      { kind: "lte", column: "created_at", value: "2026-01-31T23:59:59.999999+01:00" },
    ]);
  });

  it("ignores malformed dates instead of querying nonsense", () => {
    expect(orderFilterOps({ from: "not-a-date", to: "" })).toEqual([]);
  });
});

describe("orderFilterKey", () => {
  it("is stable across key order and changes when a filter changes", () => {
    const first = orderFilterKey({ status: "new", carrier: "Yalidine" });
    expect(orderFilterKey({ carrier: "Yalidine", status: "new" })).toBe(first);
    expect(orderFilterKey({ status: "new", carrier: "Noest" })).not.toBe(first);
    expect(orderFilterKey({ status: "shipped", carrier: "Yalidine" })).not.toBe(first);
  });
});

describe("persisted filters", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("round-trips a filter set", () => {
    const filters: OrderFilters = {
      status: "shipped",
      carrier: "Yalidine",
      wilaya: "16",
      from: "2026-01-01",
      to: "2026-01-31",
    };
    saveOrderFilters(filters);
    expect(loadOrderFilters()).toEqual(filters);
  });

  it("recovers from corrupt storage", () => {
    window.localStorage.setItem("coddz_orders_filters", "{not json");
    expect(loadOrderFilters()).toEqual(DEFAULT_ORDER_FILTERS);
  });

  it("clears stored filters on demand", () => {
    saveOrderFilters({ ...DEFAULT_ORDER_FILTERS, carrier: "Yalidine" });
    clearStoredOrderFilters();
    expect(loadOrderFilters()).toEqual(DEFAULT_ORDER_FILTERS);
  });

  it("never lets a stale status survive a reload", () => {
    saveOrderFilters({ ...DEFAULT_ORDER_FILTERS, status: "archived" as OrderFilters["status"] });
    expect(loadOrderFilters().status).toBe("all");
  });
});

describe("saved views", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  const view = (name: string, carrier = "Yalidine"): OrderFilterView => ({
    name,
    filters: { ...DEFAULT_ORDER_FILTERS, carrier },
  });

  it("adds views newest-first and replaces a duplicate name case-insensitively", () => {
    let views: OrderFilterView[] = [];
    views = upsertOrderFilterView(views, "Alger only", {
      ...DEFAULT_ORDER_FILTERS,
      wilaya: "16",
    });
    views = upsertOrderFilterView(views, "Express", view("Express", "Noest").filters);
    expect(views.map((entry) => entry.name)).toEqual(["Express", "Alger only"]);

    views = upsertOrderFilterView(views, "express", view("express", "Noest").filters);
    expect(views.map((entry) => entry.name)).toEqual(["express", "Alger only"]);
  });

  it("refuses to save a blank view name", () => {
    expect(upsertOrderFilterView([], "   ", DEFAULT_ORDER_FILTERS)).toEqual([]);
  });

  it("removes a view by name", () => {
    const views = [view("A"), view("B", "Noest")];
    expect(removeOrderFilterView(views, "A").map((entry) => entry.name)).toEqual(["B"]);
  });

  it("round-trips views through storage", () => {
    const views = [view("A"), view("B", "Noest")];
    saveOrderFilterViews(views);
    expect(loadOrderFilterViews()).toEqual(views);
  });

  it("drops malformed stored views instead of crashing", () => {
    window.localStorage.setItem(
      "coddz_orders_views",
      JSON.stringify([null, "x", { name: "   " }, { name: "ok", filters: { carrier: "Noest" } }]),
    );
    expect(loadOrderFilterViews()).toEqual([
      { name: "ok", filters: { ...DEFAULT_ORDER_FILTERS, carrier: "Noest" } },
    ]);
  });

  it("returns no views when storage is unreadable", () => {
    window.localStorage.setItem("coddz_orders_views", "not json");
    expect(loadOrderFilterViews()).toEqual([]);
    window.localStorage.setItem("coddz_orders_views", '{"not":"an array"}');
    expect(loadOrderFilterViews()).toEqual([]);
  });
});
