import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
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

const tableError = (table: string) =>
  Array.isArray(fakeTables["__error"]) && fakeTables["__error"].includes(table)
    ? { message: "boom" }
    : null;

vi.mock("@/integrations/supabase/client", () => {
  const supabase: any = {
    from: (table: string) => {
      const rows: any[] = fakeTables[table] ?? [];
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        range: (f: number, t: number) =>
          Promise.resolve({ data: rows.slice(f, t + 1), error: tableError(table) }),
        limit: (n: number) => Promise.resolve({ data: rows.slice(0, n), error: tableError(table) }),
        maybeSingle: () =>
          Promise.resolve({
            data: rows[0] ?? (table === "user_roles" ? { role: "owner" } : null),
            error: tableError(table),
          }),
        single: () => Promise.resolve({ data: null, error: null }),
        insert: () => ({
          select: () => ({ single: () => Promise.resolve({ data: null, error: null }) }),
        }),
        update: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
        delete: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
      };
      chain.then = (res: any, rej: any) =>
        Promise.resolve({ data: rows, error: tableError(table) }).then(res, rej);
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

const invokeMock = supabase.functions.invoke as unknown as ReturnType<typeof vi.fn>;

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

beforeEach(() => {
  for (const key of Object.keys(fakeTables)) delete fakeTables[key];
});

describe("Integrations page tabs", () => {
  it("renders the manager view with API tab content by default", async () => {
    renderPage();

    expect(await screen.findByText("منظومة الربط الذكي للتجار")).toBeInTheDocument();
    expect(screen.getByText("اربط متجرك بكل أدواتك خلال دقائق")).toBeInTheDocument();
    expect(screen.getByText("مفاتيح API")).toBeInTheDocument();
    expect(screen.getByText("نقطة النهاية (Endpoint)")).toBeInTheDocument();
    expect(await screen.findByText("لا توجد مفاتيح")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "API" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Shopify" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "WooCommerce" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Airtable" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Google Sheets" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Meta Pixel & CAPI" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "TikTok Events API" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Snapchat CAPI" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Google Ads" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "WhatsApp Business" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Telegram Bot" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zapier & Webhooks" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chargily Pay" })).toBeInTheDocument();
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

  it("keeps the Stitch design hero, workflow and app grid with every app ready", async () => {
    renderPage();

    expect(await screen.findByText("منظومة الربط الذكي للتجار")).toBeInTheDocument();
    expect(screen.getByText("اربط متجرك بكل أدواتك خلال دقائق")).toBeInTheDocument();
    expect(screen.getByText("التطبيقات والمنصات")).toBeInTheDocument();
    expect(screen.getByText("12 تطبيقاً جاهزاً")).toBeInTheDocument();
    expect(screen.getByText("1. اختر التطبيق")).toBeInTheDocument();
    expect(screen.getByText("2. ألصق مفتاح الربط")).toBeInTheDocument();
    expect(screen.getByText("3. مزامنة تلقائية")).toBeInTheDocument();
    expect(screen.getByText("Google Sheets", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText("Meta Pixel & CAPI", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText("Chargily Pay", { selector: "span" })).toBeInTheDocument();

    expect(screen.queryByRole("button", { name: "قريباً" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ربط واستيراد" })).toBeEnabled();
    const setupButtons = screen.getAllByRole("button", { name: "إعداد" });
    expect(setupButtons).toHaveLength(11);
    for (const button of setupButtons) expect(button).toBeEnabled();
  });

  it("opens the matching tab when a ready app card is clicked", async () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;

    renderPage();
    await screen.findByText("لا توجد مفاتيح");

    fireEvent.click(screen.getByRole("button", { name: "ربط واستيراد" }));

    expect(
      await screen.findByText("رمز الوصول الشخصي (Personal Access Token)"),
    ).toBeInTheDocument();
    expect(scrollSpy).toHaveBeenCalled();
  });

  it("shows an error with retry when the API keys query fails", async () => {
    fakeTables["__error"] = ["api_keys"] as any;
    renderPage();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("تعذّر تحميل البيانات. حاول مرة أخرى.");
    expect(screen.getByRole("button", { name: "إعادة المحاولة" })).toBeInTheDocument();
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

describe("App integration tabs", () => {
  beforeEach(() => {
    for (const key of Object.keys(fakeTables)) delete fakeTables[key];
    invokeMock.mockClear();
    invokeMock.mockResolvedValue({ data: { ok: true }, error: null });
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("opens Google Sheets from its card and saves the web app URL through integration-hub", async () => {
    renderPage();
    await screen.findByText("لا توجد مفاتيح");

    const card = screen.getByText("مزامنة فورية للطلبات المؤكدة").closest("article")!;
    fireEvent.click(within(card).getByRole("button", { name: "إعداد" }));

    expect(await screen.findByText("كود Google Apps Script")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("https://script.google.com/macros/s/.../exec"), {
      target: { value: "https://script.google.com/macros/s/abc/exec" },
    });
    fireEvent.click(screen.getByRole("button", { name: "حفظ والإعداد" }));

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("integration-hub", {
        body: {
          store_id: "store-1",
          app: "google_sheets",
          action: "save",
          settings: { web_app_url: "https://script.google.com/macros/s/abc/exec" },
          secrets: {},
        },
      }),
    );
  });

  it("tests the Telegram connection with the unsaved token and shows the result", async () => {
    invokeMock.mockResolvedValue({ data: { ok: true, message: "Sent" }, error: null });
    renderPage();
    await screen.findByText("لا توجد مفاتيح");

    fireEvent.click(screen.getByRole("button", { name: "Telegram Bot" }));
    await screen.findByText(/رمز البوت/);

    fireEvent.change(screen.getByPlaceholderText("-1001234567890"), {
      target: { value: "-100999" },
    });
    fireEvent.change(screen.getByPlaceholderText("123456:ABC-DEF..."), {
      target: { value: "123:secret" },
    });
    fireEvent.click(screen.getByRole("button", { name: "اختبار الاتصال" }));

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("integration-hub", {
        body: {
          store_id: "store-1",
          app: "telegram",
          action: "test",
          settings: { chat_id: "-100999" },
          secrets: { bot_token: "123:secret" },
        },
      }),
    );
    expect(await screen.findByText("Sent")).toBeInTheDocument();
  });

  it("hydrates a connected app, shows a saved secret badge and can disconnect", async () => {
    fakeTables["integrations"] = [
      {
        id: "int-1",
        status: "active",
        settings: { chat_id: "-100777", _secret_fields: "bot_token" },
        updated_at: "2026-01-01T00:00:00.000Z",
      },
    ];
    renderPage();
    await screen.findByText("لا توجد مفاتيح");

    fireEvent.click(screen.getByRole("button", { name: "Telegram Bot" }));

    expect(await screen.findByText("محفوظ")).toBeInTheDocument();
    expect(screen.getByText("نشط")).toBeInTheDocument();
    expect(screen.getByDisplayValue("-100777")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("••••••••")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إيقاف" }));

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("integration-hub", {
        body: { store_id: "store-1", app: "telegram", action: "disconnect" },
      }),
    );
  });

  it("creates a Chargily payment link for an unpaid order and shows the webhook URL", async () => {
    fakeTables["integrations"] = [
      {
        id: "int-chargily",
        status: "active",
        settings: { success_url: "https://shop.test/ok", _secret_fields: "secret_key" },
        updated_at: "2026-01-01T00:00:00.000Z",
      },
    ];
    fakeTables["orders"] = [
      {
        id: "o1",
        number: "1001",
        customer_name: "Amine",
        total: 4500,
        status: "new",
        flags: {},
      },
      {
        id: "o2",
        number: "1002",
        customer_name: "Sara",
        total: 2000,
        status: "delivered",
        flags: {},
      },
    ];
    invokeMock.mockResolvedValue({
      data: {
        ok: true,
        checkout_url: "https://pay.chargily.net/test/checkout/abc",
        checkout_id: "ch1",
      },
      error: null,
    });

    renderPage();
    await screen.findByText("لا توجد مفاتيح");
    fireEvent.click(screen.getByRole("button", { name: "Chargily Pay" }));

    expect(
      await screen.findByText(/ingest-order\?provider=chargily&store=store-1/),
    ).toBeInTheDocument();
    const createButton = screen.getByRole("button", { name: "إنشاء رابط الدفع" });
    await waitFor(() => expect(createButton).toBeEnabled());
    expect(screen.getByText(/Amine/)).toBeInTheDocument();
    expect(screen.queryByText(/Sara/)).not.toBeInTheDocument();

    fireEvent.click(createButton);

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("integration-hub", {
        body: {
          store_id: "store-1",
          app: "chargily",
          action: "create_checkout",
          order_id: "o1",
        },
      }),
    );
    const link = await screen.findByRole("link", {
      name: "https://pay.chargily.net/test/checkout/abc",
    });
    expect(link).toHaveAttribute("href", "https://pay.chargily.net/test/checkout/abc");
  });

  it("shows the Zapier inbound API endpoint", async () => {
    renderPage();
    await screen.findByText("لا توجد مفاتيح");
    fireEvent.click(screen.getByRole("button", { name: "Zapier & Webhooks" }));

    expect(await screen.findByText("استقبال الطلبات عبر Webhook")).toBeInTheDocument();
    expect(screen.getByText(/functions\/v1\/ingest-order/)).toBeInTheDocument();
  });
});

describe("Marketplace import card", () => {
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

  it("offers to import older orders and lists partial failures when truncated", async () => {
    invokeMock.mockResolvedValueOnce({
      data: {
        source: "shopify",
        fetched: 200,
        created: 199,
        duplicates: 0,
        failed: 1,
        skipped: 0,
        truncated: true,
        nextSince: "2026-01-01T00:00:00.000Z",
        errors: ["bad row 7"],
      },
      error: null,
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

    expect(await screen.findByText("bad row 7")).toBeInTheDocument();
    expect(screen.getByText(/تم استيراد أحدث 200 طلب/)).toBeInTheDocument();

    invokeMock.mockResolvedValueOnce({
      data: { source: "shopify", fetched: 5, created: 5, duplicates: 0, failed: 0, skipped: 0 },
      error: null,
    });
    fireEvent.click(screen.getByRole("button", { name: "استيراد الطلبات الأقدم" }));

    await waitFor(() =>
      expect(invokeMock).toHaveBeenLastCalledWith("marketplace-sync", {
        body: {
          source: "shopify",
          store_id: "store-1",
          credentials: { shop_domain: "test.myshopify.com", access_token: "shpat_tok" },
          since: "2026-01-01T00:00:00.000Z",
        },
      }),
    );
  });
});

describe("Airtable sync status badge", () => {
  const activeConnection = {
    status: "active",
    settings: { baseId: "app1", tableId: "tbl1", mapping: {} },
  };

  beforeEach(() => {
    for (const key of Object.keys(fakeTables)) delete fakeTables[key];
    invokeMock.mockClear();
    invokeMock.mockResolvedValue({ data: { tables: [] }, error: null });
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

  it("blocks saving until the required fields are mapped", async () => {
    fakeTables["carrier_connections"] = [activeConnection];
    invokeMock.mockResolvedValue({
      data: {
        tables: [{ id: "tbl1", name: "Orders", fields: [{ id: "f1", name: "Name" }] }],
      },
      error: null,
    });

    await openAirtableTab();

    const saveButton = await screen.findByRole("button", { name: "حفظ الاتصال" });
    await waitFor(() => expect(saveButton).toBeEnabled());
    fireEvent.click(saveButton);

    expect(invokeMock).not.toHaveBeenCalledWith(
      "airtable-connect",
      expect.objectContaining({ body: expect.objectContaining({ action: "save" }) }),
    );
  });

  it("shows an error with retry when the connection query fails", async () => {
    fakeTables["__error"] = ["carrier_connections"] as any;

    await openAirtableTab();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("تعذّر تحميل البيانات. حاول مرة أخرى.");
    expect(screen.getByRole("button", { name: "إعادة المحاولة" })).toBeInTheDocument();
  });
});
