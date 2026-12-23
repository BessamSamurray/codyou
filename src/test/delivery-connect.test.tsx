import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FunctionsFetchError, FunctionsHttpError } from "@supabase/supabase-js";
import { AuthContext } from "@/lib/auth-context";
import type { AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";

const invokeMock = vi.fn();
let connectionRow: { status: string } | null = null;
let shipmentRows: any[] = [];

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return { ...actual };
});

vi.mock("@/components/require-auth", () => ({
  RequireAuth: ({ children }: any) => <>{children}</>,
}));

vi.mock("@/components/dashboard-shell", () => ({
  DashboardShell: ({ children }: any) => <div>{children}</div>,
}));

vi.mock("@/integrations/supabase/client", () => {
  const supabase: any = {
    from: (table: string) => {
      const rows =
        table === "carrier_connections" && connectionRow
          ? [connectionRow]
          : table === "shipments"
            ? shipmentRows
            : [];
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        range: () => Promise.resolve({ data: rows, error: null }),
        maybeSingle: () => Promise.resolve({ data: connectionRow, error: null }),
      };
      chain.then = (resolve: any, reject: any) =>
        Promise.resolve({ data: rows, error: null }).then(resolve, reject);
      return chain;
    },
    functions: { invoke: (...args: any[]) => invokeMock(...args) },
  };
  return { supabase };
});

import { Route as DeliveryRoute } from "@/routes/delivery";

const TENANT_UUID = "123e4567-e89b-42d3-a456-426614174000";

function makeAuth(): AuthContextValue {
  return {
    user: { id: "u1", email: "merchant@example.com" } as any,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: "store-1",
    storeName: "Test Store",
    storeWilaya: "16 - Alger",
    onboardingCompleted: true,
    onboardingStep: 5,
    signOut: async () => {},
    refreshStore: async () => {},
  };
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Page = DeliveryRoute.options.component!;
  return render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthContext.Provider value={makeAuth()}>
          <Page />
        </AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

async function openConnectForm() {
  fireEvent.click((await screen.findAllByRole("button", { name: "ربط" }))[0]!);
  expect(await screen.findByRole("dialog", { name: /ZR Express/ })).toBeInTheDocument();
}

function fillValidForm() {
  fireEvent.change(screen.getByLabelText("مفتاح API"), { target: { value: "zr-api-key" } });
  fireEvent.change(screen.getByLabelText("معرّف المستأجر (UUID)"), {
    target: { value: TENANT_UUID },
  });
}

describe("ZR Express connect form", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    connectionRow = null;
    shipmentRows = [];
  });

  it("opens the connect form from the ZR Express card", async () => {
    renderPage();
    await openConnectForm();

    expect(screen.getByLabelText("مفتاح API")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("معرّف المستأجر (UUID)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "حفظ الاتصال" })).toBeInTheDocument();
  });

  it("validates the tenant UUID before calling the Edge Function", async () => {
    renderPage();
    await openConnectForm();

    fireEvent.change(screen.getByLabelText("مفتاح API"), { target: { value: "zr-api-key" } });
    fireEvent.change(screen.getByLabelText("معرّف المستأجر (UUID)"), {
      target: { value: "not-a-uuid" },
    });
    fireEvent.click(screen.getByRole("button", { name: "حفظ الاتصال" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("معرّف المستأجر غير صالح");
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("sends only the API key and tenant UUID, then shows the connection as live", async () => {
    invokeMock.mockImplementationOnce(async () => {
      connectionRow = { status: "active" };
      return { data: { ok: true }, error: null };
    });
    renderPage();
    await openConnectForm();
    fillValidForm();

    fireEvent.click(screen.getByRole("button", { name: "حفظ الاتصال" }));

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("carrier-connect", {
        body: {
          store_id: "store-1",
          carrier: "zrexpress",
          apiKey: "zr-api-key",
          tenantId: TENANT_UUID,
          credentials: { apiKey: "zr-api-key", tenantId: TENANT_UUID },
        },
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "تحديث الاتصال" })).toBeInTheDocument(),
    );
  });

  it("shows the safe Arabic message returned by the Edge Function", async () => {
    const message =
      "بيانات الوصول إلى ZR Express غير صحيحة أو غير مفعّلة. يرجى التواصل مع دعم ZR Express لتفعيل الوصول.";
    invokeMock.mockResolvedValueOnce({
      data: null,
      error: new FunctionsHttpError({ json: async () => ({ error: message }) } as any),
    });
    renderPage();
    await openConnectForm();
    fillValidForm();

    fireEvent.click(screen.getByRole("button", { name: "حفظ الاتصال" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("tells the merchant to sign in again when the gateway returns an empty 401", async () => {
    invokeMock.mockResolvedValueOnce({
      data: null,
      error: new FunctionsHttpError({ status: 401 }),
    });
    renderPage();
    await openConnectForm();
    fillValidForm();

    fireEvent.click(screen.getByRole("button", { name: "حفظ الاتصال" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("انتهت جلسة تسجيل الدخول");
  });

  it("shows a network message when the function cannot be reached", async () => {
    invokeMock.mockResolvedValueOnce({
      data: null,
      error: new FunctionsFetchError(new Error("Failed to fetch")),
    });
    renderPage();
    await openConnectForm();
    fillValidForm();

    fireEvent.click(screen.getByRole("button", { name: "حفظ الاتصال" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("تعذر الوصول إلى خدمة الربط");
  });
});

describe("Delivery performance by carrier", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    connectionRow = null;
    shipmentRows = [
      { id: "s1", carrier: "zrexpress", status: "delivered", collected: true, cod_amount: 1000 },
      { id: "s2", carrier: "zrexpress", status: "shipped", collected: false, cod_amount: 500 },
      { id: "s3", carrier: "Yalidine", status: "delivered", collected: false, cod_amount: 0 },
    ];
  });

  const tiles = () => Array.from(document.querySelectorAll("article[data-status]"));

  it("renders each carrier tile with its live delivery rate", async () => {
    renderPage();

    expect(await screen.findByText("1 / 2")).toBeInTheDocument();
    expect(screen.getByText("1 / 1")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    // Average of the two active carriers: (50 + 100) / 2.
    expect(screen.getByText("متوسط 75.0%")).toBeInTheDocument();
    expect(tiles()).toHaveLength(12);
    expect(tiles().filter((tile) => tile.getAttribute("data-status") === "active")).toHaveLength(2);
  });

  it("filters the grid down to carriers with shipments", async () => {
    renderPage();
    await screen.findByText("1 / 2");

    fireEvent.click(screen.getByRole("tab", { name: "النشطة (2)" }));

    await waitFor(() => expect(tiles()).toHaveLength(2));
    expect(tiles().every((tile) => tile.getAttribute("data-status") === "active")).toBe(true);
  });
});
