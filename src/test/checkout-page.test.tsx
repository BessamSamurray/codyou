import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";
import { formatDA } from "@/lib/coddz";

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
  useProducts: () => ({
    data: {
      pages: [
        [
          {
            id: "p1",
            store_id: "store-1",
            name: "Robe",
            price: 2000,
            cost: 1000,
            stock: 10,
            category: "Mode",
            sku: "ROBE-1",
          },
        ],
      ],
    },
    isLoading: false,
    isFetching: false,
  }),
  useSaveOrder: () => ({ mutateAsync: state.save, isPending: false }),
}));

type LinkProps = ComponentProps<"a"> & { to?: unknown; activeProps?: unknown };

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    Link: ({ children, to, activeProps: _activeProps, ...rest }: LinkProps) => (
      <a href={typeof to === "string" ? to : "/"} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

import { CheckoutPage } from "@/components/checkout-page";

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

function renderCheckout() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthContext.Provider value={makeAuth()}>
          <CheckoutPage />
        </AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

function wilayaSelect() {
  return screen.getByRole("combobox", { name: "الولاية" });
}

function cta() {
  return screen.getByTestId("checkout-cta-desktop");
}

function da(amount: number) {
  return formatDA(amount, "ar").replace(/\u202F/g, " ");
}

function fillCustomer() {
  fireEvent.change(screen.getByLabelText("الاسم الكامل"), { target: { value: "Ahmed" } });
  fireEvent.change(screen.getByLabelText(/رقم الهاتف/), { target: { value: "0551234567" } });
  fireEvent.change(screen.getByLabelText("البلدية"), { target: { value: "Bab Ezzouar" } });
  fireEvent.change(screen.getByLabelText("العنوان التفصيلي"), { target: { value: "Rue 1" } });
}

async function flushCommuneDebounce() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 550));
  });
}

