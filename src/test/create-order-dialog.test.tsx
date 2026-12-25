import { createRef } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";

const state = vi.hoisted(() => ({
  connected: [] as Array<{ carrier: string }>,
  invoke: vi.fn(),
  save: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table !== "carrier_connections") throw new Error(`unexpected table ${table}`);
      const result = Promise.resolve({ data: state.connected, error: null });
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        then: (resolve: unknown, reject: unknown) => result.then(resolve as never, reject as never),
      };
      return chain;
    },
    functions: { invoke: (...args: unknown[]) => state.invoke(...args) },
  },
}));

vi.mock("@/hooks/use-data", () => ({
  useSaveOrder: () => ({ mutateAsync: state.save, isPending: false }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

import { CreateOrderDialog } from "@/components/orders/create-order-dialog";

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

function renderDialog() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthContext.Provider value={makeAuth()}>
          <CreateOrderDialog dialogRef={createRef<HTMLDivElement>()} onClose={vi.fn()} />
        </AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

function carrierSelect() {
  return screen.getByLabelText("التوصيل");
}

function wilayaSelect() {
  return screen.getByLabelText("الولاية");
}

function deliveryPriceInput() {
  return screen.getByLabelText(/سعر التوصيل/);
}

describe("CreateOrderDialog automatic carrier delivery price", () => {
  beforeEach(() => {
    state.connected = [{ carrier: "zrexpress" }];
    state.invoke.mockReset();
    state.save.mockReset();
    state.save.mockResolvedValue(undefined);
  });

  it("selects the connected carrier and fills the delivery price for the chosen wilaya", async () => {
    state.invoke.mockResolvedValue({ data: { ok: true, price: 350 }, error: null });
    renderDialog();

    await waitFor(() => expect(carrierSelect()).toHaveValue("ZR Express"));
    expect(state.invoke).not.toHaveBeenCalled();

    fireEvent.change(wilayaSelect(), { target: { value: "Alger" } });

    await waitFor(() =>
      expect(state.invoke).toHaveBeenCalledWith("carrier-rate", {
        body: {
          store_id: "store-1",
          carrier: "zrexpress",
          wilaya: "Alger",
          commune: null,
          delivery_type: "home",
        },
      }),
    );
    await waitFor(() => expect(deliveryPriceInput()).toHaveValue(350));
    expect(screen.getByText("تم جلب سعر التوصيل تلقائيًا من ZR Express")).toBeInTheDocument();
  });

  it("requotes with the commune and stores the delivery price and commune on save", async () => {
    state.invoke.mockImplementation(
      async (_fn: unknown, options: { body: Record<string, unknown> }) => ({
        data: { ok: true, price: options.body["commune"] ? 420 : 350 },
        error: null,
      }),
    );
    renderDialog();

    await waitFor(() => expect(carrierSelect()).toHaveValue("ZR Express"));
    fireEvent.change(wilayaSelect(), { target: { value: "Alger" } });
    await waitFor(() => expect(deliveryPriceInput()).toHaveValue(350));

    fireEvent.change(screen.getByLabelText("الزبون"), { target: { value: "Ahmed" } });
    fireEvent.change(screen.getByLabelText("الهاتف"), { target: { value: "0551234567" } });
    fireEvent.change(screen.getByLabelText("البلدية"), { target: { value: "Bab Ezzouar" } });
    fireEvent.change(screen.getByLabelText("المنتج"), { target: { value: "Robe" } });
    fireEvent.change(screen.getByLabelText("المبلغ"), { target: { value: "2500" } });

    await waitFor(
      () => {
        expect(state.invoke).toHaveBeenCalledWith("carrier-rate", {
          body: {
            store_id: "store-1",
            carrier: "zrexpress",
            wilaya: "Alger",
            commune: "Bab Ezzouar",
            delivery_type: "home",
          },
        });
        expect(deliveryPriceInput()).toHaveValue(420);
      },
      { timeout: 2000 },
    );

    fireEvent.click(screen.getByRole("button", { name: /حفظ التغييرات/ }));

    await waitFor(() => expect(state.save).toHaveBeenCalledTimes(1));
    expect(state.save).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Ahmed",
        phone: "0551234567",
        wilaya: "Alger",
        commune: "Bab Ezzouar",
        product: "Robe",
        amount: 2500,
        delivery_price: 420,
        carrier: "ZR Express",
        delivery_type: "home",
        status: "new",
      }),
    );
  });

  it("shows a manual-entry hint when the carrier has no price and keeps the typed price", async () => {
    state.invoke.mockResolvedValue({ data: null, error: new Error("rate unavailable") });
    renderDialog();

    await waitFor(() => expect(carrierSelect()).toHaveValue("ZR Express"));
    fireEvent.change(wilayaSelect(), { target: { value: "Alger" } });

    expect(
      await screen.findByText("تعذر جلب سعر التوصيل من ZR Express. يمكنك إدخاله يدويًا."),
    ).toBeInTheDocument();

    fireEvent.change(deliveryPriceInput(), { target: { value: "500" } });
    expect(deliveryPriceInput()).toHaveValue(500);
  });

  it("does not call carrier-rate for a carrier that is not connected", async () => {
    state.connected = [];
    renderDialog();

    await waitFor(() => expect(carrierSelect()).toHaveValue("Yalidine"));
    fireEvent.change(wilayaSelect(), { target: { value: "Alger" } });
    fireEvent.change(carrierSelect(), { target: { value: "ZR Express" } });
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(state.invoke).not.toHaveBeenCalled();
  });

  it("lists the carrier's stop desks for stop desk delivery and saves the chosen desk", async () => {
    state.invoke.mockImplementation(
      async (fn: unknown, options: { body: Record<string, unknown> }) => {
        if (fn === "carrier-locations") {
          return {
            data: {
              territories: [],
              hubs: [
                {
                  id: "hub-1",
                  name: "Agence Alger Centre",
                  address: "Rue Didouche",
                  isPickupPoint: true,
                },
                { id: "hub-2", name: "Agence Bab Ezzouar", address: null, isPickupPoint: true },
              ],
              resolution: { resolved: false },
            },
            error: null,
          };
        }
        return {
          data: {
            ok: true,
            price: options.body["delivery_type"] === "stopdesk" ? 250 : 350,
          },
          error: null,
        };
      },
    );
    renderDialog();

    await waitFor(() => expect(carrierSelect()).toHaveValue("ZR Express"));
    fireEvent.change(wilayaSelect(), { target: { value: "Alger" } });
    fireEvent.change(screen.getByLabelText("نوع التوصيل"), { target: { value: "stopdesk" } });

    const hubSelect = await screen.findByLabelText(/نقطة الاستلام/);
    await waitFor(() => expect(hubSelect).toBeEnabled());
    expect(state.invoke).toHaveBeenCalledWith("carrier-locations", {
      body: {
        store_id: "store-1",
        carrier: "zrexpress",
        wilaya: "Alger",
        commune: null,
      },
    });
    expect(
      screen.getByRole("option", { name: "Agence Alger Centre — Rue Didouche" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Agence Bab Ezzouar" })).toBeInTheDocument();

    fireEvent.change(hubSelect, { target: { value: "hub-1" } });
    expect(hubSelect).toHaveValue("hub-1");
    await waitFor(() => expect(deliveryPriceInput()).toHaveValue(250));

    fireEvent.change(screen.getByLabelText("الزبون"), { target: { value: "Ahmed" } });
    fireEvent.change(screen.getByLabelText("الهاتف"), { target: { value: "0551234567" } });
    fireEvent.click(screen.getByRole("button", { name: /حفظ التغييرات/ }));

    await waitFor(() => expect(state.save).toHaveBeenCalledTimes(1));
    expect(state.save).toHaveBeenCalledWith(
      expect.objectContaining({
        carrier: "ZR Express",
        delivery_type: "stopdesk",
        delivery_price: 250,
        hub_id: "hub-1",
      }),
    );
  });

  it("auto-selects the pickup point when the carrier has a single stop desk", async () => {
    state.invoke.mockImplementation(
      async (fn: unknown, options: { body: Record<string, unknown> }) => {
        if (fn === "carrier-locations") {
          return {
            data: {
              territories: [],
              hubs: [{ id: "hub-only", name: "Agence Oran", address: null, isPickupPoint: true }],
              resolution: { resolved: false },
            },
            error: null,
          };
        }
        return {
          data: { ok: true, price: options.body["delivery_type"] === "stopdesk" ? 300 : 350 },
          error: null,
        };
      },
    );
    renderDialog();

    await waitFor(() => expect(carrierSelect()).toHaveValue("ZR Express"));
    fireEvent.change(wilayaSelect(), { target: { value: "Alger" } });
    fireEvent.change(screen.getByLabelText("نوع التوصيل"), { target: { value: "stopdesk" } });

    const hubSelect = await screen.findByLabelText(/نقطة الاستلام/);
    await waitFor(() => expect(hubSelect).toHaveValue("hub-only"));
  });
});
