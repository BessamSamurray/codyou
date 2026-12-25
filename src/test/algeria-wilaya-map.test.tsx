import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AlgeriaWilayaMap, type AlgeriaWilayaMapRow } from "@/components/algeria-wilaya-map";
import { ALGERIA_WILAYA_SHAPES } from "@/lib/algeria-wilayas-svg";
import enBundle from "@/lib/i18n-en";

function makeRow(overrides: Partial<AlgeriaWilayaMapRow> & { code: string }): AlgeriaWilayaMapRow {
  return {
    name: `Wilaya ${overrides.code}`,
    orders: 0,
    revenue: 0,
    delivered: 0,
    returned: 0,
    clients: 0,
    deliveryRate: 0,
    returnRate: 0,
    ...overrides,
  };
}

const ROWS: AlgeriaWilayaMapRow[] = [
  makeRow({
    code: "16",
    name: "Algiers",
    orders: 12,
    revenue: 120_000,
    delivered: 10,
    returned: 2,
    clients: 8,
    deliveryRate: 83.3,
    returnRate: 16.7,
  }),
  makeRow({
    code: "31",
    name: "Oran",
    orders: 7,
    revenue: 45_000,
    delivered: 6,
    returned: 1,
    clients: 5,
    deliveryRate: 85.7,
    returnRate: 14.3,
  }),
  makeRow({
    code: "01",
    name: "Adrar",
    orders: 3,
    revenue: 18_000,
    delivered: 3,
    returned: 0,
    clients: 2,
    deliveryRate: 100,
    returnRate: 0,
  }),
  makeRow({ code: "25", name: "Constantine" }),
];

function renderMap(overrides?: { metric?: "orders" | "revenue" | "deliveryRate" | "returnRate" }) {
  return render(
    <AlgeriaWilayaMap
      rows={ROWS}
      metric={overrides?.metric ?? "orders"}
      lang="en"
      labels={enBundle.wilayaHeatmap}
    />,
  );
}

describe("AlgeriaWilayaMap", () => {
  it("contains all 58 wilaya boundaries", () => {
    expect(ALGERIA_WILAYA_SHAPES).toHaveLength(58);
    expect(new Set(ALGERIA_WILAYA_SHAPES.map((shape) => shape.code)).size).toBe(58);
    expect(ALGERIA_WILAYA_SHAPES.every((shape) => shape.d.length > 20)).toBe(true);
  });

  it("draws every wilaya and colors only those with orders", () => {
    const { container } = renderMap();
    const paths = container.querySelectorAll("path[data-wilaya]");
    expect(paths).toHaveLength(58);

    const algiers = container.querySelector('path[data-wilaya="16"]');
    const constantine = container.querySelector('path[data-wilaya="25"]');
    expect(algiers?.getAttribute("fill")).not.toBe("#e9eee5");
    expect(constantine?.getAttribute("fill")).toBe("#e9eee5");
  });

  it("labels active wilayas with their order counts", () => {
    renderMap();
    expect(screen.getByRole("button", { name: /16 Algiers: 12 Orders/ })).toBeInTheDocument();
    expect(screen.getByText("16 · 12")).toBeInTheDocument();
    expect(screen.getByText("31 · 7")).toBeInTheDocument();
    expect(screen.queryByText(/^25 ·/)).toBeNull();
  });

  it("shows a wilaya breakdown on hover, click and keyboard selection", () => {
    const { container } = renderMap();
    const panel = container.querySelector("aside");
    if (!panel) throw new Error("map panel missing");

    expect(within(panel).getByText("Algiers")).toBeInTheDocument();
    expect(within(panel).getByText(/120\s000 DA/)).toBeInTheDocument();

    const oran = container.querySelector('path[data-wilaya="31"]');
    if (!oran) throw new Error("Oran path missing");
    fireEvent.mouseEnter(oran);
    expect(within(panel).getByText("Oran")).toBeInTheDocument();

    const constantine = container.querySelector('path[data-wilaya="25"]');
    if (!constantine) throw new Error("Constantine path missing");
    fireEvent.mouseLeave(oran);
    fireEvent.click(constantine);
    expect(within(panel).getByText("Constantine")).toBeInTheDocument();
    expect(within(panel).getByText(enBundle.wilayaHeatmap.noOrders)).toBeInTheDocument();
    expect(constantine).toHaveAttribute("aria-pressed", "true");

    const adrar = container.querySelector('path[data-wilaya="01"]');
    if (!adrar) throw new Error("Adrar path missing");
    fireEvent.keyDown(adrar, { key: "Enter" });
    expect(within(panel).getByText("Adrar")).toBeInTheDocument();
    expect(within(panel).getByText("100.0%")).toBeInTheDocument();
  });

  it("switches the legend and panel metric", () => {
    renderMap({ metric: "returnRate" });
    expect(screen.getByText("0% – 100%")).toBeInTheDocument();
    expect(screen.getAllByText("Return rate").length).toBeGreaterThan(0);
  });
});