describe("CheckoutPage carrier delivery fee", () => {
  beforeEach(() => {
    window.localStorage.clear();
    state.connected = [{ carrier: "zrexpress" }];
    state.invoke.mockReset();
    state.save.mockReset();
    state.save.mockResolvedValue(undefined);
  });

  it("quotes the connected carrier for the selected wilaya and saves it with the order", async () => {
    state.invoke.mockResolvedValue({ data: { ok: true, price: 500 }, error: null });
    renderCheckout();

    fireEvent.change(wilayaSelect(), { target: { value: "16" } });

    await waitFor(() =>
      expect(state.invoke).toHaveBeenCalledWith("carrier-rate", {
        body: {
          store_id: "store-1",
          carrier: "zrexpress",
          wilaya: "16",
          commune: null,
          delivery_type: "home",
        },
      }),
    );
    expect(
      await screen.findByText("رسوم التوصيل محسوبة تلقائيًا من ZR Express"),
    ).toBeInTheDocument();
    expect(cta()).toHaveTextContent(da(2500));

    fillCustomer();
    fireEvent.click(cta());

    await waitFor(() => expect(state.save).toHaveBeenCalledTimes(1));
    expect(state.save).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Ahmed",
        phone: "0551234567",
        wilaya: "16",
        commune: "Bab Ezzouar",
        address: "Rue 1",
        product: "Robe",
        amount: 2500,
        delivery_type: "home",
        delivery_price: 500,
        carrier: "ZR Express",
        status: "new",
      }),
    );
    await flushCommuneDebounce();
  });

  it("requotes with the commune once typing settles", async () => {
    state.invoke.mockImplementation(
      async (_fn: unknown, options: { body: Record<string, unknown> }) => ({
        data: { ok: true, price: options.body["commune"] ? 420 : 500 },
        error: null,
      }),
    );
    renderCheckout();

    fireEvent.change(wilayaSelect(), { target: { value: "16" } });
    expect(
      await screen.findByText("رسوم التوصيل محسوبة تلقائيًا من ZR Express"),
    ).toBeInTheDocument();
    expect(cta()).toHaveTextContent(da(2500));

    fireEvent.change(screen.getByLabelText("البلدية"), { target: { value: "Bab Ezzouar" } });

    await waitFor(
      () => {
        expect(state.invoke).toHaveBeenCalledWith("carrier-rate", {
          body: {
            store_id: "store-1",
            carrier: "zrexpress",
            wilaya: "16",
            commune: "Bab Ezzouar",
            delivery_type: "home",
          },
        });
        expect(cta()).toHaveTextContent(da(2420));
      },
      { timeout: 2000 },
    );
  });

  it("keeps the fixed fee when no carrier is connected", async () => {
    state.connected = [];
    renderCheckout();

    fireEvent.change(wilayaSelect(), { target: { value: "16" } });
    fillCustomer();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    fireEvent.click(cta());

    await waitFor(() => expect(state.save).toHaveBeenCalledTimes(1));
    expect(state.invoke).not.toHaveBeenCalled();
    expect(state.save).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 2600,
        delivery_price: 600,
        delivery_type: "home",
        carrier: "",
      }),
    );
    await flushCommuneDebounce();
  });

  it("falls back to the fixed fee when the carrier quote fails", async () => {
    state.invoke.mockResolvedValue({ data: null, error: new Error("no rate") });
    renderCheckout();

    fireEvent.change(wilayaSelect(), { target: { value: "16" } });

    expect(
      await screen.findByText("تعذر جلب رسوم التوصيل من ZR Express؛ تم استخدام الرسوم الافتراضية."),
    ).toBeInTheDocument();
    expect(cta()).toHaveTextContent(da(2600));

    fillCustomer();
    fireEvent.click(cta());

    await waitFor(() => expect(state.save).toHaveBeenCalledTimes(1));
    expect(state.save).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 2600,
        delivery_price: 600,
        carrier: "ZR Express",
      }),
    );
  });

  it("lists the carrier's stop desks for desk delivery and requires choosing one", async () => {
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
            price: options.body["delivery_type"] === "desk" ? 250 : 500,
          },
          error: null,
        };
      },
    );
    renderCheckout();

    fireEvent.change(wilayaSelect(), { target: { value: "16" } });
    expect(
      await screen.findByText("رسوم التوصيل محسوبة تلقائيًا من ZR Express"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Stop Desk/ }));

    const hubSelect = await screen.findByLabelText(/نقطة الاستلام/);
    await waitFor(() => expect(hubSelect).toBeEnabled());
    expect(state.invoke).toHaveBeenCalledWith("carrier-locations", {
      body: { store_id: "store-1", carrier: "zrexpress", wilaya: "16", commune: null },
    });
    expect(state.invoke).toHaveBeenCalledWith("carrier-rate", {
      body: {
        store_id: "store-1",
        carrier: "zrexpress",
        wilaya: "16",
        commune: null,
        delivery_type: "desk",
      },
    });
    expect(
      screen.getByRole("option", { name: "Agence Alger Centre — Rue Didouche" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Agence Bab Ezzouar" })).toBeInTheDocument();
    await waitFor(() => expect(cta()).toHaveTextContent(da(2250)));

    fillCustomer();
    fireEvent.click(cta());
    expect(await screen.findByText("اختر نقطة استلام للتوصيل إلى المكتب")).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();

    fireEvent.change(hubSelect, { target: { value: "hub-1" } });
    fireEvent.click(cta());

    await waitFor(() => expect(state.save).toHaveBeenCalledTimes(1));
    expect(state.save).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 2250,
        delivery_type: "desk",
        delivery_price: 250,
        carrier: "ZR Express",
        hub_id: "hub-1",
      }),
    );
  });

  it("auto-selects the pickup point when the carrier has a single stop desk", async () => {
    state.invoke.mockImplementation(async (fn: unknown) => {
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
      return { data: { ok: true, price: 300 }, error: null };
    });
    renderCheckout();

    fireEvent.change(wilayaSelect(), { target: { value: "31" } });
    fireEvent.click(screen.getByRole("button", { name: /Stop Desk/ }));

    const hubSelect = await screen.findByLabelText(/نقطة الاستلام/);
    await waitFor(() => expect(hubSelect).toHaveValue("hub-only"));
  });
});
