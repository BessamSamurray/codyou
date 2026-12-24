import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";
import { TRANSLATIONS } from "@/lib/i18n";

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useLocation: () => ({ pathname: "/", href: "/", search: {}, hash: "", state: {} }),
    Link: ({ children, to, activeProps: _activeProps, ...rest }: any) => (
      <a href={typeof to === "string" ? to : "/"} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const supabase: any = {
    from: () => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        gte: () => chain,
        lte: () => chain,
        order: () => chain,
        range: () => Promise.resolve({ data: [], error: null }),
        limit: () => Promise.resolve({ data: [], error: null }),
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
        single: () => Promise.resolve({ data: null, error: null }),
        update: () => chain,
        insert: () => chain,
        delete: () => chain,
        then: (resolve: any, reject: any) =>
          Promise.resolve({ data: [], error: null }).then(resolve, reject),
      };
      return chain;
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
    functions: {
      invoke: vi.fn().mockResolvedValue({
        data: { configured: false, enabled: false, settings: {} },
        error: null,
      }),
    },
    auth: { getUser: () => Promise.resolve({ data: { user: null } }) },
  };
  return { supabase };
});

import { Route as SettingsRoute } from "@/routes/settings";

function makeAuth(): AuthContextValue {
  return {
    user: { id: "u1", email: "merchant@example.com" } as any,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: "s1",
    storeName: "Test Store",
    storeWilaya: "16 - Alger",
    userRole: "owner",
    storePhone: "0551234567",
    onboardingCompleted: true,
    onboardingStep: 5,
    signOut: async () => {},
    refreshStore: async () => {},
  };
}

function renderPage(Page: React.ComponentType) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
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

describe("Settings WhatsApp templates", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem("coddz_lang", "en");
  });

  it("saves a custom template and restores the default", async () => {
    const Page = SettingsRoute.options.component!;
    renderPage(Page);

    expect(await screen.findByText("WhatsApp templates")).toBeInTheDocument();
    const textarea = screen.getByLabelText("Order confirmation");
    expect(textarea).toHaveValue(TRANSLATIONS.en.orders.whatsappTemplate);

    fireEvent.change(textarea, {
      target: { value: "Hi {name}, order {number} is confirmed." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save template/ }));

    await waitFor(() => {
      expect(
        JSON.parse(window.localStorage.getItem("whatsapp_templates_s1") ?? "{}"),
      ).toMatchObject({
        confirmation: "Hi {name}, order {number} is confirmed.",
      });
    });

    fireEvent.click(screen.getByRole("button", { name: /Reset to default/ }));
    await waitFor(() => {
      expect(screen.getByLabelText("Order confirmation")).toHaveValue(
        TRANSLATIONS.en.orders.whatsappTemplate,
      );
    });
  });

  it("switches to the shipping template", async () => {
    const Page = SettingsRoute.options.component!;
    renderPage(Page);

    fireEvent.click(await screen.findByRole("tab", { name: "Shipping update" }));

    expect(screen.getByLabelText("Shipping update")).toHaveValue(
      TRANSLATIONS.en.orders.whatsappShippedTemplate,
    );
  });
});
