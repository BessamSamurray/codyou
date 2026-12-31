import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LanguageProvider } from "@/hooks/language-provider";

const navigateMock = vi.fn();
const mockState = vi.hoisted(() => ({ failRpc: false }));

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => navigateMock,
    useLocation: () => ({
      pathname: "/dashboard",
      href: "/dashboard",
      search: {},
      hash: "",
      state: {},
    }),
    Link: ({ children, to, activeProps: _activeProps, ...rest }: any) => (
      <a href={typeof to === "string" ? to : "/"} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("@/integrations/supabase/client", () => {
  const chain: any = {
    select: () => chain,
    eq: () => chain,
    gte: () => chain,
    lte: () => chain,
    order: () => chain,
    range: () => Promise.resolve({ data: [], error: null }),
    limit: () => chain,
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (resolve: any) => resolve({ data: [], error: null }),
  };
  return {
    supabase: {
      from: () => chain,
      rpc: () => {
        if (mockState.failRpc) {
          return Promise.resolve({ data: null, error: new Error("stats unavailable") });
        }
        return Promise.resolve({
          data: [
            {
              total_orders: 10,
              revenue: 45000,
              net_profit: 12000,
              orders_by_status: {
                new: 2,
                confirmed: 1,
                shipped: 2,
                delivered: 4,
                returned: 1,
                canceled: 0,
              },
            },
          ],
          error: null,
        });
      },
      auth: {
        getUser: () => Promise.resolve({ data: { user: null }, error: null }),
        signInWithPassword: () =>
          Promise.resolve({
            data: { user: { id: "u1", email: "merchant@example.com" }, session: null },
            error: null,
          }),
      },
    },
  };
});

import { Route as DashboardRoute } from "@/routes/dashboard";
import { Route as AuthRoute } from "@/routes/auth";
import { SignupWizard } from "@/components/signup-wizard";

function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: { id: "u1", email: "merchant@example.com" } as any,
    session: null,
    loading: false,
    storeLoaded: true,
    storeId: "store-1",
    storeName: "Test Store",
    storeWilaya: "16 - Alger",
    userRole: null,
    onboardingCompleted: true,
    onboardingStep: 5,
    signOut: async () => {},
    refreshStore: async () => {},
    ...overrides,
  };
}

