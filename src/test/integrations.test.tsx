import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext } from "@/lib/auth-context";
import type { AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";

const navigateMock = vi.fn();

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => navigateMock,
    Link: ({ children, to, ...rest }: any) => (
      <a href={typeof to === "string" ? to : "/"} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("@/components/require-auth", () => ({
  RequireAuth: ({ children }: any) => <>{children}</>,
}));

vi.mock("@/components/dashboard-shell", () => ({
  DashboardShell: ({ children }: any) => <div>{children}</div>,
}));

const fakeTables: Record<string, any[]> = {};

vi.mock("@/integrations/supabase/client", () => {
  const supabase: any = {
    from: (table: string) => {
      const rows: any[] = fakeTables[table] ?? [];
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        range: (f: number, t: number) =>
          Promise.resolve({ data: rows.slice(f, t + 1), error: null }),
        limit: (n: number) => Promise.resolve({ data: rows.slice(0, n), error: null }),
        maybeSingle: () =>
          Promise.resolve({
            data: rows[0] ?? (table === "user_roles" ? { role: "owner" } : null),
            error: null,
          }),
        single: () => Promise.resolve({ data: null, error: null }),
        insert: () => ({
          select: () => ({ single: () => Promise.resolve({ data: null, error: null }) }),
        }),
        update: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
        delete: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
      };
      chain.then = (res: any, rej: any) =>
        Promise.resolve({ data: rows, error: null }).then(res, rej);
      return chain;
    },
    rpc: (fn: string) => {
      const data =
        fn === "latest_airtable_sync"
          ? (fakeTables["carrier_logs"] ?? []).slice(0, 1)
          : [{ api_key: "ck_test_123" }];
      const result = Promise.resolve({ data, error: null });
      return Object.assign(result, {
        maybeSingle: () => Promise.resolve({ data: data[0] ?? null, error: null }),
      });
    },
    functions: {
      invoke: vi.fn().mockResolvedValue({ data: { tables: [] }, error: null }),
    },
    auth: { getUser: () => Promise.resolve({ data: { user: { id: "u1" } } }) },
  };
  return { supabase };
});

import { Route as IntegrationsRoute } from "@/routes/integrations";
import { supabase } from "@/integrations/supabase/client";

function makeAuth(): AuthContextValue {
  return {
    user: { id: "u1", email: "merchant@example.com" } as any,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: "store-1",
    storeName: "Test Store",
    storeWilaya: "16 - Alger",
    userRole: "owner",
    onboardingCompleted: true,
    onboardingStep: 5,
    signOut: async () => {},
    refreshStore: async () => {},
  };
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Page = IntegrationsRoute.options.component!;
  return render(
    <QueryClientProvider client={qc}>
      <LanguageProvider>
        <AuthContext.Provider value={makeAuth()}>
          <Page />
        </AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("Integrations page tabs", () => {
  it("renders the manager view with API tab content by default", async () => {
    renderPage();

    expect(await screen.findByText("منظومة الربط الذكي للتجار")).toBeInTheDocument();
    expect(screen.getByText("أتمتة كاملة لمتجرك عبر 12 تطبيقاً موثوقاً")).toBeInTheDocument();
    expect(screen.getByText("مفاتيح API")).toBeInTheDocument();
    expect(screen.getByText("نقطة النهاية (Endpoint)")).toBeInTheDocument();
    expect(await screen.findByText("لا توجد مفاتيح")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "API" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Shopify" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "WooCommerce" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "السجلات" })).toBeInTheDocument();
  });

  it("switches to the Shopify webhook tab", async () => {
    renderPage();

    await screen.findByText("لا توجد مفاتيح");

    fireEvent.click(screen.getByRole("button", { name: "Shopify" }));

    expect(await screen.findByText("عنوان الـ Webhook")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("الصق السر هنا")).toBeInTheDocument();
    expect(screen.getByText(/ingest-shopify/)).toBeInTheDocument();
  });

  it("switches to the logs tab", async () => {
    renderPage();

    await screen.findByText("لا توجد مفاتيح");

    fireEvent.click(screen.getByRole("button", { name: "السجلات" }));

    expect(await screen.findByText("سجلات الاستقبال")).toBeInTheDocument();
    expect(await screen.findByText("لا توجد سجلات")).toBeInTheDocument();
  });

  it("keeps the Stitch design hero, workflow and app grid", async () => {
    renderPage();

    expect(await screen.findByText("منظومة الربط الذكي للتجار")).toBeInTheDocument();
    expect(screen.getByText("أتمتة كاملة لمتجرك عبر 12 تطبيقاً موثوقاً")).toBeInTheDocument();
    expect(screen.getByText("التطبيقات والمنصات المتاحة")).toBeInTheDocument();
    expect(screen.getByText("1. اختر التطبيق")).toBeInTheDocument();
    expect(screen.getByText("2. ألصق مفتاح الربط")).toBeInTheDocument();
    expect(screen.getByText("3. مزامنة تلقائية")).toBeInTheDocument();
    expect(screen.getByText("Google Sheets")).toBeInTheDocument();
    expect(screen.getByText("Meta Pixel & CAPI")).toBeInTheDocument();
  });

  it("creates an API key from the create modal", async () => {
    renderPage();

    await screen.findByText("لا توجد مفاتيح");

    fireEvent.click(screen.getByRole("button", { name: "+ إنشاء مفتاح" }));

    expect(await screen.findByText("إنشاء مفتاح API")).toBeInTheDocument();

    const nameInput = screen.getByLabelText("اسم المفتاح");
    fireEvent.change(nameInput, { target: { value: "prod-key-1" } });

    fireEvent.click(screen.getByRole("button", { name: "إنشاء" }));

    expect(await screen.findByText("ck_test_123")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إغلاق" }));

    await waitFor(() => expect(screen.queryByText("إنشاء مفتاح API")).not.toBeInTheDocument());
  });
});

describe("Marketplace import card", () => {
  const invokeMock = supabase.functions.invoke as unknown as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    for (const key of Object.keys(fakeTables)) delete fakeTables[key];
    invokeMock.mockClear();
    invokeMock.mockResolvedValue({
      data: { source: "shopify", fetched: 3, created: 1, duplicates: 1, failed: 1, skipped: 0 },
      error: null,
    });
  });

  it("invokes marketplace-sync with Shopify credentials and shows the result", async () => {
    renderPage();
    await screen.findByText("لا توجد مفاتيح");
    fireEvent.click(screen.getByRole("button", { name: "Shopify" }));
    await screen.findByText("عنوان الـ Webhook");

    fireEvent.change(screen.getByPlaceholderText("your-store.myshopify.com"), {
      target: { value: "test.myshopify.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("shpat_..."), {
      target: { value: "shpat_tok" },
    });

    const button = screen.getByRole("button", { name: "استيراد الطلبات" });
    expect(button).toBeEnabled();

    fireEvent.click(button);

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("marketplace-sync", {
        body: {
          source: "shopify",
          store_id: "store-1",
          credentials: { shop_domain: "test.myshopify.com", access_token: "shpat_tok" },
        },
      }),
    );

    expect(await screen.findByText("تم إنشاء 1 · مكرر 1 · فشل 1 · متخطى 0")).toBeInTheDocument();
  });

  it("disables the button until the WooCommerce credentials are complete", async () => {
    renderPage();
    await screen.findByText("لا توجد مفاتيح");
    fireEvent.click(screen.getByRole("button", { name: "WooCommerce" }));
    await screen.findByText("عنوان الـ Webhook");

    const button = screen.getByRole("button", { name: "استيراد الطلبات" });
    expect(button).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText("https://your-store.com"), {
      target: { value: "https://s.test" },
    });
    fireEvent.change(screen.getByLabelText("مفتاح المستهلك"), { target: { value: "ck" } });
    fireEvent.change(screen.getByLabelText("سر المستهلك"), { target: { value: "sec" } });

    expect(screen.getByRole("button", { name: "استيراد الطلبات" })).toBeEnabled();
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("surfaces the error message when the import fails", async () => {
    invokeMock.mockResolvedValueOnce({
      data: null,
      error: { context: new Response(JSON.stringify({ error: "creds expired" }), { status: 401 }) },
    });

    renderPage();
    await screen.findByText("لا توجد مفاتيح");
    fireEvent.click(screen.getByRole("button", { name: "Shopify" }));
    await screen.findByText("عنوان الـ Webhook");

    fireEvent.change(screen.getByPlaceholderText("your-store.myshopify.com"), {
      target: { value: "test.myshopify.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("shpat_..."), { target: { value: "shpat_tok" } });
    fireEvent.click(screen.getByRole("button", { name: "استيراد الطلبات" }));

    expect(await screen.findByText("creds expired")).toBeInTheDocument();
  });
});

describe("Airtable sync status badge", () => {
  const activeConnection = {
    status: "active",
    settings: { baseId: "app1", tableId: "tbl1", mapping: {} },
  };

  beforeEach(() => {
    for (const key of Object.keys(fakeTables)) delete fakeTables[key];
  });

  async function openAirtableTab() {
    renderPage();
    await screen.findByText("لا توجد مفاتيح");
    fireEvent.click(screen.getByRole("button", { name: "Airtable" }));
  }

  it("shows when the last sync succeeded", async () => {
    fakeTables["carrier_connections"] = [activeConnection];
    fakeTables["carrier_logs"] = [
      { status: "ok", message: null, created_at: new Date(Date.now() - 4 * 60_000).toISOString() },
    ];

    await openAirtableTab();

    const badge = await screen.findByTestId("airtable-sync-status");
    expect(badge).toHaveTextContent("آخر مزامنة");
    expect(badge).toHaveClass("bg-success-container");
  });

  it("surfaces a failed sync with its message", async () => {
    fakeTables["carrier_connections"] = [activeConnection];
    fakeTables["carrier_logs"] = [
      { status: "error", message: "airtable auth failed", created_at: new Date().toISOString() },
    ];

    await openAirtableTab();

    const badge = await screen.findByTestId("airtable-sync-status");
    expect(badge).toHaveTextContent("فشلت آخر مزامنة");
    expect(badge).toHaveClass("bg-error-container");
    expect(await screen.findByRole("alert")).toHaveTextContent("airtable auth failed");
  });

  it("says so when no sync has ever run", async () => {
    fakeTables["carrier_connections"] = [activeConnection];

    await openAirtableTab();

    const badge = await screen.findByTestId("airtable-sync-status");
    expect(badge).toHaveTextContent("لا توجد عمليات مزامنة بعد");
  });

  it("stays hidden while the connection is not active", async () => {
    await openAirtableTab();

    await screen.findByRole("heading", { name: "Airtable" });
    expect(screen.queryByTestId("airtable-sync-status")).not.toBeInTheDocument();
  });
});
