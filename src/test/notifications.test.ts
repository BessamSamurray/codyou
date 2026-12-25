import { describe, expect, it } from "vitest";
import { buildNotificationAlerts, type NotificationCopy } from "@/lib/notifications";
import type { Order, Product } from "@/lib/domain";

const copy: NotificationCopy = {
  open: "Open",
  pendingConfirm: "Pending confirmation",
  pendingConfirmDesc: "Orders waiting for confirmation.",
  returnedShipments: "Returned shipments",
  returnedShipmentsDesc: "Shipments returned by the carrier.",
  unpaidCod: "Unpaid COD",
  unpaidCodDesc: "Delivered shipments whose COD was not collected.",
  stuckShipments: "Stuck shipments",
  stuckShipmentsDesc: "Shipments without progress.",
  outOfStock: "Out of stock",
  outOfStockDesc: "Products with zero stock.",
  lowStock: "Low stock",
  lowStockDesc: "Products at or below threshold.",
  amount: "Amount",
};

function makeOrder(id: string, status: Order["status"]): Order {
  return {
    id,
    store_id: "store-1",
    number: id,
    name: "Customer",
    phone: "0550000000",
    wilaya: "16",
    product: "Product",
    amount: 1000,
    status,
    carrier: "",
    date: "2026-12-25",
  };
}

function makeProduct(id: string, stock: number, lowStockThreshold = 5): Product {
  return {
    id,
    store_id: "store-1",
    name: id,
    price: 1000,
    cost: 500,
    stock,
    category: "General",
    sku: id,
    lowStockThreshold,
  };
}

describe("buildNotificationAlerts", () => {
  it("counts pending confirmation alerts from the loaded orders", () => {
    const alerts = buildNotificationAlerts({
      orders: [
        makeOrder("1", "new"),
        makeOrder("2", "new"),
        makeOrder("3", "confirmed"),
        makeOrder("4", "delivered"),
      ],
      shipments: [],
      products: [],
      copy,
      lang: "en",
    });
    const pending = alerts.find((alert) => alert.id === "pending-confirmation");
    expect(pending?.count).toBe(2);

    const nonePending = buildNotificationAlerts({
      orders: [makeOrder("4", "delivered")],
      shipments: [],
      products: [],
      copy,
      lang: "en",
    });
    expect(nonePending.some((alert) => alert.id === "pending-confirmation")).toBe(false);
  });

  it("flags out-of-stock and low-stock products", () => {
    const alerts = buildNotificationAlerts({
      orders: [],
      shipments: [],
      products: [makeProduct("empty", 0), makeProduct("low", 3), makeProduct("ok", 50)],
      copy,
      lang: "en",
    });
    expect(alerts.find((alert) => alert.id === "out-of-stock")?.count).toBe(1);
    expect(alerts.find((alert) => alert.id === "low-stock")?.count).toBe(1);
  });
});