function renderWithProviders(ui: React.ReactNode, auth: AuthContextValue) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <LanguageProvider>
        <AuthContext.Provider value={auth}>{ui}</AuthContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("Auth redirect and dashboard render smoke tests", () => {
  beforeEach(() => {
    navigateMock.mockReset();
    mockState.failRpc = false;
  });

  it("renders /dashboard for a signed-in merchant without throwing", async () => {
    const DashboardComponent = DashboardRoute.options.component!;
    const { container } = renderWithProviders(<DashboardComponent />, makeAuth());
    await waitFor(() => {
      // Stats report real orders even though the orders page has not loaded
      // any; the dashboard must not fall back to the new-merchant zero state.
      expect(container.textContent).toContain("45");
    });
    expect(container.textContent).toContain("قائمة الترحيب");
    expect(container.textContent).not.toContain("مرحبًا بك في كود يو");
  });

  it("shows a retryable error banner when dashboard queries fail", async () => {
    mockState.failRpc = true;
    const DashboardComponent = DashboardRoute.options.component!;
    const { container } = renderWithProviders(<DashboardComponent />, makeAuth());

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(container.textContent).toContain("حدث خطأ");
    expect(container.textContent).toContain("تعذّر تحميل بيانات اللوحة");
    expect(screen.getByRole("button", { name: /إعادة المحاولة/ })).toBeInTheDocument();
  });

  it("uses the signed-in merchant and store details in the dashboard header", async () => {
    const DashboardComponent = DashboardRoute.options.component!;
    const auth = makeAuth({
      storeName: "متجر رمان",
      storeWilaya: "16 - Alger",
      user: {
        id: "u1",
        email: "owner@example.com",
        user_metadata: { full_name: "أمينة" },
      } as any,
    });
    const { container } = renderWithProviders(<DashboardComponent />, auth);

    await waitFor(() => {
      expect(container.textContent).toContain("متجر رمان");
      expect(container.textContent).toContain("16 - Alger");
      expect(container.textContent).toContain("صباح الخير أمينة");
    });
    expect(container.textContent).not.toContain("متجر النخيل");
    expect(container.textContent).not.toContain("يوسف");
  });

  it("redirects signed-in onboarded user from /auth directly to /dashboard once store loads", async () => {
    const AuthComponent = AuthRoute.options.component!;
    renderWithProviders(
      <AuthComponent />,
      makeAuth({ storeLoaded: true, onboardingCompleted: true }),
    );
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith({ to: "/dashboard", replace: true });
    });
  });

  it("waits for storeLoaded before redirecting from /auth", () => {
    const AuthComponent = AuthRoute.options.component!;
    renderWithProviders(
      <AuthComponent />,
      makeAuth({ storeLoaded: false, onboardingCompleted: false }),
    );
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("redirects signed-in onboarded user from /signup directly to /dashboard once store loads", async () => {
    renderWithProviders(
      <SignupWizard />,
      makeAuth({ storeLoaded: true, onboardingCompleted: true }),
    );
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith({ to: "/dashboard", replace: true });
    });
  });

  it("signing in with email navigates straight past the loading screen", async () => {
    const AuthComponent = AuthRoute.options.component!;
    renderWithProviders(
      <AuthComponent />,
      makeAuth({
        user: null,
        storeLoaded: false,
        refreshStore: async () => ({
          storeId: "store-1",
          storeName: "Test Store",
          storeWilaya: "16 - Alger",
          storePhone: null,
          userRole: "owner",
          isOwner: true,
          onboardingCompleted: false,
          onboardingStep: 0,
        }),
      }),
    );
    const inputs = Array.from(document.querySelectorAll("input"));
    const emailInput = inputs[0] as HTMLInputElement;
    const passwordInput = inputs[1] as HTMLInputElement;
    fireEvent.change(emailInput, { target: { value: "merchant@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "secret" } });
    fireEvent.submit(passwordInput.closest("form")!);
    await waitFor(() => {
      // A store owner whose store has not finished onboarding lands on /onboarding directly.
      expect(navigateMock).toHaveBeenCalledWith({ to: "/onboarding", replace: true });
    });
  });

  it("signing in as a team member opens the dashboard instead of onboarding", async () => {
    const AuthComponent = AuthRoute.options.component!;
    renderWithProviders(
      <AuthComponent />,
      makeAuth({
        user: null,
        storeLoaded: false,
        refreshStore: async () => ({
          storeId: "store-1",
          storeName: "Test Store",
          storeWilaya: "16 - Alger",
          storePhone: null,
          userRole: "agent",
          isOwner: false,
          onboardingCompleted: true,
          onboardingStep: 0,
        }),
      }),
    );
    const inputs = Array.from(document.querySelectorAll("input"));
    fireEvent.change(inputs[0] as HTMLInputElement, {
      target: { value: "agent@example.com" },
    });
    fireEvent.change(inputs[1] as HTMLInputElement, { target: { value: "secret" } });
    fireEvent.submit((inputs[1] as HTMLInputElement).closest("form")!);
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith({ to: "/dashboard", replace: true });
    });
  });

  it("opens the dashboard notification dropdown", async () => {
    const DashboardComponent = DashboardRoute.options.component!;
    const { container } = renderWithProviders(
      <DashboardComponent />,
      makeAuth({
        storeName: "متجر رمان",
        storeWilaya: "16 - Alger",
        user: {
          id: "u1",
          email: "owner@example.com",
          user_metadata: { full_name: "أمينة" },
        } as any,
      }),
    );
    await waitFor(() => {
      expect(container.textContent).toContain("متجر رمان");
      expect(container.textContent).toContain("16 - Alger");
      expect(container.textContent).toContain("صباح الخير أمينة");
    });
    const bell = screen.getAllByRole("button", { name: /الإشعارات/ })[0] as HTMLButtonElement;
    fireEvent.click(bell);
    expect(navigateMock).toHaveBeenCalledWith({ to: "/notifications" });
  });
});
