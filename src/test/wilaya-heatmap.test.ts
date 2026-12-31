import { describe, expect, it } from "vitest";
import type { Order } from "@/lib/domain";
import { buildWilayaHeatmap } from "@/lib/wilaya-heatmap";

function order(overrides: Partial<Order> & { id: string }): Order {
  return {
    store_id: "s1",
    number: overrides.id,
    name: "Client",
    phone: "0551000000",
    wilaya: "Alger",
    product: "Watch",
    amount: 1000,
    status: "new",
    carrier: "",
    date: "2026-12-25",
    ...overrides,
  };
}

const ORDERS: Order[] = [
  order({
    id: "o1",
    wilaya: "16",
    phone: "0551111111",
    amount: 1000,
    status: "delivered",
  }),
  order({
    id: "o2",
    wilaya: "16 - Alger",
    phone: "+213551111111",
    amount: 2000,
    status: "returned",
  }),
  order({
    id: "o3",
    wilaya: "Alger",
    phone: "0552222222",
    amount: 500,
    status: "delivered",
  }),
  order({
    id: "o4",
    wilaya: "Algiers",
    phone: "0552222222",
    amount: 1000,
    status: "new",
  }),
  order({
    id: "o5",
    wilaya: "الجزائر",
    phone: "0553333333",
    amount: 1500,
    status: "canceled",
  }),
  order({
    id: "o6",
    wilaya: "31 - Oran",
    phone: "0661111111",
    amount: 1200,
    status: "delivered",
  }),
  order({
    id: "o7",
    wilaya: "Oran",
    phone: "0661111111",
    amount: 800,
    status: "new",
  }),
  order({
    id: "o8",
    wilaya: "تيبازة",
    phone: "0771111111",
    amount: 700,
    status: "delivered",
  }),
  order({ id: "o9", wilaya: "غير محدد", phone: "0554444444", amount: 700 }),
  order({ id: "o10", wilaya: "DZ-65", phone: "0555555555", amount: 300 }),
  order({ id: "o11", wilaya: "", phone: "0556666666", amount: 0 }),
  order({ id: "o12", wilaya: "Bab El Oued", phone: "0557777777", amount: 100 }),
];

describe("buildWilayaHeatmap", () => {
  it("counts every order spelling stored for the same wilaya", () => {
    const { rows } = buildWilayaHeatmap(ORDERS, "en");
    const algiers = rows.find((row) => row.code === "16");
    expect(algiers).toMatchObject({
      name: "Alger",
      orders: 5,
      revenue: 6000,
      delivered: 2,
      returned: 1,
      clients: 3,
      deliveryRate: 40,
      returnRate: 20,
    });

    const oran = rows.find((row) => row.code === "31");
    expect(oran).toMatchObject({
      orders: 2,
      revenue: 2000,
      delivered: 1,
      clients: 1,
      deliveryRate: 50,
      returnRate: 0,
    });

    const tipaza = rows.find((row) => row.code === "42");
    expect(tipaza).toMatchObject({ name: "Tipaza", orders: 1, revenue: 700, clients: 1 });
  });

  it("reconciles mapped and unmapped orders with the full order list", () => {
    const summary = buildWilayaHeatmap(ORDERS, "en");
    expect(summary.rows).toHaveLength(69);
    expect(summary.totalOrders).toBe(12);
    expect(summary.mappedOrders).toBe(9);
    expect(summary.unmappedOrders).toBe(3);
    expect(summary.unmappedRevenue).toBe(800);
    // DZ-65 now resolves to the new wilaya 65 (Aïn Oussera).
    expect(summary.rows.find((row) => row.code === "65")).toMatchObject({
      name: "Aïn Oussera",
      orders: 1,
      revenue: 300,
    });
    expect(summary.mappedOrders + summary.unmappedOrders).toBe(summary.totalOrders);
    expect(summary.rows.reduce((sum, row) => sum + row.orders, 0)).toBe(summary.mappedOrders);
  });

  it("localises wilaya names and keeps empty rows at zero", () => {
    const { rows } = buildWilayaHeatmap([], "ar");
    expect(rows).toHaveLength(69);
    expect(rows.find((row) => row.code === "16")?.name).toBe("الجزائر");
    expect(rows.every((row) => row.orders === 0 && row.deliveryRate === 0)).toBe(true);
  });
});
