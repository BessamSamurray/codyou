/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider } from "@/hooks/language-provider";
import { AuthContext, type AuthContextValue } from "@/lib/auth-context";
import { LANGUAGE_STORAGE_KEY } from "@/lib/i18n";

const navigateMock = vi.fn();

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => navigateMock,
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
    limit: () => chain,
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (resolve: any) => resolve({ data: [], error: null }),
  };
  return {
    supabase: {
      from: () => chain,
      auth: {
        getUser: () => Promise.resolve({ data: { user: null }, error: null }),
        signInWithPassword: () => Promise.resolve({ data: { user: null }, error: null }),
        signInWithOAuth: () => Promise.resolve({ error: null }),
        resend: () => Promise.resolve({ error: null }),
      },
    },
  };
});

import { Route as AuthRoute } from "@/routes/auth";

function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    session: null,
    loading: false,
    storeLoaded: false,
    storeId: null,
    storeName: null,
    storeWilaya: null,
    userRole: null,
    onboardingCompleted: false,
    onboardingStep: 0,
    signOut: async () => {},
    refreshStore: async () => {},
    ...overrides,
  };
}

function renderAuth(auth = makeAuth()) {
  const AuthComponent = AuthRoute.options.component!;
  return render(
    <LanguageProvider>
      <AuthContext.Provider value={auth}>
        <AuthComponent />
      </AuthContext.Provider>
    </LanguageProvider>,
  );
}

beforeEach(() => {
  navigateMock.mockReset();
  window.localStorage.clear();
  document.documentElement.lang = "ar";
  document.documentElement.dir = "rtl";
});

describe("AuthPage Stitch design", () => {
  it("keeps every designed section, field, and link from the HTML", () => {
    renderAuth();

    // Header row: back link + mono brand label
    expect(screen.getAllByRole("link", { name: /العودة للرئيسية/i })[0]).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getByText("COD YOU · DZ")).toBeInTheDocument();

    // Logo, heading, and subtitle
    expect(screen.getAllByRole("img", { name: "COD YOU" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("تسجيل الدخول إلى COD YOU");
    expect(screen.getByText("أدر طلباتك وشحناتك عبر 58 ولاية في مكان واحد")).toBeInTheDocument();

    // Form fields (sr-only labels keep them accessible)
    const email = screen.getByLabelText("البريد الإلكتروني");
    expect(email).toHaveAttribute("type", "email");
    expect(email).toHaveAttribute("dir", "ltr");
    expect(email).toHaveAttribute("id", "login-email");
    const password = screen.getByLabelText("كلمة المرور") as HTMLInputElement;
    expect(password.type).toBe("password");
    expect(password).toHaveAttribute("dir", "ltr");
    expect(password).toHaveAttribute("id", "login-password");
    expect(document.querySelector("#eye-icon")).not.toBeNull();

    // Remember-me + forgot-password row
    const remember = screen.getByRole("checkbox", {
      name: "تذكرني على هذا الجهاز لمدة 30 يومًا",
    });
    expect(remember).toBeChecked();
    expect(screen.getByText("تذكرني")).toBeInTheDocument();
    expect(screen.getByText("نسيت كلمة المرور؟").closest("a")).toHaveAttribute(
      "href",
      "/reset-password",
    );

    // Submit + divider + OAuth buttons
    expect(screen.getByRole("button", { name: "تسجيل الدخول" })).toBeInTheDocument();
    expect(screen.getByText("أو الدخول عبر")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Google/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Apple/ })).toBeInTheDocument();

    // Signup prompt
    expect(screen.getByText(/ليس لديك حساب؟/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "أنشئ متجرك الآن" })).toHaveAttribute(
      "href",
      "/signup",
    );

    // Showcase: emerald backdrop, intro overlay, brand badge, collage
    expect(document.querySelector("#emerald-backdrop")).not.toBeNull();
    expect(document.querySelector("#logo-intro-overlay")).not.toBeNull();
    expect(document.querySelector("#intro-title")).toHaveTextContent("COD YOU");
    expect(document.querySelector("#intro-subtitle")).toHaveTextContent(
      "58 Wilayas · Smart COD Platform",
    );
    const badge = document.querySelector("#top-brand-badge");
    expect(badge).not.toBeNull();
    expect(badge).toHaveTextContent("COD YOU");
    expect(document.querySelector("#collage-stage")).not.toBeNull();

    // All 26 collage cards (kit cards) are present
    const collage = document.querySelector("#collage-stage")!;
    expect(collage.querySelectorAll(":scope > div > div").length).toBeGreaterThanOrEqual(26);

    // Spot-check one card per column so nothing is dropped in a refactor
    expect(screen.getByText("TikTok CAPI")).toBeInTheDocument();
    expect(screen.getByText("WooCommerce")).toBeInTheDocument();
    expect(screen.getByText("Zapier Webhooks")).toBeInTheDocument();
    expect(screen.getByText("Google Ads")).toBeInTheDocument();
    expect(screen.getAllByText("248,900 DA").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("1,420,000 DA")).toBeInTheDocument();
    expect(screen.getByText("+34.6% Growth")).toBeInTheDocument();
    expect(screen.getAllByText(/58 Wilayas/).length).toBeGreaterThanOrEqual(1);
  });

  it("replays the logo intro when the brand badge is clicked", () => {
    renderAuth();
    const overlay = document.querySelector("#logo-intro-overlay");
    expect(overlay).not.toBeNull();
    fireEvent.click(document.querySelector("#top-brand-badge")!);
    // The intro remounts under a new key, so a fresh overlay node appears.
    expect(document.querySelector("#logo-intro-overlay")).not.toBeNull();
    expect(document.querySelector("#logo-intro-overlay")).not.toBe(overlay);
  });

  it("shows inline validation and toggles remember me", () => {
    renderAuth();

    fireEvent.click(screen.getByRole("button", { name: "تسجيل الدخول" }));

    expect(screen.getByText("البريد الإلكتروني مطلوب")).toBeInTheDocument();
    expect(screen.getByText("كلمة المرور مطلوبة")).toBeInTheDocument();
    const email = screen.getByLabelText("البريد الإلكتروني");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAttribute("aria-describedby", "login-email-error");

    fireEvent.change(email, { target: { value: "not-an-email" } });
    fireEvent.change(screen.getByLabelText("كلمة المرور"), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: "تسجيل الدخول" }));

    expect(screen.getByText("بريد إلكتروني غير صالح")).toBeInTheDocument();
    expect(screen.queryByText("كلمة المرور مطلوبة")).toBeNull();

    const remember = screen.getByRole("checkbox", {
      name: "تذكرني على هذا الجهاز لمدة 30 يومًا",
    });
    fireEvent.click(remember);
    expect(remember).not.toBeChecked();
  });

  it("toggles password visibility from the eye icon", () => {
    renderAuth();
    const password = screen.getByLabelText("كلمة المرور") as HTMLInputElement;
    expect(password.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "إظهار كلمة المرور" }));
    expect(password.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "إخفاء كلمة المرور" }));
    expect(password.type).toBe("password");
  });

  it("renders right-to-left for Arabic", () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "ar");
    renderAuth();
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
  });
});
