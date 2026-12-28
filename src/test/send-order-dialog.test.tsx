import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { toast } from "sonner";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";
import type { Order } from "@/lib/domain";

const invokeMock = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (...args: any[]) => invokeMock(...args) },
  },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

import { SendOrderDialog } from "@/components/send-order-dialog";

const TERRITORIES = [
  { id: "city-1", code: 16, name: "Alger", level: "wilaya", parentId: null },
  { id: "city-2", code: 15, name: "Tipaza", level: "wilaya", parentId: null },
  { id: "district-1", code: 1, name: "Alger Centre", level: "commune", parentId: "city-1" },
  { id: "district-2", code: 2, name: "Bab Ezzouar", level: "commune", parentId: "city-1" },
  { id: "district-3", code: 3, name: "Tipaza Centre", level: "commune", parentId: "city-2" },
];

const RESOLVED = {
  resolved: true,
  choices: [],
  cityTerritoryId: "city-1",
  districtTerritoryId: "district-1",
};

function makeAuth(): AuthContextValue {
  return {
    user: { id: "u1", email: "merchant@example.com" } as any,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: "store-1",
    storeName: "Test Store",
    storeWilaya: "Alger",
    userRole: null,
    onboardingCompleted: true,
    onboardingStep: 5,
    signOut: async () => {},
    refreshStore: async () => {},
  };
}

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: "order-1",
    store_id: "store-1",
    number: "42",
    name: "Test Customer",
    phone: "0550000000",
    wilaya: "Alger",
    commune: "Alger",
    address: "Test address",
    delivery_type: "home",
    product: "Test product",
    amount: 1000,
    status: "new",
    carrier: "",
    date: "2026-01-01",
    ...overrides,
  };
}

