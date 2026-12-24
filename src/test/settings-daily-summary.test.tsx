import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";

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

const invoke = vi.fn();

vi.mock("@/integrations/supabase/client", () => {
  const supabase: any = {
    from: () => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        order: () => chain,
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
        then: (resolve: any, reject: any) =>
          Promise.resolve({ data: [], error: null }).then(resolve, reject),
      };
      return chain;
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
    functions: { invoke: (...args: any[]) => invoke(...args) },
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
  } as AuthContextValue;
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Page = SettingsRoute.options.component!;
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

function statusResponse(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    data: {
      configured: true,
      enabled: false,
      settings: { time: "20:00", phone: "" },
      ...overrides,
    },
    error: null,
  };
}

describe("Settings automatic daily summary", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem("coddz_lang", "en");
    invoke.mockReset();
    invoke.mockResolvedValue(statusResponse());
  });

  it("loads the saved schedule into the form", async () => {
    invoke.mockResolvedValue(
      statusResponse({ enabled: true, settings: { time: "21:15", phone: "0559876543" } }),
    );
    renderPage();

    expect(await screen.findByText("Automatic daily summary")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/Send time/)).toHaveValue("21:15"));
    expect(screen.getByLabelText(/WhatsApp number/)).toHaveValue("0559876543");
    expect(screen.getByLabelText(/Enable automatic sending/)).toBeChecked();
  });

  it("saves the schedule with the chosen time and toggle", async () => {
    invoke.mockResolvedValue(statusResponse({ settings: { time: "18:00", phone: "" } }));
    renderPage();
    await screen.findByText("Automatic daily summary");
    // Wait for the status query to land so its effect can't overwrite the edit.
    await waitFor(() => expect(screen.getByLabelText(/Send time/)).toHaveValue("18:00"));

    fireEvent.change(screen.getByLabelText(/Send time/), { target: { value: "19:30" } });
    fireEvent.click(screen.getByLabelText(/Enable automatic sending/));
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));

    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith(
        "daily-summary",
        expect.objectContaining({
          body: expect.objectContaining({
            action: "save_settings",
            store_id: "s1",
            status: "active",
            settings: expect.objectContaining({ time: "19:30" }),
          }),
        }),
      ),
    );
  });

  it("sends a test with the entered phone number", async () => {
    invoke.mockResolvedValue(statusResponse({ settings: { time: "20:00", phone: "0550000000" } }));
    renderPage();
    await screen.findByText("Automatic daily summary");
    await waitFor(() => expect(screen.getByLabelText(/WhatsApp number/)).toHaveValue("0550000000"));

    fireEvent.change(screen.getByLabelText(/WhatsApp number/), {
      target: { value: "0551112233" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send a test now" }));

    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith(
        "daily-summary",
        expect.objectContaining({
          body: expect.objectContaining({
            action: "send_test",
            settings: expect.objectContaining({ phone: "0551112233" }),
          }),
        }),
      ),
    );
  });

  it("disables the test button when WhatsApp is not configured", async () => {
    invoke.mockResolvedValue(statusResponse({ configured: false }));
    renderPage();

    expect(
      await screen.findByText(/The platform's WhatsApp setup is incomplete/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send a test now" })).toBeDisabled();
  });

  it("shows the last failed send", async () => {
    invoke.mockResolvedValue(
      statusResponse({
        settings: {
          time: "20:00",
          phone: "",
          lastResult: { at: new Date().toISOString(), ok: false, message: "nope" },
        },
      }),
    );
    renderPage();

    expect(await screen.findByText(/Last send failed/)).toBeInTheDocument();
  });
});