function renderDialog(order: Order = makeOrder()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthContext.Provider value={makeAuth()}>
          <SendOrderDialog order={order} onClose={vi.fn()} />
        </AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

function locationResponse(
  resolution: Record<string, unknown>,
  hubs: Array<Record<string, unknown>> = [],
) {
  return {
    data: { territories: TERRITORIES, hubs, resolution },
    error: null,
  };
}

function sendResponse() {
  return {
    data: { shipment: { tracking_number: "ZRE-123" }, alreadySent: false },
    error: null,
  };
}

function submitButton() {
  return screen.getByRole("button", { name: /إنشاء الطرد/ });
}

describe("ZR Express send-order dialog", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    vi.mocked(toast.success).mockClear();
  });

  it("sends the auto-resolved territory IDs and shows the tracking number", async () => {
    invokeMock
      .mockImplementationOnce(async () => locationResponse(RESOLVED))
      .mockImplementationOnce(async () => sendResponse());

    renderDialog();

    await waitFor(() => expect(submitButton()).toBeEnabled());
    fireEvent.click(submitButton());

    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(2));
    expect(invokeMock).toHaveBeenNthCalledWith(1, "carrier-locations", {
      body: { store_id: "store-1", carrier: "zrexpress", wilaya: "Alger", commune: "Alger" },
    });
    expect(invokeMock).toHaveBeenNthCalledWith(2, "carrier-send-order", {
      body: {
        store_id: "store-1",
        carrier: "zrexpress",
        order_id: "order-1",
        city_territory_id: "city-1",
        district_territory_id: "district-1",
      },
    });
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "تم إرسال الطلب إلى ZR Express. رقم التتبع: ZRE-123",
      ),
    );
  });

  it("lets the merchant choose the territory when the address does not match", async () => {
    invokeMock
      .mockImplementationOnce(async () =>
        locationResponse({
          resolved: false,
          reason: "wilaya",
          choices: [TERRITORIES[0], TERRITORIES[1]],
        }),
      )
      .mockImplementationOnce(async () => sendResponse());

    renderDialog();

    await screen.findByLabelText("الولاية في ZR Express");
    fireEvent.change(screen.getByLabelText("الولاية في ZR Express"), {
      target: { value: "city-2" },
    });
    await waitFor(() => expect(submitButton()).toBeEnabled());
    fireEvent.click(submitButton());

    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(2));
    expect(invokeMock).toHaveBeenNthCalledWith(2, "carrier-send-order", {
      body: {
        store_id: "store-1",
        carrier: "zrexpress",
        order_id: "order-1",
        city_territory_id: "city-2",
        district_territory_id: "district-3",
      },
    });
  });

  it("requires a hub for desk delivery", async () => {
    invokeMock.mockImplementationOnce(async () =>
      locationResponse(RESOLVED, [
        { id: "hub-1", name: "Agence Alger", cityTerritoryId: "city-1" },
      ]),
    );

    renderDialog(makeOrder({ delivery_type: "desk" }));

    await screen.findByLabelText("نقطة الاستلام");
    await waitFor(() =>
      expect(screen.getByLabelText("الولاية في ZR Express")).toHaveValue("city-1"),
    );
    expect(submitButton()).toBeDisabled();
    expect(invokeMock).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText("نقطة الاستلام"), { target: { value: "hub-1" } });
    await waitFor(() => expect(submitButton()).toBeEnabled());
    fireEvent.click(submitButton());

    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(2));
    expect(invokeMock).toHaveBeenNthCalledWith(2, "carrier-send-order", {
      body: {
        store_id: "store-1",
        carrier: "zrexpress",
        order_id: "order-1",
        city_territory_id: "city-1",
        district_territory_id: "district-1",
        hub_id: "hub-1",
      },
    });
  });

  it("shows a safe message from a failed locations call without sending the order", async () => {
    invokeMock.mockResolvedValueOnce({
      data: null,
      error: new FunctionsHttpError({
        json: async () => ({ error: "ZR Express access is not activated" }),
      } as any),
    });

    renderDialog();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "ZR Express access is not activated",
    );
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(invokeMock.mock.calls[0]?.[0]).toBe("carrier-locations");
  });

  it("pre-selects the pickup point saved when the order was created", async () => {
    invokeMock.mockImplementationOnce(async () =>
      locationResponse(RESOLVED, [
        { id: "hub-1", name: "Agence Alger", cityTerritoryId: "city-1" },
        { id: "hub-2", name: "Agence Bab Ezzouar", cityTerritoryId: "city-1" },
      ]),
    );

    renderDialog(makeOrder({ delivery_type: "desk", hub_id: "hub-2" }));

    const hubSelect = await screen.findByLabelText("نقطة الاستلام");
    await waitFor(() => expect(hubSelect).toHaveValue("hub-2"));
    await waitFor(() => expect(submitButton()).toBeEnabled());
  });

  it("refreshes the carrier label through carrier-label and opens the fresh URL", async () => {
    const popup = {
      opener: "opener",
      closed: false,
      location: { replace: vi.fn() },
      close: vi.fn(),
    };
    const openSpy = vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
    const freshUrl =
      "https://files.zrexpress.app/pre-upload/t/bordereau_18-ZRE-123-ZR.html?se=2030-01-01T00%3A00%3A00Z&sig=x";
    const expiredUrl =
      "https://files.zrexpress.app/pre-upload/t/bordereau_18-ZRE-123-ZR.html?se=2020-01-01T00%3A00%3A00Z&sig=old";
    invokeMock
      .mockImplementationOnce(async () => locationResponse(RESOLVED))
      .mockImplementationOnce(async () => ({
        data: {
          shipment: {
            id: "ship-1",
            tracking_number: "ZRE-123",
            label_url: expiredUrl,
            carrier_key: "zrexpress",
          },
          alreadySent: false,
        },
        error: null,
      }))
      .mockImplementationOnce(async () => ({
        data: { label_url: freshUrl, refreshed: true },
        error: null,
      }));

    renderDialog();

    await waitFor(() => expect(submitButton()).toBeEnabled());
    fireEvent.click(submitButton());

    const labelButton = await screen.findByRole("button", { name: /البورديرو/ });
    fireEvent.click(labelButton);

    await waitFor(() => expect(popup.location.replace).toHaveBeenCalledWith(freshUrl));
    expect(invokeMock).toHaveBeenNthCalledWith(3, "carrier-label", {
      body: { store_id: "store-1", shipment_id: "ship-1" },
    });
    openSpy.mockRestore();
  });
});
